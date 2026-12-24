'use strict';
// The real old app downloads and installs this candidate only on a disposable CI VM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Installer execution is restricted to disposable GitHub runners.');
assert.ok(process.env.RUNNER_TEMP);
const executable = path.resolve(process.argv[2]);
const relative = path.relative(path.resolve(process.env.RUNNER_TEMP), executable);
assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'Test installation must be under RUNNER_TEMP.');
const root = path.resolve(__dirname, '..');
const release = path.join(root, 'release');
const metadata = JSON.parse(fs.readFileSync(path.join(release, 'release.json'), 'utf8'));
const evidence = path.join(root, '.validation/windows-install');
fs.mkdirSync(evidence, { recursive: true });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
let child, socket, sequence = 0;
const pending = new Map();
const server = http.createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname.slice(1);
  if (!['latest.yml', metadata.filename, metadata.filename + '.blockmap'].includes(name)) { response.writeHead(404); response.end(); return; }
  response.setHeader('Content-Length', fs.statSync(path.join(release, name)).size);
  fs.createReadStream(path.join(release, name)).pipe(response);
});
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(Error('Timed out: ' + method)); }, 10000);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const oldExecutableHash = hash(executable);
    const configuration = path.join(path.dirname(executable), 'resources/app-update.yml');
    fs.copyFileSync(configuration, path.join(evidence, 'previous-app-update.yml'));
    fs.writeFileSync(configuration, `provider: generic\nurl: http://127.0.0.1:${server.address().port}/\nupdaterCacheDirName: wayfarer-distribution-updater\n`);
    const portServer = net.createServer();
    await new Promise(resolve => portServer.listen(0, '127.0.0.1', resolve));
    const port = portServer.address().port;
    await new Promise(resolve => portServer.close(resolve));
    const log = fs.openSync(path.join(evidence, 'installed-update.log'), 'a');
    child = spawn(executable, [`--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { windowsHide: true, stdio: ['ignore', log, log] });
    fs.closeSync(log);
    const exit = new Promise(resolve => child.once('exit', code => resolve(code)));
    let target;
    for (let attempt = 0; attempt < 150; attempt++) {
      assert.equal(child.exitCode, null, 'Old application exited before its update check.');
      try {
        const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(500) })).json();
        target = pages.find(page => page.type === 'page' && /renderer\/index\.html/.test(page.url));
        if (target) break;
      } catch {}
      await delay(200);
    }
    assert.ok(target, 'Installed old app did not open.');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.onmessage = event => {
      const message = JSON.parse(event.data), request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(Error(message.error.message)); else request.resolve(message.result);
    };
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.ok((await evaluate('navigator.userAgent')).includes('Wayfarer/2.1.8'));
    const cache = path.join(process.env.LOCALAPPDATA, 'wayfarer-distribution-updater/pending');
    const updateInfo = path.join(cache, 'update-info.json');
    for (let attempt = 0; attempt < 120; attempt++) {
      if (fs.existsSync(updateInfo)) break;
      assert.equal(child.exitCode, null, 'App quit before downloading the update.');
      await delay(1000);
    }
    assert.ok(fs.existsSync(updateInfo), 'The installed app did not download the candidate.');
    const downloaded = JSON.parse(fs.readFileSync(updateInfo, 'utf8'));
    assert.equal(path.basename(downloaded.fileName), downloaded.fileName);
    assert.equal(hash(path.join(cache, downloaded.fileName)), metadata.sha256);
    assert.equal(hash(executable), oldExecutableHash, 'An update installed before quit approval.');
    await delay(1000);
    assert.equal(await evaluate('window.wayfarerProgress.load().state.quests.some(task=>task.id==="installer-upgrade-task")'), true);
    await evaluate('window.wayfarerWorkspace.state.settings.keepInTray=false;window.wayfarerWorkspace.save();window.wayfarerWindow.trayState({keepInTray:false});window.wayfarerWindow.control("close");true').catch(() => {});
    const exitCode = await Promise.race([exit, delay(30000).then(() => 'timeout')]);
    assert.equal(exitCode, 0, 'Old app did not quit cleanly for installation.');
    const result = { previous: '2.1.8', candidate: metadata.version, downloadedSha256: metadata.sha256, installedBeforeQuit: false, approvedQuitExitCode: exitCode, installerExecutionRequested: true };
    fs.writeFileSync(path.join(evidence, 'updater-results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result, null, 2));
  } finally {
    socket?.close();
    if (child && child.exitCode === null) child.kill();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { fs.writeFileSync(path.join(evidence, 'updater-failure.txt'), error.stack); console.error(error); process.exitCode = 1; });
