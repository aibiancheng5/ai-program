# D/E/F 交付证据索引

> 目标程序：`campus-safety-miniapp`（基线 commit `7e0c987525ce2dd13415c6104bf08ac54cd72149`）
> 底座：`miniapp-agent-harness` 0.1.1 校园安全定制
> 记录日期：2026-12-19

## D：数据与服务

- `miniprogram/utils/constants.js`：新增 `HAZARD_FILTERS`（`all` + 五类隐患，顺序固定）。
- `miniprogram/services/report-service.js`：新增 `filterReports(reports, type)`、`getReportsByType(type)`；筛选只读、不修改入参、不写存储；`getStats()` 继续基于全部记录。
- 当前仍**没有 HTTP 后端、登录和真实权限**；筛选是本地服务函数约定，不是 `/api/...`。
- 代码证据：`miniprogram/services/report-service.js`、`miniprogram/utils/constants.js`；接口说明见 `docs/记录筛选交付说明.md`。

## E：独立测试与证据

- `tests/services.test.cjs`：新增正常筛选、无结果、返回全部、存储不变、统计仍为全量。
- `tests/pages.test.cjs`：新增记录页默认全部、按类型筛选、无结果、零记录空态、返回全部和重新进入重置。
- `evidence/d-e-f/baseline-7e0c987-target-tests.log`：修改前基线（8 条用例通过）。
- `evidence/d-e-f/after-D-E-target-tests.log`：D/E 服务测试后的结果（9 条）。
- `evidence/d-e-f/after-E-page-tests-target-tests.log`：补充页面测试后的结果（10 条，四个脚本全部通过）。
- 人工清单与微信待验步骤见 `docs/记录筛选交付说明.md` 第 7 节；`wechat-ui` 仍为 `manual_pending`，没有伪造通过。
- 运行时 tester 预设只读，不修改 `tests/`；页面测试由学生 E 在开发分支维护。

## F：底座与集成

- 底座 `prompts/` 七个角色补充校园安全 A 项目约束；新增 `skills/miniapp-campus-safety/` 并同步 `src/index.ts`、Skill 契约、测试、README 与文档。
- 替换设备借用模板为 `templates/校园安全_*`；更新 `config/miniapp.patch.yml`、`SOURCE_MANIFEST.json` 和文档；清理旧领域引用。
- 底座构建/测试：`evidence/` 下的 `pnpm-build.log`、`pnpm-test.log`、`after-domain-replacement-tests.log`；`pnpm run build` / `pnpm test` 实际退出码 0（23 项测试通过）。
- 专用配置：`harness/campus-safety.patch.yml`；在独立教学 profile `miniapp-course` 中加载，`--dump-config` 可见七个预设，默认 `miniapp-lead`；dump 证据见 `evidence/d-e-f/profile-dump-config.yml`。
- 运行时正常任务证据：`evidence/d-e-f/runtime-normal/miniapp-agent/`；任务均被 accept，四个命令检查通过，`wechat-ui` 为 `manual_pending`，`complete` 被拒绝。
- 运行时失败任务证据：`evidence/d-e-f/runtime-failure/miniapp-agent/`；前端越权写 `services/` 被真实拒绝，无文件副作用。
- 运行环境：Node 24.21.0、pnpm 11.28.5、Harness 0.2.2-rc.5；微信开发者工具未安装，因此未做微信界面人工验收。

## 复现命令

```powershell
# 目标程序（项目根目录）
node tests/run-tests.cjs

# 底座（miniapp-agent-harness 目录）
pnpm run build
pnpm test

# 生成校园安全专用 overlay（底座目录，路径按本机替换）
node config/build-config.mjs --workspace "<campus-safety-miniapp 绝对路径>" --brief "<...>\harness\需求表.md" --checks "<...>\harness\checks.json" --scopes "<...>\harness\write-scopes.json" --overlay --out "<...>\harness\campus-safety.patch.yml"
```
