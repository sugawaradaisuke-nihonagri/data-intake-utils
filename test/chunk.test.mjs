import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkIds, encodedLength } from '../src/chunk-ids.ts';

test('preserves input order and repeated values across the count limit', () => {
  assert.deepEqual(chunkIds([4, 4, 3, 2, 1], 2, 100), [[4, 4], [3, 2], [1]]);
});

test('uses the encoded length and accepts a group exactly at the budget', () => {
  assert.equal(encodedLength('あ'), 18);
  assert.equal(encodedLength(' '), 12);
  assert.deepEqual(chunkIds(['あ', ' ', 'x'], 10, 30), [['あ', ' '], ['x']]);
});

test('keeps an oversized value on its own', () => {
  assert.deepEqual(chunkIds(['a', '💡💡', 'a'], 10, 20), [['a'], ['💡💡'], ['a']]);
});

test('an empty list returns no groups and a nonpositive count limit is rejected', () => {
  assert.deepEqual(chunkIds([], 2, 30), []);
  assert.throws(() => chunkIds([1], 0, 30));
});
