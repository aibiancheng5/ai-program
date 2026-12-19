const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const htmlPath = path.join(__dirname, '..', 'file-app', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

test('文件版 App：单文件入口、关键页面和内联脚本', () => {
  assert.match(html, /^<!DOCTYPE html>/i);
  assert.match(html, /name="viewport"/);
  assert.match(html, /校园安全随手拍/);

  const requiredIds = [
    'view-home',
    'view-report',
    'view-records',
    'view-knowledge',
    'view-assistant',
    'reportForm',
    'photoInput',
    'submitReport',
    'recordsList',
    'assistantAsk',
    'assistantResult',
    'lightbox',
    'lightboxClose'
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `文件版缺少关键节点：${id}`);
  }

  for (const route of ['home', 'report', 'records', 'knowledge', 'assistant']) {
    assert.ok(html.includes(`href="#${route}"`) || html.includes(`data-view="${route}"`), `缺少路由入口：${route}`);
  }

  assert.doesNotMatch(html, /<script[^>]+src\s*=/i, '文件版不应依赖外部脚本');
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet["']/i, '文件版不应依赖外部样式表');
  assert.doesNotMatch(html, /(?:src|href)=["']https?:\/\//i, '文件版不应请求外部资源');

  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  assert.equal(scripts.length, 1, '文件版应只有一段内联脚本');
  assert.doesNotThrow(() => new vm.Script(scripts[0], { filename: 'file-app-inline.js' }), '文件版脚本存在语法错误');
});
