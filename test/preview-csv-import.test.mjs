import assert from 'node:assert/strict';
import test from 'node:test';
import { previewCsvImport } from '../src/preview-csv-import.ts';

const schema = {
  columns: [
    { name: 'id', kind: 'text' },
    { name: 'checked', kind: 'date' },
    { name: 'amount', kind: 'decimal', scale: 2 },
    { name: 'note', kind: 'text', required: false },
  ],
  uniqueBy: 'id',
};

test('previews inserts, updates and removals by ID while retaining source rows', () => {
  const result = previewCsvImport(
    'id,checked,amount\na,2024/2/29,1.25\nb,2024/2/29,2',
    'note,amount,id,checked\n,3.50,b,2024-02-29\nblue,0,c,2024-02-29',
    schema,
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.summary, { inserted: 1, updated: 1, removed: 1 });
  assert.deepEqual(result.changes.inserted, [
    { row: 3, values: { id: 'c', checked: '2024-02-29', amount: 0n, note: 'blue' } },
  ]);
  assert.deepEqual(result.changes.updated, [{
    before: { row: 3, values: { id: 'b', checked: '2024-02-29', amount: 200n, note: null } },
    after: { row: 2, values: { id: 'b', checked: '2024-02-29', amount: 350n, note: null } },
  }]);
  assert.deepEqual(result.changes.removed.map(({ values }) => values.id), ['a']);
});

test('ignores ordering, unselected cells and equivalent formatting', () => {
  const result = previewCsvImport(
    'id,checked,amount,hidden\na,2024/2/29,+1.2,x\n b ,2024/2/29,2,y',
    'checked,amount,id,note\n2024-02-29,2.00,b,\n2024-02-29,1.20,a,',
    schema,
  );
  assert.deepEqual(result, {
    ok: true,
    changes: { inserted: [], updated: [], removed: [] },
    summary: { inserted: 0, updated: 0, removed: 0 },
  });
});

test('reports issues from both snapshots together and blocks even partial diffs', () => {
  const result = previewCsvImport(
    'id,checked,amount\nprivate-id,2024/2/30,1',
    'id,checked,amount\nx,2024/2/29,1\nx,2024/2/29,2',
    schema,
  );
  assert.deepEqual(result, {
    ok: false,
    issues: [
      { snapshot: 'before', issue: { code: 'invalid_date', row: 2, column: 'checked' } },
      { snapshot: 'after', issue: { code: 'duplicate_id', row: 2, column: 'id' } },
      { snapshot: 'after', issue: { code: 'duplicate_id', row: 3, column: 'id' } },
    ],
  });
  assert.doesNotMatch(JSON.stringify(result), /private-id|2024\/2\/30/);
});

test('distinguishes an intentional header-only snapshot from a missing file', () => {
  const before = 'id,checked,amount\na,2024/2/29,3';
  assert.deepEqual(previewCsvImport(before, '', schema), {
    ok: false,
    issues: [{ snapshot: 'after', issue: { code: 'empty_input', row: 1 } }],
  });
  assert.deepEqual(previewCsvImport(before, 'id,checked,amount\n', schema).summary,
    { inserted: 0, updated: 0, removed: 1 });
});

test('requires a unique text ID column before calculating changes', () => {
  const csv = 'id,checked,amount';
  assert.throws(() => previewCsvImport(csv, csv, { columns: schema.columns }), TypeError);
  assert.throws(() => previewCsvImport(csv, csv, { ...schema, uniqueBy: 'amount' }), TypeError);
});
