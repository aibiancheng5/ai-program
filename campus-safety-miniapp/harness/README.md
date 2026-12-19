# 校园安全目标的智能体接入说明（F 使用）

> 这个目录在**目标程序** `campus-safety-miniapp` 里，不是智能体底座目录。
> 课程提供的 `miniapp-agent-harness` 原先带有“实验室设备借用”的定制内容。**2026-12-19 更新：F 已在独立教学 profile 中完成校园安全领域替换、专用配置生成、底座/目标程序测试，以及正常任务和失败任务的运行验证。** 下面保留操作步骤作为复现和审查指南，不要再用设备借用版直接派任务。
> 详细流程和成员分工见 [团队交接与开发测试流程](../docs/团队交接与开发测试流程.md)，本轮证据见 `evidence/d-e-f/`。

## 0. 这个目录里有什么

| 文件 | 用途 |
|---|---|
| `需求表.md` | 目标程序需求草案，B 审核后作为 `--brief` 和验收依据 |
| `checks.json` | 目标程序的固定检查白名单：4 个命令检查 + 1 个必填人工 `wechat-ui` |
| `write-scopes.json` | 运行时角色可写的目标程序相对路径 |
| `role-constraints.md` | 替换底座七个角色 prompt 中“A 项目约束”的建议 |
| `skills-draft/miniapp-campus-safety/SKILL.md` | 校园安全领域 Skill 草稿，尚未安装 |
| `示例任务_记录筛选.md` | 第一轮建议任务，交给总控 |

## 1. 环境与目录

建议放在纯英文路径，减少命令行/路径兼容问题：

```text
C:\course\miniapp-agent-harness
C:\course\campus-safety-miniapp
C:\course\harness-course-home
```

需要：

- Node.js 24.9 或以上；
- pnpm；
- DeepSeek Harness 0.2.2-rc.5 对应的 `dsh` CLI；
- 微信开发者工具（人工验证小程序用）。

在同一个终端里先检查：

```powershell
node --version
pnpm --version
dsh --version
```

如果命令不存在，先按课程资料安装并重开终端，不要让检查配置里的 `node` 找不到。底座的 Node 依赖必须在对应操作系统上重新安装，不要把其他系统的 `node_modules` 复制过来。

> 模型凭据按 Harness 的正式方式配置在独立教学 profile 中；本包不代填密钥，不要把 Key 写进目标项目或报告。

## 2. 备份与分支

1. 提交或备份当前可运行的目标程序；
2. 给底座建独立分支（例如 `campus-safety`），不要在唯一的可运行版本上直接试；
3. 全组以 F 改造并验证过的底座为准做目标程序验收；
4. 运行时共享工作区仍然串行，学生开发可并行用 Git 分支。

## 3. F 改造底座

先在底座目录搜索旧领域残留：

```powershell
rg "实验室设备借用|设备借用|miniapp-equipment|equipment-" .
```

然后按 [role-constraints.md](role-constraints.md) 更新以下内容：

1. **七个角色 prompt 的“A 项目约束”**：总控、需求架构、UI、前端、后端、独立测试、集成交付。
2. **领域 Skill**：
   - 按课程参考，建议将 `skills/miniapp-equipment/` 替换为 `skills-draft/miniapp-campus-safety/` 的内容，Skill 名称改为 `miniapp-campus-safety`；
   - 同步修改 `skills/miniapp-project/SKILL.md` 中的加载指引；
   - 同步修改 `src/index.ts` 的允许名单；
   - 同步修改 `tests/plugin.test.mjs` 中的 Skill 目录/允许名单断言；
   - 同步修改 `docs/runtime-tool-contract.md`、底座 `README.md` 等提到 `miniapp-equipment` 的文档；
   - 如果不新增第五个 Skill，也必须把设备领域 Skill 删除或停用，并更新所有测试/文档，不能留下会误导的入口。
3. **公共规则不变**：保留任务交接、真实性、权限、人工待验、完成条件等公共规则，不要为了改名删掉必要断言。
4. **检查与示例**：目标检查使用本目录的 `checks.json`；设备借用示例的检查结果不能当校园安全的证据。是否清理底座的 `config/checks.example.json`、`example-project/` 由 F 在不破坏测试的前提下处理。
5. **构建与测试**：在底座目录运行：

```powershell
pnpm run build
pnpm test
```

`pnpm test` 在没有修改前应通过，修改后如有失败，先区分“预期的 Skill 名称同步”和“改坏共享逻辑”。**不得删除必要测试或检查项来换通过。**

## 4. 生成校园安全目标配置

在底座目录执行（把路径换成实际路径）：

```powershell
node config/build-config.mjs `
  --workspace "C:\course\campus-safety-miniapp" `
  --brief "C:\course\campus-safety-miniapp\harness\需求表.md" `
  --checks "C:\course\campus-safety-miniapp\harness\checks.json" `
  --scopes "C:\course\campus-safety-miniapp\harness\write-scopes.json" `
  --overlay `
  --out "C:\course\campus-safety-miniapp\harness\campus-safety.patch.yml"
```

要点：

- `--workspace` 是目标程序根目录（含 `miniprogram/`、`file-app/`、`tests/` 的文件夹）。
- `--brief` 只把需求文字注入七个角色，**不会**替换 prompt 里旧领域约束，也不会授予工具；第 3 步必须完成。
- 已安装底座 bundle 时用 `--overlay`，避免重复插入七个预设。
- 如果不使用 `--brief` 参数的旧版本生成器，请以底座 README 为准；不要手工伪造端口、路径或工具合同。

## 5. 在独立 profile 启动

按课程资料 `docs/预设与提示词使用说明.md` 建立独立教学 profile（只做一次）：

```powershell
$env:DSH_HOME = "C:\course\harness-course-home"
dsh --profile miniapp-course --from-default-profile web --dump-config
dsh plugin --profile miniapp-course add "C:\course\miniapp-agent-harness"
dsh --profile miniapp-course --dump-config
```

然后使用本次生成的 overlay 启动：

```powershell
dsh --profile miniapp-course --patch "C:\course\campus-safety-miniapp\harness\campus-safety.patch.yml" --port 8086
```

注意：

- 不要再对已有的 `miniapp-course` 重复执行 `--from-default-profile`；它会替换同名 profile。
- 不要复用个人 Harness profile 和旧的 `.miniapp-agent` 状态。
- 模型凭据在该独立 profile 中按 Harness 方式配置。
- 端口被占用时换一个端口；以实际终端输出地址为准。
- 打开 Web 后，在新会话选择 `miniapp-lead`（总控）。

## 6. 第一条任务与失败任务

1. 把 [示例任务_记录筛选.md](示例任务_记录筛选.md) 交给总控，要求它按角色派工并说明真实完成项和待验证项；
2. 总控应留下真实任务卡、产物、检查记录；只有宿主计算出的完成条件满足才叫完成；
3. 再做一条**失败任务**：例如让前端角色改 `miniprogram/services/`，或让测试角色改业务源码/删检查项；应被写入范围或检查规则真实拒绝，并记录证据；
4. 角色提示词或 Skill 名称改动后，正常任务和失败任务都要重跑并记录；
5. 不要手改 `.miniapp-agent/state.json`，不要为了让 `complete` 通过而删除 `wechat-ui` 或替换检查命令。

## 7. 检查与人工项

- 目标程序自动检查：`campus-structure`、`campus-services`、`campus-pages`、`campus-file-app`。它们的命令都是 `node tests/*.test.cjs`，由 `checks.json` 固定。
- `wechat-ui` 是必需的**人工**检查项。没有真实微信界面驱动时保留 `manual_pending`；人工操作微信界面和文件版后，把步骤、结果、截图/日志写到交付记录里，不要直接改状态文件。
- 运行目标检查本身也可以手动复跑：

```powershell
cd "C:\course\campus-safety-miniapp"
node tests/run-tests.cjs
```

- 底座自身检查在底座目录执行：`pnpm run build && pnpm test`。目标程序的 `node tests/run-tests.cjs` 不能代替底座测试，反之亦然。
- **运行时 tester 预设是只读的**：`verification` 的 writePaths 为空，不能改 `tests/`。测试脚本由学生 E 在开发分支维护；不要把 `tests/` 加入 `write-scopes.json` 来绕过这个边界。F 本轮只保留该边界，没有放宽它。

## 8. 常见坑

- **还带着设备借用内容**：`rg "miniapp-equipment|实验室设备借用" .` 结果不为空时，不要宣布底座已改好。
- **只加了新 Skill 文件**：没有改允许名单、测试和工具合同，运行时加载不到或测试失败，不算接入。
- **`node` 不在 PATH**：检查命令会失败；先在启动终端的同一个环境中配置 Node。
- **macOS 上 `pnpm test` 报 `PATH_ESCAPE`**：课程参考里记录过 `src/engine.ts` 的 `safeFile` 对 `/var`→`/private/var` 符号链接的误判修复；macOS 同学可在独立分支按参考文档核对，不要直接删除路径防逃逸检查。
- **把设备借用的旧任务/检查结果交上去**：这是旧项目证据，不是校园安全目标证据。
- **没有真实后端却声称有**：当前目标是本机存储 + 可选云函数；需要服务端时单独立项。
- **人工界面通过造假**：`wechat-ui` 不能在无驱动时标记 pass；截图必须是当前版本的。

## 9. 交付前确认

- [ ] F 已完成校园安全领域替换，`rg` 旧引用清理完毕；
- [ ] 底座 `pnpm run build && pnpm test` 通过；
- [ ] 目标程序 `node tests/run-tests.cjs` 通过；
- [ ] 专用配置能加载，7 个预设可见，`miniapp-lead` 可用；
- [ ] 正常任务和失败任务均有证据；
- [ ] `wechat-ui` 人工待验状态保留，并附人工检查记录；
- [ ] README、交付说明、报告和 PPT 对当前限制一致；
- [ ] 没有把 Key 或个人信息写进仓库。
