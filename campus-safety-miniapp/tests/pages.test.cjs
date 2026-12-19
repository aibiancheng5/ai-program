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
