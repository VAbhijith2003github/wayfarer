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
const icon = fs.readFileSync(iconSource);
if (icon.length < 22 || icon.readUInt16LE(0) !== 0 || icon.readUInt16LE(2) !== 1 || icon.readUInt16LE(4) < 1) {
  throw Error('The packaged Windows taskbar icon is invalid.');
}
for (let index = 0; index < icon.readUInt16LE(4); index++) {
  const entry = 6 + 16 * index;
  if (entry + 16 > icon.length) throw Error('The packaged Windows taskbar icon is invalid.');
  const length = icon.readUInt32LE(entry + 8), offset = icon.readUInt32LE(entry + 12);
  if (offset + length > icon.length || !icon.subarray(offset, offset + 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    throw Error('The packaged Windows taskbar icon has a damaged image frame.');
  }
}

const manifest = fs.readFileSync(manifestSource, 'utf8');
if (!manifest.includes('Name="AVbuilds.WayfarerFlow"') || !manifest.includes('Executable="Wayfarer.exe"') ||
    !manifest.includes(`Version="${version}.0"`) || !manifest.includes('BackgroundColor="#29394F"')) {
  throw Error('Store manifest identity, executable, or version does not match the build.');
}

for (const size of [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256]) {
  const base = path.join(assets, `AppList.targetsize-${size}.png`);
  if (!fs.existsSync(base)) throw Error(`Store app icon is missing its ${size}px artwork.`);
  for (const variant of ['unplated', 'lightunplated']) {
    const themed = path.join(assets, `AppList.targetsize-${size}_altform-${variant}.png`);
    if (!fs.existsSync(themed) || hash(themed) !== hash(base)) {
      throw Error(`Store app icon is missing its ${size}px ${variant} artwork.`);
    }
  }
}

fs.cpSync(assets, path.join(layout, 'Assets'), { recursive: true });
fs.copyFileSync(manifestSource, path.join(layout, 'Package.appxmanifest'));
const output = path.join(root, 'release-store', `Wayfarer-Store-${version}-x64.msix`);
const result = spawnSync('winapp', ['pack', layout, '--no-sign', '--output', output], { stdio: 'inherit', windowsHide: true });
if (result.status !== 0 || !fs.existsSync(output)) throw Error('Store MSIX packaging failed.');
console.log(`Prepared unsigned Store submission: ${output}`);
