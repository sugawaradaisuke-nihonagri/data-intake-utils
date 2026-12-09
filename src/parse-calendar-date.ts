declare const calendarDateBrand: unique symbol;

/** A validated Gregorian date in canonical YYYY-MM-DD form. */
export type CalendarDate = string & { readonly [calendarDateBrand]: true };

/**
 * Normalizes YYYY-MM-DD or YYYY/M/D text to a Gregorian date in years 0001–9999.
 * Slash-separated months and days may be zero-padded. Invalid input returns null.
 * Reads the cell literally, without trimming whitespace or applying a time zone.
 *
 * @example parseCalendarDate('2024/2/29') // '2024-02-29'
 */
export function parseCalendarDate(value: unknown): CalendarDate | null {
  if (typeof value !== 'string') return null;
  const parts = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(value);
  if (!parts) return null;

  const yearText = parts[1]!;
  const separator = parts[2];
  const monthText = parts[3]!;
  const dayText = parts[4]!;
  if (separator === '-' && (monthText.length !== 2 || dayText.length !== 2)) return null;

  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (year === 0 || month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthLengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > monthLengths[month - 1]!) return null;

  return `${yearText}-${monthText.padStart(2, '0')}-${dayText.padStart(2, '0')}` as CalendarDate;
}

/**
 * Compares two validated dates in calendar order. The fixed-width year, month
 * and day allow an ordinal string comparison without creating timestamps.
 */
export function compareCalendarDates(left: CalendarDate, right: CalendarDate): -1 | 0 | 1 {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}
