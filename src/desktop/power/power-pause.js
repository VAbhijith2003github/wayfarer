'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { makeSleepPause, applySleepPause } = require('../../domain/sleep-pause');
function createPowerPause({ directory, store, powerMonitor, send, now = Date.now }) {
  const file = path.join(directory, 'sleep-pause.json');
  let pending = null;
  try { pending = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const protect = state => { if (pending) applySleepPause(state, pending); return state; };
  function suspend() {
    try {
      const state = store.load().state;
      const event = makeSleepPause(state, now(), randomUUID);
      if (!event) return;
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(event), { flush: true });
      fs.renameSync(file + '.tmp', file);
      pending = event;
      protect(state); store.save(state);
      send(event);
      // The renderer sends the SDK transaction when available. Its durable
      // command keeps the original suspension timestamp for the wake retry.
    } catch (error) { console.warn('Could not save sleep pause:', error.message); }
  }
  powerMonitor.on('suspend', suspend);
  powerMonitor.on('resume', () => send(pending));
  return { protect, pending: () => pending, acknowledge(id) {
    if (pending?.id !== id) return;
    fs.rmSync(file, { force: true }); pending = null;
  } };
}
module.exports = { createPowerPause };
