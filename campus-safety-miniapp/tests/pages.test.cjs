const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const miniRoot = path.join(__dirname, '..', 'miniprogram');
const store = {};
const calls = {
  toast: [],
  switchTab: [],
  saveFile: []
};

global.wx = {
  getStorageSync(key) {
    return store[key];
  },
  setStorageSync(key, value) {
    store[key] = value;
  },
  removeStorageSync(key) {
    delete store[key];
  },
  showToast(options) {
    calls.toast.push(options);
  },
  switchTab(options) {
    calls.switchTab.push(options);
  },
  saveFile(options) {
    calls.saveFile.push(options);
    options.success({ savedFilePath: 'wxfile://usr/demo-saved.jpg' });
  },
  chooseMedia(options) {
    options.success({ tempFiles: [{ tempFilePath: 'wxfile://tmp/demo.jpg' }] });
  },
  previewImage() {},
  makePhoneCall() {},
  navigateTo() {}
};

let capturedPage = null;
global.Page = (definition) => {
  capturedPage = definition;
};

function instantiate(relativePath) {
  const pagePath = path.join(miniRoot, relativePath);
  capturedPage = null;
  delete require.cache[require.resolve(pagePath)];
  require(pagePath);
  const page = Object.assign({}, capturedPage);
  page.data = JSON.parse(JSON.stringify(capturedPage.data));
  page.setData = function setData(patch) {
    Object.assign(this.data, patch);
  };
  return page;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('上报页：选择照片、填写、提交并跳转记录页', async () => {
  const page = instantiate('pages/report/index.js');
  page.onShow();

  page.choosePhoto();
  assert.equal(page.data.photoPath, 'wxfile://tmp/demo.jpg');
  page.selectType({ currentTarget: { dataset: { key: 'electric' } } });
  page.chooseLocation({ currentTarget: { dataset: { place: '宿舍楼' } } });
  page.onDescriptionInput({ detail: { value: '插排有点发热' } });
  assert.equal(page.data.type, 'electric');
  assert.equal(page.data.location, '宿舍楼');
  assert.equal(page.data.descLength, 6);

  page.submitReport();
  await sleep(1000);

  assert.equal(calls.saveFile.length, 1);
  assert.equal(calls.switchTab.at(-1).url, '/pages/records/index');
  assert.equal(page.data.type, '');
  assert.equal(page.data.photoPath, '');
  assert.ok(calls.toast.some((item) => item.title === '上报成功'));

  const reportService = require(path.join(miniRoot, 'services', 'report-service.js'));
  const reports = reportService.getReports();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].location, '宿舍楼');
  assert.equal(reports[0].photoPath, 'wxfile://usr/demo-saved.jpg');
});

test('记录页：默认全部、按类型筛选、无结果和零记录空态', () => {
  const constants = require(path.join(miniRoot, 'utils', 'constants.js'));
  const reports = [
    {
      id: 'page-electric',
      type: 'electric',
      location: '宿舍楼',
      description: '插排发热',
      photoPath: '',
      status: 'reported',
      createdAt: 5000,
      isDemo: false
    },
    {
      id: 'page-fire',
      type: 'fire',
      location: '教学楼',
      description: '楼道堆物',
      photoPath: '',
      status: 'processing',
      createdAt: 4000,
      isDemo: false
    },
    {
      id: 'page-facility',
      type: 'facility',
      location: '实验楼',
      description: '灯罩松动',
      photoPath: '',
      status: 'done',
      createdAt: 3000,
      isDemo: false
    }
  ];
  store[constants.STORAGE_KEY] = JSON.parse(JSON.stringify(reports));
  const before = JSON.stringify(store[constants.STORAGE_KEY]);

  const page = instantiate('pages/records/index.js');
  page.onShow();
  assert.equal(page.data.activeFilter, 'all');
  assert.equal(page.data.filterLabel, '全部');
  assert.deepEqual(page.data.filters.map((item) => item.key), ['all', 'electric', 'fire', 'facility', 'environment', 'other']);
  assert.deepEqual(page.data.reports.map((item) => item.id), ['page-electric', 'page-fire', 'page-facility']);
  assert.equal(page.data.visibleCount, 3);
  assert.equal(page.data.hasAnyReports, true);
  assert.equal(page.data.hasVisibleReports, true);
  assert.deepEqual(page.data.stats, { total: 3, pending: 2, done: 1 });

  page.selectFilter({ currentTarget: { dataset: { key: 'electric' } } });
  assert.equal(page.data.activeFilter, 'electric');
  assert.equal(page.data.filterLabel, '用电安全');
  assert.deepEqual(page.data.reports.map((item) => item.id), ['page-electric']);
  assert.equal(page.data.reports[0].type, 'electric');
  assert.equal(page.data.visibleCount, 1);
  assert.deepEqual(page.data.stats, { total: 3, pending: 2, done: 1 }, '汇总统计不随筛选变化');

  page.selectFilter({ currentTarget: { dataset: { key: 'environment' } } });
  assert.equal(page.data.activeFilter, 'environment');
  assert.equal(page.data.filterLabel, '环境卫生');
  assert.deepEqual(page.data.reports, []);
  assert.equal(page.data.visibleCount, 0);
  assert.equal(page.data.hasAnyReports, true);
  assert.equal(page.data.hasVisibleReports, false, '有记录但当前类型无结果时显示类型空态');
  assert.deepEqual(page.data.stats, { total: 3, pending: 2, done: 1 });

  page.selectFilter({ currentTarget: { dataset: { key: 'all' } } });
  assert.equal(page.data.activeFilter, 'all');
  assert.deepEqual(page.data.reports.map((item) => item.id), ['page-electric', 'page-fire', 'page-facility']);

  page.selectFilter({ currentTarget: { dataset: { key: 'fire' } } });
  page.onShow();
  assert.equal(page.data.activeFilter, 'all', '重新进入记录页应默认回到全部');
  assert.equal(page.data.reports.length, 3);
  assert.equal(JSON.stringify(store[constants.STORAGE_KEY]), before, '筛选和返回全部不能修改底层存储');

  store[constants.STORAGE_KEY] = [];
  page.onShow();
  assert.equal(page.data.hasAnyReports, false);
  assert.equal(page.data.hasVisibleReports, false);
  assert.deepEqual(page.data.reports, []);
  assert.deepEqual(page.data.stats, { total: 0, pending: 0, done: 0 });
});

test('AI 小助手：生成建议并带入上报页', async () => {
  const assistant = instantiate('pages/assistant/index.js');
  assistant.selectType({ currentTarget: { dataset: { key: 'fire' } } });
  assistant.onDescriptionInput({ detail: { value: '插排冒烟了' } });
  assistant.getSuggestion();
  await sleep(0);

  assert.ok(assistant.data.result);
  assert.equal(assistant.data.result.level, 'high');
  assistant.useReport();

  const draft = wx.getStorageSync('campus_safety_report_draft_v1');
  assert.equal(draft.type, 'fire');
  assert.equal(draft.description, '插排冒烟了');

  const reportPage = instantiate('pages/report/index.js');
  reportPage.onShow();
  assert.equal(reportPage.data.type, 'fire');
  assert.equal(reportPage.data.description, '插排冒烟了');
  assert.equal(wx.getStorageSync('campus_safety_report_draft_v1'), undefined);
});
