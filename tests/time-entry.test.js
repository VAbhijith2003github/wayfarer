const test = require('node:test');
const assert = require('node:assert/strict');
const { readAppTime, displayTimeDraft } = require('../src/domain/time-entry');

test('compact clock entry preserves the selected period', () => {
  assert.equal(readAppTime('300', 'AM'), '03:00');
  assert.equal(readAppTime('0300', 'PM'), '15:00');
  assert.equal(readAppTime('1500'), '15:00');
  assert.equal(readAppTime('0000'), '00:00');
  assert.equal(readAppTime('1260', 'PM'), '');
  assert.equal(readAppTime('1300', 'PM'), '');
});

test('colon appears as soon as compact time is complete without interrupting 0300', () => {
  assert.equal(displayTimeDraft('300', 'AM', true), '3:00');
  assert.equal(displayTimeDraft('030', 'AM', true), '030');
  assert.equal(displayTimeDraft('0300', 'AM', true), '3:00');
  assert.equal(displayTimeDraft('300', '', false), '03:00');
  assert.equal(displayTimeDraft('030', '', false), '030');
  assert.equal(displayTimeDraft('0300', '', false), '03:00');
  assert.equal(displayTimeDraft('1230', 'PM', true), '12:30');
  assert.equal(displayTimeDraft('2960', '', false), '2960');
});

test('manual colon stays in place until both minute digits are entered', () => {
  for (const twelve of [false, true]) {
    const period = twelve ? 'AM' : '';
    assert.equal(displayTimeDraft('11:', period, twelve), '11:');
    assert.equal(displayTimeDraft('11:1', period, twelve), '11:1');
    assert.equal(displayTimeDraft('11:10', period, twelve), '11:10');
    assert.equal(displayTimeDraft('1110', period, twelve), '11:10');
  }
  assert.equal(displayTimeDraft('3:0', 'PM', true), '3:0');
  assert.equal(displayTimeDraft('3:00', 'PM', true), '3:00');
  assert.equal(readAppTime('11:10', 'PM'), '23:10');
});

test('ambiguous three-digit prefixes wait for a fourth digit', () => {
  for (const prefix of ['030', '110', '111', '222']) {
    assert.equal(displayTimeDraft(prefix, '', false), prefix);
  }
  assert.equal(displayTimeDraft('1100', '', false), '11:00');
  assert.equal(displayTimeDraft('1110', '', false), '11:10');
  assert.equal(displayTimeDraft('2220', '', false), '22:20');
  assert.equal(displayTimeDraft('300', '', false), '03:00');
});
