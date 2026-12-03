import assert from 'node:assert/strict';
import test from 'node:test';
import { diffRecords } from '../src/diff-records.ts';

const keyOf = row => row.id;
const equal = (a, b) => a.label === b.label;
const row = (id, label) => Object.freeze({ id, label });
const empty = { inserted: [], updated: [], removed: [] };

test('keeps source order in each group and both versions of updated records', () => {
  const before = Object.freeze([row('z', 'x'), row('b', 'x'), row('a', 'x'), row('k', 'x')]);
  const after = Object.freeze([row('n', '1'), row('a', 'y'), row('c', '2'), row('b', 'z')]);
  assert.deepEqual(diffRecords(before, after, keyOf, equal), {
    inserted: [after[0], after[2]],
    updated: [{ before: before[2], after: after[1] }, { before: before[1], after: after[3] }],
    removed: [before[0], before[3]],
  });
});

test('reimporting an equivalent or reordered snapshot yields no changes', () => {
  const snapshot = [row('__proto__', 'blue'), row('b', 'green')];
  const reordered = [{ ...snapshot[1] }, { ...snapshot[0] }];
  assert.deepEqual(diffRecords(snapshot, reordered, keyOf, equal), empty);
  assert.deepEqual(diffRecords(reordered, reordered, keyOf, equal), empty);
  assert.deepEqual(diffRecords([], [], keyOf, equal), empty);
});

test('rejects duplicates in either snapshot before calling the equality callback', () => {
  const repeated = [row('x', 'a'), row('x', 'b')];
  const unexpectedComparison = () => assert.fail('comparison happened before key validation');
  assert.throws(() => diffRecords(repeated, [], keyOf, unexpectedComparison), /before snapshot at row 2/);
  assert.throws(() => diffRecords([repeated[0]], repeated, keyOf, unexpectedComparison), /after snapshot at row 2/);
});

test('works with falsy keys and values, including undefined as a record', () => {
  const changes = diffRecords([undefined, 0, false], [0, undefined, ''], x => x, Object.is);
  assert.deepEqual(changes, { inserted: [''], updated: [], removed: [false] });
});
