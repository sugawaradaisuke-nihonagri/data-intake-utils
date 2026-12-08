import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsvLines } from '../src/parse-records.ts';
import { validateCsvImport } from '../src/validate-csv-import.ts';

const equipment = {
  columns: [
    { name: 'item_id', kind: 'text' },
    { name: 'received_on', kind: 'date' },
    { name: 'unit_cost', kind: 'decimal', scale: 2 },
    { name: 'note', kind: 'text', required: false },
  ],
  uniqueBy: 'item_id',
};

test('accepts reordered headers and returns trimmed, typed cells from a BOM and CRLF file', () => {
  const csv = '\uFEFFnote,received_on,unit_cost,unused,item_id\r\n'
    + '" first line\r\nthen ""second"" line ",2024/2/29, 9007199254740993.01 ,, KIT-01 \r\n'
    + ',2025-01-03,0.00,ignored,KIT-02\r\n';
  const result = validateCsvImport(csv, equipment);

  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.validRows.map(({ row, values }) => ({ row, values: { ...values } })), [
    {
      row: 2,
      values: {
        item_id: 'KIT-01',
        received_on: '2024-02-29',
        unit_cost: 900719925474099301n,
        note: 'first line\r\nthen "second" line',
      },
    },
    {
      row: 3,
      values: { item_id: 'KIT-02', received_on: '2025-01-03', unit_cost: 0n, note: null },
    },
  ]);
});

test('fills absent optional columns with null', () => {
  const result = validateCsvImport(
    'item_id,received_on,unit_cost\nKIT-01,2024/02/29,+1.5',
    equipment,
  );

  assert.deepEqual(result.issues, []);
  assert.equal(result.validRows[0].values.note, null);
  assert.equal(result.validRows[0].values.unit_cost, 150n);
});

test('returns missing and ambiguous headers together and blocks all rows', () => {
  const result = validateCsvImport(
    'item_id,unit_cost,item_id,unconfigured-header\nKIT-01,1.2,KIT-02,ignored',
    equipment,
  );

  assert.deepEqual(result.validRows, []);
  const issues = result.issues.map(({ code, row, column }) => [code, row, column]);
  assert.deepEqual(issues.sort(), [
    ['ambiguous_header', 1, 'item_id'],
    ['missing_header', 1, 'received_on'],
  ]);
  assert.doesNotMatch(JSON.stringify(result.issues), /KIT-01|KIT-02|unconfigured-header/);
});

test('aggregates row issues and keeps raw cell text out of diagnostics', () => {
  const csv = 'item_id,received_on,unit_cost,note\n'
    + 'KIT-01,2025-02-29,1.001,synthetic value\n'
    + '  ,2025-01-02,4,another sample\n'
    + 'SHORT,2025-01-02\n'
    + 'LONG,2025-01-02,1.2,,additional cell\n'
    + 'KIT-02,2025-01-02,+2,valid fixture';
  const result = validateCsvImport(csv, equipment);

  assert.deepEqual(result.validRows.map(({ row }) => row), [6]);
  const diagnostics = result.issues.map(({ code, row, column }) => [code, row, column]);
  assert.ok(diagnostics.some(([code, row, column]) =>
    code === 'invalid_date' && row === 2 && column === 'received_on'));
  assert.ok(diagnostics.some(([code, row, column]) =>
    code === 'invalid_decimal' && row === 2 && column === 'unit_cost'));
  assert.ok(diagnostics.some(([code, row, column]) =>
    code === 'missing_value' && row === 3 && column === 'item_id'));
  const widths = result.issues
    .filter(({ code }) => code === 'row_width')
    .map(({ row, expected, actual }) => ({ row, expected, actual }));
  assert.deepEqual(widths, [
    { row: 4, expected: 4, actual: 2 },
    { row: 5, expected: 4, actual: 5 },
  ]);
  assert.doesNotMatch(JSON.stringify(result.issues),
    /KIT-0[12]|2025-02-29|1\.001|synthetic value|another sample|additional cell/);
});

test('marks every duplicate, including a row with another error, and compares IDs by case', () => {
  const csv = 'item_id,received_on,unit_cost\n'
    + 'KIT-007,2024-02-29,3\n'
    + ' KIT-007 ,invalid-date-fixture,4\n'
    + 'kit-007,2024-02-29,5';
  const result = validateCsvImport(csv, equipment);

  assert.deepEqual(result.validRows.map(({ row, values }) => [row, values.item_id]), [[4, 'kit-007']]);
  const duplicates = result.issues
    .filter(({ code }) => code === 'duplicate_id')
    .map(({ row, column }) => [row, column]);
  assert.deepEqual(duplicates, [[2, 'item_id'], [3, 'item_id']]);
  assert.ok(result.issues.some(({ code, row }) => code === 'invalid_date' && row === 3));
  assert.doesNotMatch(JSON.stringify(result.issues), /KIT-007|invalid-date-fixture/);
});

test('reports empty input and blocks all rows if quote syntax fails', () => {
  for (const csv of ['', '\uFEFF']) {
    const result = validateCsvImport(csv, equipment);
    assert.deepEqual(result.validRows, []);
    assert.deepEqual(result.issues.map(({ code }) => code), ['empty_input']);
  }

  for (const malformed of ['"unclosed fixture', 'starts"mid field', '"closed"trailing']) {
    const csv = 'item_id,received_on,unit_cost,note\n'
      + 'KIT-01,2024-02-29,1,ok\n'
      + `KIT-02,2024-02-29,2,${malformed}`;
    const result = validateCsvImport(csv, equipment);
    assert.deepEqual(result.validRows, []);
    assert.deepEqual(result.issues.map(({ code, row }) => [code, row]), [['csv_syntax', 3]]);
    assert.doesNotMatch(JSON.stringify(result.issues), /KIT-02|unclosed|mid field|trailing/);
  }
});

test('leaves permissive parsing available to existing parseCsvLines callers', () => {
  assert.deepEqual(parseCsvLines('note\n"unclosed fixture'), [['note'], ['unclosed fixture']]);
});

test('rejects invalid options before looking at CSV data', () => {
  for (const columns of [
    [{ name: 'unit_cost', kind: 'decimal', scale: -1 }],
    [{ name: 'unit_cost', kind: 'decimal', scale: 1.5 }],
    [{ name: 'unit_cost', kind: 'decimal', scale: 101 }],
    [{ name: 'unit_cost', kind: 'decimal' }],
    [{ name: 'item_id', kind: 'text' }, { name: 'item_id', kind: 'text' }],
  ]) {
    assert.throws(() => validateCsvImport('', { columns }));
  }
  for (const uniqueBy of ['unit_cost', 'received_on', 'note', 'missing']) {
    assert.throws(() => validateCsvImport('', { ...equipment, uniqueBy }));
  }
});

test('returns special JavaScript property names as normal own keys', () => {
  const result = validateCsvImport('__proto__,constructor\nfixture,sample', {
    columns: [
      { name: '__proto__', kind: 'text' },
      { name: 'constructor', kind: 'text' },
    ],
  });
  const [{ values }] = result.validRows;

  assert.deepEqual(result.issues, []);
  assert.equal(Object.hasOwn(values, '__proto__'), true);
  assert.equal(Object.hasOwn(values, 'constructor'), true);
  assert.equal(values.__proto__, 'fixture');
  assert.equal(values.constructor, 'sample');
});
