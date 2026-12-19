import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = JSON.parse(await fs.readFile(path.join(root, "app.json"), "utf8"));
assert(app.pages.length > 0);
new vm.Script(await fs.readFile(path.join(root, "app.js"), "utf8"));
for (const page of app.pages) {
  assert(!page.includes(".."), "页面路径不能越界");
  for (const ext of ["js", "wxml", "wxss"]) {
    const content = await fs.readFile(path.join(root, `${page}.${ext}`), "utf8");
    assert(content.trim(), `页面文件为空：${page}.${ext}`);
    if (ext === "js") new vm.Script(content);
  }
}
console.log("PASS：页面清单、源文件和JS语法检查；未运行微信开发者工具或验证界面。");
