import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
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

test('a pre-aborted signal starts no calls, even with empty input', async () => {
  const reason = new Error('sample cancelled before start');
  const signal = AbortSignal.abort(reason);
  for (const items of [[1, 2], []]) {
    await assert.rejects(mapConcurrent(items, 2, () => assert.fail(), { signal }),
      error => error === reason);
  }
  assert.deepEqual(getEventListeners(signal, 'abort'), []);
});

test('abort stops the queue and drains both in-flight callbacks', async () => {
  const controller = new AbortController();
  const reason = new Error('sample batch cancelled');
  const started = [];
  const gates = Array.from({ length: 2 }, () => Promise.withResolvers());
  const result = mapConcurrent([0, 1, 2, 3], 2, index => {
    started.push(index);
    return gates[index].promise;
  }, { signal: controller.signal });

  let settled = false;
  const rejection = assert.rejects(result, error => {
    settled = true;
    return error === reason;
  });
  controller.abort(reason);
  gates[0].reject(new Error('sample callback failed after abort'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled, false);
  assert.deepEqual(started, [0, 1]);
  gates[1].resolve(1);
  await rejection;
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('later abort preserves a callback error already observed', async () => {
  const controller = new AbortController();
  const failure = new Error('sample callback failed first');
  const gate = Promise.withResolvers();
  const result = mapConcurrent([0, 1], 2, index => {
    if (index === 0) return gate.promise;
    throw failure;
  }, { signal: controller.signal });
  const rejection = assert.rejects(result, error => error === failure);
  controller.abort(new Error('abort came later'));
  gate.resolve(0);
  await rejection;
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('successful work removes its abort listener', async () => {
  const controller = new AbortController();
  assert.deepEqual(await mapConcurrent([1], 2, num => num, { signal: controller.signal }), [1]);
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});
