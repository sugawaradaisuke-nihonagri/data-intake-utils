import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkIds } from '../src/chunk-ids.ts';
import { parseCsvLines } from '../src/parse-records.ts';

test('reads quoted commas, doubled quotes and embedded line breaks', () => {
  const csv = 'item,note\r\n"blue, tile","first line\r\nthen ""second"" line"\r\n';
  assert.deepEqual(parseCsvLines(csv), [
    ['item', 'note'],
    ['blue, tile', 'first line\r\nthen "second" line'],
  ]);
});

test('keeps empty cells including the final column of an unterminated row', () => {
  assert.deepEqual(parseCsvLines('a,,c\nx,y,'), [['a', '', 'c'], ['x', 'y', '']]);
});

test('empty input returns no records', () => {
  assert.deepEqual(parseCsvLines(''), []);
});

test('removes only the initial BOM and keeps BOM characters in field data', () => {
  assert.deepEqual(parseCsvLines('\uFEFF'), []);
  assert.deepEqual(parseCsvLines('\uFEFF"色",名\n青,\uFEFFいろ'), [
    ['色', '名'], ['青', '\uFEFFいろ'],
  ]);
  assert.deepEqual(parseCsvLines('"\uFEFFtext"'), [['\uFEFFtext']]);
});

test('keeps a final record made of empty or whitespace cells', () => {
  assert.deepEqual(parseCsvLines('x\n,,'), [['x'], ['', '', '']]);
  assert.deepEqual(parseCsvLines('""'), [['']]);
  assert.deepEqual(parseCsvLines('  ,\t'), [['  ', '\t']]);
});

test('accepts CR, LF and CRLF records without adding a trailing blank row', () => {
  for (const separator of ['\r', '\n', '\r\n']) {
    assert.deepEqual(parseCsvLines(`"a\rb\nc\r\nd"${separator}${separator}z${separator}`),
      [['a\rb\nc\r\nd'], [''], ['z']]);
  }
});

test('the README example batches a CSV column by encoded length', () => {
  const [, ...rows] = parseCsvLines('label,note\n"青,空",sample\n森,sample');
  assert.deepEqual(chunkIds(rows.map(([label]) => label), 10, 40), [['青,空'], ['森']]);
});
