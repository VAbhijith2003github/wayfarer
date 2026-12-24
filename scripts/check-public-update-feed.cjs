'use strict';
// Reads public metadata and HEAD responses; never downloads or executes an installer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { NsisUpdater } = require('electron-updater');
const { NodeHttpExecutor } = require('builder-util/out/nodeHttpExecutor');
const root = path.resolve(__dirname, '..');
const directory = path.join(root, '.validation', 'public-feed-' + randomUUID());
fs.mkdirSync(directory, { recursive: true });
async function main() {
  const latest = await fetch('https://api.github.com/repos/VAbhijith2003github/wayfarer/releases/latest');
  assert.equal(latest.status, 200);
  const release = await latest.json();
  const version = release.tag_name.replace(/^v/, '');
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(release.draft, false);
  const updater = new NsisUpdater(null, {
    version: '0.0.0', name: 'Wayfarer public-feed check', isPackaged: true,
    appUpdateConfigPath: path.join(directory, 'unused.yml'), userDataPath: directory, baseCachePath: directory,
    whenReady: async () => {}, onQuit() {}, quit() { throw Error('Must not quit/install.'); }, relaunch() { throw Error('Must not relaunch.'); }
  });
  updater.httpExecutor = new NodeHttpExecutor();
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.logger = { info() {}, warn() {}, error() {}, debug() {} };
  updater.setFeedURL({ provider: 'github', owner: 'VAbhijith2003github', repo: 'wayfarer' });
  const update = await updater.checkForUpdates();
  assert.equal(update.updateInfo.version, version);
  const filename = `Wayfarer-Setup-${version}-x64.exe`;
  const file = update.updateInfo.files.find(file => file.url === filename);
  assert.ok(file, 'Public updater manifest must reference its own version.');
  assert.ok(Buffer.from(file.sha512, 'base64').length === 64);
  const asset = release.assets.find(asset => asset.name === filename);
  assert.ok(asset);
  const response = await fetch(asset.browser_download_url, { method: 'HEAD', signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200);
  assert.equal(new URL(response.url).protocol, 'https:');
  assert.equal(Number(response.headers.get('content-length')), file.size);
  const result = { publishedVersion: version, releaseUrl: release.html_url, updaterResolvedVersion: update.updateInfo.version, installerHeadStatus: response.status, installerSize: file.size, installerExecuted: false };
  fs.writeFileSync(path.join(directory, 'results.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}
main().catch(error => { fs.writeFileSync(path.join(directory, 'failure.txt'), error.stack); console.error(error); process.exitCode = 1; });
