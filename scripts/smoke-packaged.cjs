'use strict';
// Run only against an extracted candidate and a fresh, synthetic profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { initialState, enableProductivity, dateKey } = require('../src/domain/game');
const { createStore } = require('../src/desktop/storage/store');
const root = path.resolve(__dirname, '..');
const executable = path.resolve(process.argv[2] || path.join(root, 'release/win-unpacked/Wayfarer.exe'));
assert.ok(fs.existsSync(path.join(path.dirname(executable), 'resources/wayfarer-diamond-tick.ico')), 'Windows shell icon must exist outside the ASAR archive.');
const directory = path.join(root, '.validation', 'packaged-' + randomUUID());
const profile = path.join(directory, 'profile');
fs.mkdirSync(directory, { recursive: true });
const state = enableProductivity(initialState()), today = dateKey(Date.now());
state.quests.push({ id: 'release-smoke', title: 'Release smoke task', target: 25, focus: 0, completed: null, project: null, plannedDate: today });
state.days[today] = { quests: ['release-smoke'], due: Date.now() + 86400000, settled: false };
state.journal[today] = 'Synthetic release journal';
createStore(path.join(profile, 'Progress')).save(state);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const checks = [], errors = [], remoteRequests = [];
let child, socket, sequence = 0;
const pending = new Map();
async function start() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  const log = fs.openSync(path.join(directory, 'runtime.log'), 'a');
  child = spawn(executable, [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], {
    windowsHide: true, stdio: ['ignore', log, log],
    env: { ...process.env, APPDATA: path.join(directory, 'appdata'), LOCALAPPDATA: path.join(directory, 'localappdata') }
  });
  fs.closeSync(log);
  child.on('error', error => errors.push(error.message));
  let target;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw Error('Candidate exited before opening its workspace.');
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(500) })).json();
      target = targets.find(item => item.type === 'page' && /renderer\/index\.html/.test(item.url));
      if (target) break;
    } catch {}
    await pause(200);
  }
  assert.ok(target, 'Candidate did not expose its workspace within 20 seconds.');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id); pending.delete(message.id);
      if (message.error) request.reject(Error(message.error.message)); else request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url)) remoteRequests.push(message.params.request.url);
  };
  await command('Runtime.enable'); await command('Network.enable');
  // Unattended Windows sessions may not advance compositor animations.
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate('!!document.querySelector("#view")')) return;
    await pause(100);
  }
  throw Error('Workspace did not render.');
}
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(Error('Timed out: ' + method)); }, 10000);
    pending.set(id, { resolve: value => { clearTimeout(timeout); resolve(value); }, reject: error => { clearTimeout(timeout); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function loaded() { return evaluate('window.wayfarerProgress.load().state'); }
async function click(selector) {
  assert.equal(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`), true, selector);
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await pause(400);
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise(resolve => child.once('exit', resolve));
  await evaluate('window.wayfarerWindow.trayState({keepInTray:false});window.wayfarerWindow.control("close");true').catch(() => {});
  await Promise.race([exited, pause(4000)]);
  if (child.exitCode === null) { child.kill(); throw Error('Disposable app did not quit cleanly.'); }
  socket?.close();
}
async function main() {
  try {
    await start();
    const userAgent = await evaluate('navigator.userAgent');
    const manifest = require('../package.json');
    assert.ok(userAgent.includes(`Electron/${manifest.devDependencies.electron}`), userAgent);
    assert.ok(userAgent.includes(`Wayfarer/${manifest.version}`), userAgent);
    assert.equal(await evaluate('typeof require'), 'undefined');
    assert.equal(await evaluate('typeof window.wayfarerCloudHost'), 'undefined');
    assert.equal((await loaded()).journal[today], 'Synthetic release journal');
    for (let attempt = 0; attempt < 30; attempt++) {
      if (await evaluate('[...document.images].filter(image => image.getAttribute("src")).every(image => image.complete && image.naturalWidth > 0)')) break;
      await pause(100);
    }
    const images = await evaluate('[...document.images].filter(image => image.getAttribute("src")).map(image => ({src:image.src,complete:image.complete,width:image.naturalWidth}))');
    assert.ok(images.every(image => image.complete && image.width > 0), JSON.stringify(images));
    checks.push('Packaged launch, sandboxed renderer, local-only UI, preserved save and loaded images');
    for (const page of ['quests', 'journal', 'habits', 'history', 'clock-tools', 'notifications', 'settings', 'camp']) {
      await click(`[data-page="${page}"]`);
      assert.equal(await evaluate('document.querySelector("#view").dataset.page'), page);
    }
    checks.push('Every workspace route renders');
    await click('[data-action="focus"][data-id="release-smoke"]');
    assert.equal((await loaded()).timer.quest, 'release-smoke');
    await click('[data-action="pause"]');
    assert.equal((await loaded()).timer.started, null);
    await stop();
    await start();
    assert.equal((await loaded()).timer.started, null);
    checks.push('Focus starts, pauses and survives a clean restart');
    const backup = await evaluate('window.wayfarerProgress.snapshot()');
    assert.ok(backup.id);
    const preview = await evaluate(`window.wayfarerProgress.previewBackup(${JSON.stringify(backup.id)})`);
    assert.ok(preview.token);
    const restored = await evaluate(`window.wayfarerProgress.restore(${JSON.stringify(preview.token)})`);
    assert.equal(restored.state.journal[today], 'Synthetic release journal');
    checks.push('Backup snapshot, preview and restore preserve synthetic data');
    assert.equal(remoteRequests.length, 0, JSON.stringify(remoteRequests));
    assert.deepEqual(errors, []);
    await stop();
    await start();
    assert.equal((await loaded()).quests[0].id, 'release-smoke');
    assert.equal((await loaded()).journal[today], 'Synthetic release journal');
    assert.equal((await loaded()).timer, null);
    await stop();
    checks.push('Restored task and journal survive relaunch; restored timers stay stopped');
    fs.writeFileSync(path.join(directory, 'results.json'), JSON.stringify({ executable, checks, errors, remoteRequests }, null, 2));
    console.log(JSON.stringify({ directory, checks }, null, 2));
  } catch (error) {
    try { fs.writeFileSync(path.join(directory, 'dom-failure.json'), JSON.stringify(await evaluate('({page:document.querySelector("#view")?.dataset.page,dialogs:[...document.querySelectorAll("dialog[open],.onboarding-overlay")].map(node=>node.textContent),body:document.body.innerText.slice(0,2000)})'), null, 2)); } catch {}
    try { await stop(); } catch {}
    fs.writeFileSync(path.join(directory, 'failure.txt'), error.stack);
    throw error;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
