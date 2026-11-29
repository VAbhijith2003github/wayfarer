'use strict';
const fs = require('node:fs');
const path = require('node:path');

function createCloudSessionStore(directory, safeStorage, filename = 'cloud-session.bin') {
  const file = path.join(directory, filename);
  const available = () => safeStorage.isEncryptionAvailable() && (!safeStorage.getSelectedStorageBackend || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  return {
    available,
    load() {
      if (!available() || !fs.existsSync(file)) return null;
      try { return JSON.parse(safeStorage.decryptString(fs.readFileSync(file))); }
      catch { return null; }
    },
    save(session) {
      if (!available()) throw Error('Windows credential protection is unavailable. Sign-in cannot be remembered safely.');
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(session)), { flush: true, mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
    },
    clear() {
      for (const target of [file, file + '.tmp']) fs.rmSync(target, { force: true });
    }
  };
}
module.exports = { createCloudSessionStore };
