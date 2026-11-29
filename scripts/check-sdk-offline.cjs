'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
if (!process.env.WAYFARER_TEST_EMAIL || !process.env.WAYFARER_TEST_PASSWORD) throw Error('Set WAYFARER_TEST_EMAIL and WAYFARER_TEST_PASSWORD for the configured test account.');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-sdk-proof-'));
const root = path.resolve(__dirname, '..');
const env = { ...process.env, WF_PROOF_PROFILE: profile,
  WF_PROOF_EMAIL: process.env.WAYFARER_TEST_EMAIL, WF_PROOF_PASSWORD: process.env.WAYFARER_TEST_PASSWORD };
delete env.ELECTRON_RUN_AS_NODE;
try {
  for (const phase of ['seed', 'restore']) {
    const result = spawnSync(require('electron'), [path.join(root, 'tests/native-cloud-check.cjs')], {
      cwd: root, env: { ...env, WF_PROOF_PHASE: phase }, encoding: 'utf8', timeout: 42000, windowsHide: true
    });
    process.stdout.write(result.stdout || '');
    if (result.error || result.status !== 0) throw Error('Native SDK offline check failed during ' + phase + '.');
  }
} finally {
  // This directory was created by this process; never accept a profile path
  // supplied by the caller as a cleanup target.
  if (path.dirname(path.resolve(profile)) !== path.resolve(os.tmpdir()) || !path.basename(profile).startsWith('wayfarer-sdk-proof-')) throw Error('Unexpected temporary profile.');
  fs.rmSync(profile, { recursive: true, force: true });
}
