import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { ProjectEngine, ProjectError } from './engine.js'
import { ROLES, type Actor, type PluginConfig, type Role, type TaskArgs, type FilesArgs, type CheckArgs } from './contracts.js'

export const name = 'miniapp-project'
export const inject = ['tools']
export const Config = z.object({
  workspaceRoot: z.string().required(),
  role: z.union(ROLES.map(r => z.const(r))).required(),
  writePaths: z.array(z.string()).default([]),
  checks: z.array(z.object({
    id: z.string().required(), kind: z.union(['command', 'manual']).required(),
    command: z.array(z.string()), timeoutMs: z.number(), required: z.boolean().default(true),
  })).default([]),
  maxFiles: z.number().default(3000), maxFileBytes: z.number().default(2097152),
})
export type Config = PluginConfig

const projectTools = new Set(['miniapp_task', 'miniapp_files', 'miniapp_check'])
const leadTools = new Set(['wait_agent', 'list_agents', 'send_message', ...['architect', 'ui', 'frontend', 'backend', 'tester', 'delivery'].map(r => 'miniapp_delegate_' + r)])
const skills = new Set(['miniapp-project', 'miniapp-requirements', 'miniapp-task-handoff', 'miniapp-verification', 'miniapp-campus-safety'])
/** This is a runtime deny guard, including tools inherited from the host profile. */
export function authorizeTool(role: Role, toolName: string, args: unknown): void {
  if (projectTools.has(toolName)) return
  if (toolName === 'skill' && args && typeof args === 'object' && 'name' in args && skills.has(String(args.name))) return
  if (role === 'coordinator' && leadTools.has(toolName)) return
  throw new ProjectError('TOOL_DENIED', `角色${role}不允许执行工具${toolName}。请使用受控项目工具。`)
}

export function apply(ctx: Context, config: PluginConfig) {
  if (!ROLES.includes(config.role)) throw new ProjectError('INVALID_ROLE', '宿主必须配置固定合法角色。')
  const engine = new ProjectEngine(config)
  const actor = (execution: { agent?: { id: string } }): Actor => {
    if (!execution.agent) throw new ProjectError('AGENT_REQUIRED', '项目工具只接受真实Harness Agent Session调用。')
    return { role: config.role, sessionId: String(execution.agent.id), writePaths: config.writePaths ?? [] }
  }
  ctx.tools.guard(execution => {
    try {
      actor(execution)
      authorizeTool(config.role, execution.name, execution.arguments)
      return undefined
    } catch (e) { return { reason: e instanceof Error ? e.message : String(e) } }
  })
  const output = { schema: { type: 'json' as const }, render: (_args: unknown, value: unknown) => [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }] }
  const jsonResult = async (result: Promise<unknown>) => JSON.parse(JSON.stringify(await result))
  const optionalString = { type: 'string' as const }
  const taskFields = { taskId: optionalString, attempt: { type: 'integer' as const, description: '当前任务尝试编号，子任务变更动作必填。' } }
  ctx.tools.register(defineTool({
    name: 'miniapp_task', description: '读取项目状态，创建/领取/提交/接收/阻塞/重派任务，或核验最终完成。总控才能create、accept、retry、complete。提交不会直接完成项目。',
    parameters: {
      action: { type: 'string', enum: ['status','create','claim','submit','accept','block','retry','complete'], required: true },
      ...taskFields, role: optionalString, goal: optionalString, summary: optionalString,
      artifactIds: { type: 'array', items: { type: 'string' } },
    }, output,
    execute: (args, execution) => jsonResult(engine.task(actor(execution), args as TaskArgs, execution.signal)),
  }))
  ctx.tools.register(defineTool({
    name: 'miniapp_files', description: '受控读取项目、查看改动、登记产物和修改文件。前后端可改授权源码，交付角色仅改授权README/docs文档；旧文件必须oldText唯一匹配；禁止绝对路径和内部状态访问。',
    parameters: {
      action: { type: 'string', enum: ['list','read','write','artifact','diff'], required: true }, ...taskFields,
      path: optionalString, content: optionalString, oldText: optionalString, newText: optionalString, artifactId: optionalString,
      offset: { type: 'integer' }, limit: { type: 'integer' },
    }, output,
    execute: (args, execution) => jsonResult(engine.files(actor(execution), args as FilesArgs, execution.signal)),
  }))
  ctx.tools.register(defineTool({
    name: 'miniapp_check', description: '执行宿主预先配置的固定检查ID，记录真实退出码、日志、源码及检查配置指纹。人工检查只返回manual_pending，不会算作通过。',
    parameters: { ...taskFields, checkIds: { type: 'array', items: { type: 'string' } } }, output,
    execute: (args, execution) => jsonResult(engine.check(actor(execution), args as CheckArgs, execution.signal)),
  }))
}

export { ProjectEngine, ProjectError } from './engine.js'
export * from './contracts.js'
export default { name, inject, Config, apply }
