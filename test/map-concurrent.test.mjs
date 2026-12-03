import assert from 'node:assert/strict';
import test from 'node:test';
import { mapConcurrent } from '../src/map-concurrent.ts';

test('limits active calls and returns results in input order', async () => {
  const started = [];
  const gates = Array.from({ length: 4 }, () => Promise.withResolvers());
  const startedThird = Promise.withResolvers();
  const startedFourth = Promise.withResolvers();
  const result = mapConcurrent(['a', 'b', 'c', 'd'], 2, async (item, index) => {
    started.push(index);
    if (index === 2) startedThird.resolve();
    if (index === 3) startedFourth.resolve();
    await gates[index].promise;
    return item.toUpperCase();
  });
  assert.deepEqual(started, [0, 1]);
  gates[1].resolve();
  await startedThird.promise;
  assert.deepEqual(started, [0, 1, 2]);
  gates[2].resolve();
  await startedFourth.promise;
  gates[3].resolve();
  gates[0].resolve();
  assert.deepEqual(await result, ['A', 'B', 'C', 'D']);
});

test('stops scheduling after a failure and drains the in-flight callback', async () => {
  const started = [];
  const pending = Promise.withResolvers();
  const error = new Error('sample row failed');
  const result = mapConcurrent([0, 1, 2, 3], 2, (item) => {
    started.push(item);
    if (item === 1) throw error;
    return pending.promise;
  });
  let settled = false;
  const rejected = assert.rejects(result, failure => {
    settled = true;
    return failure === error;
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled, false);
  pending.reject(new Error('second failure'));
  await rejected;
  assert.deepEqual(started, [0, 1]);
});

test('supports synchronous values, empty inputs and limits larger than the input', async () => {
  assert.deepEqual(await mapConcurrent([2, 3], 8, num => num * 2), [4, 6]);
  assert.deepEqual(await mapConcurrent([], 1, () => assert.fail()), []);
  for (const invalid of [0, -1, 1.5, Infinity, NaN]) {
    await assert.rejects(mapConcurrent([], invalid, () => 0), RangeError);
  }
});
