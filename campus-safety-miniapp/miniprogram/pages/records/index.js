const { getReports } = require('../../services/report-service');

Page({
  data: {
    reports: [],
    stats: {
      total: 0,
      pending: 0,
      done: 0
    }
  },

  onShow() {
    const reports = getReports();
    this.setData({
      reports,
      stats: {
        total: reports.length,
        pending: reports.filter((item) => item.status !== 'done').length,
        done: reports.filter((item) => item.status === 'done').length
      }
    });
  },

  previewPhoto(event) {
    const src = event.currentTarget.dataset.src;
    if (!src) return;
    wx.previewImage({
      current: src,
      urls: [src]
    });
  },

  goReport() {
    wx.switchTab({ url: '/pages/report/index' });
  }
});
