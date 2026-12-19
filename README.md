# ai-program

本项目是“校园安全隐患随手拍”课程交付仓库。

## 目录

- [`campus-safety-miniapp/`](campus-safety-miniapp/)：校园安全目标程序（微信小程序 + 文件版 App）、自动化检查、交付文档和运行证据。
- [`miniapp-agent-harness/`](miniapp-agent-harness/)：定制后的智能体底座（7 个角色、校园安全领域 Skill、prompt、配置生成器和测试）。
- [`manual-wechat/`](manual-wechat/)：微信人工验收操作单、已填写结果 `验收结果.md` 和截图。
- [`DEF交付说明.md`](DEF交付说明.md)：本轮 D/E/F 完成情况、检查结果和未完成项。

## 当前状态

- 目标程序四个命令检查通过（4 个脚本共 10 条测试）。
- 底座构建和测试通过（23 项测试）。
- 正常任务、失败任务均有运行证据，位于 `campus-safety-miniapp/evidence/d-e-f/`。
- `wechat-ui` 已在微信开发者工具中实际走查并留下截图与 `manual-wechat/验收结果.md`；但宿主没有人工证据接收机制，`.miniapp-agent/state.json` 中仍保持 `manual_pending`，不能因此声称自动检查已通过。文件版筛选尚未同步，真实 HTTP 后端/云同步/登录权限尚未实现。
- 项目整体不应声称已完成全部验收。

根目录的 `index.html`、`软件大纲.md`、`团队交接与开发测试流程.md`、`验收记录模板.md` 是仓库原有文件；本轮没有改动它们，最新材料以 `campus-safety-miniapp/` 下的对应文件为准。
