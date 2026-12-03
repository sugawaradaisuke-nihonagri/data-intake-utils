import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDecimalUnits } from '../src/decimal-units.ts';

test('pads missing fractional digits and preserves sign and integer precision', () => {
  assert.equal(parseDecimalUnits('-12.3', 2), -1230n);
  assert.equal(parseDecimalUnits('+00012.00', 2), 1200n);
  assert.equal(parseDecimalUnits('-0.00', 2), 0n);
  assert.equal(parseDecimalUnits('9007199254740993.01', 2), 900719925474099301n);
  assert.equal(parseDecimalUnits('123', 0), 123n);
  assert.equal(parseDecimalUnits('1', 100), 10n ** 100n);
});

test('rejects excess precision without rounding or truncation', () => {
  assert.equal(parseDecimalUnits('1.001', 2), null);
  assert.equal(parseDecimalUnits('1.200', 2), null);
  assert.equal(parseDecimalUnits('1.0', 0), null);
});

test('rejects non-decimal notation, whitespace and non-string inputs', () => {
  for (const value of ['', '.', '.5', '5.', '1e3', '1,000', ' 1', '1\n', '--1', null, 0.1]) {
    assert.equal(parseDecimalUnits(value, 2), null);
  }
});

test('rejects invalid scales even when the input cell is empty', () => {
  for (const scale of [-1, 101, 1.5, NaN, Infinity]) {
    assert.throws(() => parseDecimalUnits('', scale), RangeError);
  }
});
