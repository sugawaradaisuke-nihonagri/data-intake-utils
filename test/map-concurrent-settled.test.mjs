import assert from 'node:assert/strict';
import test from 'node:test';
import { mapConcurrentSettled } from '../src/map-concurrent-settled.ts';

test('retains synchronous and asynchronous failures and continues to later items', async () => {
  const results = await mapConcurrentSettled(['sync', 'async', 'valid'], 1, (item, index) => {
    if (item === 'sync') throw undefined;
    if (item === 'async') return Promise.reject('sample rejection');
    return index;
  });
  assert.deepEqual(results, [
    { status: 'rejected', reason: undefined },
    { status: 'rejected', reason: 'sample rejection' },
    { status: 'fulfilled', value: 2 },
  ]);
});

test('honors the limit and assigns outcomes by input order', { timeout: 5000 }, async () => {
  const started = [];
  const gates = Array.from({ length: 3 }, () => Promise.withResolvers());
  const startedThird = Promise.withResolvers();
  const results = mapConcurrentSettled([0, 1, 2], 2, index => {
    started.push(index);
    if (index === 2) startedThird.resolve();
    return gates[index].promise;
  });

  assert.deepEqual(started, [0, 1]);
  gates[1].reject('second finished first');
  await startedThird.promise;
  assert.deepEqual(started, [0, 1, 2]);
  gates[2].resolve('third');
  gates[0].resolve('first');
  assert.deepEqual(await results, [
    { status: 'fulfilled', value: 'first' },
    { status: 'rejected', reason: 'second finished first' },
    { status: 'fulfilled', value: 'third' },
  ]);
});

test('external abort rejects after active callbacks drain and leaves queued items untouched', async () => {
  const controller = new AbortController();
  const reason = new Error('sample batch cancelled');
  const inFlight = Promise.withResolvers();
  const started = [];
  const results = mapConcurrentSettled([0, 1], 1, item => {
    started.push(item);
    return inFlight.promise;
  }, { signal: controller.signal });
  let rejected = false;
  const expected = assert.rejects(results, error => {
    rejected = true;
    return error === reason;
  });

  controller.abort(reason);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(rejected, false);
  inFlight.reject(new Error('sample callback failed after abort'));
  await expected;
  assert.deepEqual(started, [0]);
});

test('empty input returns no outcomes and invalid batch options reject', async () => {
  assert.deepEqual(await mapConcurrentSettled([], 1, () => assert.fail()), []);
  await assert.rejects(mapConcurrentSettled([1], 0, () => assert.fail()), RangeError);
  const reason = new Error('sample batch already cancelled');
  await assert.rejects(mapConcurrentSettled([1], 1, () => assert.fail(), {
    signal: AbortSignal.abort(reason),
  }), error => error === reason);
});
