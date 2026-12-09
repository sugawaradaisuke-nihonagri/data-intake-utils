import {
  addScaledDecimals,
  formatScaledDecimal,
  parseDecimalUnits,
  parseScaledDecimal,
  type ScaledDecimal,
} from '../src/decimal-units.ts';

function checkScaledDecimals(dynamicScale: number) {
  const cents = parseScaledDecimal('1.23', 2);
  const otherCents = parseScaledDecimal('0.12', 2);
  const mills = parseScaledDecimal('1.230', 3);
  const dynamic = parseScaledDecimal('1', dynamicScale);
  if (!cents || !otherCents || !mills || !dynamic) return;

  const literalScale: 2 = cents.scale;
  const total: ScaledDecimal<2> = addScaledDecimals(cents, otherCents);
  const text: string = formatScaledDecimal(total);
  const oldReturnType: bigint | null = parseDecimalUnits(text, literalScale);
  const checkedAtRuntime: ScaledDecimal = addScaledDecimals(dynamic, cents);
  // @ts-expect-error Values at scale 2 and scale 3 cannot be added directly.
  addScaledDecimals(cents, mills);
  // @ts-expect-error Inline objects also preserve their different scales.
  addScaledDecimals({ units: 1n, scale: 1 }, { units: 1n, scale: 2 });
  // @ts-expect-error Published decimal values cannot be assigned a new scale.
  total.scale = 2;
  return { total, oldReturnType, checkedAtRuntime };
}
