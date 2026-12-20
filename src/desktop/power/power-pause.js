'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { applySleepPause } = require('../../domain/sleep-pause');
function createPowerPause({ directory }) {
  const file = path.join(directory, 'sleep-pause.json');
  let pending = null;
  try { pending = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const protect = state => { if (pending) applySleepPause(state, pending); return state; };
  // Do not pause running timers on sleep. Keep reading old markers so a pause
  // recorded by an earlier version can still be recovered and acknowledged.
  return { protect, pending: () => pending, acknowledge(id) {
    if (pending?.id !== id) return;
    fs.rmSync(file, { force: true }); pending = null;
  } };
}
module.exports = { createPowerPause };
