/** Exact decimal value where units are measured in 10 to the power of -scale. */
export type ScaledDecimal<Scale extends number = number> = Readonly<{
  units: bigint;
  scale: Scale;
}>;

function assertDecimalScale(scale: number): void {
  if (!Number.isInteger(scale) || scale < 0 || scale > 100) {
    throw new RangeError('scale must be an integer between 0 and 100');
  }
}

/**
 * Converts decimal text to an integer at a fixed scale, using base 10 throughout.
 * Accepts an optional sign, digits and an optional fraction. Returns null for
 * invalid text or excess fractional digits, including trailing zeros beyond scale.
 * The scale must be an integer from 0 through 100, otherwise a RangeError is thrown.
 *
 * @example parseDecimalUnits('-12.3', 2) // -1230n
 */
export function parseDecimalUnits(value: unknown, scale: number): bigint | null {
  assertDecimalScale(scale);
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

/**
 * Parses exact decimal text while retaining the scale in the value and its type.
 *
 * @example parseScaledDecimal('-12.3', 2) // { units: -1230n, scale: 2 }
 */
export function parseScaledDecimal<Scale extends number>(
  value: unknown,
  scale: Scale,
): ScaledDecimal<Scale> | null {
  const units = parseDecimalUnits(value, scale);
  return units === null ? null : { units, scale };
}

/**
 * Adds values at the same scale without rounding. A mismatched scale throws
 * when the scale could not be established at compile time.
 */
export function addScaledDecimals<Scale extends number>(
  left: ScaledDecimal<Scale>,
  right: ScaledDecimal<NoInfer<Scale>>,
): ScaledDecimal<Scale> {
  assertDecimalScale(left.scale);
  if (left.scale !== right.scale) throw new RangeError('decimal scales must match');
  if (typeof left.units !== 'bigint' || typeof right.units !== 'bigint') {
    throw new TypeError('decimal units must be bigint');
  }
  return { units: left.units + right.units, scale: left.scale };
}

/** Formats an exact decimal for text interchange, preserving trailing zeros. */
export function formatScaledDecimal({ units, scale }: ScaledDecimal): string {
  assertDecimalScale(scale);
  if (typeof units !== 'bigint') throw new TypeError('decimal units must be bigint');
  if (scale === 0) return String(units);
  const negative = units < 0n;
  const digits = String(negative ? -units : units).padStart(scale + 1, '0');
  return `${negative ? '-' : ''}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}
