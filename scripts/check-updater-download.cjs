'use strict';
// Exercise the real updater against a loopback feed; never execute an installer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomUUID, createHash } = require('node:crypto');
const { NsisUpdater } = require('electron-updater');
const { NodeHttpExecutor } = require('builder-util/out/nodeHttpExecutor');
const { ElectronHttpExecutor } = require('electron-updater/out/electronHttpExecutor');
const root = path.resolve(__dirname, '..');
const release = path.join(root, 'release');
const metadata = JSON.parse(fs.readFileSync(path.join(release, 'release.json'), 'utf8'));
const installer = path.join(release, metadata.filename);
const directory = path.join(root, '.validation', 'updater-' + randomUUID());
fs.mkdirSync(directory, { recursive: true });
const config = path.join(directory, 'app-update.yml');
fs.writeFileSync(config, 'updaterCacheDirName: isolated-release-check\n');
let mode = 'unavailable', installed = false;
const server = http.createServer((request, response) => {
  const filename = new URL(request.url, 'http://localhost').pathname.slice(1);
  if (filename === 'latest.yml') {
    response.end(fs.readFileSync(path.join(release, 'latest.yml')));
  } else if (filename === metadata.filename && mode === 'unavailable') {
    response.writeHead(503); response.end('Synthetic unavailable server');
  } else if (filename === metadata.filename && mode === 'corrupt') {
    response.end('Synthetic corrupt installer');
  } else if (filename === metadata.filename) {
    response.setHeader('Content-Length', fs.statSync(installer).size);
    fs.createReadStream(installer).pipe(response);
  } else { response.writeHead(404); response.end(); }
});
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const previous = metadata.version.split('.').map(Number);
    assert.ok(previous[2] > 0, 'Supply a candidate with a previous patch version for this smoke check.');
    previous[2]--;
    const updater = new NsisUpdater(null, {
      version: previous.join('.'), name: 'Wayfarer release check', isPackaged: true,
      appUpdateConfigPath: config, userDataPath: directory, baseCachePath: directory,
      whenReady: async () => {}, onQuit() {},
      quit() { installed = true; throw Error('The release check must never install an update.'); },
      relaunch() { installed = true; throw Error('The release check must never relaunch an app.'); }
    });
    updater.httpExecutor = new NodeHttpExecutor();
    updater.httpExecutor.download = ElectronHttpExecutor.prototype.download;
    updater.logger = { info() {}, warn() {}, error() {}, debug() {} };
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.disableDifferentialDownload = true;
    updater.setFeedURL({ provider: 'generic', url: `http://127.0.0.1:${server.address().port}/` });
    const available = await updater.checkForUpdates();
    assert.equal(available.updateInfo.version, metadata.version);
    await assert.rejects(updater.downloadUpdate(), /503/);
    mode = 'corrupt';
    await assert.rejects(updater.downloadUpdate(), /checksum|sha512|size/i);
    mode = 'valid';
    const downloaded = await updater.downloadUpdate();
    assert.equal(createHash('sha256').update(fs.readFileSync(downloaded[0])).digest('hex'), metadata.sha256);
    assert.equal(installed, false);
    const result = { version: metadata.version, directory, failedDownloadRejected: true, corruptDownloadRejected: true, retryDownloadedVerifiedInstaller: true, installerExecuted: false };
    fs.writeFileSync(path.join(directory, 'results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result, null, 2));
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
