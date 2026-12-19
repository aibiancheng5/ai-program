const knowledge = require('../../data/knowledge');
const { getReports, getStats } = require('../../services/report-service');
const { getGreeting, getDailyIndex } = require('../../utils/format');

Page({
  data: {
    greeting: '你好',
    dailyTip: knowledge[0],
    total: 0,
    pending: 0,
    done: 0,
    recent: []
  },

  onShow() {
    const stats = getStats();
    const reports = getReports();

    this.setData({
      greeting: getGreeting(),
      dailyTip: knowledge[getDailyIndex(knowledge.length)],
      total: stats.total,
      pending: stats.pending,
      done: stats.done,
      recent: reports.slice(0, 2)
    });
  },

  goReport() {
    wx.switchTab({ url: '/pages/report/index' });
  },

  goRecords() {
    wx.switchTab({ url: '/pages/records/index' });
  },

  goKnowledge() {
    wx.switchTab({ url: '/pages/knowledge/index' });
  },

  goAssistant() {
    wx.navigateTo({ url: '/pages/assistant/index' });
  },

  onShareAppMessage() {
    return {
      title: '校园安全随手拍：发现隐患，随手上报',
      path: '/pages/home/index'
    };
  }
});
