import { compareCalendarDates, parseCalendarDate, type CalendarDate } from '../src/parse-calendar-date.ts';

function checkCalendarDate(input: unknown, rawDate: string) {
  const parsed = parseCalendarDate(input);
  // @ts-expect-error Failed parsing must be handled before comparison.
  compareCalendarDates(parsed, parsed);
  if (parsed === null) return;

  const validated: CalendarDate = parsed;
  const legacyString: string = validated;
  const sameDate: -1 | 0 | 1 = compareCalendarDates(validated, parsed);
  // @ts-expect-error Even an ISO-looking literal has not been validated.
  compareCalendarDates('2024-02-29', validated);
  // @ts-expect-error Strings from external data must be parsed.
  compareCalendarDates(rawDate, validated);
  return { legacyString, sameDate };
}
