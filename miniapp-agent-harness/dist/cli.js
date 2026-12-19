import { ProjectEngine, ProjectError } from './engine.js';
import * as fs from 'node:fs/promises';
import path from 'node:path';
const argv = process.argv.slice(2);
const action = argv.shift();
const option = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
try {
    const root = option('--workspace');
    if (!root || !path.isAbsolute(root))
        throw new Error('请提供 --workspace 绝对路径。');
    const engine = new ProjectEngine({ workspaceRoot: root, role: 'coordinator' });
    if (action === 'status')
        console.log(JSON.stringify(await engine.task({ role: 'coordinator', sessionId: 'operator-cli', writePaths: [] }, { action: 'status' }), null, 2));
    else if (action === 'acknowledge-unknown') {
        const id = option('--operation');
        const version = option('--version');
        const reason = option('--reason');
        if (!id || !version || !reason)
            throw new Error('需 --operation、--version、--reason。请先实际核对进程、文件及外部资源。');
        console.log(JSON.stringify(await engine.acknowledgeUnknown(id, version, reason), null, 2));
    }
    else if (action === 'recover-lock') {
        const file = path.join(root, '.miniapp-agent', 'state.lock');
        const info = await fs.lstat(file);
        if (!info.isFile() || info.isSymbolicLink())
            throw new Error('锁文件不安全，须人工恢复。');
        const lock = JSON.parse(await fs.readFile(file, 'utf8'));
        if (!Number.isSafeInteger(lock.pid) || lock.pid < 1)
            throw new Error('锁内容无效，须人工恢复。');
        let alive = false;
        try {
            process.kill(lock.pid, 0);
            alive = true;
        }
        catch (e) {
            if (e.code !== 'ESRCH')
                throw e;
        }
        if (alive)
            throw new Error('原宿主仍存活，不能恢复锁。');
        if ((option('--reason') ?? '').trim().length < 10)
            throw new Error('需 --reason 说明实际核验。');
        await fs.unlink(file);
        console.log(JSON.stringify({ recoveredLock: lock, note: '仅解除已停止宿主的锁；未核实副作用仍须另行确认。' }));
    }
    else
        throw new Error('用法：node dist/cli.js status|acknowledge-unknown|recover-lock --workspace 绝对路径 [选项]');
}
catch (e) {
    console.error(JSON.stringify({ error: e instanceof ProjectError ? e.code : 'OPERATOR_ERROR', message: e instanceof Error ? e.message : String(e) }));
    process.exitCode = 1;
}
//# sourceMappingURL=cli.js.map