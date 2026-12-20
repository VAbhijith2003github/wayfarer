'use strict';

function readAppTime(value, period = '') {
  const match = String(value ?? '').trim().match(/^(\d{1,2})(?::?(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return '';
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = (period || match[3] || '').toUpperCase();
  if (minute > 59 || (meridiem ? hour < 1 || hour > 12 : hour > 23)) return '';
  if (meridiem) hour = hour % 12 + (meridiem === 'PM' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function displayTimeDraft(value, period = '', twelve = false) {
  const raw = String(value);
  const digits = raw.replaceAll(':', '');
  // A typed colon fixes the hour/minute boundary. Wait for both minute digits
  // instead of reinterpreting 11:1 as the compact entry 1:11.
  if (raw.includes(':') && !/^\d{1,2}:\d{2}$/.test(raw)) return raw;
  // 0, 1 and 2 can start a four-digit time (0300, 1100, 2220). Do not
  // reinterpret the third digit as minutes before the hour is complete.
  if (digits.length < 3 || (digits.length === 3 && /^[012]/.test(digits))) return raw;
  const time = readAppTime(digits, period);
  if (!time) return raw;
  const [hour, minute] = time.split(':');
  return `${twelve ? Number(hour) % 12 || 12 : hour}:${minute}`;
}

module.exports = { readAppTime, displayTimeDraft };
