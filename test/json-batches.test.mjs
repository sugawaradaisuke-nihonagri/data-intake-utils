import assert from 'node:assert/strict';
import test from 'node:test';
import { buildJsonBatches, iterateJsonBatches } from '../src/json-batches.ts';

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

test('yields an exact byte fit without asking for the next input', () => {
  const pulls = [];
  function* records() {
    for (const label of ['葉', 'x', 'y']) {
      pulls.push(label);
      yield label;
    }
  }

  const batches = iterateJsonBatches(records(), 7);
  assert.deepEqual(pulls, []);
  assert.deepEqual(batches.next(), { value: '["葉"]', done: false });
  assert.deepEqual(pulls, ['葉']);
  assert.deepEqual(Array.from(batches), ['["x"]', '["y"]']);
});

test('reads at most one extra record to find a boundary and closes on early exit', () => {
  const pulled = [];
  let closed = false;
  function* records() {
    try {
      for (const number of [10, 20, 30]) {
        pulled.push(number);
        yield number;
      }
    } finally {
      closed = true;
    }
  }

  for (const batch of iterateJsonBatches(records(), 6)) {
    assert.equal(batch, '[10]');
    break;
  }
  assert.deepEqual(pulled, [10, 20]);
  assert.equal(closed, true);
});

test('reports a late bad item at its original index and closes the input', () => {
  let closed = false;
  function* records() {
    try {
      yield '葉';
      yield '🍋';
    } finally {
      closed = true;
    }
  }

  const batches = iterateJsonBatches(records(), 7);
  assert.equal(batches.next().value, '["葉"]');
  assert.throws(() => batches.next(), /index 1 needs 8 bytes/);
  assert.equal(closed, true);
  assert.throws(() => buildJsonBatches(['葉', '🍋'], 7), /index 1 needs 8 bytes/);
});
