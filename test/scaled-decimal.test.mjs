import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaledDecimals, formatScaledDecimal, parseScaledDecimal } from '../src/decimal-units.ts';

test('keeps scale and precision through addition beyond the safe integer range', () => {
  const total = addScaledDecimals(
    parseScaledDecimal('9007199254740993.01', 2),
    parseScaledDecimal('-0.11', 2),
  );
  assert.deepEqual(total, { units: 900719925474099290n, scale: 2 });
  assert.equal(formatScaledDecimal(total), '9007199254740992.90');
});

test('round-trips canonical interchange text at the same scale', () => {
  for (const [value, scale, expected] of [
    ['-000.01', 2, '-0.01'],
    ['-0', 2, '0.00'],
    ['+0012.3', 2, '12.30'],
    ['-42', 0, '-42'],
    ['1', 100, '1.' + '0'.repeat(100)],
    ['0.' + '0'.repeat(99) + '1', 100, '0.' + '0'.repeat(99) + '1'],
  ]) {
    const parsed = parseScaledDecimal(value, scale);
    assert.equal(formatScaledDecimal(parsed), expected);
    assert.deepEqual(parseScaledDecimal(expected, scale), parsed);
  }
});

test('rejects incompatible scales and non-bigint units at runtime', () => {
  assert.throws(
    () => addScaledDecimals(parseScaledDecimal('1', 2), parseScaledDecimal('1', 3)),
    /decimal scales must match/,
  );
  assert.throws(() => addScaledDecimals({ units: 1n, scale: -1 }, { units: 2n, scale: -1 }), RangeError);
  assert.throws(() => addScaledDecimals({ units: 1, scale: 2 }, { units: 2, scale: 2 }), TypeError);
  assert.throws(() => formatScaledDecimal({ units: 1n, scale: 101 }), RangeError);
  assert.throws(() => formatScaledDecimal({ units: 1, scale: 2 }), TypeError);
});

test('preserves strict parsing without rounding', () => {
  assert.equal(parseScaledDecimal('1.001', 2), null);
  assert.equal(parseScaledDecimal(1, 2), null);
  assert.throws(() => parseScaledDecimal('', NaN), RangeError);
});
