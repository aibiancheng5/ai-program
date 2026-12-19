# 校园安全随手拍（微信小程序 + 文件版 App）

> 六人团队 · AI 氛围编程课程项目
>
> **最终交付不只是这个小程序**：还包括基于课程 `miniapp-agent-harness` 定制的智能体工程、任务/检查证据和答辩材料。F 已按交接文档完成底座的校园安全领域替换，并留存构建、测试、配置生成和正常/失败任务证据。

这是一个校园安全隐患上报工具：学生发现隐患后，拍照、选类型、填地点并提交；在记录页查看上报历史；在知识页查看日常安全提醒；还可以用 AI 安全小助手获取初步风险判断。

项目现在有两个可运行入口：

1. **微信小程序（主目标程序）**：`miniprogram/`。
2. **文件版 App（免安装演示入口）**：`file-app/index.html`，双击用浏览器打开。

默认以**本地演示模式**为主：不需要注册后端、不需要配置 API Key 就能走通核心流程；DeepSeek 云函数是可选的增强功能。

![文件版首页预览](docs/file-app-home.png)

## 先打开文件版 App

1. 进入 `file-app/`，双击 `index.html`（右键选择 Edge / Chrome 也可以）。
2. 首次打开会看到 3 条示例数据。
3. 在首页点“立即上报”，体验完整的上报流程。
4. 数据保存在当前浏览器中；换浏览器或清除站点数据不会同步。

文件版是免安装演示入口，不是已经上架的独立 App。详细说明见 [file-app/README.md](file-app/README.md)。

## 打开微信小程序

1. 安装并打开**微信开发者工具**。
2. 选择“导入项目”，目录选择 **`campus-safety-miniapp` 根目录**，不要选里面的 `miniprogram` 子目录。
3. AppID 可以先使用 `project.config.json` 里默认的 `touristappid` 或“测试号”；手机真机预览/体验版需要换成真实小程序 AppID。
4. 点击“编译”。

首次启动会自动写入 3 条示例记录。清缓存路径：“清缓存 → 清除数据缓存”。如果不想要示例数据，把 `miniprogram/config.js` 的 `seedDemoData` 改为 `false` 后清缓存重开。

> 如果开发者工具提示基础库版本不可用，在右上角“详情 → 本地设置”中选择一个已有的 3.x 版本即可。云开发只能使用真实小程序 AppID。

## 自动化检查

需要 Node.js 24.9 或以上。在项目根目录执行：

```powershell
node tests/run-tests.cjs
```

四个测试脚本当前共 10 条用例：结构检查 3 条、服务检查 3 条、页面模拟 3 条、文件版静态检查 1 条；以实际重新运行的结果为准。

- 项目结构与入口、JSON、WXML 事件处理函数、相对 require；
- 上报服务（含记录筛选服务测试）与本地规则 AI；
- 上报页、记录页按类型筛选与 AI 小助手的页面模拟；
- 文件版 App 单文件入口、关键节点与内联脚本语法。

以上四项命令检查在本地实际运行时退出码均为 0；`wechat-ui` 为人工检查项，未实际操作，状态为 `manual_pending`，不计作通过。检查只覆盖结构、服务逻辑、页面模拟和文件版静态内容；**微信界面人工操作没有被自动检查替代**。

## 页面与使用路径

| 页面 | 路由 | 现在能做什么 |
|---|---|---|
| 首页 | `pages/home/index` | 查看统计、最近两条记录、每日安全知识，进入上报页和 AI 小助手 |
| 隐患上报 | `pages/report/index` | 添加照片（选填）、选择类型、填写位置、填写描述、提交 |
| 我的上报 | `pages/records/index` | 查看全部记录、状态、时间，点击照片放大预览；按类型筛选（全部 / 用电安全 / 消防安全 / 设施设备 / 环境卫生 / 其他，默认“全部”，顶部统计始终为全部记录，无结果时显示类型空态） |
| 安全知识 | `pages/knowledge/index` | 查看 8 条校园安全知识，点击紧急电话拨打 |
| AI 安全小助手 | `pages/assistant/index` | 输入描述，获取风险等级和建议；可带入上报页 |

**演示主线**：首页 → 上报“宿舍楼插排发热” → 记录页看到新记录 → AI 小助手输入“电线发热冒烟” → 查看高风险提示 → 用描述去上报 → 打开安全知识页。

## 接入 DeepSeek（可选）

默认 `miniprogram/config.js` 中 `useCloudAi` 为 `false`，AI 使用本地关键词规则，离线也能演示。如需接入 DeepSeek：

1. 把 `project.config.json` 的 `appid` 换成真实小程序 AppID，并开通云开发环境；
2. 把环境 ID 填到 `miniprogram/config.js` 的 `cloudEnv`；
3. 在开发者工具中右键 `cloudfunctions/aiTip` →“上传并部署：云端安装依赖”；
4. 在云开发控制台给 `aiTip` 配置环境变量 `DEEPSEEK_API_KEY`（可选：`DEEPSEEK_MODEL`、`DEEPSEEK_API_URL`）；
5. 把 `useCloudAi` 改为 `true` 后重新编译。

调用失败、超时或没有 Key 时，微信端会自动退回本地规则。**文件版只有本地规则，不调用 DeepSeek。**

## 项目结构

```text
campus-safety-miniapp/
├─ project.config.json          # 微信开发者工具项目配置
├─ README.md                    # 本文件
├─ package.json                 # 目标程序测试脚本
├─ docs/
│  ├─ 软件大纲.md               # 目标程序的软件设计（3.4 节含记录页筛选规则）
│  ├─ 团队交接与开发测试流程.md  # 给 A–F 的交接、开发、测试、答辩流程
│  ├─ 验收记录模板.md           # 自动检查、人工 UI、正常/失败任务证据模板
│  └─ 记录筛选交付说明.md       # 记录页筛选本轮范围、检查证据、阻塞与人工步骤
├─ file-app/
│  ├─ index.html                # 文件版 App（单文件入口）
│  └─ README.md
├─ harness/                     # 智能体接入起始材料（F 接管）
│  ├─ README.md                 # 底座改造与生成配置步骤
│  ├─ 需求表.md                 # 目标程序需求草案
│  ├─ checks.json               # 固定检查清单
│  ├─ write-scopes.json         # 运行时角色写入范围
│  ├─ role-constraints.md       # 七个角色 A 项目约束替换建议
│  ├─ 示例任务_记录筛选.md
│  └─ skills-draft/miniapp-campus-safety/SKILL.md
├─ tests/
│  ├─ run-tests.cjs
│  ├─ structure.test.cjs
│  ├─ services.test.cjs
│  ├─ pages.test.cjs
│  └─ file-app.test.cjs
├─ miniprogram/                 # 微信小程序代码根目录
│  ├─ app.js / app.json / app.wxss
│  ├─ config.js
│  ├─ sitemap.json
│  ├─ assets/tab/
│  ├─ data/knowledge.js
│  ├─ services/report-service.js
│  ├─ services/ai-service.js
│  ├─ utils/constants.js / format.js
│  └─ pages/home / report / records / knowledge / assistant
└─ cloudfunctions/
   └─ aiTip/                    # 可选 DeepSeek 云函数
```

## 六人分工（按课程底座的角色）

> 之前按“汇报 / PPT / 页面组 / 数据组”的分法只能算附加职责。最终课程验收按 A–F 的智能体工程角色和证据来检查。  
> 如果原本已经有人负责汇报和 PPT，建议：**汇报人 → A，PPT 制作 → B**，其余四人 → C/D/E/F。

| 成员 | 角色 | 负责内容 |
|---|---|---|
| A | 总控 + 项目组长 | 拆任务、验收/返修、进度和接口评审；负责汇报 |
| B | 需求架构 | 需求表、接口约定、验收条件；负责 PPT |
| C | UI + 前端 | 页面、交互、样式、`file-app/`；前端代码 |
| D | 后端/数据 | 数据服务、本机存储、可选云函数；接口业务规则 |
| E | 独立测试 | 运行检查、补充测试、记录正常/人工证据，不改被测实现 |
| F | 集成交付 + 底座维护 | 改 `src/`、检查白名单、状态语义、最终配置和文档；审查 PR |

边界：总控/测试的业务源码只读；`src/`、检查白名单和状态语义只有 F 能改；运行时共享工作区一次只能有一个 running 任务。学生开发可在各自 Git 分支并行，PR 由 F 审查。

## 协作红线

- 不要让两个 AI 会话同时写同一个运行时工作区；需要并行时在 Git 分支上做人类开发。
- E 不能为了让检查通过去改 D 的实现或删必要检查项；E 也不改业务源码。
- 不直接编辑 `.miniapp-agent/state.json`；微信界面没有自动驱动就保留 `manual_pending`。
- 合并前运行：
  - 目标程序：`node tests/run-tests.cjs`
  - 智能体底座：`pnpm run build && pnpm test`（在底座目录）
- 角色/Skill 改动后，至少跑一条正常任务和一条失败任务并记录证据。
- API Key 只放云函数环境变量或独立 profile；不写进仓库。

## 当前限制

- 目标程序没有真实 HTTP 后端、登录和审核后台；数据按设备/浏览器隔离，不是按用户隔离。
- 微信端数据保存在本机；文件版数据在浏览器 localStorage；换设备不同步。
- 微信端照片压缩/保存在本机，文件版照片压缩后存在浏览器存储中，受容量限制。
- AI 默认本地规则，DeepSeek 只是可选云函数，需自行部署；文件版没有云 AI。
- 新提交记录状态固定为“已上报”，没有状态修改入口；示例数据中的“处理中/已处理”仅用于展示。
- 微信界面验证和文件版人工走查目前没有自动驱动，属于人工待验内容。
- 本轮“我的上报”按类型筛选只改了微信小程序记录页（`miniprogram/pages/records/`）；文件版 `file-app/index.html` 尚未同步该筛选功能，两边当前不一致。
- 记录页筛选已由学生 E 在 `tests/pages.test.cjs` 补充页面级模拟测试；运行时 tester 预设保持只读，不能修改 `tests/`，也不应通过放宽 `harness/write-scopes.json` 让它写测试。`wechat-ui` 人工检查仍待执行，保持 `manual_pending`。
- 课程底座已完成校园安全领域替换；微信界面人工验收、文件版筛选同步、真实 HTTP 后端/云同步等仍是未完成项，不能写成已实现。

## 继续开发请先读

- [团队交接与开发测试流程](docs/团队交接与开发测试流程.md)：A–F 分工、环境、开发/测试流程、底座改造、答辩材料清单。
- [验收记录模板](docs/验收记录模板.md)：照表填写自动检查、人工 UI 检查、正常/失败任务证据。
- [harness/README.md](harness/README.md)：F 改造底座和生成目标配置的操作步骤。
- [file-app/README.md](file-app/README.md)：文件版 App 的使用与限制。
- [软件大纲.md](docs/软件大纲.md)：目标程序的功能、数据、架构和验收设计。
- [记录筛选交付说明](docs/记录筛选交付说明.md)：本轮记录页按类型筛选的范围、检查证据、运行时角色边界与微信人工步骤。
