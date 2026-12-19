# 记录页按类型筛选：前端改动说明 v1

> 任务：task_d3ae12c2621c4c569e2e81c8e03b9f35（attempt 1，前端 C）
> 依据：需求与验收约定 v1（artifact_9774c3e1593844bba76713c83776289d）
> 基线版本：sha256:0328ee99ab0ecc0ad1951ca4dc83fd8e8132657db1f7e8ffb802c5b7af4e7d57
> 改动后版本：sha256:00a1fa246d029a73058c12f678aafbb30a2a50f4402ca2c8fc9ed3800cb0da0a

## 1. 改动文件列表（仅以下 3 个）

| 文件 | 改动内容 |
|---|---|
| miniprogram/pages/records/index.js | 引入 HAZARD_FILTERS、getReportsByType、getStats；新增筛选 data 字段；重写 onShow；新增 selectFilter；预览照片/去上报行为保持不变 |
| miniprogram/pages/records/index.wxml | 汇总卡片与筛选区按 hasAnyReports 显示；新增筛选芯片与结果行；列表只循环 reports；空态区分为“类型无结果”和“底层无记录”两种 |
| miniprogram/pages/records/index.wxss | 追加筛选栏、筛选芯片、选中态、筛选结果行、筛选空态样式；原样式未改动 |

未改动：miniprogram/services/、miniprogram/utils/、tests/、harness/、docs/、file-app/、.miniapp-agent/。

## 2. 字段与事件对照约定

data 字段（初始值）：
- filters = HAZARD_FILTERS（all + 五类，直接来自 utils/constants.js）
- activeFilter = 'all'
- filterLabel = '全部'
- reports = []
- visibleCount = 0
- stats = { total: 0, pending: 0, done: 0 }
- hasAnyReports = false
- hasVisibleReports = false

事件：
- onShow()：重置 activeFilter='all' → 调用 getStats() 得全部统计 → 调用 getReportsByType('all') 得可见列表 → 一次 setData 写入 activeFilter、filterLabel（HAZARD_FILTERS 中对应 label）、reports、visibleCount、stats、hasAnyReports=stats.total>0、hasVisibleReports=reports.length>0。
- selectFilter(event)：读 event.currentTarget.dataset.key，通过 HAZARD_FILTERS 查找归一化（缺省/空/未知 → 回退 HAZARD_FILTERS[0]，即 'all'）；只调用 getReportsByType(activeFilter) 并 setData activeFilter、filterLabel、reports、visibleCount、hasVisibleReports，不调用 getStats、不写存储、不重算 stats/hasAnyReports。
- previewPhoto(event)：原样保留（dataset.src + wx.previewImage）。
- goReport()：原样保留（wx.switchTab → /pages/report/index）。

WXML 事件处理函数与 JS 同名方法：selectFilter、previewPhoto、goReport 均存在。

筛选区结构：
- 汇总卡片与筛选面板均用 wx:if="{{hasAnyReports}}"。
- 筛选项：wx:for="{{filters}}" wx:key="key"，class="filter-chip {{activeFilter === item.key ? 'filter-chip-active' : ''}}"，data-key="{{item.key}}"，bindtap="selectFilter"。
- 结果行：{{filterLabel}} · 当前显示 {{visibleCount}} 条。
- 列表：records-list 用 wx:if="{{hasVisibleReports}}" 包裹，内部只 wx:for="{{reports}}"；卡片结构保持原样（type-pill/typeLabel、status-badge/statusLabel、location、description、photoPath 预览、timeText、isDemo 示例数据标记）。

## 3. 空态规则（WXML 相邻 wx:if / wx:elif / wx:else）

1. hasAnyReports === false（底层 0 条）：显示原空态“还没有上报记录 / 发现安全隐患时，拍下照片告诉我们。/ 去上报（bindtap=goReport）”；汇总卡片与筛选面板因 wx:if="{{hasAnyReports}}" 不显示。
2. hasAnyReports === true 且 hasVisibleReports === false：显示“该类型暂无上报记录 / 切换其他类型看看”；不显示“还没有上报记录”、不显示“去上报”；汇总卡片与筛选面板保持显示。

统计与列表关系：stats 始终来自 getStats()（全部记录），筛选切换只刷新 reports/visibleCount/hasVisibleReports。

## 4. 服务接口使用情况

只调用已有的 getReportsByType(type)、getStats() 与常量 HAZARD_FILTERS；未修改服务层、未在页面内复制筛选规则、未新增存储 key、未新增后端/权限/审核逻辑。服务接口与约定一致，未发现缺口。

## 5. 自检记录（宿主 miniapp_check，runId=check_538e4639a30a40899e24d989cba41ceb，version=sha256:00a1fa246d029a73058c12f678aafbb30a2a50f4402ca2c8fc9ed3800cb0da0a）

- campus-structure：exit 0，3/3 通过（含 WXML 事件处理函数存在性检查）。
- campus-services：exit 0，3/3 通过（服务与筛选测试）。
- campus-pages：exit 0，2/2 通过（现有用例覆盖上报页与 AI 小助手）。
- campus-file-app：exit 0，1/1 通过。

说明：上述通过只代表这些检查脚本当前真实结果。campus-pages 目前没有针对记录页筛选交互的页面级断言（AC-11 由 E 补充），因此“记录页筛选字段/交互”尚未被自动测试直接覆盖。

## 6. 未验证项

- wechat-ui（人工）：未执行，保持 manual_pending；需在微信开发者工具中导入 campus-safety-miniapp 编译后，按约定第 7 节逐项操作并截图（六个筛选项顺序与高亮、结果行文案、类型无结果空态、汇总数字不变、返回全部恢复、new report 默认全部）。
- 记录页筛选的页面级自动测试（AC-11）：本轮未新增（tests/ 不在前端写入范围），待 E 补充后由测试复验。
- 真机运行与微信开发者工具视觉/交互未验证；本环境没有预览/设备驱动。
- file-app/index.html 文件版未同步筛选功能（按约定本轮不同步，需后续里程碑处理）。
