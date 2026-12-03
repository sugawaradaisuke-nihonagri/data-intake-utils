import assert from 'node:assert/strict';
import test from 'node:test';
import { packTextRows, unpackTextRows } from '../src/pack-text-rows.ts';

const jsonBytes = value => Buffer.byteLength(JSON.stringify(value), 'utf8');

test('packs a generated table and restores it after JSON transport', t => {
  const colors = ['深い青', '明るい緑', '淡いオレンジ'];
  const rows = Array.from({ length: 1000 }, (_, i) => [
    `sample-${i}`, colors[i % colors.length], '繰り返し使用する表示テキスト',
  ]);
  const packed = packTextRows(rows);
  const originalBytes = jsonBytes(rows);
  const packedBytes = jsonBytes(packed);
  assert.ok(packedBytes < originalBytes);
  assert.deepEqual(unpackTextRows(JSON.parse(JSON.stringify(packed))), rows);
  t.diagnostic(`UTF-8 JSON: ${originalBytes} -> ${packedBytes} bytes`);
});

test('retains raw rows when dictionary overhead would outweigh savings', () => {
  for (const rows of [[], [['x'], ['x']], [['一意の値', 'another unique value'], []]]) {
    assert.deepEqual(packTextRows(rows), rows);
    assert.deepEqual(unpackTextRows(JSON.parse(JSON.stringify(packTextRows(rows)))), rows);
  }
});

test('preserves row lengths, empty strings, unusual keys, numeric text and escaping', () => {
  const cells = ['', '__proto__', 'constructor', '0', '-1', '"', 'a\nb', '🍋', '\ud800'];
  const rows = [[], [''], ...Array.from({ length: 128 }, () => [...cells]), ['end']];
  const packed = packTextRows(rows);
  assert.deepEqual(unpackTextRows(JSON.parse(JSON.stringify(packed))), rows);
});

test('rejects malformed envelopes and invalid dictionary references', () => {
  for (const value of [
    null, {}, [null], [[0]], { dictionary: [1], rows: [] },
    { dictionary: [], rows: 'text' }, { dictionary: [], rows: [null] },
    ...[-1, 0.5, 1, null, false].map(cell => ({ dictionary: ['only'], rows: [[cell]] })),
  ]) {
    assert.throws(() => unpackTextRows(value));
  }
});
