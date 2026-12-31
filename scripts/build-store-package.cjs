'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const version = require('../package.json').version;
const layout = path.join(root, 'release-store', 'win-unpacked');
const assets = path.join(root, 'store', 'Assets');
const manifestSource = path.join(root, 'store', 'Package.appxmanifest');
const iconSource = path.join(root, 'src', 'assets', 'icons', 'wayfarer-diamond-tick.ico');
const iconPackaged = path.join(layout, 'resources', 'wayfarer-diamond-tick.ico');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

if (!fs.existsSync(path.join(layout, 'Wayfarer.exe')) || !fs.existsSync(iconPackaged) || hash(iconSource) !== hash(iconPackaged)) {
  throw Error('The packaged Windows app is missing its taskbar icon.');
}

const manifest = fs.readFileSync(manifestSource, 'utf8');
if (!manifest.includes('Name="AVbuilds.WayfarerFlow"') || !manifest.includes('Executable="Wayfarer.exe"') ||
    !manifest.includes(`Version="${version}.0"`)) {
  throw Error('Store manifest identity, executable, or version does not match the build.');
}

fs.cpSync(assets, path.join(layout, 'Assets'), { recursive: true });
fs.copyFileSync(manifestSource, path.join(layout, 'Package.appxmanifest'));
const output = path.join(root, 'release-store', `Wayfarer-Store-${version}-x64.msix`);
const result = spawnSync('winapp', ['pack', layout, '--no-sign', '--output', output], { stdio: 'inherit', windowsHide: true });
if (result.status !== 0 || !fs.existsSync(output)) throw Error('Store MSIX packaging failed.');
console.log(`Prepared unsigned Store submission: ${output}`);
