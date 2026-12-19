import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ProjectEngine } from '../dist/engine.js'

const lead = { role: 'coordinator', sessionId: 'lead', writePaths: [] }
const front = { role: 'frontend', sessionId: 'front-1', writePaths: ['pages/'] }
const tester = { role: 'verification', sessionId: 'tester-1', writePaths: [] }
const check = { id: 'unit', kind: 'command', command: [process.execPath, '-e', 'console.log("真实检查完成")'], required: true }
async function fixture(t, checks = [check]) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'miniapp-harness-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  await fs.mkdir(path.join(root, 'pages'))
  await fs.writeFile(path.join(root, 'pages/index.js'), 'export const title = "旧标题"\n')
  return { root, engine: new ProjectEngine({ workspaceRoot: root, role: 'coordinator', checks }) }
}
async function active(engine, actor = front, id = 'task_one') {
  await engine.task(lead, { action: 'create', taskId: id, role: actor.role, goal: '完成一个教学任务' })
  return engine.task(actor, { action: 'claim', taskId: id, attempt: 1 })
}
async function accepted(engine, actor = front, id = 'task_one', attempt = 1) {
  const a = await engine.files(actor, { action: 'artifact', taskId: id, attempt, path: 'result.md', content: '已完成的实际结果，未做UI验证。' })
  await engine.task(actor, { action: 'submit', taskId: id, attempt, artifactIds: [a.id], summary: '提交实际产物' })
  await engine.task(lead, { action: 'accept', taskId: id, attempt })
  return a
}
const fails = (promise, code) => assert.rejects(promise, e => e.code === code)

test('真实文件变更、提交接收、命令日志和当前版本完成门槛', async t => {
  const { root, engine } = await fixture(t)
  await active(engine)
  await engine.files(front, { action: 'write', taskId: 'task_one', attempt: 1, path: 'pages/index.js', oldText: '旧标题', newText: '新标题' })
  assert.match(await fs.readFile(path.join(root, 'pages/index.js'), 'utf8'), /新标题/)
  await accepted(engine)
  await fails(engine.task(lead, { action: 'complete' }), 'ACCEPTANCE_PENDING')
  const result = await engine.check(lead, {})
  assert.equal(result.records[0].status, 'pass')
  assert.equal(result.records[0].exitCode, 0)
  assert.match(await fs.readFile(path.join(root, result.records[0].logPath), 'utf8'), /真实检查完成/)
  assert.match(result.records[0].logTail, /真实检查完成/)
  assert.equal((await engine.task(lead, { action: 'complete' })).completed, true)
  const noChecks = new ProjectEngine({ workspaceRoot: root, role: 'coordinator' })
  assert.equal((await noChecks.task(lead, { action: 'status' })).completed, null)
  await fs.writeFile(path.join(root, 'untracked.js'), 'untracked change')
  await fails(engine.task(lead, { action: 'complete' }), 'ACCEPTANCE_PENDING')
  assert.equal((await engine.task(lead, { action: 'status' })).completed, null)
})

test('UI人工待验不允许宣称完成', async t => {
  const { engine } = await fixture(t, [check, { id: 'wechat_ui', kind: 'manual', required: true }])
  await active(engine); await accepted(engine)
  const result = await engine.check(lead, {})
  assert.equal(result.records[1].status, 'manual_pending')
  await fails(engine.task(lead, { action: 'complete' }), 'ACCEPTANCE_PENDING')
})

test('同ID检查命令改变后旧pass失效', async t => {
  const { engine, root } = await fixture(t)
  await active(engine); await accepted(engine); await engine.check(lead, {})
  const changed = new ProjectEngine({ workspaceRoot: root, role: 'coordinator', checks: [{ ...check, command: [process.execPath, '-e', 'process.exit(7)'] }] })
  await fails(changed.task(lead, { action: 'complete' }), 'ACCEPTANCE_PENDING')
  assert.equal((await changed.check(lead, {})).records[0].status, 'fail')
})

test('block后有界retry；旧attempt与旧Session迟到写均被拒绝', async t => {
  const { engine } = await fixture(t)
  await active(engine)
  await engine.task(front, { action: 'block', taskId: 'task_one', attempt: 1, summary: '需先确认接口' })
  const retry = await engine.task(lead, { action: 'retry', taskId: 'task_one', attempt: 1, summary: '接口已确定，按新要求重做' })
  assert.equal(retry.attempt, 2); assert.equal(retry.history.length, 1)
  const replacement = { ...front, sessionId: 'front-2' }
  await engine.task(replacement, { action: 'claim', taskId: 'task_one', attempt: 2 })
  await fails(engine.files(front, { action: 'write', taskId: 'task_one', attempt: 1, path: 'pages/index.js', oldText: '旧标题', newText: '迟到变更' }), 'ATTEMPT_MISMATCH')
  await fails(engine.files(front, { action: 'artifact', taskId: 'task_one', attempt: 2, content: '旧session' }), 'TASK_OWNER_MISMATCH')
  await fails(engine.task(front, { action: 'submit', taskId: 'task_one', attempt: 1, summary: '迟到结果' }), 'ATTEMPT_MISMATCH')
  await accepted(engine, replacement, 'task_one', 2); await engine.check(lead, {})
  assert.equal((await engine.task(lead, { action: 'complete' })).completed, true)
})

test('接收拒绝源码已变的提交；retry后也不能提交旧attempt产物', async t => {
  const { root, engine } = await fixture(t)
  await active(engine)
  const a = await engine.files(front, { action: 'artifact', taskId: 'task_one', attempt: 1, content: '旧尝试产物' })
  await engine.task(front, { action: 'submit', taskId: 'task_one', attempt: 1, artifactIds: [a.id], summary: '旧源码提交' })
  await fs.writeFile(path.join(root, 'new-source.js'), 'external change')
  await fails(engine.task(lead, { action: 'accept', taskId: 'task_one', attempt: 1 }), 'SUBMISSION_STALE')
  await engine.task(lead, { action: 'retry', taskId: 'task_one', attempt: 1, summary: '重新核对已更新的源码' })
  await engine.task(front, { action: 'claim', taskId: 'task_one', attempt: 2 })
  await fails(engine.task(front, { action: 'submit', taskId: 'task_one', attempt: 2, artifactIds: [a.id], summary: '冒用旧产物' }), 'ARTIFACT_TASK_MISMATCH')
})

test('工具角色、写入范围、凭据与目录逃逸、盲目覆盖均受宿主校验', async t => {
  const { engine } = await fixture(t)
  await active(engine, tester)
  await fails(engine.files(tester, { action: 'write', taskId: 'task_one', attempt: 1, path: 'pages/index.js', oldText: '旧标题', newText: '越权' }), 'SOURCE_READ_ONLY')
  await fails(engine.task(tester, { action: 'create', role: 'frontend', goal: '越权' }), 'ROLE_DENIED')
  await fails(engine.files(tester, { action: 'read', path: '../secret' }), 'PATH_ESCAPE')
  await fails(engine.files(tester, { action: 'read', path: '.env' }), 'PRIVATE_PATH')
  await engine.task(tester, { action: 'block', taskId: 'task_one', attempt: 1 })
  await engine.task(lead, { action: 'create', taskId: 'front_task', role: 'frontend', goal: '写入' })
  await engine.task(front, { action: 'claim', taskId: 'front_task', attempt: 1 })
  await fails(engine.files(front, { action: 'write', taskId: 'front_task', attempt: 1, path: 'server.js', content: '越权' }), 'WRITE_SCOPE_DENIED')
  await fails(engine.files(front, { action: 'write', taskId: 'front_task', attempt: 1, path: 'pages/index.js', content: '盲目覆盖' }), 'EXACT_EDIT_REQUIRED')
})

test('共享工作区串行领取，不能跨Session修改', async t => {
  const { engine } = await fixture(t)
  await active(engine)
  await engine.task(lead, { action: 'create', taskId: 'task_test', role: 'verification', goal: '检查' })
  await fails(engine.task(tester, { action: 'claim', taskId: 'task_test', attempt: 1 }), 'SERIAL_ONLY')
  await fails(engine.files({ ...front, sessionId: 'different-session' }, { action: 'artifact', taskId: 'task_one', attempt: 1, content: '抢写' }), 'TASK_OWNER_MISMATCH')
})

test('产物被外部改写后哈希校验拒绝旧引用', async t => {
  const { root, engine } = await fixture(t)
  await active(engine)
  const a = await accepted(engine)
  await fs.writeFile(path.join(root, a.path), '篡改')
  await engine.check(lead, {})
  await fails(engine.task(lead, { action: 'complete' }), 'ARTIFACT_CHANGED')
})

test('检查修改源码即unknown，Agent不能自行清除，操作员核实后须重验', async t => {
  const mutating = { ...check, command: [process.execPath, '-e', 'require("fs").writeFileSync("changed.js", "changed")'] }
  const { engine } = await fixture(t, [mutating])
  await active(engine); await accepted(engine)
  const result = await engine.check(lead, {})
  assert.equal(result.records[0].status, 'unknown')
  await fails(engine.task(lead, { action: 'complete' }), 'UNKNOWN_EFFECT')
  await engine.acknowledgeUnknown(result.runId, result.versionAfter, '操作员已核对当前业务文件和命令进程，没有额外写入。')
  const state = await engine.task(lead, { action: 'status' })
  assert.deepEqual(state.checks, {})
  await fails(engine.task(lead, { action: 'complete' }), 'ACCEPTANCE_PENDING')
})

test('命令超时及取消保持unknown，不能据退出宣称无外部副作用', async t => {
  const slow = { ...check, command: [process.execPath, '-e', 'setTimeout(()=>{},10000)'], timeoutMs: 120 }
  const { engine } = await fixture(t, [slow])
  const timed = await engine.check(lead, {})
  assert.equal(timed.records[0].status, 'unknown')
  assert.match(timed.records[0].reason, /超时/)
  await engine.acknowledgeUnknown(timed.runId, timed.versionAfter, '已确认测试子进程退出且没有修改任何外部资源。')
  const controller = new AbortController()
  const pending = engine.check(lead, {}, controller.signal)
  setTimeout(() => controller.abort(), 40)
  const cancelled = await pending
  assert.equal(cancelled.records[0].status, 'unknown')
  assert.match(cancelled.records[0].reason, /取消/)
})

test('未知写操作意图保留后阻止后续修改和验收', async t => {
  const { root, engine } = await fixture(t)
  await active(engine)
  const file = path.join(root, '.miniapp-agent/state.json')
  const state = JSON.parse(await fs.readFile(file, 'utf8'))
  state.unknownOperations.push({ id: 'write_crash', taskId: 'task_one', reason: '写入后宿主退出', beforeVersion: state.tasks.task_one.baseVersion, afterVersion: null, createdAt: new Date().toISOString() })
  await fs.writeFile(file, JSON.stringify(state))
  await fails(engine.files(front, { action: 'write', taskId: 'task_one', attempt: 1, path: 'pages/new.js', content: '未知后写入' }), 'UNKNOWN_EFFECT')
  await fails(engine.check(lead, {}), 'UNKNOWN_EFFECT')
})

test('Windows大小写与尾点别名不能读取凭据/内部状态，列表与版本也排除这些文件', async t => {
  const { root, engine } = await fixture(t)
  await fs.writeFile(path.join(root, '.env'), 'FAKE_KEY=placeholder-only')
  await fs.writeFile(path.join(root, 'Credentials.json'), '{"fake":"placeholder-only"}')
  for (const name of ['.ENV', 'Credentials.json', '.MINIAPP-AGENT/state.json', '.GIT/config', '.env.']) await fails(engine.files(front, { action: 'read', path: name }), 'PRIVATE_PATH')
  const list = await engine.files(front, { action: 'list' })
  assert.ok(!list.entries.some(e => /env|credentials/i.test(e.name)))
  const fp = await engine.fingerprint()
  assert.ok(!Object.keys(fp.files).some(p => /env|credentials/i.test(p)))
})

test('交付角色只能修改宿主授权的交付文档，不能写业务文件', async t => {
  const { root, engine } = await fixture(t)
  const delivery = { role: 'integration_delivery', sessionId: 'delivery-1', writePaths: ['README.md', 'docs/', 'pages/'] }
  await active(engine, delivery)
  await engine.files(delivery, { action: 'write', taskId: 'task_one', attempt: 1, path: 'README.md', content: '教学运行说明' })
  assert.equal(await fs.readFile(path.join(root, 'README.md'), 'utf8'), '教学运行说明')
  await fails(engine.files(delivery, { action: 'write', taskId: 'task_one', attempt: 1, path: 'pages/evil.js', content: '业务代码' }), 'DELIVERY_DOCS_ONLY')
})

test('失败命令把真实错误尾部返回模型，截断并隐藏格式密钥', async t => {
  const bad = { ...check, command: [process.execPath, '-e', 'process.stderr.write("x".repeat(70000)+"\\n错误位置 index.js:8 sk-fake-secret-only");process.exit(3)'] }
  const { engine } = await fixture(t, [bad])
  const result = await engine.check(lead, {})
  assert.equal(result.records[0].status, 'fail')
  assert.equal(result.records[0].exitCode, 3)
  assert.equal(result.records[0].logTruncated, true)
  assert.match(result.records[0].logTail, /错误位置 index.js:8/)
  assert.match(result.records[0].logTail, /密钥已隐藏/)
  assert.ok(!result.records[0].logTail.includes('sk-fake-secret-only'))
})

test('Windows目录junction不能绕过源码或内部产物路径边界', async t => {
  const { root, engine } = await fixture(t)
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'miniapp-outside-test-'))
  t.after(() => fs.rm(outside, { recursive: true, force: true }))
  await fs.writeFile(path.join(outside, 'not-project.txt'), 'outside-placeholder')
  await fs.symlink(outside, path.join(root, 'external-link'), process.platform === 'win32' ? 'junction' : 'dir')
  await fails(engine.files(front, { action: 'read', path: 'external-link/not-project.txt' }), 'SYMLINK_DENIED')
  await fs.unlink(path.join(root, 'external-link'))
  await active(engine)
  await fs.symlink(outside, path.join(root, '.miniapp-agent/artifacts'), process.platform === 'win32' ? 'junction' : 'dir')
  await fails(engine.files(front, { action: 'artifact', taskId: 'task_one', attempt: 1, content: '不能写到项目外' }), 'STATE_PATH_UNSAFE')
})
