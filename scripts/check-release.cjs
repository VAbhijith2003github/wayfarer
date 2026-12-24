'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'release-app');
const manifest = require(path.join(output, 'package.json'));
const sourceManifest = require(path.join(root, 'package.json'));
const builder = require(path.join(root, 'electron-builder.cjs'));
const required = ['main.js', 'preload.js', 'renderer/index.html', 'renderer/generated/react-ui.js', 'node_modules/electron-updater/package.json'];
for (const name of required) {
  if (!fs.existsSync(path.join(output, name))) throw Error(`Release is missing ${name}.`);
}
if (manifest.version !== sourceManifest.version || manifest.main !== 'main.js') throw Error('Release manifest does not match the source version.');
if (!manifest.dependencies?.['electron-updater']) throw Error('Packaged app is missing the updater dependency.');
if (JSON.stringify(manifest.overrides) !== JSON.stringify(sourceManifest.overrides)) throw Error('Release dependency security overrides are missing.');
const main = fs.readFileSync(path.join(output, 'main.js'), 'utf8');
const html = fs.readFileSync(path.join(output, 'renderer/index.html'), 'utf8');
if (!main.includes('electron-updater')) throw Error('Packaged app has no updater code.');
if (main.includes("ipcMain.handle('cloud-host'") || main.includes('firebase-config.json')) throw Error('Cloud main-process code survived.');
if (html.includes('generated/cloud.js') || fs.existsSync(path.join(output, 'renderer/generated/cloud.js'))) throw Error('Cloud UI bundle survived.');
if (fs.existsSync(path.join(output, 'config')) || fs.existsSync(path.join(output, 'renderer/cloud'))) throw Error('Cloud configuration survived.');
if (builder.directories.app !== 'release-app' || builder.appId !== 'Wayfarer.Personal') throw Error('Release identity or input folder changed.');
for (const name of fs.readdirSync(output, { recursive: true })) {
  if (/(^|[\\/])(Progress|Backups|\.git|\.codex)([\\/]|$)/i.test(name) ||
      (fs.statSync(path.join(output, name)).isFile() && /(^|[\\/])(progress(?:\.backup)?\.json|\.env(?:\..*)?|.*(?:adminsdk|service.account).*\.json|.*\.(?:bin|log|pem|key))$/i.test(name))) {
    throw Error(`Private data must not be packaged: ${name}.`);
  }
}
for (const name of ['USER_GUIDE.txt', 'THIRD_PARTY_NOTICES.txt', 'assets/audio/CREDITS.md', 'assets/icons/wayfarer-diamond-tick.ico']) {
  if (!fs.existsSync(path.join(output, name))) throw Error(`Release is missing ${name}.`);
}
console.log(`Checked Wayfarer ${manifest.version}: local-only UI, updater, and no saved workspace.`);
