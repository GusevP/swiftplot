/** The daily columns of the snapshot, one value a day from `start`. */
export type Daily = {
  start: string;
  max: readonly number[];
  min: readonly number[];
  mean: readonly number[];
  rain: readonly number[];
};

const DAY = 86_400_000;

const dateOf = (t0: number, i: number) => new Date(t0 + i * DAY).toISOString().slice(0, 10);

/** The index in columns from `t0` of the first day of a month, counted from January of `year` and past December. */
const dayOf = (t0: number, year: number, month: number) => (Date.UTC(year, month, 1) - t0) / DAY;

/** Each calendar year the columns hold whole, with the index of its first day and of the first day after it. */
export function wholeYears(d: Daily): { year: number; from: number; to: number }[] {
  const t0 = Date.parse(d.start);
  const first = new Date(t0);
  const last = new Date(t0 + (d.min.length - 1) * DAY);
  const y0 = first.getUTCFullYear() + (first.getUTCMonth() === 0 && first.getUTCDate() === 1 ? 0 : 1);
  const y1 = last.getUTCFullYear() - (last.getUTCMonth() === 11 && last.getUTCDate() === 31 ? 0 : 1);
  return Array.from({ length: Math.max(0, y1 - y0 + 1) }, (_, k) => {
    const year = y0 + k;
    return {
      year,
      from: dayOf(t0, year, 0),
      to: dayOf(t0, year + 1, 0),
    };
  });
}

const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits + 0;

function sumOf(values: readonly number[], from: number, to: number): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += values[i]!;
  return sum;
}

const meanOf = (values: readonly number[], from: number, to: number) => sumOf(values, from, to) / (to - from);

/** Chapter 1: each whole year's nights whose low stayed at 25 C or above. */
export const warmNights = (d: Daily): { year: string; nights: number }[] =>
  wholeYears(d).map(({ year, from, to }) => {
    let nights = 0;
    for (let i = from; i < to; i++) if (d.min[i]! >= 25) nights++;
    return { year: String(year), nights };
  });

/** Chapter 4: every day's date, low and high. */
export function everyDay(d: Daily): { date: string; low: number; high: number }[] {
  const t0 = Date.parse(d.start);
  return d.min.map((low, i) => ({
    date: dateOf(t0, i),
    low,
    high: d.max[i]!,
  }));
}

/**
 * Chapter 5: for each whole year, its days by the whole degree their high fell in, `days[k]` those from `from + k` up to
 * the next degree; `from` is the lowest whole degree any whole year's high reached, and every year counts up to the highest.
 */
export function highsByDegree(d: Daily): { from: number; years: { year: number; days: number[] }[] } {
  const years = wholeYears(d);
  if (!years.length) return { from: 0, years: [] };
  const highs = d.max.slice(years[0]!.from, years.at(-1)!.to);
  const from = Math.floor(highs.reduce((a, b) => Math.min(a, b)));
  const width = Math.floor(highs.reduce((a, b) => Math.max(a, b))) - from + 1;
  return {
    from,
    years: years.map(({ year, from: first, to }) => {
      const days = Array<number>(width).fill(0);
      for (let i = first; i < to; i++) days[Math.floor(d.max[i]!) - from]!++;
      return { year, days };
    }),
  };
}

/**
 * Chapter 6: the seven days in a row with the highest mean of their highs, the later run on a tie, with the mean; and the
 * first day and the number of days of the columns, which the hourly file holds 24 hours each of.
 */
export function heatWave(d: Daily): { start: string; days: number; from: string; to: string; high: number } {
  if (d.max.length < 7) throw new Error(`no seven days in a row: ${d.max.length}`);
  // Summed in whole tenths, so that two runs of the same mean tie exactly.
  const tenths = d.max.map(v => Math.round(v * 10));
  let sum = sumOf(tenths, 0, 7);
  let [best, at] = [sum, 0];
  for (let i = 1; i + 7 <= tenths.length; i++) {
    sum += tenths[i + 6]! - tenths[i - 1]!;
    if (sum >= best) [best, at] = [sum, i];
  }
  const t0 = Date.parse(d.start);
  return {
    start: d.start,
    days: d.max.length,
    from: dateOf(t0, at),
    to: dateOf(t0, at + 6),
    high: round(best / 70, 2),
  };
}

/** Chapter 10: the date and mean temperature of each of the newest `days` days, all of them where there are fewer. */
export function newestDays(d: Daily, days: number): { date: string; mean: number }[] {
  const t0 = Date.parse(d.start);
  const from = Math.max(0, d.mean.length - days);
  return d.mean.slice(from).map((mean, k) => ({ date: dateOf(t0, from + k), mean }));
}

/** Chapter 12: for each calendar date from 1 January, 29 February too, the lowest and the highest daily mean it has had. */
export function dateRange(d: Daily): { day: string; low: number; high: number }[] {
  const t0 = Date.parse(d.start);
  const by = new Map<string, { day: string; low: number; high: number }>();
  d.mean.forEach((mean, i) => {
    const day = dateOf(t0, i).slice(5);
    const seen = by.get(day);
    if (!seen) by.set(day, { day, low: mean, high: mean });
    else [seen.low, seen.high] = [Math.min(seen.low, mean), Math.max(seen.high, mean)];
  });
  return [...by.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** The mean of a column over the rows of the years `from` to `to`, both included, to one decimal. */
export function perYear<K extends string>(
  rows: readonly ({ year: string | number } & Record<K, number>)[],
  key: K,
  from: number,
  to: number,
): number {
  const shown = rows.filter(r => +r.year >= from && +r.year <= to);
  return round(shown.reduce((sum, r) => sum + r[key], 0) / shown.length, 1);
}

/** Chapter 2: each whole year's mean daily high and low, to two decimals. */
export const yearlyMeans = (d: Daily): { year: number; high: number; low: number }[] =>
  wholeYears(d).map(({ year, from, to }) => ({
    year,
    high: round(meanOf(d.max, from, to), 2),
    low: round(meanOf(d.min, from, to), 2),
  }));

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Each month of each whole year, from January: its mean daily temperature and its rain total. */
function wholeMonths(d: Daily): { year: number; month: string; mean: number; rain: number }[] {
  const t0 = Date.parse(d.start);
  return wholeYears(d).flatMap(({ year }) =>
    MONTHS.map((month, m) => {
      const from = dayOf(t0, year, m);
      const to = dayOf(t0, year, m + 1);
      return { year, month, mean: meanOf(d.mean, from, to), rain: sumOf(d.rain, from, to) };
    }),
  );
}

/** For each month from January, the mean of `key` over that month of the years `from` to `to`, both included. */
function overYears(
  months: ReturnType<typeof wholeMonths>,
  key: 'mean' | 'rain',
  from: number,
  to: number,
): number[] {
  return MONTHS.map(month => {
    const of = months.filter(r => r.month === month && r.year >= from && r.year <= to);
    if (!of.length) throw new Error(`no whole year from ${from} to ${to}`);
    return of.reduce((sum, r) => sum + r[key], 0) / of.length;
  });
}

/**
 * Chapter 3: each month of each whole year, its mean daily temperature less that month's mean over the years `from` to
 * `to`, both included, to two decimals; rows run year by year from January.
 */
export function monthAnomalies(
  d: Daily,
  from: number,
  to: number,
): { year: string; month: string; anomaly: number }[] {
  const months = wholeMonths(d);
  const base = overYears(months, 'mean', from, to);
  return months.map(({ year, month, mean }, i) => ({
    year: String(year),
    month,
    anomaly: round(mean - base[i % 12]!, 2),
  }));
}

/**
 * Chapter 7: the high of each July and August day of each whole year, under its decade, decade by decade; a decade the
 * whole years do not fill is named by the first and last year it holds.
 */
export function decadeHighs(d: Daily): { decade: string; high: number }[] {
  const t0 = Date.parse(d.start);
  const years = wholeYears(d);
  return years.flatMap(({ year }) => {
    const start = year - (year % 10);
    const first = Math.max(start, years[0]!.year);
    const last = Math.min(start + 9, years.at(-1)!.year);
    const decade =
      first === start && last === start + 9
        ? `${start}s`
        : first === last
          ? String(first)
          : `${first}-${last}`;
    return d.max.slice(dayOf(t0, year, 6), dayOf(t0, year, 8)).map(high => ({ decade, high }));
  });
}

/**
 * Each month's mean daily temperature and its rain total from January, each averaged over that month of the whole years
 * `from` to `to`, both included.
 */
export function periodClimate(d: Daily, from: number, to: number): { temperature: number[]; rain: number[] } {
  const months = wholeMonths(d);
  return { temperature: overYears(months, 'mean', from, to), rain: overYears(months, 'rain', from, to) };
}

/**
 * For each whole millimetre from 0 to the wettest day's, the days of the whole years `from` to `to` with that much rain
 * or more, dry days counted at 0; and the number of days.
 */
export function rainAtLeast(d: Daily, from: number, to: number): { days: number; counts: number[] } {
  const years = wholeYears(d).filter(y => y.year >= from && y.year <= to);
  if (!years.length) throw new Error(`no whole year from ${from} to ${to}`);
  const rain = d.rain.slice(years[0]!.from, years.at(-1)!.to);
  const counts = Array<number>(Math.floor(rain.reduce((a, b) => Math.max(a, b))) + 1).fill(0);
  for (const r of rain) counts[Math.floor(r)]!++;
  for (let x = counts.length - 2; x >= 0; x--) counts[x]! += counts[x + 1]!;
  return { days: rain.length, counts };
}

/** Where fewer days than this remain, a line of chapter 9 goes on dashed. */
const FEW = 10;

type Downpours<K extends string> = { mm: number } & Record<K | `${K}Tail`, number | null>;

/**
 * Chapter 9: for each whole millimetre, the percent of each period's days with that much rain or more, to five decimals.
 * A period's `key` runs while ten days or more remain and on to the first millimetre with fewer, a stepped line's drop
 * below ten; `${key}Tail` runs from there to the last millimetre any day reached, so the two share a point.
 */
export function downpours<K extends string>(
  d: Daily,
  periods: Readonly<Record<K, readonly [from: number, to: number]>>,
): { rows: Downpours<K>[]; days: Record<K, number> } {
  const keys = Object.keys(periods) as K[];
  const of = keys.map(k => {
    const p = rainAtLeast(d, periods[k][0], periods[k][1]);
    return { ...p, many: p.counts.filter(c => c >= FEW).length };
  });
  const rows = Array.from({ length: Math.max(...of.map(p => p.counts.length)) }, (_, mm) => {
    const row: Record<string, number | null> = { mm };
    keys.forEach((k, i) => {
      const { days, counts, many } = of[i]!;
      const share = mm < counts.length ? round((100 * counts[mm]!) / days, 5) : null;
      row[k] = many && mm <= many ? share : null;
      row[`${k}Tail`] = many < counts.length && mm >= many ? share : null;
    });
    return row as Downpours<K>;
  });
  return { rows, days: Object.fromEntries(keys.map((k, i) => [k, of[i]!.days])) as Record<K, number> };
}

/** Chapter 8: `periodClimate` by month, to one decimal. */
export function monthClimate(
  d: Daily,
  from: number,
  to: number,
): { month: string; temperature: number; rain: number }[] {
  const { temperature, rain } = periodClimate(d, from, to);
  return MONTHS.map((month, m) => ({
    month,
    temperature: round(temperature[m]!, 1),
    rain: round(rain[m]!, 1),
  }));
}

/**
 * The `p`th quantile, 0 to 1, of `values`, interpolated linearly between the two nearest ranks, as numpy's default
 * and a spreadsheet's PERCENTILE.INC give it. Throws for no values.
 */
export function percentile(values: readonly number[], p: number): number {
  if (!values.length) throw new Error('no values');
  const sorted = values.toSorted((a, b) => a - b);
  const at = (sorted.length - 1) * p;
  const below = Math.floor(at);
  const above = Math.min(below + 1, sorted.length - 1);
  return sorted[below]! + (sorted[above]! - sorted[below]!) * (at - below);
}

/** The two periods chapter 11 compares. */
export const CITY_PERIODS = [
  [1961, 1990],
  [1991, 2020],
] as const;

/**
 * Chapter 11: for each of `CITY_PERIODS`, the days whose high reached 30 C and those whose high was above `threshold`,
 * the 95th percentile of the highs of the first period, compared in whole tenths. Throws unless every year of both
 * periods is whole.
 */
export function cityCounts(d: Daily): { threshold: number; hot: number[]; above: number[] } {
  const years = wholeYears(d);
  const highsByPeriod = CITY_PERIODS.map(([from, to]) => {
    const kept = years.filter(y => y.year >= from && y.year <= to);
    if (kept.length !== to - from + 1) throw new Error(`not every year from ${from} to ${to} is whole`);
    return d.max.slice(kept[0]!.from, kept.at(-1)!.to).map(v => Math.round(v * 10));
  });
  const tenths = percentile(highsByPeriod[0]!, 0.95);
  const count = (test: (t: number) => boolean) => highsByPeriod.map(highs => highs.filter(test).length);
  return { threshold: round(tenths / 10, 2), hot: count(t => t >= 300), above: count(t => t > tenths) };
}
