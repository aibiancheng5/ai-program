// 隐患类型：页面选项和服务层校验共用这一份配置，避免各写一份。
const HAZARD_TYPES = [
  { key: 'electric', label: '用电安全' },
  { key: 'fire', label: '消防安全' },
  { key: 'facility', label: '设施设备' },
  { key: 'environment', label: '环境卫生' },
  { key: 'other', label: '其他' }
];

const TYPE_MAP = HAZARD_TYPES.reduce((map, item) => {
  map[item.key] = item;
  return map;
}, {});

// 记录页筛选项与类型枚举共用同一份配置；“全部”只表示展示范围，不是新的隐患类型。
const ALL_FILTER = { key: 'all', label: '全部' };
const HAZARD_FILTERS = [ALL_FILTER].concat(HAZARD_TYPES);

const STATUS_MAP = {
  reported: { label: '已上报' },
  processing: { label: '处理中' },
  done: { label: '已处理' }
};

const QUICK_LOCATIONS = ['宿舍楼', '教学楼', '食堂', '实验楼', '图书馆'];

const STORAGE_KEY = 'campus_safety_reports_v1';
const SEED_FLAG_KEY = STORAGE_KEY + '_seeded';
const DRAFT_KEY = 'campus_safety_report_draft_v1';

module.exports = {
  HAZARD_TYPES,
  TYPE_MAP,
  HAZARD_FILTERS,
  STATUS_MAP,
  QUICK_LOCATIONS,
  STORAGE_KEY,
  SEED_FLAG_KEY,
  DRAFT_KEY
};
