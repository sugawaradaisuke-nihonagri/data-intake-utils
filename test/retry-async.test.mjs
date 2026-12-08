import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import test from 'node:test';
import { retryAsync } from '../src/retry-async.ts';

test('uses deterministic exponential delays capped by maxDelayMs', async context => {
  context.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const attempts = [];
  const classified = [];
  const controller = new AbortController();
  const transient = new Error('sample read temporarily unavailable');
  const result = retryAsync((attempt, signal) => {
    assert.equal(signal, controller.signal);
    attempts.push([attempt, Date.now()]);
    if (attempt < 5) throw transient;
    return 'sample';
  }, {
    shouldRetry: (error, attempt) => {
      assert.equal(error, transient);
      classified.push(attempt);
      return true;
    },
    maxAttempts: 5,
    initialDelayMs: 4,
    maxDelayMs: 10,
    signal: controller.signal,
  });

  for (const delay of [4, 8, 10, 10]) {
    context.mock.timers.tick(delay - 1);
    await Promise.resolve();
    assert.equal(attempts.length, classified.length);
    context.mock.timers.tick(1);
    await new Promise(resolve => setImmediate(resolve));
  }

  assert.equal(await result, 'sample');
  assert.deepEqual(attempts, [[1, 0], [2, 4], [3, 12], [4, 22], [5, 32]]);
  assert.deepEqual(classified, [1, 2, 3, 4]);
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('permanent errors and exhausted retries preserve the operation error', async () => {
  const permanent = new Error('invalid sample');
  await assert.rejects(retryAsync(attempt => {
    assert.equal(attempt, 1);
    throw permanent;
  }, { shouldRetry: () => false }), error => error === permanent);

  const errors = ['missing sample A', 'missing sample B'].map(message => new Error(message));
  const classified = [];
  await assert.rejects(retryAsync(attempt => Promise.reject(errors[attempt - 1]), {
    initialDelayMs: 0,
    maxAttempts: 2,
    shouldRetry: (error, attempt) => {
      classified.push([error, attempt]);
      return true;
    },
  }), error => error === errors[1]);
  assert.deepEqual(classified, [[errors[0], 1]]);
});

test('abort clears a pending backoff timer and prevents another attempt', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const controller = new AbortController();
  const reason = new Error('sample cancelled while waiting');
  let attempts = 0;
  const result = retryAsync(() => {
    attempts++;
    throw new Error('sample failed');
  }, { shouldRetry: () => true, initialDelayMs: 1000, signal: controller.signal });
  const rejection = assert.rejects(result, error => error === reason);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 1);
  controller.abort(reason);

  await rejection;
  context.mock.timers.runAll();
  await Promise.resolve();
  assert.equal(attempts, 1);
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('pre-abort and an abort during a cooperative operation prevent retries', async () => {
  const reason = new Error('sample cancelled');
  const noRetry = () => assert.fail('cancelled attempts must not enter the classifier');
  await assert.rejects(retryAsync(() => assert.fail('attempt started after abort'), {
    shouldRetry: noRetry,
    signal: AbortSignal.abort(reason),
  }), error => error === reason);

  const gate = Promise.withResolvers();
  const controller = new AbortController();
  const result = retryAsync((attempt, signal) => {
    assert.equal(attempt, 1);
    assert.equal(signal, controller.signal);
    return gate.promise;
  }, { shouldRetry: noRetry, signal: controller.signal });
  const rejection = assert.rejects(result, error => error === reason);
  controller.abort(reason);
  gate.reject(new Error('sample operation unwound'));
  await rejection;
});

test('invalid options fail before executing the operation', async () => {
  const operation = () => assert.fail('invalid options must be rejected before work');
  for (const overrides of [{ maxAttempts: 0 }, { maxAttempts: 1.5 }, { initialDelayMs: -1 },
    { maxDelayMs: Infinity }, { initialDelayMs: 2_147_483_648 }]) {
    await assert.rejects(retryAsync(operation, { shouldRetry: () => false, ...overrides }), RangeError);
  }
  await assert.rejects(retryAsync(operation, {}), TypeError);
});
