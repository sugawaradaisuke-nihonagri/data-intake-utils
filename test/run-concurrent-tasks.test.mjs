import assert from 'node:assert/strict';
import test from 'node:test';
import { runConcurrentTasks } from '../src/run-concurrent-tasks.ts';

test('runs heterogeneous tasks within the limit and keeps their positional order', async () => {
  const started = [];
  const gates = Array.from({ length: 2 }, () => Promise.withResolvers());
  const thirdStarted = Promise.withResolvers();
  const result = runConcurrentTasks([
    () => {
      started.push(0);
      return gates[0].promise;
    },
    () => {
      started.push(1);
      return gates[1].promise;
    },
    () => {
      started.push(2);
      thirdStarted.resolve();
      return { accepted: true };
    },
  ], 2);

  assert.deepEqual(started, [0, 1]);
  gates[1].resolve('label');
  await thirdStarted.promise;
  gates[0].resolve(7);
  assert.deepEqual(await result, [7, 'label', { accepted: true }]);
});

test('keeps each result tied to the task supplied when the call started', async () => {
  const tasks = [
    () => {
      tasks[1] = () => 100;
      return 'first';
    },
    () => 'original second',
  ];
  assert.deepEqual(await runConcurrentTasks(tasks, 1), ['first', 'original second']);
});

test('forwards the signal and drains the running task on cancellation', async () => {
  const controller = new AbortController();
  const pending = Promise.withResolvers();
  const reason = new Error('stop intake tasks');
  const result = runConcurrentTasks([
    signal => {
      assert.equal(signal, controller.signal);
      return pending.promise;
    },
    () => assert.fail('a queued task started after abort'),
  ], 1, { signal: controller.signal });

  let settled = false;
  const rejected = assert.rejects(result, error => {
    settled = true;
    return error === reason;
  });
  controller.abort(reason);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled, false);
  pending.resolve();
  await rejected;
});

test('handles an empty tuple and rejects invalid limits or pre-cancelled calls', async () => {
  assert.deepEqual(await runConcurrentTasks([], 3), []);
  await assert.rejects(runConcurrentTasks([], 0), RangeError);
  const reason = new Error('already cancelled');
  await assert.rejects(
    runConcurrentTasks([() => assert.fail()], 1, { signal: AbortSignal.abort(reason) }),
    error => error === reason,
  );
});
