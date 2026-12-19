# 小程序开发多智能体：DeepSeek Harness 教学实现

本项目把“小程序开发团队”实现为 DeepSeek Harness 的 **7 个 Agent 预设、运行提示词、5 个方法 Skill，以及一个项目协作插件**。总控按需要调用需求架构、UI、前端、后端、测试和交付角色，共用 Harness 的模型请求、Agent loop、工具调用和子会话机制。

这是一份供学生继续开发的教学底座。当前共享工作区采用串行任务，提供可检查的任务状态、真实文件修改与验收记录；微信开发者工具、生产登录、持久数据库及发布能力需要后续接入。

学生按自己的目标程序定制时，先看 [按目标程序定制智能体](docs/按目标程序定制智能体.md)，复制 [目标程序需求表](templates/目标程序需求表.md) 填写，再将 [定制开发任务书](docs/交给开发AI_定制目标程序智能体.md) 连同源码交给开发AI。每位学生可以做自己的目标程序，无须按七种角色把全班固定分组。

## 架构

```mermaid
flowchart TD
  U[用户：开发或完善小程序] --> L[miniapp-lead 总控]
  L --> T[创建任务卡：目标、角色、taskId、attempt]
  T --> D[六个固定的子Agent委派工具]
  D --> A[需求架构 / UI / 前端 / 后端 / 测试 / 交付]
  A --> H[共用 Harness Agent loop]
  H --> P[miniapp_task / miniapp_files / miniapp_check]
  H --> S[只读 skill 方法]
  P --> W[项目源码、产物、日志、检查和状态]
  W --> R[子任务 submit 与完成通知]
  R --> L
  L --> V[核读产物，accept 或 retry]
  V --> T
  V --> C[当前源码和检查定义均匹配的必要验收]
  C --> F[宿主核对 complete]
```

角色提示词决定模型怎样分析和工作；预设组合实际挂载的工具与 Skill；插件代码负责权限、任务迁移、文件操作和完成条件。修改提示词不会自动增加工具权限。七个预设表示七种职责，按任务启动，无须同时启动七个模型。

## 文件与学生分工

| 路径 | 用途 |
| --- | --- |
| `prompts/common.md`、七个角色 `.md` | 真正放入 Agent 请求的公共规则和角色方法 |
| `config/build-config.mjs` | 生成七个 Cordis 预设及固定委派、工具、Skill 配置 |
| `skills/` | 按需读取的需求、任务交接与验证方法 |
| `templates/` | 目标程序需求表、校园安全需求及检查/写入范围示例 |
| `src/contracts.ts` | 公共类型和应用状态约定 |
| `src/index.ts` | Harness 插件、工具 Schema 与执行 guard |
| `src/engine.ts` | 任务、文件、产物、版本、检查和完成门槛 |
| `src/cli.ts` | 人工核实未知副作用和恢复遗留锁的入口 |
| `tests/` | 插件与配置的真实测试 |
| `example-project/` | 微信预约页面及本地 HTTP 后端示例（底座自测用，不是校园安全目标程序） |

课堂分工、每个角色的开发文件、输入输出和联调步骤见 [学生分工开发与联调指南](docs/学生分工开发与联调指南.md)。精确工具参数见 [运行工具合同](docs/runtime-tool-contract.md)，配置加载方法见 [预设与提示词使用说明](docs/预设与提示词使用说明.md)。

## 安装和本地验证

版本基线：Node.js **24.9 及以上**，DeepSeek Harness 与 `@deepseek-ai/dsh-*` **0.2.2-rc.5**。依赖采用 `pnpm-lock.yaml` 锁定，安装前确认当前终端的 `node --version`。

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm test
node example-project/scripts/check-structure.mjs
node example-project/scripts/check-backend.mjs
```

这些检查不读取模型 API 密钥，也不会请求模型。结构检查核对页面文件和 JavaScript 语法；后端检查启动临时端口的真实 HTTP 服务，验证身份缺失、越权、不存在、取消、重新查询和重复取消。它们不能替代微信编译与界面验收。

本包默认使用 hoisted 依赖布局，便于不能创建符号链接的教学磁盘。不要将 `node_modules` 从别的系统直接复制作为安装方法。

## 接入 Harness 预设

先按 [预设与提示词使用说明](docs/预设与提示词使用说明.md) 在**独立教学 profile** 中安装本地包。包内 `dsh.bundle` 会加载 `config/miniapp.patch.yml`。本项目未改动电脑上已有的 Harness profile，也没有代填 API 密钥。

使用可移植模板时，在启动教学 profile 的同一终端显式指定项目和检查清单，例如：

```powershell
$env:MINIAPP_WORKSPACE_ROOT = "D:/course/miniapp-agent-harness/example-project"
$env:MINIAPP_CHECKS_FILE = "D:/course/miniapp-agent-harness/config/checks.example.json"
```

将路径换为解压后的实际位置。模板不依赖 Host 的启动目录，也不会把本机的 `J:` 路径写入你的项目。

安装 bundle 后，需要生成一份覆盖指定工程设置的配置时：

```powershell
node config/build-config.mjs --demo --overlay --out config/miniapp.local.patch.yml
node config/build-config.mjs --workspace D:/course/my-miniapp --checks D:/course/checks.json --scopes config/write-scopes.example.json --overlay --out D:/course/my-miniapp.patch.yml
```

修改 prompt 后重新生成。`--overlay` 按 ID 覆盖已有预设，加载方式见使用说明。省略它得到的完整配置会注册七个预设，适用于尚未加载 bundle 的环境；勿再次插入同一组预设。仅做本地文件插件联调时可传 `--plugin-file dist/index.js`，且须先构建。

创建会话时选 `miniapp-lead`。校园安全目标先用“记录页按类型筛选，默认全部，筛选后无结果有空状态且不修改底层记录；说明真实完成项和待验证项”这样的单一任务观察协作，再逐步加功能。

## 运行流程和完成条件

1. 总控创建任务，取得宿主生成的 `taskId` 和 `attempt`，通过固定工具派给对应子预设。
2. 子 Agent 领取任务，读取真实材料，在允许范围修改，登记产物并提交。
3. 总控等待完成通知，再读取项目状态和产物。`submit` 只表示提交，`accept` 才是总控接收。
4. 需要返修时，总控 `retry` 开启新 attempt；旧会话的迟到写入或提交会被拒绝。首版不同时运行两个子任务。
5. 检查绑定当前源码内容与检查配置。改代码或改验收命令后，旧通过记录失效。
6. 所有登记任务已接收、必要检查在当前版本全部通过，且没有执行中检查或未核实副作用，宿主才允许 `complete`。

示例包含必需的微信 UI 人工检查，当前返回 `manual_pending`，因此会阻止最终完成。当前版本未提供把人工项随意标记通过的模型工具；后续需实现有真实证据的验收适配器。不要直接编辑状态文件绕过验收。

产物、日志及状态保存在所选工程的 `.miniapp-agent/`。失败检查向模型返回有限长度日志尾部，完整日志供开发者在本机核对。新会话先读状态，再读有关产物；项目状态用于任务接续，角色各自的对话由 Harness 管理。

## 受控执行的范围

文件工具限制项目相对路径、角色授权目录和任务所有权；测试与总控不能直接改业务实现。固定检查 ID 映射到由开发负责人审阅的 argv，模型不能临时提交任意 shell 命令。

**检查只适用于可信的本地工程和有限的前台脚本。** 检查会执行工程代码并使用宿主环境，文件 guard 不是操作系统沙箱。检查脚本必须等待自己启动的全部子进程退出，禁止守护进程或分离后台任务；本教学实现不保证回收任意脱离父进程的后代。超时、取消或结果不确定会留下 `unknown`，需要人工核对进程、文件与外部资源，再恢复工作。

操作者可查看状态：

```powershell
node dist/cli.js status --workspace D:/course/my-miniapp
```

确实核实未知操作后，使用状态中的 operation ID 和**当前版本**确认，理由应说明具体核对结果：

```powershell
node dist/cli.js acknowledge-unknown --workspace D:/course/my-miniapp --operation operation_ID --version 当前版本 --reason "已检查对应进程、文件及外部资源，具体结果为……"
```

该操作只记录人工核实并清空旧验收，不会自动将项目判为完成。若异常退出留下锁，先确认原宿主确已停止，再使用 `recover-lock --workspace ... --reason "具体核查说明"`；进程仍存活时工具会拒绝恢复。

## 后续课程如何推进

先让“记录页按类型筛选”完成需求、UI、前后端、真实检查和返修；再接微信开发者工具验证。此后增加持久数据库、真实登录、测试隔离与发布工具。运行时真正并行写代码需要增加独立工作区、差异回收和冲突处理，不能只放开并发开关。

先前的“AI 分工开发对接文档包”是通用架构任务书。本包是 Harness 专用实现，工具参数以本包 Schema 和工具合同为准，不能把早先的 Python 接口名称直接当作 Harness 原生 API。

## 官方依据

- [Agent 预设](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/preset/agent-preset)
- [Persona](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/preset/persona)
- [子 Agent 工具](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/subagent/tool-subagent)

链接中的 master 会变化；升级时应以实际安装版本重新核对配置、工具和测试。
