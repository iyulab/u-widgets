import { parseDateText } from './format.js';

/** The instants of values that are all times written as ISO strings (a date alone is local midnight), or `undefined`. */
export function readTimes(values: readonly unknown[]): Date[] | undefined {
  if (values.length === 0) return undefined;
  const times: Date[] = [];
  for (const value of values) {
    const time = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? parseDateText(value) : null;
    if (!time) return undefined;
    times.push(time);
  }
  return times;
}

const dayOf = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
const areDays = (times: readonly Date[]) => times.every((t) => t.getTime() === dayOf(t));

/** The shortest format that tells `times` apart: the time of day within one day, the date where all are midnights, else both. */
export function timesFormat(times: readonly Date[]): 'time' | 'date' | 'datetime' {
  if (areDays(times)) return 'date';
  return times.every((t) => dayOf(t) === dayOf(times[0]!)) ? 'time' : 'datetime';
}

/**
 * Which of `times` the time `value` stands at: the same one, else the nearest. A day on an axis of moments is that day's
 * first; a moment on an axis of days is its day. `null` before the first or after the last, `undefined` for a value
 * that is not a time.
 */
export function placeAmong(times: readonly Date[], value: unknown): number | null | undefined {
  const at = readTimes([value])?.[0];
  if (!at) return undefined;
  const days = areDays(times);
  const day = dayOf(at);
  if (days || !/\d[T\s]\d/.test(String(value))) {
    const same = times.findIndex((t) => dayOf(t) === day);
    if (same >= 0) return same;
  }
  const line = days ? day : at.getTime();
  const gaps = times.map((t) => t.getTime() - line);
  if (gaps.every((gap) => gap > 0) || gaps.every((gap) => gap < 0)) return null;
  return gaps.reduce((best, gap, i) => (Math.abs(gap) < Math.abs(gaps[best]!) ? i : best), 0);
}
