import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsvLines } from '../src/parse-records.ts';
import { selectColumns } from '../src/select-columns.ts';

test('selects by header name when the source columns have been reordered', () => {
  const [header, ...rows] = parseCsvLines('color,note,id\nblue,,a\ngreen,memo,b');
  assert.deepEqual(selectColumns(header, rows, ['id', 'color', 'note']), [
    ['a', 'blue', ''], ['b', 'green', 'memo'],
  ]);
  assert.deepEqual(rows[0], ['blue', '', 'a']);
});

test('matches names exactly, permits repeated selections and ignores unused duplicates', () => {
  const header = ['Name', 'name', '__proto__', 'unused', 'unused'];
  const rows = [['A', 'a', 'literal']];
  assert.deepEqual(selectColumns(header, rows, ['name', '__proto__', 'name']), [
    ['a', 'literal', 'a'],
  ]);
  assert.throws(() => selectColumns(header, [], [' Name']), /Missing header: " Name"/);
  assert.throws(() => selectColumns(header, [], ['unused']), /Ambiguous header: "unused"/);
});

test('returns available columns in ragged rows and identifies an absent selected cell', () => {
  const rows = [['a', 'b'], ['c'], ['d', 'e', 'extra']];
  assert.deepEqual(selectColumns(['first', 'second'], rows, ['first']), [['a'], ['c'], ['d']]);
  assert.throws(() => selectColumns(['first', 'second'], rows, ['second']), /Data row 2.*"second"/);
});

test('empty selections preserve the row count and do not reuse mutable output rows', () => {
  const projected = selectColumns(['x'], [['a'], ['b']], []);
  assert.deepEqual(projected, [[], []]);
  assert.notStrictEqual(projected[0], projected[1]);
  assert.deepEqual(selectColumns([], [], []), []);
});
