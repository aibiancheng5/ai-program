/**
 * 全局配置
 * 演示阶段保持 useCloudAi = false，不依赖云开发也能完整运行。
 */
module.exports = {
  // 微信云开发环境 ID，例如：'cloud1-xxxxxxxx'
  cloudEnv: '',

  // 改成 true 并使用真实 AppID，同时部署 cloudfunctions/aiTip 后，
  // AI 小助手会优先调用云函数；调用失败会自动退回本地规则。
  useCloudAi: false,

  // 第一次启动时写入 3 条“示例数据”，方便展示页面。
  // 清掉缓存即可重新生成；不喜欢示例数据可改为 false。
  seedDemoData: true
};
