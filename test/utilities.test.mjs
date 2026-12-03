import assert from 'node:assert/strict';
import test from 'node:test';
import { cronToJa } from '../src/cron-jst.ts';
import { startEarly } from '../src/start-early.ts';

test('Monday evening UTC becomes Tuesday morning in Japan', () => {
  assert.deepEqual(cronToJa('17 19 * * 1'), {
    utc: '17 19 * * 1', jst: '毎週 火 04:17', parsed: true,
  });
});

test('unsupported cron syntax is returned with its time zone', () => {
  const input = '*/5 * * * *';
  assert.deepEqual(cronToJa(input), { utc: input, jst: input + '（UTC）', parsed: false });
});

test('callers can observe a failure even after starting the promise early', async () => {
  const original = Promise.reject(new Error('sample error'));
  const pending = startEarly(original);
  assert.equal(original, pending);
  await assert.rejects(pending, /sample error/);
});
