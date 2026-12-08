'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'release-local');
const manifest = require(path.join(output, 'package.json'));
assert.equal(manifest.version, require('../package.json').version);
assert.equal(manifest.main, 'main.js');
assert.equal(manifest.dependencies['electron-updater'], require('../package.json').dependencies['electron-updater']);
assert(fs.existsSync(path.join(output, 'node_modules/electron-updater/package.json')), 'Updater runtime is missing');
const files = fs.readdirSync(output, { recursive: true }).filter(name => fs.statSync(path.join(output, name)).isFile());
for (const name of files) {
  assert(!/(^|[\\/])(Progress|Backups|cloud)([\\/]|$)/i.test(name), `Private or cloud directory: ${name}`);
  assert(!/(^|[\\/])(progress\.json|\.env(?:\..*)?|.*\.(?:bin|log|pem|key))$/i.test(name), `Private file: ${name}`);
}
const main = fs.readFileSync(path.join(output, 'main.js'), 'utf8');
const html = fs.readFileSync(path.join(output, 'renderer/index.html'), 'utf8');
assert(!main.includes("ipcMain.handle('cloud-host'"), 'Cloud IPC survived the local build');
assert(!main.includes('firebase-config.json'), 'Firebase config survived the local build');
assert(!html.includes('generated/cloud.js'), 'Cloud script still loaded');
assert(!fs.existsSync(path.join(output, 'renderer/generated/cloud.js')), 'Cloud bundle present');
assert(!fs.readFileSync(path.join(output, 'renderer/generated/react-ui.js'), 'utf8').includes('firebaseapp.com'), 'Firebase endpoint in UI');
console.log(`Verified ${files.length} local-only app files; no profiles, cloud bundle or Firebase config.`);
