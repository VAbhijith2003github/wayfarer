'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const pacificDay = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const paused = message => Object.assign(Error(message + ' Your changes remain saved on this device.'), { code: 'quota' });

// Shared by every profile on this computer. This is a conservative traffic
// allowance, not Google's billing meter or a project-wide quota guarantee.
function createCloudSafety({ directory, projectId, now = Date.now, readLimit = 5000, writeLimit = 2000, burstLimit = 60 } = {}) {
  const file = directory && path.join(directory, createHash('sha256').update(projectId).digest('hex').slice(0, 24) + '.json');
  let memory;
  function change(update) {
    let descriptor, temporary;
    try {
      if (file) {
        fs.mkdirSync(directory, { recursive: true });
        // Fail closed if another instance owns the lock. No blocking retry loop.
        descriptor = fs.openSync(file + '.lock', 'wx');
      }
      let state = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : memory;
      const day = pacificDay(now());
      if (!state || state.day !== day) state = { day, reads: 0, writes: 0, burst: [] };
      if (!Number.isSafeInteger(state.reads) || !Number.isSafeInteger(state.writes) || !Array.isArray(state.burst)) throw Error('Invalid allowance');
      const result = update(state);
      if (file) {
        temporary = file + '.' + randomUUID() + '.tmp';
        fs.writeFileSync(temporary, JSON.stringify(state), { flag: 'wx', flush: true });
        fs.renameSync(temporary, file);
      } else memory = state;
      return result;
    } catch (error) {
      if (error.code === 'quota') throw error;
      throw paused('Cloud sync paused because its traffic allowance could not be safely checked.');
    } finally {
      if (temporary && fs.existsSync(temporary)) fs.unlinkSync(temporary);
      if (descriptor !== undefined) { fs.closeSync(descriptor); fs.unlinkSync(file + '.lock'); }
    }
  }
  function reserve(reads = 0, writes = 0, request = true) {
    if (![reads, writes].every(n => Number.isSafeInteger(n) && n >= 0)) throw Error('Invalid traffic estimate.');
    return change(state => {
      if (state.quota || state.reads + reads > readLimit || state.writes + writes > writeLimit) throw paused('Cloud sync paused until the next Pacific day to protect the daily allowance.');
      state.burst = state.burst.filter(time => time > now() - 60000);
      if (request && state.burst.length >= burstLimit) throw paused('Cloud sync paused after too many requests. Wait a minute before retrying.');
      if (request) state.burst.push(now());
      state.reads += reads; state.writes += writes;
      return { day: state.day, reads: state.reads, writes: state.writes };
    });
  }
  return {
    reserve,
    quota() { change(state => { state.quota = true; }); },
    // Refund only a known unused initial query reservation, never failed writes.
    refund(reads) { change(state => { state.reads = Math.max(0, state.reads - Math.max(0, reads)); }); },
    check() { return reserve(0, 0, false); }
  };
}
module.exports = { createCloudSafety, pacificDay };
