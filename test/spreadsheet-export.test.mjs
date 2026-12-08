import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsvLines } from '../src/parse-records.ts';
import { SpreadsheetFormulaCellError, stringifyCsv } from '../src/stringify-csv.ts';

const spreadsheet = { rejectFormulaCells: true };

test('guards leading formula characters, locale variants, and leading whitespace', () => {
  for (const value of ['=1+1', '+2', '-10', '@SUM', '＝1', '＋1', '－1', '＠total',
    ' \uFEFF =1', '\tlabel', ' \nlabel', '\rlabel']) {
    assert.throws(() => stringifyCsv([['id', 'label'], ['1', value]], spreadsheet), error => {
      assert.ok(error instanceof SpreadsheetFormulaCellError);
      assert.equal(error.row, 2);
      assert.equal(error.column, 2);
      assert.equal(error.message, 'Spreadsheet export blocked at row 2, column 2');
      return true;
    });
  }
});

test('quotes all approved cells and round-trips punctuation, Unicode, and line breaks', () => {
  const rows = [['品名', '備考'], ['青,空', 'a";b\nsecond line'], ['', 'mid-value + sign']];
  const csv = stringifyCsv(rows, spreadsheet);
  assert.ok(csv.startsWith('"品名","備考"\r\n'));
  assert.deepEqual(parseCsvLines(csv, { strict: true }), rows);
});

test('applies the guard to headers and retains legacy literal export by default', () => {
  assert.throws(() => stringifyCsv([['@label']], spreadsheet), { row: 1, column: 1 });
  assert.equal(stringifyCsv([['@label'], ['-10']]), '@label\r\n-10\r\n');
});
