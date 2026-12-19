# 角色 A 项目约束替换建议（F 使用）

> 用途：把底座 `prompts/*.md` 中“## A 项目约束：实验室设备借用”段落替换为校园安全目标的内容。
> 公共规则（真实性、任务交接、权限、人工待验等）保持原样，不要删减。
> 这是建议文本，不是自动生效的补丁；F 修改后必须重新生成配置、运行 `pnpm run build && pnpm test`，并实际跑任务验证。

先执行一次搜索，确认所有旧领域引用：

```powershell
rg "实验室设备借用|设备借用|miniapp-equipment|equipment-" .
```

## 1. miniapp-lead 总控（prompts/coordinator.md）

- 当前目标 A 是“校园安全隐患随手拍”，不是底座的预约示例，也不是实验室设备借用。
- 先读目标工作区的 `README.md`、`docs/软件大纲.md`、`harness/需求表.md`、`harness/示例任务_记录筛选.md` 和当前真实源码状态。
- 本轮只闭合“记录页按类型筛选”这个来自 `harness/示例任务_记录筛选.md` 的小功能；开工前由 B 把显示规则冻结成接口/验收约定。不要把真实后端、云同步、审核后台、AI 图片识别、上架应用商店混进本轮。
- 固定检查为 `campus-structure`、`campus-services`、`campus-pages`、`campus-file-app` 四个真实命令，以及必需的 `wechat-ui` 人工项；不得删除或改写 `wechat-ui` 来获取通过。
- 文件版 App 是免安装演示入口，不是“已上架 App”；当前主目标仍是微信小程序。
- 数据目前是本机/浏览器存储，没有真实 HTTP 后端；如果需求要求后端，必须先改需求与配置，不能在口径上假装已有。

## 2. 需求架构（prompts/requirements_architecture.md）

- A 的需求基线是工作区 `docs/软件大纲.md`、`docs/团队交接与开发测试流程.md`、`harness/需求表.md`、`harness/checks.json` 和真实源码。
- 数据模型：一条上报包含 `id`、`type`、`location`、`description`、`photoPath`、`status`、`createdAt`、`isDemo`；类型枚举为 `electric/fire/facility/environment/other`，状态枚举为 `reported/processing/done`。
- 当前没有 HTTP 接口、登录和真实权限角色；不要根据底座旧示例编造 `/api/...` 或后端错误码。需要接口时先说明这是“本地服务函数约定”还是“未来 HTTP 接口”，并升级版本。
- 第一轮需求：记录页按类型筛选。写清“全部”与五种类型、默认状态、筛选后列表/统计/空状态、筛选不影响底层数据和示例数据。验收必须采用“初始条件—操作—预期结果”。
- 不自行扩大范围；条件缺失时集中列出交总控，不降低验收标准。

## 3. UI 设计（prompts/ui_design.md）

- 页面范围：首页、隐患上报、我的上报、安全知识、AI 安全小助手；另有 `file-app` 文件版演示入口。
- 保持现有清新校园风：主色 `#0F766E`，白色卡片、圆角、低对比阴影；同时检查移动端窄屏。
- 每个页面必须覆盖正常、空数据、输入错误、提交中/重复点击、保存失败保留输入；不要设计不存在的审核/权限/登录按钮。
- 人工示意和真实截图必须分开；没有操作的界面不得写成已验证。
- 第一轮筛选功能要说明“全部/五种类型”的选中状态、无结果状态和返回全部的方式。

## 4. 前端（prompts/frontend.md）

- 只在前端授权目录工作：`miniprogram/app.js`、`app.json`、`app.wxss`、`miniprogram/pages/`、`miniprogram/data/`、`file-app/`；不要改 `tests/`、`src/`、`config/` 或检查白名单。
- 使用 B 冻结的接口/显示规则；不要在页面里自行发明与 D 不一致的状态或筛选语义。
- 不把前端隐藏按钮当权限，不把本机存储说成真实后端。
- 文件版是单文件 HTML/CSS/JS，作为免安装演示快照；修改小程序功能后，在界面稳定或交付前同步文件版，并在交付说明中写清是否同步。第一轮不要为了同步文件版而拖住小程序闭环。
- 提交前自检并如实报告实际改动和未验证项；人工 UI 检查留给 E。

## 5. 后端/服务（prompts/backend.md）

- 当前 A 没有 HTTP 服务端。D 的可写范围是 `miniprogram/services/`、`miniprogram/utils/constants.js`、`miniprogram/utils/format.js`、`miniprogram/config.js`、`cloudfunctions/`；不要创建语义不清的 `server/` 来冒充已实现后端。
- 维护本地数据规则：类型/状态枚举、记录结构、本机排序、示例数据、照片路径约定。可选云函数 `cloudfunctions/aiTip` 只是 DeepSeek 转发，不保证已部署。
- 如果为第一轮筛选提供可复用函数，先让 B 在接口约定里定清输入输出，再让 C 调用；不要前端、服务各写一套筛选规则。
- 不能把演示身份、前端校验或本机存储写成生产权限；没有真实服务端时，不宣称服务端能力和安全边界已经实现。

## 6. 独立测试（prompts/verification.md）

- 强制执行 `campus-structure`、`campus-services`、`campus-pages`、`campus-file-app` 四个真实检查；`wechat-ui` 是必需人工项，没有可信的界面驱动或证据接收机制时保留 `manual_pending`。
- `wechat-ui` 至少覆盖：微信开发者工具/真机首开、示例数据、上报表单校验、照片、提交后记录、首页统计、AI 小助手、带入上报、安全知识页。文件版也在浏览器人工走查并分别记录。
- 不修改被测实现，不删除/放宽必要检查项，不用打印“通过”的空脚本或旧版本截图当证据。
- 第一轮筛选功能至少检查“全部/按类型筛选/无结果/筛选后返回全部”，并确认底层数据没有被筛选改写。
- 记录运行时任务、产物、检查版本、退出码/日志和未决项；测试通过不代表微信界面自动通过。

## 7. 集成交付（prompts/integration_delivery.md）

- 交付范围：`README.md`、`docs/`、`package.json` 以及由宿主确定的交付产物；不要直接改写业务源码。
- 必须写清：运行方法、目标程序范围、当前限制（无真实后端、无云同步、AI 默认本地规则、UI 人工待验）、文件版和小程序的关系、检查结果和未完成项。
- 不能把设备借用的旧说明、旧截图或旧 `equipment-*` 检查结果当作校园安全目标的交付材料。
- 底座维护职责在 F：检查白名单、`src/`、状态语义和最终交付一致性由 F 审查，其他人通过 PR 提出。
