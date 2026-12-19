const config = require('../config');
const {
  TYPE_MAP,
  STATUS_MAP,
  STORAGE_KEY,
  SEED_FLAG_KEY
} = require('../utils/constants');
const { formatReportTime } = require('../utils/format');

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function readAll() {
  try {
    const value = wx.getStorageSync(STORAGE_KEY);
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

function writeAll(reports) {
  wx.setStorageSync(STORAGE_KEY, reports);
}

// 给页面补上展示需要的字段，原始数据仍保持简洁。
function decorate(report) {
  const type = TYPE_MAP[report.type] || TYPE_MAP.other;
  const status = STATUS_MAP[report.status] || STATUS_MAP.reported;
  return Object.assign({}, report, {
    typeLabel: type.label,
    statusLabel: status.label,
    timeText: formatReportTime(report.createdAt)
  });
}

function buildDemoReports() {
  const now = Date.now();
  return [
    {
      id: 'demo-electric-1',
      type: 'electric',
      location: '6号宿舍楼 3层开水房',
      description: '插排插了多个大功率电器，电线有些发热，旁边还堆着纸箱。',
      photoPath: '',
      status: 'reported',
      createdAt: now - 3 * HOUR,
      isDemo: true
    },
    {
      id: 'demo-fire-1',
      type: 'fire',
      location: '教学楼 A 座 2层东侧楼梯间',
      description: '楼梯口放着两把旧椅子和纸箱，通行宽度变窄。',
      photoPath: '',
      status: 'processing',
      createdAt: now - DAY - 2 * HOUR,
      isDemo: true
    },
    {
      id: 'demo-facility-1',
      type: 'facility',
      location: '实验楼 1层走廊',
      description: '走廊顶部有一盏灯罩松动，经过时有些担心。',
      photoPath: '',
      status: 'done',
      createdAt: now - 3 * DAY,
      isDemo: true
    }
  ];
}

// 只在第一次启动且没有数据时执行，避免覆盖同学自己提交的记录。
function seedDemoReports() {
  if (!config.seedDemoData) return;
  try {
    if (wx.getStorageSync(SEED_FLAG_KEY)) return;
    if (readAll().length === 0) {
      writeAll(buildDemoReports());
    }
    wx.setStorageSync(SEED_FLAG_KEY, true);
  } catch (error) {
    console.warn('初始化示例数据失败', error);
  }
}

function getReports() {
  return readAll()
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(decorate);
}

// 归一化筛选值：缺省、空值、'all' 或未知值都表示“全部”，不新增业务类型。
function normalizeFilterType(type) {
  if (type === undefined || type === null || type === '' || type === 'all') {
    return 'all';
  }
  return TYPE_MAP[type] ? type : 'all';
}

// 纯函数：只按类型返回新数组，不修改入参、不写入存储；统计仍由 getStats() 对全部记录计算。
function filterReports(reports, type) {
  const list = Array.isArray(reports) ? reports : [];
  const filterType = normalizeFilterType(type);
  if (filterType === 'all') return list.slice();
  return list.filter((item) => item && item.type === filterType);
}

// 供页面使用的读取入口：读取全部记录后按类型筛选，默认“全部”。
function getReportsByType(type) {
  return filterReports(getReports(), type);
}

function getStats() {
  const list = readAll();
  return {
    total: list.length,
    pending: list.filter((item) => item.status !== 'done').length,
    done: list.filter((item) => item.status === 'done').length
  };
}

function createReport(payload) {
  const now = Date.now();
  const type = TYPE_MAP[payload.type] ? payload.type : 'other';
  const report = {
    id: 'report-' + now + '-' + Math.random().toString(36).slice(2, 6),
    type,
    location: String(payload.location || '').trim(),
    description: String(payload.description || '').trim(),
    photoPath: payload.photoPath || '',
    status: 'reported',
    createdAt: now,
    isDemo: false
  };

  const list = readAll();
  list.unshift(report);
  writeAll(list);
  return decorate(report);
}

module.exports = {
  seedDemoReports,
  getReports,
  getReportsByType,
  filterReports,
  getStats,
  createReport
};
