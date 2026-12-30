import { dateText, type Locale } from './text.js';
import type { TimeAxis } from './scales/time.js';
import type { NullableCol } from './types.js';
import { calendar, hourly, type Calendar } from './zone.js';

export const DAY = 864e5;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Whether f holds for every finite time of the columns, stopping at the first that fails. */
function every(columns: readonly NullableCol[], f: (t: number) => boolean): boolean {
  for (const xs of columns)
    for (let i = 0; i < xs.length; i++) if (Number.isFinite(xs[i]) && !f(xs[i]!)) return false;
  return true;
}

/** No two instants on one date in the zone, and either one wall clock or whole days apart in time. */
function daily(columns: readonly NullableCol[], clock: Calendar): boolean {
  let t0: number | undefined;
  let w0 = 0;
  let byTime = true;
  let byWall = true;
  const dates = new Map<number, number>();
  return every(columns, t => {
    const w = t + clock.offset(t);
    if (t0 === undefined) [t0, w0] = [t, w];
    byTime &&= (t - t0) % DAY === 0;
    byWall &&= (w - w0) % DAY === 0;
    const date = Math.floor(w / DAY);
    if (!(byTime || byWall) || (dates.get(date) ?? t) !== t) return false;
    dates.set(date, t);
    return true;
  });
}

/** The finite times of the columns, in order. */
function ascending(columns: readonly NullableCol[]): Float64Array {
  const distinct = [...new Set(columns)];
  const times = new Float64Array(distinct.reduce((n, xs) => n + xs.length, 0));
  let n = 0;
  every(distinct, t => {
    times[n++] = t;
    return true;
  });
  return times.subarray(0, n).sort();
}

const DATES = new Set(['year', 'month', 'day']);

/**
 * A title for each time of the columns: a date alone when they are daily, or when `step` is a day or coarser,
 * else with the time; `'midnight'` writes a date alone only when every time is at midnight, as names do.
 */
export function timeTitle(
  columns: readonly NullableCol[],
  zone: boolean | string,
  distinct = false,
  locale?: Locale,
  step?: TimeAxis['unit'] | 'midnight',
): (t: number) => string {
  const clock = calendar(zone);
  const utc = clock.zone === 'UTC';
  const midnight = (t: number) => {
    if (utc) return t % DAY === 0;
    const [, , , h, mi, s, ms] = clock.fields(t);
    return !h && !mi && !s && !ms;
  };
  const dateOnly =
    step === 'midnight' ? every(columns, midnight) : step ? DATES.has(step) : daily(columns, clock);
  // A unit of a day or more writes several times of one date alike, whatever their offsets.
  const byDate = dateOnly && (utc || step !== 'midnight');
  const times = distinct && !byDate ? ascending(columns) : new Float64Array();
  const offset = hourly(t => clock.offset(t));
  // A fold's two times share a wall time; their offsets tell them apart.
  const collide = (unit: number) =>
    times.some((t, i) => {
      const last = times[i - 1]!;
      if (!(t > last && t - last < unit)) return false;
      const o = offset(t);
      return o === offset(last) && Math.floor((t + o) / unit) === Math.floor((last + o) / unit);
    });
  const width = !collide(6e4) ? 5 : !collide(1e3) ? 8 : 12;
  const unit = dateOnly ? DAY : width === 5 ? 6e4 : width === 8 ? 1e3 : 1;
  const walls = new Map<number, number>();
  let zoned = false;
  let near = false;
  let at: number | undefined;
  if (!utc && !byDate)
    for (const t of times) {
      const hour = Math.floor(t / 36e5);
      // Two times of one wall time are within a day of the change that repeats it.
      if (hour !== at) [at, near] = [hour, offset(t - 2 * DAY) !== offset(t + 2 * DAY)];
      if (!near) continue;
      const o = offset(t);
      const wall = Math.floor((t + o) / unit);
      zoned ||= (walls.get(wall) ?? o) !== o;
      walls.set(wall, o);
    }
  if (locale !== undefined) {
    return dateText(locale, clock, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(!dateOnly && { hour: '2-digit', minute: '2-digit' }),
      ...(!dateOnly && width > 5 && { second: '2-digit' }),
      ...(!dateOnly && width > 8 && { fractionalSecondDigits: 3 }),
      ...(zoned && { timeZoneName: 'shortOffset' }),
    });
  }
  const suffix = (t: number) => {
    if (!zoned) return '';
    const offset = clock.offset(t) / 6e4;
    const size = Math.abs(offset);
    return ` UTC${offset < 0 ? '-' : '+'}${pad(Math.floor(size / 60))}:${pad(Math.floor(size % 60))}`;
  };
  return t => {
    const [y, mo, day, h, mi, s, ms] = clock.fields(t) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const date = `${y < 0 ? '-' : ''}${pad(Math.abs(y), 4)}-${pad(mo + 1)}-${pad(day)}`;
    const time = dateOnly ? '' : ` ${`${pad(h)}:${pad(mi)}:${pad(s)}.${pad(ms, 3)}`.slice(0, width)}`;
    return `${date}${time}${suffix(t)}`;
  };
}
