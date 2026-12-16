import { afterEach, expect, test, vi } from 'vitest';
import { check, days, snapshotEnd, type Hours } from '../src/stories/weather/days';

afterEach(() => vi.unstubAllGlobals());

const T0 = Date.parse('1940-01-01T00:00:00Z') / 1000;

/** `count` hours from `T0 + skip` hours; temperature and rain from the hour's index since T0. */
function hours(
  count: number,
  skip = 0,
  temp = (i: number) => i / 10,
  rain: (i: number) => number = () => 0,
): Hours {
  const at = Array.from({ length: count }, (_, k) => skip + k);
  return {
    time: at.map(i => T0 + i * 3600),
    temperature: at.map(temp),
    rain: at.map(rain),
  };
}

test('whole Tokyo days start at 15:00Z and the part days at both ends are dropped', () => {
  // 1940-01-01T00:00Z to 1940-01-03T23:00Z: two whole Tokyo days, 01-02 and 01-03, with an hour after the second.
  const d = days(hours(72));
  expect(d.start).toBe('1940-01-02');
  expect(d.max).toEqual([3.8, 6.2]);
  expect(d.min).toEqual([1.5, 3.9]);
  expect(d.mean).toEqual([2.7, 5.1]);
  expect(d.hours.length).toBe(48);
  expect([d.hours[0], d.hours[47]]).toEqual([15, 62]);
});

test('a day without the hour after it is not whole, as its rain ends on that label', () => {
  expect(days(hours(63)).max).toEqual([3.8]);
  expect(days(hours(64)).max).toEqual([3.8, 6.2]);
});

test('fewer hours than a day give no days', () => {
  const d = days(hours(20, 15));
  expect([d.start, d.max, d.hours.length]).toEqual(['', [], 0]);
  expect(days({ time: [], temperature: [], rain: [] }).max).toEqual([]);
});

test("a day's rain sums the hours labelled from 16:00Z to 15:00Z the next day", () => {
  const rain = (i: number) => (i === 15 ? 100 : i === 16 || i === 39 ? 0.1 : i === 40 ? 7 : 0.2);
  // Labels 16..39 close the hours of 1940-01-02 in Tokyo: 0.1 + 22 * 0.2 + 0.1.
  expect(days(hours(64, 0, () => 0, rain)).rain).toEqual([4.6, 11.6]);
});

test('a mean that ties rounds up, and a negative temperature keeps its tenths', () => {
  // Half of the day at one tenth, half at zero: a mean of half a tenth.
  const d = days(hours(64, 0, i => (i < 27 ? 0.1 : 0)));
  expect([d.max[0], d.min[0], d.mean[0]]).toEqual([0.1, 0, 0.1]);
  const cold = days(hours(64, 0, () => -12.34));
  expect([cold.max[0], cold.min[0], cold.mean[0], cold.hours[0]]).toEqual([-12.3, -12.3, -12.3, -123]);
});

test('a missing value stops the script, naming the hour, and the cut before the day it falls in', () => {
  const h = hours(64);
  const to = T0 + 63 * 3600;
  const cold = { ...h, temperature: h.temperature.with(20, null) };
  expect(() => check(cold, T0, to)).toThrow('weather: temperature missing at 1940-01-01T20:00:00Z');
  expect(days(cold).max).toEqual([]);
  // An hour before the first midnight is in no day.
  expect(days({ ...h, temperature: h.temperature.with(5, null) }).max).toEqual([3.8, 6.2]);
  const late = { ...h, temperature: h.temperature.with(50, null) };
  expect(() => check(late, T0, to)).toThrow('weather: temperature missing at 1940-01-03T02:00:00Z');
  expect(days(late).max).toEqual([3.8]);
  const dry = { ...h, rain: h.rain.with(40, null) };
  expect(() => check(dry, T0, to)).toThrow('weather: rain missing at 1940-01-02T16:00:00Z');
  expect(days(dry).max).toEqual([3.8]);
  // The first hour's rain closes an hour before the archive starts; no whole day reads it.
  const first = { ...h, rain: h.rain.with(0, null) };
  expect(() => check(first, T0, to)).not.toThrow();
  expect(days(first).max).toEqual([3.8, 6.2]);
});

test('the cut ends before a gap or a repeated hour', () => {
  const h = hours(64);
  expect(days({ ...h, time: h.time.with(45, h.time[44]!) }).max).toEqual([3.8]);
  const gap = hours(65);
  const drop = (at: number) =>
    days({
      time: gap.time.toSpliced(at, 1),
      temperature: gap.temperature.toSpliced(at, 1),
      rain: gap.rain.toSpliced(at, 1),
    }).max;
  expect([drop(20), drop(50), drop(64)]).toEqual([[], [3.8], [3.8, 6.2]]);
});

test('the cut takes an offset and a first hour, which must be a midnight there', () => {
  const h = hours(64);
  expect(days(h, { first: T0 + 15 * 3600 })).toEqual(days(h));
  expect(days(h, { first: T0 + 39 * 3600 })).toMatchObject({
    start: '1940-01-03',
    max: [6.2],
  });
  expect(days(h, { offset: 0 })).toMatchObject({
    start: '1940-01-01',
    max: [2.3, 4.7],
  });
  // New York in winter, five hours behind UTC: its first midnight is 05:00Z.
  expect(days(h, { offset: -5 * 3600 })).toMatchObject({
    start: '1940-01-01',
    max: [2.8, 5.2],
  });
  expect(days(h, { first: T0 + 999 * 3600 }).max).toEqual([]);
  expect(() => days(h, { first: T0 })).toThrow(
    'weather: 1940-01-01T00:00:00Z is not a midnight at 9 hours from UTC',
  );
  expect(() => days(h, { offset: -5 * 3600, first: T0 + 15 * 3600 })).toThrow('at -5 hours from UTC');
});

test("Phoenix's days, seven hours behind UTC, from its first midnight of the year to the last whole one", () => {
  // From 1960-12-31T00:00Z, as the script asks for a city: its midnights fall at 07:00Z.
  const from = Date.parse('1960-12-31T00:00:00Z') / 1000;
  const h: Hours = {
    time: Array.from({ length: 72 }, (_, i) => from + i * 3600),
    temperature: Array.from({ length: 72 }, (_, i) => i),
    rain: Array<number>(72).fill(0),
  };
  const phoenix = { offset: -7 * 3600 };
  expect(days(h, phoenix)).toMatchObject({ start: '1960-12-31', max: [30, 54] });
  expect(days(h, { ...phoenix, first: from + 31 * 3600 })).toMatchObject({ start: '1961-01-01', max: [54] });
  expect(() => days(h, { ...phoenix, first: from + 24 * 3600 })).toThrow(
    'weather: 1961-01-01T00:00:00Z is not a midnight at -7 hours from UTC',
  );
});

test('a gap, a repeated hour, a short or a long answer stops the script and names the hour', () => {
  const to = T0 + 47 * 3600;
  expect(() => check(hours(48), T0, to)).not.toThrow();
  const gap = hours(48);
  const seam = { ...gap, time: gap.time.toSpliced(24, 1) };
  expect(() => check(seam, T0, to)).toThrow('weather: no value for 1940-01-02T00:00:00Z');
  const twice = { ...gap, time: gap.time.with(24, gap.time[23]!) };
  expect(() => check(twice, T0, to)).toThrow('weather: no value for 1940-01-02T00:00:00Z');
  expect(() => check(hours(47), T0, to)).toThrow('weather: no value for 1940-01-02T23:00:00Z');
  expect(() => check(hours(47, 1), T0, to)).toThrow('weather: no value for 1940-01-01T00:00:00Z');
  expect(() => check(hours(49), T0, to)).toThrow('weather: an hour past 1940-01-02T23:00:00Z');
});

test('a short or long column in one answer stops the script before the seam shifts the next answer', () => {
  const to = T0 + 23 * 3600;
  const part = hours(24);
  // The archive's first rain closes before it starts: a null value still counts as an hour.
  expect(() => check({ ...part, rain: part.rain.with(0, null) }, T0, to)).not.toThrow();
  expect(() => check({ ...part, temperature: part.temperature.slice(0, 23) }, T0, to)).toThrow(
    'weather: temperature missing at 1940-01-01T23:00:00Z',
  );
  expect(() => check({ ...part, rain: part.rain.slice(1) }, T0, to)).toThrow(
    'weather: rain missing at 1940-01-01T23:00:00Z',
  );
  expect(() => check({ ...part, rain: [] }, T0, to)).toThrow('weather: rain missing at 1940-01-01T00:00:00Z');
  expect(() => check({ ...part, temperature: [...part.temperature, 0] }, T0, to)).toThrow(
    'weather: temperature has an hour past 1940-01-01T23:00:00Z',
  );
});

test('the snapshot ends with the newest whole month at least three whole months old', () => {
  expect(snapshotEnd(new Date('2026-12-16T12:00:00Z'))).toBe('2026-08-31');
  expect(snapshotEnd(new Date('2026-12-01T00:00:00Z'))).toBe('2026-08-31');
  expect(snapshotEnd(new Date('2026-11-30T23:59:59Z'))).toBe('2026-07-31');
  expect(snapshotEnd(new Date('2027-01-10T00:00:00Z'))).toBe('2026-09-30');
  expect(snapshotEnd(new Date('2027-03-05T00:00:00Z'))).toBe('2026-11-30');
  expect(snapshotEnd(new Date('2028-06-01T00:00:00Z'))).toBe('2028-02-29');
});

type Day = { date: string; mean: number };
const newest = async () => {
  vi.stubGlobal('document', { getElementById: () => null });
  // A plain import's type would be Chart.tsx's where the file system ignores case, as TypeScript tries chart.tsx first.
  const [chart] = Object.values(
    import.meta.glob<{
      newDays: (response: unknown, lastDate: string) => Day[];
      query: (lastDate: string, today: Date) => string;
    }>('../src/stories/weather/scripted/newest/chart.js'),
  );
  return chart!();
};

const LAST = '2026-08-31';
const A0 = Date.parse(`${LAST}T00:00:00Z`) / 1000;

/** The archive's answer for `h`: labels in UTC without a zone, as it gives them with timezone=GMT. */
const answer = (h: Hours) => ({
  latitude: 35.75,
  longitude: 139.75,
  utc_offset_seconds: 0,
  hourly: {
    time: h.time.map(t => new Date(t * 1000).toISOString().slice(0, 16)),
    temperature_2m: h.temperature,
  },
});

/** The days of `h` the snapshot's own cut gives from 15:00Z of the last date, which reads rain from the hour after a day. */
const cut = (h: Hours) => {
  const d = days(
    {
      ...h,
      time: [...h.time, h.time.at(-1)! + 3600],
      temperature: [...h.temperature, 0],
      rain: [...h.rain, 0],
    },
    { first: A0 + 15 * 3600 },
  );
  return d.mean.map((mean, i) => ({
    date: new Date(Date.parse(d.start) + i * 86_400_000).toISOString().slice(0, 10),
    mean,
  }));
};

/** `count` hours from `A0 + skip` hours. */
const recent = (count: number, skip = 0, temp = (i: number) => 20 + (i % 24) / 10): Hours => {
  const at = Array.from({ length: count }, (_, k) => skip + k);
  return {
    time: at.map(i => A0 + i * 3600),
    temperature: at.map(temp),
    rain: at.map(() => 0),
  };
};

test("the newest days start at 15:00Z of the snapshot's last date, across a month's end, and stop at midday", async () => {
  const { newDays } = await newest();
  // 2026-08-31T00:00Z to 2026-09-02T05:00Z: one whole Tokyo day, 1 September, and part of the next.
  const h = recent(54);
  const added = newDays(answer(h), LAST);
  expect(added.map(d => d.date)).toEqual(['2026-09-01']);
  // Hours 15 to 38 of the answer: 23.5 to 22.3 and back, one decimal of the mean of their tenths.
  expect(added[0]!.mean).toBe(
    Math.round([...Array(24)].reduce((s, _, k) => s + Math.round(h.temperature[15 + k]! * 10), 0) / 24) / 10,
  );
  expect(added).toEqual(cut(h));
  expect(newDays(answer(recent(63)), LAST).map(d => d.date)).toEqual(['2026-09-01', '2026-09-02']);
});

test('the newest days end before a missing hour, a null or a gap, inside a day', async () => {
  const { newDays } = await newest();
  const h = recent(96);
  expect(newDays(answer(h), LAST).map(d => d.date)).toEqual(['2026-09-01', '2026-09-02', '2026-09-03']);
  for (const at of [15, 40, 63, 86]) {
    const gone = { ...h, temperature: h.temperature.with(at, null) };
    expect(newDays(answer(gone), LAST), `null at ${at}`).toEqual(cut(gone));
    const seam = {
      ...h,
      time: h.time.toSpliced(at, 1),
      temperature: h.temperature.toSpliced(at, 1),
      rain: h.rain.toSpliced(at, 1),
    };
    // The snapshot's cut also needs the hour after a day for that day's rain, so an hour missing at 63, the first of
    // a day, costs it the day before too; the newest days read no rain and keep that day.
    expect(newDays(answer(seam), LAST), `gap at ${at}`).toEqual(
      at === 63 ? newDays(answer(h), LAST).slice(0, 2) : cut(seam),
    );
  }
  expect(cut({ ...h, time: h.time.toSpliced(63, 1) })).toHaveLength(1);
  expect(newDays(answer({ ...h, temperature: h.temperature.with(40, null) }), LAST)).toHaveLength(1);
  const twice = answer(h);
  twice.hourly.time = twice.hourly.time.with(41, twice.hourly.time[40]!);
  expect(newDays(twice, LAST)).toHaveLength(1);
});

test('nothing new: an answer short of a whole day, one from after 15:00Z, and one with no hours', async () => {
  const { newDays } = await newest();
  expect(newDays(answer(recent(38)), LAST)).toEqual([]);
  expect(newDays(answer(recent(48, 16)), LAST)).toEqual([]);
  expect(newDays(answer(recent(0)), LAST)).toEqual([]);
  expect(newDays(answer(recent(39, 0, () => Number.NaN)), LAST)).toEqual([]);
});

test('an answer without hourly temperatures throws', async () => {
  const { newDays } = await newest();
  const h = answer(recent(48));
  for (const odd of [
    null,
    {},
    { hourly: {} },
    { hourly: { time: h.hourly.time } },
    {
      hourly: { ...h.hourly, temperature_2m: h.hourly.temperature_2m.slice(1) },
    },
    { hourly: { ...h.hourly, time: 'now' } },
  ])
    expect(() => newDays(odd, LAST)).toThrow('the archive answered without hourly temperatures');
});

test('an answer for another grid cell or time zone throws, though its hours look whole', async () => {
  const { newDays } = await newest();
  const h = answer(recent(96));
  expect(newDays(h, LAST)).toHaveLength(3);
  for (const odd of [
    { utc_offset_seconds: 32400 },
    { utc_offset_seconds: undefined },
    { utc_offset_seconds: '0' },
    { latitude: 35.5 },
    { longitude: 140 },
    { latitude: undefined },
  ])
    expect(() => newDays({ ...h, ...odd }, LAST), JSON.stringify(odd)).toThrow(
      'the archive answered for another place or time zone',
    );
});

test('labels are read as UTC in any zone', async () => {
  const { newDays } = await newest();
  vi.stubEnv('TZ', 'Asia/Tokyo');
  try {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(-540);
    expect(newDays(answer(recent(40)), LAST)).toEqual(cut(recent(40)));
    expect(newDays(answer(recent(40)), LAST)).toHaveLength(1);
  } finally {
    vi.unstubAllEnvs();
  }
});

test("the request asks for ERA5's hours in UTC from the snapshot's last date to today", async () => {
  const { query } = await newest();
  expect(query(LAST, new Date('2026-12-16T23:59:00Z'))).toBe(
    'https://archive-api.open-meteo.com/v1/archive?latitude=35.75&longitude=139.75' +
      '&start_date=2026-08-31&end_date=2026-12-16&hourly=temperature_2m&models=era5&timezone=GMT',
  );
  expect(query(LAST, new Date('2026-12-17T08:00:00+09:00'))).toContain('&end_date=2026-12-16&');
});
