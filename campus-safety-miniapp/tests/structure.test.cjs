const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const miniRoot = path.join(root, 'miniprogram');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function walk(dir, output = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(fullPath, output);
    } else {
      output.push(fullPath);
    }
  }
  return output;
}

test('项目结构与入口文件完整', () => {
  const app = JSON.parse(read('miniprogram/app.json'));
  const projectConfig = JSON.parse(read('project.config.json'));

  assert.ok(Array.isArray(app.pages) && app.pages.length >= 4, 'app.json 应至少注册 4 个页面');
  assert.equal(app.pages[0], 'pages/home/index', '首页应是第一个页面');
  assert.ok(projectConfig.appid, 'project.config.json 应包含 appid');
  assert.equal(projectConfig.miniprogramRoot, 'miniprogram/');

  for (const page of app.pages) {
    for (const extension of ['.js', '.json', '.wxml', '.wxss']) {
      const filePath = path.join(miniRoot, page + extension);
      assert.ok(fs.existsSync(filePath), `缺少页面文件：${page}${extension}`);
    }
  }

  for (const tab of app.tabBar.list) {
    assert.ok(fs.existsSync(path.join(miniRoot, tab.iconPath)), `缺少 Tab 图标：${tab.iconPath}`);
    assert.ok(fs.existsSync(path.join(miniRoot, tab.selectedIconPath)), `缺少选中 Tab 图标：${tab.selectedIconPath}`);
    assert.ok(app.pages.includes(tab.pagePath), `Tab 页面未注册：${tab.pagePath}`);
  }

  assert.ok(fs.existsSync(path.join(root, 'file-app/index.html')), '缺少文件版 App 入口');
  assert.ok(fs.existsSync(path.join(root, 'README.md')), '缺少项目说明');
  assert.ok(fs.existsSync(path.join(root, 'docs/软件大纲.md')), '缺少软件大纲');
});

test('所有 JSON 可解析，页面事件处理函数存在于对应 JS', () => {
  const files = walk(root);
  for (const filePath of files.filter((item) => item.endsWith('.json'))) {
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(filePath, 'utf8')), `JSON 解析失败：${filePath}`);
  }

  const wxmlFiles = files.filter((item) => item.endsWith('.wxml'));
  for (const wxmlPath of wxmlFiles) {
    const wxml = fs.readFileSync(wxmlPath, 'utf8');
    const jsPath = wxmlPath.replace(/\.wxml$/, '.js');
    const js = fs.existsSync(jsPath) ? fs.readFileSync(jsPath, 'utf8') : '';
    const handlers = new Set([...wxml.matchAll(/(?:bind|catch)[a-z]+="([A-Za-z0-9_]+)"/g)].map((match) => match[1]));
    for (const handler of handlers) {
      assert.match(js, new RegExp(`\\b${handler}\\s*\\(`), `WXML 事件 ${handler} 缺少 JS 处理函数：${path.relative(root, wxmlPath)}`);
    }
  }
});

test('所有相对 require 都能解析', () => {
  const files = walk(root).filter((item) => item.endsWith('.js'));
  for (const filePath of files) {
    const source = fs.readFileSync(filePath, 'utf8');
    for (const match of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)) {
      const request = match[1];
      if (!request.startsWith('.')) continue;
      const target = path.resolve(path.dirname(filePath), request);
      const candidates = [target, target + '.js', path.join(target, 'index.js')];
      assert.ok(candidates.some((candidate) => fs.existsSync(candidate)), `require 路径不存在：${request}（${path.relative(root, filePath)}）`);
    }
  }
});
