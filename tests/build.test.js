const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../dist');

test('built desktop pages reference existing scripts, styles, fonts and application assets', () => {
  for (const name of ['index.html', 'timer.html', 'alarm-popup.html']) {
    const file = path.join(output, 'renderer', name);
    for (const [, reference] of fs.readFileSync(file, 'utf8').matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
      if (/^(#|https?:|data:)/.test(reference)) continue;
      const target = path.resolve(path.dirname(file), reference);
      assert.ok(target.startsWith(output + path.sep), reference);
      assert.ok(fs.existsSync(target), name + ' → ' + reference);
    }
  }
  const css = path.join(output, 'renderer/styles/design.css');
  for (const [, reference] of fs.readFileSync(css, 'utf8').matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.resolve(path.dirname(css), reference)), reference);
  }
  for (const name of ['main.js', 'preload.js', 'assets/icons/wayfarer.ico', 'assets/audio/rain.mp3']) {
    assert.ok(fs.existsSync(path.join(output, name)), name);
  }
  assert.equal(fs.existsSync(path.join(output, 'renderer/react')), false, 'JSX source is not shipped as runtime output');
});
