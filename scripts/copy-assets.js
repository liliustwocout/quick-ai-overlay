const fs = require('fs');
const path = require('path');

const srcRenderer = path.join(__dirname, '..', 'src', 'renderer');
const outRenderer = path.join(__dirname, '..', 'dist', 'renderer');

function copyAssets(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyAssets(srcPath, dstPath);
    } else if (entry.name.endsWith('.html') || entry.name.endsWith('.css')) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

copyAssets(srcRenderer, outRenderer);

const psSrc = path.join(__dirname, '..', 'src', 'main', 'win32-helper.ps1');
const psDst = path.join(__dirname, '..', 'dist', 'main', 'win32-helper.ps1');
if (fs.existsSync(psSrc)) {
  fs.mkdirSync(path.dirname(psDst), { recursive: true });
  fs.copyFileSync(psSrc, psDst);
}
