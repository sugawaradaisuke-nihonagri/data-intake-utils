import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsvLines } from '../src/parse-records.ts';
import { stringifyCsv } from '../src/stringify-csv.ts';

test('writes CRLF records and escapes delimiters, quotes and embedded newlines', () => {
  const rows = [['色', 'label'], ['緑,青', 'we said "yes"'], ['a\rb', 'c\nd', 'e\r\nf']];
  const csv = stringifyCsv(rows);
  assert.equal(csv, '色,label\r\n"緑,青","we said ""yes"""\r\n"a\rb","c\nd","e\r\nf"\r\n');
  assert.deepEqual(parseCsvLines(csv), rows);
});

test('represents a single empty cell and a final all-empty record', () => {
  assert.equal(stringifyCsv([]), '');
  assert.equal(stringifyCsv([['']]), '""\r\n');
  const rows = [[''], ['  ', ''], ['a', '', 'b'], ['', '']];
  assert.deepEqual(parseCsvLines(stringifyCsv(rows)), rows);
});

test('preserves a leading BOM, whitespace, numeric strings and literal formula text', () => {
  const rows = [['\uFEFFtag', '  text  ', '003', '=1+2']];
  const csv = stringifyCsv(rows);
  assert.equal(csv, '"\uFEFFtag",  text  ,003,=1+2\r\n');
  assert.deepEqual(parseCsvLines(csv), rows);
});

test('rejects zero-column rows instead of silently converting them to an empty field', () => {
  assert.throws(() => stringifyCsv([['ok'], []]), RangeError);
});
