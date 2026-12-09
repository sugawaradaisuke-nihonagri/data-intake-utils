import assert from 'node:assert/strict';
import test from 'node:test';
import { compareCalendarDates, parseCalendarDate } from '../src/parse-calendar-date.ts';

test('normalizes import dates including the first and last supported years', () => {
  for (const [input, expected] of [
    ['0001/1/1', '0001-01-01'], ['0099/02/3', '0099-02-03'],
    ['2000-02-29', '2000-02-29'], ['2024/2/29', '2024-02-29'],
    ['2026/04/30', '2026-04-30'], ['9999-12-31', '9999-12-31'],
  ]) {
    assert.equal(parseCalendarDate(input), expected);
  }
});

test('checks the Gregorian calendar instead of rolling invalid days forward', () => {
  for (const value of [
    '1900-02-29', '2100/2/29', '2024-02-30', '2026-04-31', '2026/9/31',
    '2026/0/1', '2026/13/1', '2026/1/0', '0000-01-01', '10000/1/1',
  ]) {
    assert.equal(parseCalendarDate(value), null);
  }
});

test('accepts only the specified date spellings and does not coerce other values', () => {
  for (const value of [
    '2026-1-02', '2026-01-2', '2026/1-02', '12/3/2026', '2026.01.02',
    ' 2026-01-02', '2026-01-02\n', '2026-01-02T00:00:00Z', '', null, 20260102,
  ]) {
    assert.equal(parseCalendarDate(value), null);
  }
});

test('orders validated dates across months, leap days, and supported year boundaries', () => {
  const dates = [
    '2024/3/1', '9999-12-31', '2024-02-29', '2024/2/28', '0001-01-01', '1900-03-01',
  ].map(parseCalendarDate);
  assert.deepEqual(dates.sort(compareCalendarDates), [
    '0001-01-01', '1900-03-01', '2024-02-28', '2024-02-29', '2024-03-01', '9999-12-31',
  ]);

  const yearEnd = parseCalendarDate('2023-12-31');
  const nextYear = parseCalendarDate('2024/1/1');
  assert.equal(compareCalendarDates(yearEnd, nextYear), -1);
  assert.equal(compareCalendarDates(nextYear, yearEnd), 1);
});

test('compares different valid source spellings as the same date', () => {
  assert.equal(compareCalendarDates(parseCalendarDate('2024/2/9'), parseCalendarDate('2024-02-09')), 0);
});
