import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolsService from '@deepseek-ai/dsh-tools'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import * as Persona from '@deepseek-ai/dsh-persona'
import * as SkillFilesystem from '@deepseek-ai/dsh-skill-filesystem'
import { createScope, bindScopeParent } from '@deepseek-ai/dsh-scope'
import plugin, { authorizeTool } from '../dist/index.js'
import { buildPatch, ROLE_PRESETS, DELEGATIONS } from '../config/build-config.mjs'

test('运行白名单允许总控等待/委派和5个只读Skill，子角色不能委派/等待或任意shell', () => {
  for (const role of ROLE_PRESETS.map(r => r.role)) {
    for (const tool of ['miniapp_task', 'miniapp_files', 'miniapp_check']) assert.doesNotThrow(() => authorizeTool(role, tool, {}))
    for (const name of ['miniapp-project', 'miniapp-requirements', 'miniapp-task-handoff', 'miniapp-verification', 'miniapp-campus-safety']) assert.doesNotThrow(() => authorizeTool(role, 'skill', { name }))
    for (const tool of ['bash','pwsh','read_file','edit_file','run_code','unknown']) assert.throws(() => authorizeTool(role, tool, {}), /不允许/)
    assert.throws(() => authorizeTool(role, 'skill', { name: 'untrusted-skill' }), /不允许/)
  }
  for (const tool of ['wait_agent','list_agents','send_message',...DELEGATIONS.map(([r]) => 'miniapp_delegate_' + r)]) {
    assert.doesNotThrow(() => authorizeTool('coordinator', tool, {}))
    assert.throws(() => authorizeTool('verification', tool, {}), /不允许/)
  }
})

test('真实Cordis+RC ToolsService加载7个项目作用域并拒绝继承工具，插件卸载清理注册', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'miniapp-cordis-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const ctx = new Context()
  const system = await ctx.plugin(SystemPrompt, {})
  const tools = await ctx.plugin(ToolsService)
  t.after(async () => { await tools.dispose(); await system.dispose() })
  const patch = await buildPatch({ workspaceRoot: root, pluginFile: path.resolve('dist/index.js') })
  const scopes = []
  for (const preset of patch[1].insert) {
    const key = { id: preset.config.id }
    const scope = createScope(ctx, key)
    scopes.push(scope)
    const config = preset.config.plugins.find(p => p.id === 'miniapp-project').config
    const mounted = await scope.ctx.plugin(plugin, config)
    assert.equal(mounted.state, 2)
    const agent = { id: preset.config.id + '-session' }
    bindScopeParent(agent, key)
    assert.deepEqual(ctx.tools.definitions(agent).map(x => x.name).sort(), ['miniapp_check','miniapp_files','miniapp_task'])
    const call = (name, args = {}) => ({ callId: 'test-call', rootCallId: 'test-call', token: {}, name, arguments: args, agent, signal: new AbortController().signal })
    assert.equal(ctx.tools.checkGuards(call('miniapp_task')), undefined)
    assert.ok(ctx.tools.checkGuards(call('bash')))
    assert.equal(ctx.tools.checkGuards(call('skill', { name: 'miniapp-project' })), undefined)
    assert.ok(ctx.tools.checkGuards(call('skill', { name: 'unknown' })))
    if (config.role === 'coordinator') assert.equal(ctx.tools.checkGuards(call('wait_agent')), undefined)
    else assert.ok(ctx.tools.checkGuards(call('wait_agent')))
    const definition = ctx.tools.get('miniapp_task', agent)
    const status = await definition.execute({ action: 'status' }, { ...call('miniapp_task'), deferContext() {} })
    assert.match(status.currentCodeVersion, /^sha256:/)
    await mounted.dispose()
    assert.equal(ctx.tools.definitions(agent).length, 0)
  }
  for (const scope of scopes.reverse()) await scope.dispose()
})

test('生成配置通过RC官方schema；7个persona与限定Skill目录真实挂载并读取中文Skill', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'miniapp-preset-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const ctx = new Context()
  const system = await ctx.plugin(SystemPrompt, {})
  const registry = await ctx.plugin(SkillRegistry, {})
  t.after(async () => { await registry.dispose(); await system.dispose() })
  const patch = await buildPatch({ workspaceRoot: root, pluginFile: path.resolve('dist/index.js') })
  const RegistryPlugin = (await import('@deepseek-ai/dsh-agent-preset-registry')).default
  RegistryPlugin.Config(patch[0].config)
  for (const preset of patch[1].insert) {
    const declaration = (await import(preset.name)).default
    declaration.Config(preset.config)
    for (const row of preset.config.plugins) {
      const imported = await import(row.name)
      const schema = imported.Config ?? imported.default?.Config
      if (schema) schema(row.config ?? {})
    }
    const scope = createScope(ctx, { preset: preset.config.id })
    const personaRow = preset.config.plugins.find(p => p.id === 'persona')
    const skillRow = preset.config.plugins.find(p => p.id === 'skill-filesystem')
    await scope.ctx.plugin(Persona, personaRow.config)
    await scope.ctx.plugin(SkillFilesystem, skillRow.config)
    const key = { id: preset.config.id + '-read-skills' }
    // This child belongs to the standing preset layer just mounted.
    const { scopeOf } = await import('@deepseek-ai/dsh-scope')
    bindScopeParent(key, scopeOf(scope.ctx))
    const catalog = await ctx.skills.list({ scope: key, cwd: root })
    assert.deepEqual(catalog.map(x => x.name).sort(), ['miniapp-campus-safety','miniapp-project','miniapp-requirements','miniapp-task-handoff','miniapp-verification'])
    const loaded = await ctx.skills.get('miniapp-project', { scope: key, cwd: root })
    assert.match(loaded.content, /任务|项目|小程序/)
    assert.equal(loaded.provider, 'filesystem')
    await scope.dispose()
  }
})
