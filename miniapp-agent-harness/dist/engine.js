import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { ROLES } from './contracts.js';
const PRIVATE = '.miniapp-agent';
const EXCLUDED = new Set([PRIVATE, '.git', 'node_modules', 'dist', 'build', '.next', 'coverage', '__pycache__', '.venv']);
const excluded = (name) => { const n = name.toLowerCase(); return EXCLUDED.has(n) || n === '.env' || n.startsWith('.env.') || n === 'credentials.json'; };
const hash = (s) => createHash('sha256').update(s).digest('hex');
const now = () => new Date().toISOString();
const checkHash = (c) => hash(JSON.stringify({ id: c.id, kind: c.kind, command: c.command ?? null, timeoutMs: c.timeoutMs ?? 60000, required: c.required }));
function redact(s) {
    let result = s.replace(/sk-[A-Za-z0-9_-]+/g, '[密钥已隐藏]');
    for (const [name, value] of Object.entries(process.env))
        if (/(KEY|TOKEN|SECRET|PASSWORD)/i.test(name) && value && value.length >= 8)
            result = result.split(value).join('[凭据已隐藏]');
    return result;
}
const abort = (signal) => signal?.throwIfAborted();
export class ProjectError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = 'ProjectError';
    }
}
function ensure(ok, code, message) { if (!ok)
    throw new ProjectError(code, message); }
function coordinator(a) { ensure(a.role === 'coordinator', 'ROLE_DENIED', '只有总控可以修改任务计划或确认完成。'); }
function cleanId(s) { ensure(/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(s), 'INVALID_ID', 'ID须为以字母开头的1至80位字母数字、横线或下划线。'); return s; }
function relative(s) {
    ensure(s && !s.includes('\\') && !path.isAbsolute(s) && !s.includes(':') && !s.split('/').includes('..'), 'PATH_ESCAPE', '只允许项目内的相对路径，不能使用..、反斜线或绝对路径。');
    const n = path.posix.normalize(s);
    ensure(n !== '.' && !n.startsWith('../'), 'PATH_ESCAPE', '路径必须指向项目中的文件。');
    ensure(!n.split('/').some(p => excluded(p)), 'PRIVATE_PATH', '该路径为凭据、内部状态或排除目录，不能通过项目文件工具访问。');
    ensure(!n.split('/').some(p => /[. ]$/.test(p)), 'NONCANONICAL_PATH', '路径段不能以点或空格结尾，避免Windows别名。');
    return n;
}
async function atomic(file, data) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temp = file + '.' + randomUUID() + '.tmp';
    try {
        await fs.writeFile(temp, data);
        await fs.rename(temp, file);
    }
    finally {
        await fs.rm(temp, { force: true }).catch(() => { });
    }
}
export class ProjectEngine {
    config;
    root;
    checks;
    directory;
    stateFile;
    queue = Promise.resolve();
    constructor(config) {
        this.config = config;
        ensure(path.isAbsolute(config.workspaceRoot), 'ABSOLUTE_ROOT_REQUIRED', 'workspaceRoot必须为宿主配置的绝对路径。');
        this.root = path.resolve(config.workspaceRoot);
        this.directory = path.join(this.root, PRIVATE);
        this.stateFile = path.join(this.directory, 'state.json');
        this.checks = structuredClone(config.checks ?? []);
        ensure(new Set(this.checks.map(c => c.id)).size === this.checks.length, 'DUPLICATE_CHECK', '检查ID不能重复。');
        for (const c of this.checks) {
            cleanId(c.id);
            ensure(c.kind === 'manual' || (c.command?.length && c.command.every(v => typeof v === 'string' && v.length > 0)), 'INVALID_CHECK', 'command检查必须在宿主配置中提供固定argv。');
            ensure(!c.timeoutMs || (c.timeoutMs > 0 && c.timeoutMs <= 600000), 'INVALID_TIMEOUT', '检查超时须在1至600000毫秒之间。');
        }
    }
    async serial(fn) {
        const run = this.queue.then(async () => {
            await fs.mkdir(this.root, { recursive: true });
            const rootInfo = await fs.lstat(this.root);
            ensure(rootInfo.isDirectory() && !rootInfo.isSymbolicLink(), 'ROOT_UNSAFE', '工作区根目录必须为真实目录。');
            await fs.mkdir(this.directory, { recursive: true });
            const di = await fs.lstat(this.directory);
            ensure(di.isDirectory() && !di.isSymbolicLink(), 'STATE_PATH_UNSAFE', '内部状态目录不能是符号链接。');
            let lock;
            try {
                lock = await fs.open(path.join(this.directory, 'state.lock'), 'wx');
            }
            catch {
                throw new ProjectError('PROJECT_BUSY', '另一个宿主正在更新此项目。不要并行运行两个Harness实例修改同一工作区。');
            }
            try {
                await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: now() }));
                const stateInfo = await fs.lstat(this.stateFile).catch(e => { if (e.code !== 'ENOENT')
                    throw e; return null; });
                ensure(!stateInfo?.isSymbolicLink(), 'STATE_PATH_UNSAFE', '状态文件不能为符号链接。');
                let s;
                try {
                    s = JSON.parse(await fs.readFile(this.stateFile, 'utf8'));
                }
                catch (e) {
                    if (e.code !== 'ENOENT')
                        throw new ProjectError('STATE_CORRUPT', '项目状态无法解析；停止执行并由用户恢复状态备份。');
                    s = { schemaVersion: 1, revision: 0, workspaceRoot: this.root, tasks: {}, artifacts: {}, checks: {}, unknownOperations: [], activeCheck: null, completed: null };
                }
                ensure(s.schemaVersion === 1 && s.workspaceRoot === this.root && s.tasks && s.artifacts && s.checks && Array.isArray(s.unknownOperations), 'STATE_INVALID', '状态版本或工作区不匹配。');
                return await fn(s);
            }
            finally {
                await lock.close();
                await fs.rm(path.join(this.directory, 'state.lock'), { force: true });
            }
        });
        this.queue = run.catch(() => { });
        return run;
    }
    async save(s) { s.revision++; await atomic(this.stateFile, JSON.stringify(s, null, 2) + '\n'); }
    async safeFile(p, write = false) {
        const name = relative(p);
        const target = path.join(this.root, ...name.split('/'));
        const parts = name.split('/');
        let current = this.root;
        for (let i = 0; i < parts.length; i++) {
            current = path.join(current, parts[i]);
            try {
                const st = await fs.lstat(current);
                ensure(!st.isSymbolicLink(), 'SYMLINK_DENIED', '文件工具不跟随符号链接。');
                // Resolving existing components also catches Windows short-name aliases.
                relative(path.relative(this.root, await fs.realpath(current)).split(path.sep).join('/'));
            }
            catch (e) {
                if (e.code !== 'ENOENT')
                    throw e;
                if (!write)
                    throw e;
            }
        }
        return { name, target };
    }
    async fingerprint() {
        const files = {};
        let bytes = 0;
        const walk = async (directory, rel) => {
            for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
                if (excluded(entry.name))
                    continue;
                const r = rel ? rel + '/' + entry.name : entry.name;
                ensure(!entry.isSymbolicLink(), 'SYMLINK_DENIED', '源码版本范围内存在符号链接，需先由用户明确处理。');
                if (entry.isDirectory())
                    await walk(path.join(directory, entry.name), r);
                else if (entry.isFile()) {
                    const data = await fs.readFile(path.join(directory, entry.name));
                    bytes += data.length;
                    ensure(Object.keys(files).length < (this.config.maxFiles ?? 3000) && bytes <= 100 * 1024 * 1024, 'SOURCE_TOO_LARGE', '源码指纹范围超过限制，请缩小工作区。');
                    files[r] = hash(data);
                }
            }
        };
        await walk(this.root, '');
        return { version: 'sha256:' + hash(JSON.stringify(files)), files };
    }
    assertAttempt(t, attempt) { ensure(Number.isSafeInteger(attempt) && t.attempt === attempt, 'ATTEMPT_MISMATCH', '任务attempt已改变或未提供，请重新核对总控派单；拒绝旧尝试结果。'); }
    currentTask(s, actor, id, attempt) {
        ensure(id, 'TASK_REQUIRED', '此动作需要taskId。');
        const t = s.tasks[id];
        ensure(t, 'TASK_NOT_FOUND', '未找到任务。');
        this.assertAttempt(t, attempt);
        ensure(t.ownerSessionId === actor.sessionId && t.role === actor.role, 'TASK_OWNER_MISMATCH', '任务不属于当前角色和Session；先claim匹配任务。');
        ensure(t.status === 'running', 'TASK_NOT_RUNNING', '任务已提交、阻塞或接收；旧尝试不能继续写入。');
        return t;
    }
    requireSettled(s) {
        ensure(!s.activeCheck, 'CHECK_IN_FLIGHT', '检查仍在执行或上次执行未收尾。暂停写入和验收，先核对实际进程。');
        ensure(!s.unknownOperations.some(o => !o.resolvedAt), 'UNKNOWN_EFFECT', '存在未核实副作用。请用户核对后使用独立的操作员命令确认；Agent不能自行清除。');
    }
    async verifyArtifacts(s, ids) {
        for (const id of ids) {
            const a = s.artifacts[id];
            ensure(a, 'ARTIFACT_NOT_FOUND', '产物ID未登记。');
            ensure(new RegExp('^\\.miniapp-agent/artifacts/artifact_[a-f0-9]{32}\\.[a-z0-9]{1,8}$', 'i').test(a.path), 'ARTIFACT_PATH_UNSAFE', '产物登记路径不合法。');
            await this.privateFolder('artifacts');
            const st = await fs.lstat(path.join(this.root, a.path));
            ensure(st.isFile() && !st.isSymbolicLink(), 'ARTIFACT_PATH_UNSAFE', '产物必须为真实文件。');
            const data = await fs.readFile(path.join(this.root, a.path));
            ensure(hash(data) === a.sha256, 'ARTIFACT_CHANGED', '产物已改变，不能使用旧引用。');
        }
    }
    async privateFolder(name) {
        const folder = path.join(this.directory, name);
        await fs.mkdir(folder, { recursive: true });
        const st = await fs.lstat(folder);
        ensure(st.isDirectory() && !st.isSymbolicLink(), 'STATE_PATH_UNSAFE', '产物或日志目录不能为符号链接。');
        return folder;
    }
    async task(actor, args, signal) {
        return this.serial(async (s) => {
            abort(signal);
            if (args.action === 'status') {
                const version = (await this.fingerprint()).version;
                const required = this.checks.filter(c => c.required);
                let current = required.length > 0 && s.completed?.version === version && Object.values(s.tasks).every(t => t.status === 'accepted') && required.every(c => s.checks[c.id]?.status === 'pass' && s.checks[c.id]?.configHash === checkHash(c) && s.checks[c.id]?.version === version) && !s.activeCheck && !s.unknownOperations.some(o => !o.resolvedAt);
                if (current) {
                    try {
                        await this.verifyArtifacts(s, Object.values(s.tasks).flatMap(t => t.artifactIds));
                    }
                    catch {
                        current = false;
                    }
                }
                return { ...s, completed: current ? s.completed : null, previousCompletion: current ? null : s.completed, currentCodeVersion: version, configuredChecks: this.checks.map(({ id, kind, required }) => ({ id, kind, required })) };
            }
            if (args.action === 'create') {
                coordinator(actor);
                this.requireSettled(s);
                ensure(args.role && ROLES.includes(args.role) && args.role !== 'coordinator', 'INVALID_ROLE', '必须指定一个专业子角色。');
                ensure(args.goal?.trim(), 'GOAL_REQUIRED', '任务目标不能为空。');
                const id = cleanId(args.taskId ?? 'task_' + randomUUID().replaceAll('-', ''));
                ensure(!s.tasks[id], 'DUPLICATE_TASK', '任务ID已经存在。');
                s.tasks[id] = { id, role: args.role, goal: args.goal, status: 'pending', attempt: 1, ownerSessionId: null, createdAt: now(), baseVersion: null, baseFiles: {}, summary: '', artifactIds: [], submittedVersion: null, changedPaths: [], history: [] };
                s.completed = null;
                await this.save(s);
                return s.tasks[id];
            }
            const t = args.taskId ? s.tasks[args.taskId] : undefined;
            if (args.action === 'claim') {
                this.requireSettled(s);
                ensure(t, 'TASK_NOT_FOUND', '未找到任务。');
                this.assertAttempt(t, args.attempt);
                ensure(actor.role === t.role, 'ROLE_DENIED', '该任务要求其他角色预设。');
                ensure(t.status === 'pending' || (t.status === 'running' && t.ownerSessionId === actor.sessionId), 'TASK_ALREADY_CLAIMED', '任务已由其他Session领取或本轮已结束。');
                if (t.status === 'pending') {
                    ensure(!Object.values(s.tasks).some(q => q.status === 'running'), 'SERIAL_ONLY', '首版只允许一个子任务修改共享项目；请等当前任务提交。');
                    const fp = await this.fingerprint();
                    t.status = 'running';
                    t.ownerSessionId = actor.sessionId;
                    t.baseVersion = fp.version;
                    t.baseFiles = fp.files;
                    s.completed = null;
                    await this.save(s);
                }
                return { task: t, allowedWritePaths: actor.writePaths };
            }
            if (args.action === 'block') {
                ensure(t, 'TASK_NOT_FOUND', '未找到任务。');
                this.assertAttempt(t, args.attempt);
                ensure(t.status === 'running' || t.status === 'submitted', 'BLOCK_STATE_DENIED', '仅运行中或待接收的任务可以阻塞。');
                if (actor.role !== 'coordinator')
                    this.currentTask(s, actor, args.taskId, args.attempt);
                t.status = 'blocked';
                t.summary = args.summary ?? '需要总控或用户协调';
                s.completed = null;
                await this.save(s);
                return t;
            }
            if (args.action === 'retry') {
                coordinator(actor);
                this.requireSettled(s);
                ensure(t, 'TASK_NOT_FOUND', '未找到任务。');
                this.assertAttempt(t, args.attempt);
                ensure(t.status === 'blocked' || t.status === 'submitted', 'RETRY_STATE_DENIED', '仅blocked或未接收的submitted任务可重派；运行中任务先阻塞。');
                ensure(t.attempt < 5, 'RETRY_LIMIT', '单任务最多5次尝试，需由用户重新审查目标。');
                ensure(args.summary?.trim(), 'SUMMARY_REQUIRED', '重派须写明需要修复的问题。');
                (t.history ??= []).push({ attempt: t.attempt, status: t.status, ownerSessionId: t.ownerSessionId, summary: t.summary, artifactIds: t.artifactIds, submittedVersion: t.submittedVersion, endedAt: now() });
                t.attempt++;
                t.status = 'pending';
                t.ownerSessionId = null;
                t.baseVersion = null;
                t.baseFiles = {};
                t.summary = args.summary;
                t.artifactIds = [];
                t.submittedVersion = null;
                t.changedPaths = [];
                s.checks = {};
                s.completed = null;
                await this.save(s);
                return t;
            }
            if (args.action === 'submit') {
                this.requireSettled(s);
                const owned = this.currentTask(s, actor, args.taskId, args.attempt);
                ensure(args.summary?.trim(), 'SUMMARY_REQUIRED', '提交必须说明实际完成内容与未完成项。');
                const ids = args.artifactIds ?? [];
                await this.verifyArtifacts(s, ids);
                ensure(ids.every(id => s.artifacts[id].taskId === owned.id && s.artifacts[id].attempt === owned.attempt), 'ARTIFACT_TASK_MISMATCH', '只能提交当前任务当前attempt产生的产物，不能重用旧尝试引用。');
                ensure(ids.length > 0, 'ARTIFACT_REQUIRED', '至少提交一个实际登记产物。');
                const fp = await this.fingerprint();
                owned.status = 'submitted';
                owned.summary = args.summary;
                owned.artifactIds = [...new Set(ids)];
                owned.submittedVersion = fp.version;
                owned.changedPaths = [...new Set([...Object.keys(owned.baseFiles), ...Object.keys(fp.files)])].filter(p => owned.baseFiles[p] !== fp.files[p]);
                await this.save(s);
                return owned;
            }
            if (args.action === 'accept') {
                coordinator(actor);
                this.requireSettled(s);
                ensure(t?.status === 'submitted', 'NOT_SUBMITTED', '只能接收已经提交的任务。');
                this.assertAttempt(t, args.attempt);
                ensure(t.submittedVersion === (await this.fingerprint()).version, 'SUBMISSION_STALE', '提交后源码已改变；请核对差异并重派当前任务，不能接收旧版本提交。');
                await this.verifyArtifacts(s, t.artifactIds);
                t.status = 'accepted';
                await this.save(s);
                return { taskId: t.id, status: t.status, note: '接收产物不代表整个项目已验收。' };
            }
            if (args.action === 'complete') {
                coordinator(actor);
                this.requireSettled(s);
                const tasks = Object.values(s.tasks);
                ensure(tasks.length > 0 && tasks.every(t => t.status === 'accepted'), 'TASKS_INCOMPLETE', '所有已登记任务必须先提交并接收，阻塞或运行中的任务不能跳过。');
                const required = this.checks.filter(c => c.required);
                ensure(required.length > 0, 'NO_ACCEPTANCE_CHECKS', '宿主必须配置至少一项必要验收。');
                const version = (await this.fingerprint()).version;
                const rejected = required.filter(c => s.checks[c.id]?.version !== version || s.checks[c.id]?.status !== 'pass' || s.checks[c.id]?.configHash !== checkHash(c));
                ensure(rejected.length === 0, 'ACCEPTANCE_PENDING', '当前代码版本尚未通过必要检查：' + rejected.map(c => c.id).join(', '));
                await this.verifyArtifacts(s, tasks.flatMap(t => t.artifactIds));
                s.completed = { at: now(), version };
                await this.save(s);
                return { completed: true, version, note: '只代表已配置必要验收通过；发布仍须单独授权与验证。' };
            }
            throw new ProjectError('UNKNOWN_ACTION', '未知任务动作。');
        });
    }
    async files(actor, args, signal) {
        return this.serial(async (s) => {
            abort(signal);
            if (args.action === 'read' && args.artifactId) {
                await this.verifyArtifacts(s, [args.artifactId]);
                const a = s.artifacts[args.artifactId];
                return { artifact: a, content: await fs.readFile(path.join(this.root, a.path), 'utf8') };
            }
            if (args.action === 'list') {
                const p = args.path ? (await this.safeFile(args.path)).target : this.root;
                const entries = await fs.readdir(p, { withFileTypes: true });
                return { path: args.path ?? '.', entries: entries.filter(e => !excluded(e.name)).map(e => ({ name: e.name, kind: e.isSymbolicLink() ? 'symlink-denied' : e.isDirectory() ? 'directory' : 'file' })) };
            }
            if (args.action === 'read') {
                ensure(args.path, 'PATH_REQUIRED', '读取需要path或artifactId。');
                const p = await this.safeFile(args.path);
                const st = await fs.stat(p.target);
                ensure(st.size <= (this.config.maxFileBytes ?? 2 * 1024 * 1024), 'FILE_TOO_LARGE', '文件过大，需缩小项目材料范围。');
                const lines = (await fs.readFile(p.target, 'utf8')).split('\n');
                const offset = Math.max(0, args.offset ?? 0);
                const limit = Math.min(500, Math.max(1, args.limit ?? 200));
                return { path: p.name, offset, totalLines: lines.length, truncated: offset + limit < lines.length, content: lines.slice(offset, offset + limit).join('\n') };
            }
            const task = this.currentTask(s, actor, args.taskId, args.attempt);
            if (args.action === 'diff') {
                const fp = await this.fingerprint();
                return { baseVersion: task.baseVersion, currentVersion: fp.version, changedPaths: [...new Set([...Object.keys(task.baseFiles), ...Object.keys(fp.files)])].filter(p => task.baseFiles[p] !== fp.files[p]) };
            }
            this.requireSettled(s);
            if (args.action === 'artifact') {
                ensure(args.content?.trim() && Buffer.byteLength(args.content) <= 2 * 1024 * 1024, 'ARTIFACT_INVALID', '产物内容不能为空且不能超过2MiB。');
                const id = 'artifact_' + randomUUID().replaceAll('-', '');
                const ext = args.path && /^\.[a-z0-9]{1,8}$/i.test(path.extname(args.path)) ? path.extname(args.path) : '.txt';
                const uri = `${PRIVATE}/artifacts/${id}${ext}`;
                await this.privateFolder('artifacts');
                await atomic(path.join(this.root, uri), args.content);
                const a = { id, taskId: task.id, attempt: task.attempt, path: uri, sha256: hash(args.content), size: Buffer.byteLength(args.content), createdAt: now() };
                s.artifacts[id] = a;
                await this.save(s);
                return a;
            }
            if (args.action === 'write') {
                ensure(actor.role === 'frontend' || actor.role === 'backend' || actor.role === 'integration_delivery', 'SOURCE_READ_ONLY', '仅前后端可修改授权业务源码；交付角色仅修改授权交付文档。');
                ensure(args.path, 'PATH_REQUIRED', '写入需要path。');
                const p = await this.safeFile(args.path, true);
                if (actor.role === 'integration_delivery')
                    ensure(p.name === 'README.md' || (p.name.startsWith('docs/') && /\.(md|txt)$/i.test(p.name)), 'DELIVERY_DOCS_ONLY', '交付角色只能修改README.md及docs内的Markdown/文本交付说明。');
                ensure(actor.writePaths.some(rule => rule.endsWith('/') ? p.name.startsWith(rule) : p.name === rule), 'WRITE_SCOPE_DENIED', '文件不在该角色的宿主授权写入范围。');
                let original;
                try {
                    original = await fs.readFile(p.target, 'utf8');
                }
                catch (e) {
                    if (e.code !== 'ENOENT')
                        throw e;
                }
                let content;
                if (original !== undefined) {
                    ensure(args.oldText !== undefined && args.newText !== undefined && args.oldText.length > 0, 'EXACT_EDIT_REQUIRED', '已有文件必须提供唯一非空oldText和newText，不能整份盲目覆盖。');
                    ensure(original.split(args.oldText).length === 2, 'EDIT_NOT_UNIQUE', 'oldText没有唯一匹配，请重读文件。');
                    content = original.replace(args.oldText, args.newText);
                }
                else {
                    ensure(typeof args.content === 'string', 'CONTENT_REQUIRED', '创建文件需要content。');
                    content = args.content;
                }
                ensure(Buffer.byteLength(content) <= (this.config.maxFileBytes ?? 2 * 1024 * 1024), 'FILE_TOO_LARGE', '文件超过写入大小限制。');
                const before = (await this.fingerprint()).version;
                const operation = { id: 'write_' + randomUUID(), taskId: task.id, reason: '文件写入意图尚未结算：' + p.name, beforeVersion: before, afterVersion: null, createdAt: now() };
                s.unknownOperations.push(operation);
                await this.save(s);
                try {
                    abort(signal);
                    await atomic(p.target, content);
                    operation.afterVersion = (await this.fingerprint()).version;
                    operation.resolvedAt = now();
                    operation.resolution = '原子写入完成并核对当前版本';
                    s.completed = null;
                    await this.save(s);
                    return { path: p.name, sha256: hash(content), version: operation.afterVersion };
                }
                catch (e) {
                    await this.save(s);
                    throw e;
                }
            }
            throw new ProjectError('UNKNOWN_ACTION', '未知文件动作。');
        });
    }
    async check(actor, args, signal) {
        let version = '';
        let chosen = [];
        let runId = '';
        await this.serial(async (s) => {
            abort(signal);
            this.requireSettled(s);
            if (actor.role !== 'coordinator')
                this.currentTask(s, actor, args.taskId, args.attempt);
            const ids = args.checkIds ?? this.checks.map(c => c.id);
            ensure(ids.length > 0 && new Set(ids).size === ids.length && ids.every(id => this.checks.some(c => c.id === id)), 'UNKNOWN_CHECK', '只允许运行宿主配置的唯一检查ID。');
            chosen = ids.map(id => this.checks.find(c => c.id === id));
            version = (await this.fingerprint()).version;
            runId = 'check_' + randomUUID().replaceAll('-', '');
            s.activeCheck = { id: runId, taskId: args.taskId ?? null, startedAt: now(), hostPid: process.pid };
            s.completed = null;
            await this.save(s);
        });
        const records = [];
        let unknownReason = '';
        try {
            for (const config of chosen) {
                abort(signal);
                const startedAt = now();
                if (config.kind === 'manual') {
                    records.push({ id: config.id, runId, version, configHash: checkHash(config), status: 'manual_pending', startedAt, finishedAt: now(), exitCode: null, logPath: null, taskId: args.taskId ?? null, reason: '此项需要实际平台操作或人工检查；未执行，不计作通过。' });
                    continue;
                }
                const logPath = `${PRIVATE}/logs/${runId}_${config.id}.log`;
                await this.privateFolder('logs');
                const log = await fs.open(path.join(this.root, logPath), 'w');
                let child;
                let timedOut = false;
                let cancelled = false;
                let timer;
                const terminate = async () => {
                    if (!child?.pid || child.exitCode !== null)
                        return;
                    if (process.platform === 'win32')
                        await new Promise(resolve => { const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); killer.once('close', () => resolve()); killer.once('error', () => resolve()); });
                    else {
                        try {
                            process.kill(-child.pid, 'SIGKILL');
                        }
                        catch { }
                    }
                };
                const onAbort = () => { cancelled = true; void terminate(); };
                try {
                    const exitCode = await new Promise((resolve, reject) => {
                        child = spawn(config.command[0], config.command.slice(1), { cwd: this.root, shell: false, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', log.fd, log.fd] });
                        signal?.addEventListener('abort', onAbort, { once: true });
                        if (signal?.aborted)
                            onAbort();
                        timer = setTimeout(() => { timedOut = true; void terminate(); }, config.timeoutMs ?? 60000);
                        child.once('error', reject);
                        child.once('close', code => resolve(code));
                    });
                    records.push({ id: config.id, runId, version, configHash: checkHash(config), status: timedOut || cancelled ? 'unknown' : exitCode === 0 ? 'pass' : 'fail', startedAt, finishedAt: now(), exitCode, logPath, taskId: args.taskId ?? null, reason: cancelled ? '命令取消，已尝试停止可跟踪进程，外部副作用须核实。' : timedOut ? '命令超时，已尝试停止可跟踪进程，外部副作用须核实。' : '受信任前台命令实际退出，状态依据退出码；宿主须确保脚本等待全部子进程，不允许后台化。' });
                    if (timedOut || cancelled) {
                        unknownReason = '检查被取消或超时，不能推断外部副作用未发生。';
                        break;
                    }
                }
                catch (e) {
                    records.push({ id: config.id, runId, version, configHash: checkHash(config), status: 'fail', startedAt, finishedAt: now(), exitCode: null, logPath, taskId: args.taskId ?? null, reason: '启动或执行失败：' + String(e) });
                }
                finally {
                    if (timer)
                        clearTimeout(timer);
                    signal?.removeEventListener('abort', onAbort);
                    await terminate();
                    await log.close();
                }
            }
        }
        catch (e) {
            unknownReason = '检查中断：' + String(e);
        }
        return this.serial(async (s) => {
            ensure(s.activeCheck?.id === runId, 'CHECK_ID_MISMATCH', '检查所有权已改变，拒绝迟到结果。');
            const after = (await this.fingerprint()).version;
            if (actor.role !== 'coordinator') {
                const t = args.taskId ? s.tasks[args.taskId] : undefined;
                if (!t || t.status !== 'running' || t.attempt !== args.attempt || t.ownerSessionId !== actor.sessionId)
                    unknownReason = '检查结束时任务或attempt已改变，拒绝迟到结果。';
            }
            if (after !== version)
                unknownReason = '检查期间业务源码发生变化，本次证据不能用于验收。';
            for (const record of records)
                if (record.logPath) {
                    const log = await fs.open(path.join(this.root, record.logPath), 'r');
                    try {
                        const size = (await log.stat()).size;
                        const length = Math.min(size, 65536);
                        const buffer = Buffer.alloc(length);
                        await log.read(buffer, 0, length, size - length);
                        record.logTail = redact(buffer.toString('utf8'));
                        record.logTruncated = size > length;
                    }
                    finally {
                        await log.close();
                    }
                }
            if (unknownReason) {
                for (const record of records)
                    record.status = 'unknown';
                s.unknownOperations.push({ id: runId, taskId: args.taskId ?? null, reason: unknownReason, beforeVersion: version, afterVersion: after, createdAt: now() });
            }
            for (const record of records)
                s.checks[record.id] = record;
            s.activeCheck = null;
            await this.save(s);
            return { runId, versionBefore: version, versionAfter: after, records, complete: records.length === chosen.length, reason: unknownReason || null };
        });
    }
    async acknowledgeUnknown(operationId, expectedVersion, reason) {
        ensure(reason.trim().length >= 10, 'REASON_REQUIRED', '操作员须说明已核对的文件、进程或外部资源。');
        return this.serial(async (s) => {
            const version = (await this.fingerprint()).version;
            ensure(version === expectedVersion, 'VERSION_CHANGED', '当前源码版本与操作员确认版本不符。');
            if (s.activeCheck) {
                let alive = false;
                try {
                    process.kill(s.activeCheck.hostPid, 0);
                    alive = true;
                }
                catch { }
                ensure(!alive, 'HOST_STILL_ALIVE', '原检查宿主仍存活，不能强制清除其状态。');
                ensure(s.activeCheck.id === operationId, 'OPERATION_NOT_FOUND', '指定ID不是遗留检查。');
                s.unknownOperations.push({ id: operationId, taskId: s.activeCheck.taskId, reason: '操作员核对遗留检查', beforeVersion: version, afterVersion: version, createdAt: s.activeCheck.startedAt });
                s.activeCheck = null;
            }
            const op = s.unknownOperations.find(o => o.id === operationId && !o.resolvedAt);
            ensure(op, 'OPERATION_NOT_FOUND', '未找到待核实操作。');
            op.resolvedAt = now();
            op.resolution = '操作员核对：' + reason;
            s.completed = null;
            s.checks = {};
            await this.save(s);
            return { resolved: operationId, version, note: '已清除旧检查结果，必须重新执行全部必要验收。' };
        });
    }
}
//# sourceMappingURL=engine.js.map