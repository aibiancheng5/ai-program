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
