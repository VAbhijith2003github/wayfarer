'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'release-app');
const manifest = require(path.join(output, 'package.json'));
const sourceManifest = require(path.join(root, 'package.json'));
const builder = require(path.join(root, 'electron-builder.cjs'));
const required = ['main.js', 'preload.js', 'renderer/index.html', 'renderer/generated/react-ui.js', 'renderer/generated/cloud.js', 'node_modules/electron-updater/package.json'];
for (const name of required) {
  if (!fs.existsSync(path.join(output, name))) throw Error(`Release is missing ${name}.`);
}
if (manifest.version !== sourceManifest.version || manifest.main !== 'main.js') throw Error('Release manifest does not match the source version.');
if (!manifest.dependencies?.['electron-updater']) throw Error('Packaged app is missing the updater dependency.');
if (!fs.readFileSync(path.join(output, 'main.js'), 'utf8').includes('electron-updater')) throw Error('Packaged app has no updater code.');
if (builder.directories.app !== 'release-app' || builder.appId !== 'Wayfarer.Personal') throw Error('Release identity or input folder changed.');
for (const name of ['Progress', 'progress.json', '.env', 'firebase-adminsdk.json']) {
  if (fs.existsSync(path.join(output, name))) throw Error(`Personal data must not be packaged: ${name}.`);
}
console.log(`Checked unified Wayfarer ${manifest.version}: cloud, updater, and no saved workspace.`);
