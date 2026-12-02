// The owner lives in France: "today" means the civil date in Europe/Paris
// (DST-aware). Function names keep their historical *Jst suffix to avoid
// churning every call site.
export const USER_TIMEZONE = 'Europe/Paris';

const DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: USER_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Format a Date/ms/ISO string as `YYYY-MM-DD` in Europe/Paris.
 * Defaults to "today in Paris" when no argument is given.
 */
export function toJstDateString(input: Date | string | number = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new RangeError(`Invalid date input: ${String(input)}`);
  }
  return DATE_FMT.format(d);
}

export function todayJst(): string {
  return toJstDateString();
}

const ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function assertIsoDate(value: string, field = 'date'): asserts value is string {
  if (!ISO_DATE_RE.test(value)) {
    throw new RangeError(`${field} must be YYYY-MM-DD (got: ${value})`);
  }
}

/**
 * Return `start,end` as YYYY-MM-DD after validating both are present and
 * `start <= end`. Used by Fitbit range endpoints.
 */
export function normalizeRange(start: string, end: string): { start: string; end: string } {
  assertIsoDate(start, 'start');
  assertIsoDate(end, 'end');
  if (start > end) {
    throw new RangeError(`Range is inverted: start=${start} > end=${end}`);
  }
  return { start, end };
}
