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

test('the README example batches a CSV column by encoded length', () => {
  const [, ...rows] = parseCsvLines('label,note\n"青,空",sample\n森,sample');
  assert.deepEqual(chunkIds(rows.map(([label]) => label), 10, 40), [['青,空'], ['森']]);
});
