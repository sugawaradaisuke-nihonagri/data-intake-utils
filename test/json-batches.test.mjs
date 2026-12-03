import assert from 'node:assert/strict';
import test from 'node:test';
import { buildJsonBatches } from '../src/json-batches.ts';

test('includes both brackets and commas and accepts an exact UTF-8 fit', () => {
  assert.deepEqual(buildJsonBatches(['a', 'b', 'c'], 9), ['["a","b"]', '["c"]']);
  assert.deepEqual(buildJsonBatches(['a', 'b', 'c'], 8), ['["a"]', '["b"]', '["c"]']);
  assert.deepEqual(buildJsonBatches(['葉'], 7), ['["葉"]']);
});

test('preserves nested values, escapes, unicode and input order across batches', () => {
  const values = [null, true, 15, ['🍋', 'a"b'], { note: '\n' }, {}, 'é', '🫐'];
  const bodies = buildJsonBatches(values, 24);
  assert.deepEqual(bodies.flatMap(body => JSON.parse(body)), values);
  assert.ok(bodies.every(body => Buffer.byteLength(body, 'utf8') <= 24));
});

test('returns no bodies for empty input and rejects impossible limits and items', () => {
  assert.deepEqual(buildJsonBatches([], 2), []);
  for (const limit of [0, 1, -1, 2.5, NaN, Infinity]) {
    assert.throws(() => buildJsonBatches([], limit), RangeError);
  }
  assert.throws(() => buildJsonBatches([1, '🍋'], 7), /index 1 needs 8 bytes/);
  assert.throws(() => buildJsonBatches([undefined], 8), /index 0/);
});

test('serializes each input only once even when it starts a new batch', () => {
  let accesses = 0;
  const item = { get label() { accesses++; return 'blue'; } };
  assert.deepEqual(buildJsonBatches([item, item], 18), ['[{"label":"blue"}]', '[{"label":"blue"}]']);
  assert.equal(accesses, 2);
});
