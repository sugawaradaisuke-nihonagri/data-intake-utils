import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeCsvImportRows } from '../src/encode-csv-import-rows.ts';
import { buildJsonBatches } from '../src/json-batches.ts';
import { validateCsvImport } from '../src/validate-csv-import.ts';

test('bridges validated decimal units to JSON batches without dropping precision', () => {
  const result = validateCsvImport('id,units\na,-9007199254740993.07', {
    columns: [{ name: 'id', kind: 'text' }, { name: 'units', kind: 'decimal', scale: 2 },
      { name: 'note', kind: 'text', required: false }],
  });
  assert.deepEqual(result.issues, []);
  const encoded = encodeCsvImportRows(result.validRows);
  const bodies = buildJsonBatches(encoded, 256);
  assert.deepEqual(bodies.map(body => JSON.parse(body)), [
    [{ row: 2, values: { id: 'a', units: '-900719925474099307', note: null } }],
  ]);
  assert.equal(result.validRows[0].values.units, -900719925474099307n);
});

test('preserves configured own property names and handles absent and explicit undefined', () => {
  const values = Object.freeze(Object.fromEntries([['__proto__', 1n], ['optional', undefined]]));
  const [encoded] = encodeCsvImportRows([{ row: 6, values }]);
  assert.equal(Object.getPrototypeOf(encoded.values), Object.prototype);
  assert.equal(Object.hasOwn(encoded.values, '__proto__'), true);
  assert.equal(encoded.values.__proto__, '1');
  assert.equal(encoded.values.optional, null);
  assert.equal(Object.hasOwn(encoded.values, 'missing'), false);
});

test('reports invalid runtime shape without printing cell contents', () => {
  assert.throws(() => encodeCsvImportRows([{ row: 4, values: { item: { label: 'private sample' } } }]),
    { message: 'Row 4 contains an unsupported import value' });
});
