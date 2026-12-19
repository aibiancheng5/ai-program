const config = require('./config');
const { seedDemoReports } = require('./services/report-service');

App({
  onLaunch() {
    // 接入云开发时，把 config.js 中的 cloudEnv 填成自己的环境 ID。
    if (wx.cloud && config.cloudEnv) {
      wx.cloud.init({
        env: config.cloudEnv,
        traceUser: true
      });
    }

    // 第一次打开时放几条“示例数据”，方便直接看到页面效果。
    seedDemoReports();
  }
});
