import assert from 'node:assert/strict';
import test from 'node:test';
import { defineCsvImportSchema } from '../src/define-csv-import-schema.ts';

test('validates a schema before any CSV is available and returns the schema unchanged', () => {
  const id = { name: 'item', kind: 'text' };
  const schema = { columns: [id, { name: 'amount', kind: 'decimal', scale: 2 }], uniqueBy: 'item' };
  assert.equal(defineCsvImportSchema(schema), schema);
  assert.throws(() => defineCsvImportSchema({ columns: [id, id] }), TypeError);
  assert.throws(() => defineCsvImportSchema({ columns: [{ name: 'amount', kind: 'decimal', scale: -1 }] }), RangeError);
});

test('validates uniqueBy in a dynamically assembled schema', () => {
  const optionalId = { name: 'item', kind: 'text', required: false };
  const date = { name: 'day', kind: 'date' };
  for (const uniqueBy of ['missing', 'item', 'day']) {
    assert.throws(() => defineCsvImportSchema({ columns: [optionalId, date], uniqueBy }), {
      name: 'TypeError', message: 'uniqueBy must name a required text column',
    });
  }
});
