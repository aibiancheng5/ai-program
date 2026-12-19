# 底座验证证据

> 底座：`miniapp-agent-harness` 0.1.1（校园安全定制）
> 日期：2026-12-19；Node 24.21.0；pnpm 11.28.5；DeepSeek Harness 0.2.2-rc.5

## 实际运行

- `final-build-and-test-cmd.log`：在底座目录执行 `pnpm run build` 后执行 `pnpm test`；23 项测试全部通过，脚本最后一行报告 `__EXIT__0`。
- `final-pnpm-build.log` / `final-pnpm-test.log`：同一次构建/测试的原始输出（构建脚本为 `tsc -p tsconfig.json`，测试脚本为 `node --test tests/*.test.mjs`）。
- `after-domain-replacement-tests.log`：完成校园安全领域替换后单独运行的 `node --test tests/config.test.mjs tests/engine.test.mjs tests/plugin.test.mjs`，23 项通过。
- 另实际运行了 `node example-project/scripts/check-structure.mjs` 和 `node example-project/scripts/check-backend.mjs`，退出码均为 0；它是底座自测样例，不是校园安全目标证据。

## 说明与限制

- 当前 `node_modules` 来自课程教学包；pnpm 的自动依赖核对提示“安装失败、可能不同步”，但构建和测试脚本实际执行并以 0 退出。干净环境应先按 `README.md` 执行 `pnpm install --frozen-lockfile`。
- 测试通过只覆盖底座自身；校园安全目标的检查与运行时任务证据在 `campus-safety-miniapp/evidence/d-e-f/`。
- 目标程序 `wechat-ui` 仍是 `manual_pending`；没有微信开发者工具，未伪造人工界面结果。
