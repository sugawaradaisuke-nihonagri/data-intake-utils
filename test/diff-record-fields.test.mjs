import assert from 'node:assert/strict';
import test from 'node:test';
import { diffRecordFields } from '../src/diff-record-fields.ts';

test('reports selected changes in order without duplicating repeated keys', () => {
  const before = Object.freeze({ label: 'blue', count: 1n, ignored: 'original' });
  const after = Object.freeze({ label: 'red', count: 1n, ignored: 'different' });
  assert.deepEqual(diffRecordFields(before, after, ['count', 'label', 'label']), [
    { key: 'label', before: 'blue', after: 'red' },
  ]);
});

test('uses shallow SameValue equality and exposes removed optional values', () => {
  const shared = {};
  const before = { zero: -0, nan: NaN, item: shared, note: 'sample' };
  const after = { zero: 0, nan: NaN, item: shared };
  assert.deepEqual(diffRecordFields(before, after, ['item', 'nan', 'note', 'zero']), [
    { key: 'note', before: 'sample', after: undefined },
    { key: 'zero', before: -0, after: 0 },
  ]);
});
