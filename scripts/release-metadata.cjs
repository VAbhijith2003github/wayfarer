'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const { version } = require('../package.json');
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('A stable x.y.z release version is required.');
const filename = `Wayfarer-Setup-${version}-x64.exe`;
const installer = path.join(root, 'release', filename);
const sha256 = createHash('sha256').update(fs.readFileSync(installer)).digest('hex');
const metadata = {
  version, channel: 'Desktop local-only',
  url: `https://github.com/VAbhijith2003github/wayfarer/releases/download/v${version}/${filename}`,
  note: 'Works offline with local saves. Cloud sync is unavailable in this release. This installer is unsigned; Windows may show an unknown-publisher warning.',
  filename, sha256, size: fs.statSync(installer).size
};
fs.writeFileSync(path.join(root, 'release', 'release.json'), JSON.stringify(metadata, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'release', 'SHA256SUMS.txt'), `${sha256}  ${filename}\n`);
console.log(`Prepared release metadata for ${filename}`);
