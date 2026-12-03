/**
 * Converts decimal text to an integer at a fixed scale, using base 10 throughout.
 * Accepts an optional sign, digits and an optional fraction. Returns null for
 * invalid text or excess fractional digits, including trailing zeros beyond scale.
 * The scale must be an integer from 0 through 100, otherwise a RangeError is thrown.
 *
 * @example parseDecimalUnits('-12.3', 2) // -1230n
 */
export function parseDecimalUnits(value: unknown, scale: number): bigint | null {
  if (!Number.isInteger(scale) || scale < 0 || scale > 100) {
    throw new RangeError('scale must be an integer between 0 and 100');
  }
  if (typeof value !== 'string') return null;
  const parts = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!parts) return null;

  const sign = parts[1];
  const integer = parts[2]!;
  const fraction = parts[3] ?? '';
  if (fraction.length > scale) return null;
  const units = BigInt(integer + fraction.padEnd(scale, '0'));
  return sign === '-' ? -units : units;
}
