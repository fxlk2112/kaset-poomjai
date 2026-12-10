const {test} = require('node:test');
const assert = require('node:assert/strict');
const {calendarDates, shiftDateMonth} = require('../js/date-picker.js');

const date = value => new Date(value + 'T00:00:00Z');
const iso = value => value.toISOString().slice(0, 10);

test('calendar weeks begin on Monday and keep ISO leap dates', () => {
  const days = calendarDates(date('2024-02-18'));
  assert.deepEqual(days.slice(0, 7), ['', '', '', '2024-02-01', '2024-02-02', '2024-02-03', '2024-02-04']);
  assert.deepEqual(days.slice(-7), ['2024-02-26', '2024-02-27', '2024-02-28', '2024-02-29', '', '', '']);
  assert.equal(calendarDates(date('2026-02-01')).filter(Boolean).length, 28);
});

test('month navigation clamps long months and crosses the year without timezone drift', () => {
  assert.equal(iso(shiftDateMonth(date('2024-01-31'), 1)), '2024-02-29');
  assert.equal(iso(shiftDateMonth(date('2024-02-29'), 12)), '2025-02-28');
  assert.equal(iso(shiftDateMonth(date('2026-12-31'), 1)), '2027-01-31');
  assert.equal(iso(shiftDateMonth(date('0001-02-01'), -1)), '0001-01-01');
  assert.equal(calendarDates(date('2026-08-01')).length, 42);
});
