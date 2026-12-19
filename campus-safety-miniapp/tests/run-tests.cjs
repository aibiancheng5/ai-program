const path = require('node:path');
const { spawnSync } = require('node:child_process');

// 逐个执行测试文件，不依赖 node --test 的自动发现。
// 这样在 Windows 教学环境和没有子进程符号链接权限的机器上更稳定。
const files = [
  'structure.test.cjs',
  'services.test.cjs',
  'pages.test.cjs',
  'file-app.test.cjs'
].map((name) => path.join(__dirname, name));

for (const file of files) {
  const result = spawnSync(process.execPath, [file], {
    stdio: 'inherit'
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status === null ? 1 : result.status);
  }
}

console.log('All target checks passed.');
