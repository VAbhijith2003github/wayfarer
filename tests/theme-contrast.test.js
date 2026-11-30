const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const files = ['style.css', 'design.css', 'productivity.css'].map(name =>
  fs.readFileSync(path.join(__dirname, '../src/renderer/styles', name), 'utf8'));
const base = {}, palettes = new Map();
for (const css of files) for (const match of css.matchAll(/:root(?:\[data-theme="([^"]+)"\])?\s*\{([^}]+)\}/g)) {
  const declarations = Object.fromEntries([...match[2].matchAll(/(--[\w-]+)\s*:\s*([^;\n]+)/g)].map(([, name, value]) => [name, value.trim()]));
  if (match[1]) palettes.set(match[1], { ...palettes.get(match[1]), ...declarations });
  else Object.assign(base, declarations);
}
const themes = ['porcelain', 'slate', 'ocean', 'mist', 'warm-paper', 'graphite', 'plum-smoke', 'editor-dark', 'studio-white', 'studio-black'];
function luminance(value) {
  let hex = value.replace('#', '');
  if (hex.length === 3) hex = [...hex].map(character => character.repeat(2)).join('');
  assert.match(hex, /^[0-9a-f]{6}$/i);
  const channels = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return channels.reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
}
function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => a - b);
  return (values[1] + .05) / (values[0] + .05);
}

test('all themes keep primary text, supporting text and action labels legible', () => {
  for (const theme of themes) {
    const values = { ...base, ...palettes.get(theme) };
    for (const [foreground, background] of [['--ink', '--panel'], ['--muted', '--panel'], ['--accent-ink', '--accent']]) {
      const ratio = contrast(values[foreground], values[background]);
      assert.ok(ratio >= 4.5, `${theme}: ${foreground}/${background} contrast ${ratio.toFixed(2)}`);
    }
  }
});

test('today date labels stay legible in every habit-tracker theme', () => {
  const rule = files[2].match(/\.habits-table thead \.habit-today \.habit-date-number\s*\{([^}]+)\}/)[1];
  const foreground = rule.match(/(?:^|;)\s*color:\s*var\((--[\w-]+)\)/)[1];
  const background = rule.match(/background:\s*var\((--[\w-]+)\)/)[1];
  for (const theme of themes) {
    const values = { ...base, ...palettes.get(theme) }, ratio = contrast(values[foreground], values[background]);
    assert.ok(ratio >= 4.5, `${theme}: today's date contrast ${ratio.toFixed(2)}`);
  }
});
