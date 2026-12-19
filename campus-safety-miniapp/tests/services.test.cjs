const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const miniRoot = path.join(__dirname, '..', 'miniprogram');
const store = {};

global.wx = {
  getStorageSync(key) {
    return store[key];
  },
  setStorageSync(key, value) {
    store[key] = value;
  },
  removeStorageSync(key) {
    delete store[key];
  }
};

const reportService = require(path.join(miniRoot, 'services', 'report-service.js'));
const aiService = require(path.join(miniRoot, 'services', 'ai-service.js'));
const knowledge = require(path.join(miniRoot, 'data', 'knowledge.js'));
const format = require(path.join(miniRoot, 'utils', 'format.js'));
const constants = require(path.join(miniRoot, 'utils', 'constants.js'));

test('上报服务：示例数据、统计、提交、排序和持久化', () => {
  reportService.seedDemoReports();
  reportService.seedDemoReports();
  assert.equal(reportService.getReports().length, 3, '示例数据只应初始化一次');

  let stats = reportService.getStats();
  assert.deepEqual(stats, { total: 3, pending: 2, done: 1 });

  const created = reportService.createReport({
    type: 'fire',
    location: '  教学楼 2 楼  ',
    description: '  楼道里有纸箱  ',
    photoPath: 'wxfile://demo.jpg'
  });

  assert.equal(created.typeLabel, '消防安全');
  assert.equal(created.statusLabel, '已上报');
  assert.equal(created.location, '教学楼 2 楼', '位置应去掉首尾空格');
  assert.equal(created.description, '楼道里有纸箱', '描述应去掉首尾空格');
  assert.equal(created.photoPath, 'wxfile://demo.jpg');
  assert.equal(reportService.getReports()[0].id, created.id, '新记录应排在最前');
  assert.equal(reportService.getStats().total, 4);

  const fallback = reportService.createReport({ type: 'unknown', location: 'x', description: 'y' });
  assert.equal(fallback.typeLabel, '其他', '未知类型应回退到其他');

  assert.match(format.formatReportTime(created.createdAt), /^今天 /);
  assert.ok(format.getGreeting().length > 0);
  assert.ok(format.getDailyIndex(8) >= 0 && format.getDailyIndex(8) < 8);
  assert.equal(constants.HAZARD_TYPES.length, 5);
  assert.equal(constants.QUICK_LOCATIONS.length, 5);
});

test('记录筛选：正常筛选、无结果和返回全部都不修改底层数据', () => {
  const records = [
    {
      id: 'filter-electric',
      type: 'electric',
      location: '宿舍楼',
      description: '插排发热',
      photoPath: '',
      status: 'reported',
      createdAt: 5000,
      isDemo: false
    },
    {
      id: 'filter-fire',
      type: 'fire',
      location: '教学楼',
      description: '楼道堆物',
      photoPath: '',
      status: 'processing',
      createdAt: 4000,
      isDemo: false
    },
    {
      id: 'filter-facility',
      type: 'facility',
      location: '实验楼',
      description: '灯罩松动',
      photoPath: '',
      status: 'done',
      createdAt: 3000,
      isDemo: false
    }
  ];
  store[constants.STORAGE_KEY] = JSON.parse(JSON.stringify(records));
  const before = JSON.stringify(store[constants.STORAGE_KEY]);

  assert.deepEqual(
    constants.HAZARD_FILTERS.map((item) => item.key),
    ['all', 'electric', 'fire', 'facility', 'environment', 'other'],
    '筛选项应为全部加五类隐患，且顺序固定'
  );
  assert.equal(constants.HAZARD_FILTERS[0].label, '全部');

  const all = reportService.getReportsByType('all');
  assert.deepEqual(all.map((item) => item.id), ['filter-electric', 'filter-fire', 'filter-facility']);

  const electric = reportService.getReportsByType('electric');
  assert.deepEqual(electric.map((item) => item.id), ['filter-electric']);
  assert.ok(electric.every((item) => item.type === 'electric'));
  assert.equal(electric[0].typeLabel, '用电安全');

  const fire = reportService.getReportsByType('fire');
  assert.deepEqual(fire.map((item) => item.id), ['filter-fire']);

  const empty = reportService.getReportsByType('environment');
  assert.deepEqual(empty, [], '无结果类型必须返回空数组，不能混入其他类型');

  const input = [{ id: 'a', type: 'fire' }, { id: 'b', type: 'electric' }];
  const filtered = reportService.filterReports(input, 'fire');
  assert.deepEqual(filtered.map((item) => item.id), ['a']);
  assert.notEqual(filtered, input, 'filterReports 应返回新数组');
  assert.equal(input.length, 2, 'filterReports 不应修改入参数组');

  assert.deepEqual(reportService.getStats(), { total: 3, pending: 2, done: 1 }, '统计仍应基于全部记录');
  assert.deepEqual(
    reportService.getReportsByType('all').map((item) => item.id),
    all.map((item) => item.id),
    '返回全部后应恢复完整列表'
  );
  assert.equal(JSON.stringify(store[constants.STORAGE_KEY]), before, '筛选前后本地存储必须完全不变');
});

test('本地规则版 AI：高风险、中风险、低风险和摘要', async () => {
  assert.equal(knowledge.length, 8);
  assert.ok(knowledge.every((item) => item.id && item.title && item.desc && item.action));

  const high = aiService.localSuggestion({ type: 'electric', description: '电线冒烟了，有火花' });
  assert.equal(high.level, 'high');
  assert.equal(high.source, 'local');
  assert.ok(high.suggestions.length >= 2 && high.suggestions.length <= 3);
  assert.match(high.suggestions.join(''), /119|120/, '高风险建议应提示紧急电话');

  const medium = aiService.localSuggestion({ type: 'electric', description: '电线有点发热' });
  assert.equal(medium.level, 'medium');

  const low = aiService.localSuggestion({ type: 'facility', description: '走廊墙面有点脏' });
  assert.equal(low.level, 'low');

  const suggestion = await aiService.getSuggestion({ type: 'fire', description: '插排冒烟了' });
  assert.equal(suggestion.level, 'high');
  assert.equal(suggestion.source, 'local');
});
