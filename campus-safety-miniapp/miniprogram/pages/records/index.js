const { HAZARD_FILTERS } = require('../../utils/constants');
const { getReportsByType, getStats } = require('../../services/report-service');

function findFilter(key) {
  return HAZARD_FILTERS.find((item) => item.key === key) || HAZARD_FILTERS[0];
}

Page({
  data: {
    filters: HAZARD_FILTERS,
    activeFilter: 'all',
    filterLabel: '全部',
    reports: [],
    visibleCount: 0,
    stats: {
      total: 0,
      pending: 0,
      done: 0
    },
    hasAnyReports: false,
    hasVisibleReports: false
  },

  onShow() {
    // 每次进入/切回记录页都回到“全部”，统计始终按全部记录计算。
    const activeFilter = 'all';
    const stats = getStats();
    const reports = getReportsByType(activeFilter);
    this.setData({
      activeFilter,
      filterLabel: findFilter(activeFilter).label,
      reports,
      visibleCount: reports.length,
      stats,
      hasAnyReports: stats.total > 0,
      hasVisibleReports: reports.length > 0
    });
  },

  selectFilter(event) {
    const dataset = (event && event.currentTarget && event.currentTarget.dataset) || {};
    const activeFilter = findFilter(dataset.key).key;
    // 切换筛选只刷新当前可见列表；stats 与 hasAnyReports 保持不变，也不写存储。
    const reports = getReportsByType(activeFilter);
    this.setData({
      activeFilter,
      filterLabel: findFilter(activeFilter).label,
      reports,
      visibleCount: reports.length,
      hasVisibleReports: reports.length > 0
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
