/** Archive hours in UTC: `time` in Unix seconds, one an hour; `rain` in mm is the sum over the hour before its label. */
export type Hours = {
  time: readonly number[];
  temperature: readonly (number | null)[];
  rain: readonly (number | null)[];
};

/** Whole local days from `start`, with hourly temperatures in tenths of a degree. */
type Days = {
  start: string;
  max: number[];
  min: number[];
  mean: number[];
  rain: number[];
  hours: Int16Array;
};

const HOUR = 3600;
const DAY = 24 * HOUR;
const TOKYO = 9 * HOUR;

const iso = (seconds: number) => new Date(seconds * 1000).toISOString().replace('.000Z', 'Z');

function value(h: Hours, column: 'temperature' | 'rain', i: number): number {
  const v = h[column][i];
  if (v == null) throw new Error(`weather: ${column} missing at ${iso(h.time[i]!)}`);
  return v;
}

/**
 * Throws, naming the hour, unless `h` holds every hour from `from` to `to` (Unix seconds) once, in every column, each
 * with a value; the rain of the first hour closes before it and may be null.
 */
export function check(h: Hours, from: number, to: number): void {
  const count = (to - from) / HOUR + 1;
  for (let i = 0; i < count; i++) {
    const at = from + i * HOUR;
    if (h.time[i] !== at) throw new Error(`weather: no value for ${iso(at)}`);
  }
  if (h.time.length !== count) throw new Error(`weather: an hour past ${iso(to)}`);
  for (const column of ['temperature', 'rain'] as const) {
    const n = h[column].length;
    if (n < count) throw new Error(`weather: ${column} missing at ${iso(from + n * HOUR)}`);
    if (n > count) throw new Error(`weather: ${column} has an hour past ${iso(to)}`);
  }
  for (let i = 0; i < count; i++) value(h, 'temperature', i);
  for (let i = 1; i < count; i++) value(h, 'rain', i);
}

/**
 * The whole days at `offset` seconds from UTC, Tokyo's by default, from the hour `first` (Unix seconds, a midnight
 * there) or else the first midnight in `h`. A day counts only with its 24 hours in a row and none null, so the days end
 * before the first missing hour; part days at both ends are dropped. Throws where `first` is not a midnight.
 */
export function days(h: Hours, { offset = TOKYO, first }: { offset?: number; first?: number } = {}): Days {
  if (first !== undefined && (first + offset) % DAY !== 0)
    throw new RangeError(`weather: ${iso(first)} is not a midnight at ${offset / HOUR} hours from UTC`);
  const from = first === undefined ? h.time.findIndex(t => (t + offset) % DAY === 0) : h.time.indexOf(first);
  const inRow = (i: number) => h.time[i] === h.time[from]! + (i - from) * HOUR;
  // A day's rain is labelled one hour later than its temperatures, so a whole day needs the hour after it.
  const whole = (i: number) => inRow(i) && h.temperature[i] != null && inRow(i + 1) && h.rain[i + 1] != null;
  let count = 0;
  while (from >= 0 && Array.from({ length: 24 }, (_, k) => from + count * 24 + k).every(whole)) count++;
  const out: Days = {
    start: count ? iso(h.time[from]! + offset).slice(0, 10) : '',
    max: [],
    min: [],
    mean: [],
    rain: [],
    hours: new Int16Array(count * 24),
  };
  for (let d = 0; d < count; d++) {
    let [max, min, sum, rain] = [-Infinity, Infinity, 0, 0];
    for (let k = 0; k < 24; k++) {
      const i = from + d * 24 + k;
      const t = Math.round(value(h, 'temperature', i) * 10);
      out.hours[d * 24 + k] = t;
      max = Math.max(max, t);
      min = Math.min(min, t);
      sum += t;
      rain += Math.round(value(h, 'rain', i + 1) * 10);
    }
    out.max.push(max / 10);
    out.min.push(min / 10);
    out.mean.push(Math.round(sum / 24) / 10);
    out.rain.push(rain / 10);
  }
  return out;
}

/** The snapshot's last date: the end of the newest whole month at least three whole months before `today`. */
export const snapshotEnd = (today: Date): string =>
  new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 3, 0)).toISOString().slice(0, 10);
