import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { barChart, boxPlotChart, lineChart } from 'swiftplot/charts';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { resolve, type EasyExample } from '../src/examples/define';
import { evaluateProps } from '../src/examples/tree';
import { fixtures } from '../src/examples/fixtures';
import { examples, unlisted } from '../src/examples/index';
import { checked, storyCharts, storyExamples, storyScripted, type StoryScripted } from '../src/stories/index';
import decadesChart from '../src/stories/weather/charts/decades';
import downpoursChart from '../src/stories/weather/charts/downpours';
import everyDayChart from '../src/stories/weather/charts/every-day';
import monthsChart from '../src/stories/weather/charts/months';
import warmNightsChart from '../src/stories/weather/charts/warm-nights';
import yearOnYearChart from '../src/stories/weather/charts/year-on-year';
import {
  CITY_PERIODS,
  cityCounts,
  dateRange,
  decadeHighs,
  downpours,
  everyDay,
  heatWave,
  highsByDegree,
  monthAnomalies,
  monthClimate,
  MONTHS,
  newestDays,
  periodClimate,
  percentile,
  perYear,
  rainAtLeast,
  warmNights,
  wholeYears,
  yearlyMeans,
  type Daily,
} from '../src/stories/weather/derive';

afterEach(() => vi.unstubAllGlobals());

const lows = (start: string, values: readonly number[]): Daily => ({
  start,
  min: values,
  max: values,
  mean: values,
  rain: values.map(() => 0),
});

describe('the registry', () => {
  test('holds every story chart, and the browser finds each by the file its id names', async () => {
    expect(storyCharts.map(c => c.chart.id)).toEqual([
      'weather-warm-nights',
      'weather-long-view',
      'weather-months',
      'weather-every-day',
      'weather-periods',
      'weather-heat-wave',
      'weather-decades',
      'weather-climate',
      'weather-downpours',
      'weather-year-on-year',
      'weather-cities',
      'weather-newest',
    ]);
    vi.stubGlobal('document', { documentElement: {}, getElementById: () => null });
    const { load, loadScripted } = await import('../src/charts/mount');
    for (const { id } of storyExamples) expect((await load(id)).id).toBe(id);
    for (const { chart } of storyScripted) expect(await loadScripted(chart.id)).toBeTypeOf('function');
  });

  test('every story chart has a data file no other chart or example names', () => {
    const others = [...examples.values(), ...unlisted, ...fixtures].map(e => e.data.file);
    const own = [
      ...storyExamples.map(e => e.data.file),
      ...storyScripted.flatMap(s => s.files.map(f => f.file)),
    ];
    expect(new Set(own).size).toBe(own.length);
    expect(own.filter(f => others.includes(f))).toEqual([]);
  });

  test('every file a hand-written chart fetches is public, and each of its snippets fetches it by that path', () => {
    const fetching = storyScripted.filter(s => s.chart.fetched?.length);
    expect(fetching.map(s => s.chart.id)).toEqual(['weather-heat-wave']);
    for (const { chart, code } of fetching)
      for (const path of chart.fetched!) {
        expect(existsSync(new URL(`../public${path}`, import.meta.url))).toBe(true);
        for (const source of Object.values(code)) expect(source).toContain(`fetch('${path}')`);
      }
  });

  const chart = { chart: warmNightsChart, feature: 'line-annotated' };
  test('refuses an id an example has, one used twice, one of another story, and an unlisted feature', () => {
    expect(() =>
      checked({
        line: [{ ...chart, chart: { ...warmNightsChart, id: 'line-zoom' } }],
      }),
    ).toThrow(/duplicate example id "line-zoom"/);
    expect(() => checked({ weather: [chart, chart] })).toThrow(/duplicate example id "weather-warm-nights"/);
    expect(() => checked({ bitcoin: [chart] })).toThrow(
      /"weather-warm-nights": its id does not start with "bitcoin-"/,
    );
    expect(() => checked({ weather: [{ ...chart, feature: 'guide-log' }] })).toThrow(
      /its feature "guide-log" is not a listed example/,
    );
  });
});

describe('a hand-written story chart', () => {
  const hand: StoryScripted = {
    kind: 'scripted',
    followsTheme: true,
    id: 'weather-hand',
    title: 'By hand',
    summary: 'A chart of the story written by hand.',
    group: 'Line',
    tags: [],
    notes: [],
    files: ['hand.json'],
  };
  const derive = () => [1, 2];
  const sources = (files: Record<string, () => unknown>, code: Record<string, unknown>) => ({
    weather: { files, code: code as Record<string, Record<'js' | 'react' | 'vue', string>> },
  });
  const own = sources({ 'hand.json': derive }, { 'weather-hand': { js: '', react: '', vue: '' } });
  const entry = { chart: hand, feature: 'line-dashed' };

  test('is kept with its story when its story has its code and derives every file it names', () => {
    expect(checked({ weather: [entry] }, own)).toEqual([{ ...entry, story: 'weather' }]);
  });

  test("refuses an id an example's or a hand-written example's has", () => {
    for (const id of ['line-zoom', 'line-dashed'])
      expect(() => checked({ line: [{ ...entry, chart: { ...hand, id } }] }, own)).toThrow(
        new RegExp(`duplicate example id "${id}"`),
      );
  });

  test('refuses one whose story has no code for it, or derives no file it names', () => {
    expect(() => checked({ weather: [entry] }, sources({ 'hand.json': derive }, {}))).toThrow(
      /"weather-hand": its story has no code for it/,
    );
    expect(() => checked({ weather: [entry] }, { ...own, weather: { ...own.weather, files: {} } })).toThrow(
      /"weather-hand": its story derives no hand.json/,
    );
    expect(() => checked({ bitcoin: [{ ...entry, chart: { ...hand, id: 'bitcoin-hand' } }] }, own)).toThrow(
      /"bitcoin-hand": its story has no code for it/,
    );
  });
});

describe('wholeYears', () => {
  test('skips a year missing its first day and one missing its last', () => {
    const d = lows('1940-01-02', Array<number>(365 + 365 + 364).fill(0));
    expect(wholeYears(d)).toEqual([{ year: 1941, from: 365, to: 730 }]);
  });

  test('keeps a year from 1 January to 31 December, 366 days in a leap year', () => {
    expect(wholeYears(lows('1944-01-01', Array<number>(366).fill(0)))).toEqual([
      { year: 1944, from: 0, to: 366 },
    ]);
    expect(wholeYears(lows('1944-01-01', Array<number>(365).fill(0)))).toEqual([]);
  });

  test('gives none for no days', () => {
    expect(wholeYears(lows('1940-01-01', []))).toEqual([]);
  });
});

describe('warmNights', () => {
  test('counts lows of 25 C and above in each whole year, and a year with none as 0', () => {
    const values = Array<number>(365).fill(20);
    values[0] = 25;
    values[1] = 24.9;
    values[364] = 30;
    const d = lows('1942-01-01', values.concat(Array<number>(100).fill(26)));
    expect(warmNights(d)).toEqual([{ year: '1942', nights: 2 }]);
    expect(warmNights(lows('1942-01-01', Array<number>(365 + 365).fill(10)))).toEqual([
      { year: '1942', nights: 0 },
      { year: '1943', nights: 0 },
    ]);
  });

  test('gives the periods of the opening paragraph on the snapshot', async () => {
    const daily = (await import('../src/stories/weather/data/daily.json')).default;
    const rows = warmNights(daily);
    expect([rows[0]!.year, rows.at(-1)!.year, rows.length]).toEqual(['1941', '2025', 85]);
    expect([perYear(rows, 'nights', 1961, 1990), perYear(rows, 'nights', 1991, 2020)]).toEqual([13.3, 26.8]);
  });

  test('perYear gives NaN, not 0, for years the rows do not reach', () => {
    expect(perYear([{ year: '1941', nights: 3 }], 'nights', 1900, 1910)).toBeNaN();
  });
});

test('the warm-night chart shades thirty bars for each period', () => {
  const props = resolve(warmNightsChart as EasyExample, {});
  const zones = barChart
    .spec(props as Parameters<typeof barChart.spec>[0])
    .marks.filter(m => m.key?.startsWith('zone:'));
  expect(zones.map(z => z.options as { x1: number; x2: number })).toMatchObject([
    { x1: 19.5, x2: 49.5 },
    { x1: 49.5, x2: 79.5 },
  ]);
});

const daily = async () => (await import('../src/stories/weather/data/daily.json')).default;

describe('yearlyMeans', () => {
  test('gives each whole year the mean of its highs and lows, leaving out 1940, which lacks its first day', () => {
    const highs = Array.from({ length: 365 + 365 }, (_, i) => (i < 365 ? 99 : i < 365 + 31 ? 31 : 20));
    const d: Daily = {
      ...lows('1940-01-02', highs),
      min: highs.map(v => v - 10),
    };
    expect(yearlyMeans(d)).toEqual([{ year: 1941, high: 20.93, low: 10.93 }]);
  });

  test('gives the means of the prose on the snapshot', async () => {
    const rows = yearlyMeans(await daily());
    expect([rows[0]!.year, rows.at(-1)!.year]).toEqual([1941, 2025]);
    const periods = (key: 'high' | 'low') =>
      [
        [1941, 1960],
        [1961, 1990],
        [1991, 2020],
      ].map(([from, to]) => perYear(rows, key, from!, to!));
    expect(periods('high')).toEqual([18.5, 18.6, 19.5]);
    expect(periods('low')).toEqual([11.1, 11.6, 12.5]);
    const warmest = [...rows].sort((a, b) => b.high - a.high).slice(0, 3);
    expect(warmest.map(r => [r.year, Math.round(r.high * 10) / 10])).toEqual([
      [2023, 21.6],
      [2024, 21.4],
      [2025, 21.1],
    ]);
  });
});

describe('monthAnomalies', () => {
  const year = (start: number, january: number) =>
    Array.from({ length: 365 }, (_, i) => (i < 31 ? january : start));

  test("gives a month's mean less that month's mean over the base years, January first, leaving out 1940", () => {
    const values = [...Array<number>(365).fill(99), ...year(5, 1), ...year(5, 3), ...year(5.1, 2)];
    const rows = monthAnomalies(lows('1940-01-02', values), 1941, 1942);
    expect(rows.map(r => r.year)).toEqual([
      ...Array(12).fill('1941'),
      ...Array(12).fill('1942'),
      ...Array(12).fill('1943'),
    ]);
    expect(rows.slice(0, 12).map(r => r.month)).toEqual(MONTHS);
    expect(rows.filter(r => r.month === 'Jan').map(r => r.anomaly)).toEqual([-1, 1, 0]);
    expect(rows.filter(r => r.month === 'Feb').map(r => r.anomaly)).toEqual([0, 0, 0.1]);
  });

  test('writes no anomaly as -0', () => {
    const rows = monthAnomalies(lows('1941-01-01', [...year(5, 1), ...year(5, 0.999)]), 1941, 1941);
    expect(Object.is(rows[12]!.anomaly, 0)).toBe(true);
  });

  test('throws when no whole year falls in the base years', () => {
    expect(() => monthAnomalies(lows('1941-01-01', year(5, 1)), 1961, 1990)).toThrow(
      /no whole year from 1961 to 1990/,
    );
    expect(() => monthAnomalies(lows('1941-01-01', []), 1961, 1990)).toThrow(/no whole year/);
  });

  test('gives the counts and the extremes of the prose on the snapshot', async () => {
    const rows = monthAnomalies(await daily(), 1961, 1990);
    expect(rows).toHaveLength(85 * 12);
    const warmer = (from: number, to: number) =>
      rows.filter(r => +r.year >= from && +r.year <= to && r.anomaly > 0).length;
    expect([warmer(1961, 1990), warmer(1991, 2020), warmer(2016, 2025)]).toEqual([169, 296, 114]);
    const sorted = [...rows].sort((a, b) => a.anomaly - b.anomaly);
    expect([sorted[0], sorted.at(-1)]).toEqual([
      { year: '1984', month: 'Feb', anomaly: -4.61 },
      { year: '2023', month: 'Mar', anomaly: 4.87 },
    ]);
  });
});

test('the month chart puts zero at the neutral middle stop, and every month inside its colours', () => {
  const { data, ...props } = resolve(monthsChart as EasyExample, {});
  const { color } = evaluateProps(props, monthsChart.data, monthsChart.id) as {
    color: { domain: number[]; stops: string[] };
  };
  expect(color.domain).toEqual([-4.9, 4.9]);
  expect(color.stops[1]).toBe('#f5f5f4');
  const anomalies = (data as { anomaly: number }[]).map(r => r.anomaly);
  expect(Math.max(...anomalies.map(Math.abs))).toBe(4.87);
});

describe('everyDay', () => {
  test('dates each day from the start, across 29 February, with its low and high', () => {
    const d: Daily = { ...lows('1940-02-28', [1, 2, 3]), max: [11, 12, 13] };
    expect(everyDay(d)).toEqual([
      { date: '1940-02-28', low: 1, high: 11 },
      { date: '1940-02-29', low: 2, high: 12 },
      { date: '1940-03-01', low: 3, high: 13 },
    ]);
  });

  test('gives none for no days', () => {
    expect(everyDay(lows('1940-01-02', []))).toEqual([]);
  });

  test('gives every day of the snapshot and the hottest day of the prose', async () => {
    const rows = everyDay(await daily());
    expect([rows.length, rows[0]!.date, rows.at(-1)!.date]).toEqual([31_654, '1940-01-02', '2026-08-31']);
    const hottest = rows.reduce((a, b) => (b.high > a.high ? b : a));
    expect(hottest).toMatchObject({ date: '2018-07-23', high: 39.2 });
  });
});

describe('highsByDegree', () => {
  test("counts each whole year's days by the whole degree of their high, from the lowest, below zero too", () => {
    const highs = Array.from({ length: 731 }, (_, i) => (i === 3 ? -2.1 : i === 400 ? 31.9 : (i % 3) + 0.5));
    const { from, years } = highsByDegree(lows('2023-01-01', highs));
    expect(from).toBe(-3);
    expect(years.map(y => y.year)).toEqual([2023, 2024]);
    expect(years.map(y => y.days.length)).toEqual([35, 35]);
    expect(years.map(y => y.days.reduce((a, b) => a + b))).toEqual([365, 366]);
    expect(years[0]!.days[0]).toBe(1);
    expect(years[1]!.days.at(-1)).toBe(1);
    expect(years[0]!.days.slice(3, 6)).toEqual([121, 122, 121]);
  });

  test('leaves out a part year at either end, its highs outside the degrees too', () => {
    const highs = [40, ...Array<number>(365).fill(20), 41];
    const { from, years } = highsByDegree(lows('2022-12-31', highs));
    expect(from).toBe(20);
    expect(years).toEqual([{ year: 2023, days: [365] }]);
  });

  test('gives none for no whole year', () => {
    expect(highsByDegree(lows('2023-02-01', [1, 2, 3]))).toEqual({ from: 0, years: [] });
  });

  test('gives the shares of the prose on the snapshot', async () => {
    const { from, years } = highsByDegree(await daily());
    const period = (first: number, last: number) => {
      const days = years.filter(y => y.year >= first && y.year <= last).map(y => y.days);
      const all = days.flat().reduce((a, b) => a + b, 0);
      const at = (keep: (degree: number) => boolean) =>
        days.flatMap(d => d.filter((_, k) => keep(from + k))).reduce((a, b) => a + b, 0);
      return {
        all,
        under10: +((100 * at(d => d < 10)) / all).toFixed(1),
        hot: at(d => d >= 33),
        hotShare: +((100 * at(d => d >= 33)) / all).toFixed(1),
      };
    };
    expect(period(1961, 1990)).toEqual({ all: 10_957, under10: 18.3, hot: 137, hotShare: 1.3 });
    expect(period(1991, 2020)).toEqual({ all: 10_958, under10: 14.9, hot: 354, hotShare: 3.2 });
  });
});

describe('the period a brush picks', () => {
  const brushed = async () => {
    vi.stubGlobal('document', { getElementById: () => null });
    // A plain import's type would be Chart.tsx's where the file system ignores case, as TypeScript tries chart.tsx first.
    const [chart] = Object.values(
      import.meta.glob<{
        wholeYears: (range: { x: readonly [number, number] } | null) => readonly [number, number] | null;
        rows: (period: readonly [number, number]) => { degree: number; before: number; after: number }[];
        tooltip: { snap: (x: number) => number; title: (x: number) => string };
      }>('../src/stories/weather/scripted/periods/chart.js'),
    );
    const { wholeYears, rows, tooltip } = await chart!();
    const years = yearlyMeans(await daily());
    return { wholeYears, rows, tooltip, first: years[0]!.year, last: years.at(-1)!.year };
  };
  const x = (from: number, to: number) => ({ x: [from, to] as const });

  test('rounds both ends to the nearest year, a half up', async () => {
    const { wholeYears } = await brushed();
    expect(wholeYears(x(1960.6, 1990.4))).toEqual([1961, 1990]);
    expect(wholeYears(x(1960.4, 1990.6))).toEqual([1960, 1991]);
    expect(wholeYears(x(1960.5, 1990.5))).toEqual([1961, 1991]);
  });

  test('keeps ten years and gives nothing for nine', async () => {
    const { wholeYears } = await brushed();
    expect(wholeYears(x(2000, 2009))).toEqual([2000, 2009]);
    expect(wholeYears(x(2000, 2008.4))).toBeNull();
    expect(wholeYears(x(1999.6, 2008.4))).toBeNull();
    expect(wholeYears(x(1999.5, 2008.5))).toEqual([2000, 2009]);
  });

  test("cuts a range past the data to the data's years, and gives nothing where fewer than ten remain", async () => {
    const { wholeYears, first, last } = await brushed();
    expect(wholeYears(x(first - 30, first + 9.2))).toEqual([first, first + 9]);
    expect(wholeYears(x(last - 9, last + 40))).toEqual([last - 9, last]);
    expect(wholeYears(x(last - 8, last + 40))).toBeNull();
    expect(wholeYears(x(last + 1, last + 30))).toBeNull();
  });

  test('gives nothing for a cleared brush', async () => {
    const { wholeYears } = await brushed();
    expect(wholeYears(null)).toBeNull();
    expect(wholeYears(x(2000, 1980))).toBeNull();
    expect(wholeYears(x(Number.NaN, 2000))).toBeNull();
  });

  test('closes the warmest degree with a step to the next, and the tooltip reads whole degrees up to it', async () => {
    const { rows, tooltip } = await brushed();
    const { from, years } = highsByDegree(await daily());
    const warmest = from + years[0]!.days.length - 1;
    const r = rows([1991, 2020]);
    expect(r.map(x => x.degree)).toEqual(Array.from({ length: warmest - from + 2 }, (_, k) => from + k));
    const [last, end] = r.slice(-2);
    expect(last!.after).toBeGreaterThan(0);
    expect(end).toEqual({ ...last, degree: warmest + 1 });
    expect(
      [
        33,
        33.7,
        warmest - 0.01,
        warmest,
        warmest + 0.5,
        warmest + 1,
        warmest + 9,
        from,
        from - 0.5,
        from - 9,
      ].map(tooltip.snap),
    ).toEqual([33, 33, warmest - 1, warmest, warmest, warmest, warmest, from, from, from]);
    expect(tooltip.title(33)).toBe('33 to 34 C');
  });

  test("every x the lower chart reads, a row's by the keys and the table or a snapped pointer's, names a binned degree and its shares", async () => {
    const { rows, tooltip } = await brushed();
    const { from, years } = highsByDegree(await daily());
    const warmest = from + years[0]!.days.length - 1;
    const r = rows([1941, 1970]);
    const binOf = (title: string) => {
      const [, a, b] = title.match(/^(-?\d+) to (-?\d+) C$/)!;
      expect(+b! - +a!).toBe(1);
      return r[+a! - from];
    };
    for (const row of r)
      expect(binOf(tooltip.title(row.degree)), `row ${row.degree}`).toEqual({
        ...row,
        degree: Math.min(row.degree, warmest),
      });
    for (const x of [from - 0.5, from + 0.5, warmest + 0.5, warmest + 1, warmest + 1.5]) {
      const at = tooltip.snap(x);
      expect(binOf(tooltip.title(at)), `pointer ${x}`).toEqual(r.find(row => row.degree === at));
    }
    expect(tooltip.title(warmest + 1)).toBe(`${warmest} to ${warmest + 1} C`);
  });

  test('the React and Vue charts read the degrees as chart.js does', () => {
    const tooltipOf = (file: string) =>
      readFileSync(new URL(`../src/stories/weather/scripted/periods/${file}`, import.meta.url), 'utf8')
        .match(/\nconst bin = [\s\S]*?\n};/)![0]
        .replace(/\/\*\*[\s\S]*?\*\/\s*/g, '')
        .replace(/\((\w+): number\)/g, '$1')
        .replace(/export /g, '')
        .replace(/\s+/g, ' ');
    const js = tooltipOf('chart.js');
    expect(tooltipOf('Chart.tsx')).toBe(js);
    expect(tooltipOf('Chart.vue')).toBe(js);
  });

  test('the React and Vue charts compare and pick a period as chart.js does, writing it back to the year fields', () => {
    const read = (file: string) =>
      readFileSync(new URL(`../src/stories/weather/scripted/periods/${file}`, import.meta.url), 'utf8');
    const said = 'Pick ten years or more to compare them.';
    /** compare() and pick() with the state each keeps written as plain assignments. */
    const picking = (source: string) =>
      source
        .match(/const pick = [\s\S]*?\n {0,2}};\n\s*const compare = [\s\S]*?\n {0,2}};/)![0]
        .replace(/\((\w+): [^=]*?\) =>/g, '$1 =>')
        .replace(
          /\bset(\w)(\w*)\((.*)\);/g,
          (_, a: string, b: string, v: string) => `${a.toLowerCase()}${b} = ${v};`,
        )
        .replace(/\.value\b/g, '')
        .replace('next.map(String)', '[...next]')
        .replace(/\s+/g, ' ');
    const react = read('Chart.tsx');
    expect(picking(react)).toBe(picking(read('Chart.vue')));
    expect(picking(react)).toContain('if (picked) pick(picked); else short = true;');
    expect(picking(react)).toContain('period = next; short = false; typed = [...next];');
    const js = read('chart.js');
    const compare = js.match(/const compare = [\s\S]*?\n  };/)![0].replace(/\s+/g, ' ');
    expect(compare.replace(`note.textContent = '${said}'`, 'short = true')).toBe(
      picking(react).match(/const compare = .*/)![0],
    );
    expect(js.match(/  function pick\(next\) \{[\s\S]*?\n  \}/)![0].replace(/\s+/g, ' ')).toContain(
      "period = next; note.textContent = ''; start.valueAsNumber = next[0]; end.valueAsNumber = next[1];",
    );
    for (const source of [js, react, read('Chart.vue')]) expect(source).toContain(said);
  });
});

describe('heatWave', () => {
  const highs = (values: readonly number[]) => lows('2001-03-01', values);

  test('picks the seven days in a row with the highest mean of highs, and gives the days the hourly file holds', () => {
    expect(heatWave(highs([30, 31, 32, 33, 34, 35, 36, 37, 20, 20]))).toEqual({
      start: '2001-03-01',
      days: 10,
      from: '2001-03-02',
      to: '2001-03-08',
      high: 34,
    });
  });

  test('gives a tie to the later run, also where the sums differ in floating point', () => {
    expect(heatWave(highs([35, 1, 1, 1, 1, 1, 1, 1, 35]))).toMatchObject({
      from: '2001-03-03',
      to: '2001-03-09',
    });
    expect(heatWave(highs([0.1, 0.2, 0.3, 0, 0, 0, 0, 0.1]))).toMatchObject({ from: '2001-03-02' });
  });

  test('takes seven days alone as the run, below zero too, and refuses fewer', () => {
    expect(heatWave(highs([-3, -2, -1, -4, -5, -6, -7]))).toMatchObject({
      from: '2001-03-01',
      to: '2001-03-07',
      high: -4,
    });
    expect(() => heatWave(highs([1, 2, 3, 4, 5, 6]))).toThrow('no seven days in a row: 6');
    expect(() => heatWave(highs([]))).toThrow('no seven days in a row: 0');
  });
});

describe('the hourly chart', () => {
  type Hours = { time: Float64Array; temperature: Float32Array };
  const hourly = async () => {
    vi.stubGlobal('document', { getElementById: () => null });
    // A plain import's type would be Chart.tsx's where the file system ignores case, as TypeScript tries chart.tsx first.
    const [chart] = Object.values(
      import.meta.glob<{
        decode: (buffer: ArrayBuffer, days: number) => Hours;
        load: () => Promise<Hours>;
        hour: (t: number) => string;
        tick: (t: number) => string;
      }>('../src/stories/weather/scripted/heat-wave/chart.js'),
    );
    return chart!();
  };
  const tenths = (values: readonly number[]) => {
    const bytes = new DataView(new ArrayBuffer(values.length * 2));
    values.forEach((v, i) => bytes.setInt16(2 * i, v, true));
    return bytes.buffer;
  };

  test('decodes little-endian tenths, below zero too, each hour from midnight of the first day in Tokyo', async () => {
    const { decode, hour } = await hourly();
    const values = Array.from({ length: 48 }, (_, i) => (i % 2 ? -i * 10 - 3 : i * 10 + 7));
    const { time, temperature } = decode(tenths(values), 2);
    const { start } = (await daily()) as { start: string };
    expect(time[0]).toBe(Date.parse(start) / 86_400_000);
    const next = new Date(Date.parse(start) + 86_400_000).toISOString().slice(0, 10);
    expect([hour(time[0]!), hour(time[47]!)]).toEqual([`${start} 00:00`, `${next} 23:00`]);
    expect(Array.from(temperature.subarray(0, 4))).toEqual([0.7, -1.3, 2.7, -3.3].map(Math.fround));
    expect(temperature[47]).toBe(Math.fround(-47.3));
    expect(decode(new ArrayBuffer(0), 0).time).toHaveLength(0);
  });

  test("refuses a length other than the days' 48 bytes each", async () => {
    const { decode } = await hourly();
    for (const bytes of [94, 98, 48, 0])
      expect(() => decode(new ArrayBuffer(bytes), 2)).toThrow(`holds ${bytes} bytes, not the 96 of 2 days`);
    expect(() => decode(new ArrayBuffer(48), 1.5)).toThrow('not the 72 of 1.5 days');
  });

  test('fetches the file once and keeps it, and forgets a failure, so the next load asks again', async () => {
    const { load } = await hourly();
    const { max } = (await daily()) as { max: number[] };
    const file = tenths(Array.from({ length: max.length * 24 }, () => 250));
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(new ArrayBuffer(10)))
      .mockResolvedValueOnce(new Response(file));
    vi.stubGlobal('fetch', fetchMock);
    await expect(load()).rejects.toThrow('offline');
    await expect(load()).rejects.toThrow('the hourly file: 503');
    await expect(load()).rejects.toThrow('holds 10 bytes');
    const [a, b] = await Promise.all([load(), load()]);
    expect(await load()).toBe(a);
    expect(b).toBe(a);
    expect(a.temperature).toHaveLength(max.length * 24);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock).toHaveBeenLastCalledWith('/stories/weather/hours-v1.i16');
  });

  test('gives the week and the hours of the prose on the snapshot', async () => {
    const { decode, hour } = await hourly();
    const d = (await daily()) as Daily;
    const wave = heatWave(d);
    expect([wave.from, wave.to, wave.high.toFixed(1)]).toEqual(['2025-08-18', '2025-08-24', '36.6']);
    const file = readFileSync(new URL('../public/stories/weather/hours-v1.i16', import.meta.url));
    const { time, temperature } = decode(new Uint8Array(file).buffer, wave.days);
    expect(time).toHaveLength(759_696);
    const at = time.indexOf(Date.parse(wave.from) / 86_400_000);
    const week = [...temperature.subarray(at, at + 7 * 24)];
    expect(Math.min(...week).toFixed(1)).toBe('26.7');
    expect(week.filter(t => t >= 30)).toHaveLength(96);
    const hottest = temperature.reduce((at, t, i) => (t > temperature[at]! ? i : at), 0);
    expect([temperature[hottest]!.toFixed(1), hour(time[hottest]!)]).toEqual(['39.2', '2018-07-23 14:00']);
  });

  test('writes a tick at a Tokyo midnight as its date, and one at any other time with its time, so ticks within a day differ', async () => {
    const { tick } = await hourly();
    const midnight = Date.parse('2025-08-20') / 86_400_000;
    expect(tick(midnight)).toBe('2025-08-20');
    expect(tick(midnight - 1 / 1440)).toBe('2025-08-19 23:59');
    expect(tick(midnight + 0.2)).toBe('2025-08-20 04:48');
    expect(tick(Date.parse('1940-01-02') / 86_400_000)).toBe('1940-01-02');
    expect(tick(Date.parse('1940-01-02') / 86_400_000 + 5.5 / 24)).toBe('1940-01-02 05:30');
    // Ticks are multiples of the step, which binary holds inexactly under a day.
    expect([tick(101_600 * 0.2), tick(203_200 * 0.1), tick(101_601 * 0.2)]).toEqual([
      '2025-08-20',
      '2025-08-20',
      '2025-08-20 04:48',
    ]);
    const day = Array.from({ length: 5 }, (_, k) => tick(midnight + k * 0.2));
    expect(new Set(day).size).toBe(day.length);
    expect(day.slice(1).every(t => t.includes(':'))).toBe(true);
  });

  test('the React and Vue charts place, decode and load the hours as chart.js does', () => {
    const read = (file: string) =>
      readFileSync(new URL(`../src/stories/weather/scripted/heat-wave/${file}`, import.meta.url), 'utf8');
    const parts = (source: string) =>
      [
        /const DAY = [\s\S]*?\nconst whole = .*\n/,
        /  if \(buffer\.byteLength[\s\S]*?return \{ time, temperature \};/,
        /  hours \?\?= [\s\S]*?return hours;/,
        /whole\([\w.]+\) \? week : every/,
        /whole\([\w.]+\) \? 'Back to the heat wave' : 'Show every hour'/,
      ].map(part =>
        source
          .match(part)![0]
          .replace(/\/\*\*[\s\S]*?\*\/\s*/g, '')
          .replace(/: (readonly )?\[number, number\]/g, '')
          .replace(/whole\([\w.]+\) \?/, 'whole(x) ?'),
      );
    const js = parts(read('chart.js'));
    expect(parts(read('Chart.tsx'))).toEqual(js);
    expect(parts(read('Chart.vue'))).toEqual(js);
  });
});

describe('decadeHighs', () => {
  const highs = (start: string, years: number) => {
    const t0 = Date.parse(start);
    const n = (Date.parse(`${+start.slice(0, 4) + years}-01-01`) - t0) / 86_400_000;
    return lows(
      start,
      Array.from({ length: n }, (_, i) => new Date(t0 + i * 86_400_000).getUTCMonth()),
    );
  };
  const count = (rows: { decade: string }[]) =>
    Array.from(
      Map.groupBy(rows, r => r.decade),
      ([decade, of]) => [decade, of.length],
    );

  test('keeps only July and August, 62 days in a leap year too, a full decade named by its tens', () => {
    const rows = decadeHighs(highs('1950-01-01', 10));
    expect(count(rows)).toEqual([['1950s', 620]]);
    expect(new Set(rows.map(r => r.high))).toEqual(new Set([6, 7]));
  });

  test('names a part decade at either end by its first and last year, and a lone year by itself', () => {
    expect(count(decadeHighs(highs('1940-01-02', 21)))).toEqual([
      ['1941-1949', 558],
      ['1950s', 620],
      ['1960', 62],
    ]);
    expect(count(decadeHighs(highs('1952-01-01', 5)))).toEqual([['1952-1956', 310]]);
  });

  test('gives none for no whole year', () => {
    expect(decadeHighs(highs('1940-01-02', 1))).toEqual([]);
    expect(decadeHighs(lows('1940-01-01', []))).toEqual([]);
  });

  test('gives the boxes, medians and hot days of the prose on the snapshot', async () => {
    const rows = decadeHighs(await daily());
    expect(count(rows)).toEqual([
      ['1941-1949', 558],
      ...['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s'].map(d => [d, 620]),
      ['2020-2025', 372],
    ]);
    const props = resolve(decadesChart as EasyExample, {});
    const box = boxPlotChart.spec(props as Parameters<typeof boxPlotChart.spec>[0]).marks[0]!.options as {
      median: ArrayLike<number>;
      q1: ArrayLike<number>;
    };
    expect(Array.from(box.median)).toEqual([29, 28.9, 29.7, 29.5, 28.9, 30.1, 30.05, 30.9, 32.2]);
    expect(box.q1[8]).toBe(29.7);
    const recent = rows.filter(r => r.decade === '2020-2025');
    expect(recent.filter(r => r.high >= 29.7).length / recent.length).toBeGreaterThanOrEqual(0.75);
    const hot = Array.from(
      Map.groupBy(rows, r => r.decade).values(),
      of => of.filter(r => r.high >= 35).length,
    );
    expect(hot).toEqual([6, 9, 4, 10, 1, 22, 22, 24, 68]);
  });
});

describe('monthClimate', () => {
  /** Whole years from `year`, each day's temperature the year's own and its rain the month's number, none in July. */
  const years = (year: number, temperatures: number[]): Daily => {
    const t0 = Date.UTC(year, 0, 1);
    const n = (Date.UTC(year + temperatures.length, 0, 1) - t0) / 86_400_000;
    const days = Array.from({ length: n }, (_, i) => new Date(t0 + i * 86_400_000));
    const mean = days.map(day => temperatures[day.getUTCFullYear() - year]!);
    const rain = days.map(day => (day.getUTCMonth() === 6 ? 0 : day.getUTCMonth() + 1));
    return { start: new Date(t0).toISOString().slice(0, 10), min: mean, max: mean, mean, rain };
  };

  test("averages each month's mean and its rain total over the years, a leap February as one month", () => {
    const rows = monthClimate(years(1944, [10, 20]), 1944, 1945);
    expect(rows.map(r => r.month)).toEqual(MONTHS);
    expect(rows.map(r => r.temperature)).toEqual(Array(12).fill(15));
    expect(rows[0]).toEqual({ month: 'Jan', temperature: 15, rain: 31 });
    expect(rows[1]).toEqual({ month: 'Feb', temperature: 15, rain: 57 });
    expect(rows[6]).toEqual({ month: 'Jul', temperature: 15, rain: 0 });
  });

  test('counts only the whole years inside the period, one year alone too', () => {
    const d = years(1944, [10, 20, 30]);
    expect(monthClimate(d, 1940, 1944).map(r => r.temperature)).toEqual(Array(12).fill(10));
    expect(monthClimate(d, 1945, 1950)[1]).toEqual({ month: 'Feb', temperature: 25, rain: 56 });
  });

  test('throws when no whole year falls in the period', () => {
    expect(() => monthClimate(years(1944, [10]), 1961, 1990)).toThrow(/no whole year from 1961 to 1990/);
    expect(() => monthClimate(lows('1941-01-01', []), 1961, 1990)).toThrow(/no whole year/);
  });

  test('rounds only what it gives, from the unrounded period means', () => {
    const d = years(1944, [10, 10.04, 10.12]);
    expect(periodClimate(d, 1944, 1946).temperature[0]).toBeCloseTo(10.0533, 4);
    expect(monthClimate(d, 1944, 1946)[0]!.temperature).toBe(10.1);
  });

  test('gives the warming and the rain of the prose from the unrounded means on the snapshot', async () => {
    const d = await daily();
    const before = periodClimate(d, 1961, 1990);
    const after = periodClimate(d, 1991, 2020);
    const tenths = (v: number) => Math.round(v * 10) / 10;
    const warming = after.temperature.map((t, m) => tenths(t - before.temperature[m]!));
    expect(Math.min(...warming)).toBe(0.6);
    expect(Math.max(...warming)).toBe(1.3);
    expect(MONTHS.filter((_, m) => warming[m] === 0.6)).toEqual(['Apr', 'Aug']);
    expect(MONTHS.filter((_, m) => warming[m] === 1.3)).toEqual(['Feb', 'Mar']);
    const hottest = ({ temperature }: typeof before) => {
      const m = temperature.indexOf(Math.max(...temperature));
      return [MONTHS[m], tenths(temperature[m]!)];
    };
    expect([hottest(before), hottest(after)]).toEqual([
      ['Aug', 26.6],
      ['Aug', 27.2],
    ]);
    const total = ({ rain }: typeof before) => Math.round(rain.reduce((sum, r) => sum + r, 0));
    expect([total(before), total(after)]).toEqual([1424, 1440]);
    const wettest = ({ rain }: typeof before) => {
      const m = rain.indexOf(Math.max(...rain));
      return [MONTHS[m], Math.round(rain[m]!)];
    };
    expect([wettest(before), wettest(after)]).toEqual([
      ['Sep', 189],
      ['Oct', 208],
    ]);
    expect([before.rain[7]!, after.rain[7]!].map(Math.round)).toEqual([131, 110]);
  });
});

describe('rainAtLeast and downpours', () => {
  /** Whole years from `year`, each year's first days rained as listed and the rest dry. */
  const wet = (year: number, ...years: number[][]): Daily => {
    const t0 = Date.UTC(year, 0, 1);
    const rain = years.flatMap((first, k) => {
      const n = (Date.UTC(year + k + 1, 0, 1) - Date.UTC(year + k, 0, 1)) / 86_400_000;
      return [...first, ...Array<number>(n - first.length).fill(0)];
    });
    const zero = rain.map(() => 0);
    return { start: new Date(t0).toISOString().slice(0, 10), min: zero, max: zero, mean: zero, rain };
  };

  test('counts every day of the period at 0 mm, dry ones too, and a day at its whole millimetres', () => {
    expect(rainAtLeast(wet(1941, [0.5, 1, 2.9, 3]), 1941, 1941)).toEqual({
      days: 365,
      counts: [365, 3, 2, 1],
    });
    expect(rainAtLeast(wet(1941, []), 1941, 1941)).toEqual({ days: 365, counts: [365] });
    expect(() => rainAtLeast(wet(1941, []), 1961, 1990)).toThrow(/no whole year from 1961 to 1990/);
  });

  test('keeps a line solid to its first millimetre under ten days and dashes on from there to its last', () => {
    // 1941 drops from 11 days to 9 at 3 mm; 1942 holds 10 days at 2 mm and has 9 at 3 mm; 1943 never falls under ten.
    const d = wet(
      1941,
      [5, ...Array<number>(8).fill(3), 2, 2],
      [4, ...Array<number>(8).fill(3), 2],
      Array<number>(10).fill(2),
    );
    const { rows, days } = downpours(d, { a: [1941, 1941], b: [1942, 1942], c: [1943, 1943] });
    expect(days).toEqual({ a: 365, b: 365, c: 365 });
    const share = (n: number) => Math.round((100 * n * 1e5) / 365) / 1e5;
    expect(rows.map(r => r.mm)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(rows.map(r => [r.a, r.aTail])).toEqual([
      [100, null],
      [share(11), null],
      [share(11), null],
      [share(9), share(9)],
      [null, share(1)],
      [null, share(1)],
    ]);
    expect(rows.map(r => [r.b, r.bTail])).toEqual([
      [100, null],
      [share(10), null],
      [share(10), null],
      [share(9), share(9)],
      [null, share(1)],
      [null, null],
    ]);
    expect(rows.map(r => [r.c, r.cTail])).toEqual([
      [100, null],
      [share(10), null],
      [share(10), null],
      [null, null],
      [null, null],
      [null, null],
    ]);
  });

  test('a dry period is one point at 0 mm', () => {
    expect(downpours(wet(1941, []), { a: [1941, 1941] }).rows).toEqual([{ mm: 0, a: 100, aTail: null }]);
  });

  test('gives the figures of the prose on the snapshot, each share giving its count back', async () => {
    const d = await daily();
    const { rows, days } = downpours(d, { early: [1961, 1990], late: [1991, 2020] });
    expect(days).toEqual({ early: 10_957, late: 10_958 });
    const early = rainAtLeast(d, 1961, 1990).counts;
    const late = rainAtLeast(d, 1991, 2020).counts;
    expect([1, 25, 50, 100].map(mm => [early[mm], late[mm]])).toEqual([
      [4101, 3897],
      [392, 425],
      [79, 101],
      [9, 12],
    ]);
    expect([early[25]! / 30, late[25]! / 30].map(v => v.toFixed(1))).toEqual(['13.1', '14.2']);
    expect([early.length, rows.length]).toEqual([170, 173]);
    const dates = everyDay(d).map(r => r.date);
    const wettest = (from: number, to: number) => {
      const years = wholeYears(d).filter(y => y.year >= from && y.year <= to);
      let at = years[0]!.from;
      for (let i = at; i < years.at(-1)!.to; i++) if (d.rain[i]! > d.rain[at]!) at = i;
      return [d.rain[at], dates[at]];
    };
    expect([wettest(1961, 1990), wettest(1991, 2020)]).toEqual([
      [169.7, '1966-06-28'],
      [172.2, '1993-08-27'],
    ]);
    expect([rows.findIndex(r => r.earlyTail !== null), rows.findIndex(r => r.lateTail !== null)]).toEqual([
      94, 107,
    ]);
    const back = (y: number | null, n: number) => (y === null ? undefined : Math.round((y * n) / 100));
    expect(rows.map(r => back(r.early ?? r.earlyTail, days.early))).toEqual(rows.map(r => early[r.mm]));
    expect(rows.map(r => back(r.late ?? r.lateTail, days.late))).toEqual(rows.map(r => late[r.mm]));
  });
});

describe('newestDays', () => {
  test('gives the newest days, dated by their count from the start, across 29 February', () => {
    const d = lows('2024-02-26', [1, 2, 3, 4, 5]);
    expect(newestDays(d, 3)).toEqual([
      { date: '2024-02-28', mean: 3 },
      { date: '2024-02-29', mean: 4 },
      { date: '2024-03-01', mean: 5 },
    ]);
  });

  test('gives every day where there are fewer, and none for none', () => {
    expect(newestDays(lows('1940-01-02', [7, 8]), 730)).toEqual([
      { date: '1940-01-02', mean: 7 },
      { date: '1940-01-03', mean: 8 },
    ]);
    expect(newestDays(lows('1940-01-02', [7, 8]), 0)).toEqual([]);
    expect(newestDays(lows('1940-01-02', []), 730)).toEqual([]);
  });

  test("gives 730 days ending on the snapshot's last, and the figures of the prose", async () => {
    const d = await daily();
    const rows = newestDays(d, 730);
    expect([rows.length, rows[0]!.date, rows[365]!.date, rows.at(-1)!.date]).toEqual([
      730,
      '2024-09-01',
      '2025-09-01',
      everyDay(d).at(-1)!.date,
    ]);
    expect(rows.at(-1)!.date).toBe('2026-08-31');
    const [before, now] = [rows.slice(0, 365), rows.slice(365)];
    const mean = (r: typeof rows) => r.reduce((sum, x) => sum + x.mean, 0) / r.length;
    expect([mean(now), mean(before), mean(before) - mean(now)].map(v => v.toFixed(1))).toEqual([
      '16.6',
      '17.2',
      '0.6',
    ]);
    const sign = now.map((r, i) => Math.sign(r.mean - before[i]!.mean));
    expect([1, -1, 0].map(s => sign.filter(v => v === s).length)).toEqual([154, 206, 5]);
    expect([Math.max(...now.map(r => r.mean)), Math.max(...before.map(r => r.mean))]).toEqual([31.5, 32.6]);
    const feb23 = rows.findIndex(r => r.date === '2026-02-23');
    const [was, is] = [rows[feb23 - 365]!.mean, rows[feb23]!.mean];
    expect([is, was, (is - was).toFixed(1), Math.round(((is - was) / was) * 100)]).toEqual([
      16.2,
      3.9,
      '12.3',
      315,
    ]);
  });
});

test('the year-on-year chart draws the newest 365 days over the 365 before, day on day', () => {
  const props = resolve(yearOnYearChart as EasyExample, {});
  const [now, then] = lineChart
    .spec(props as Parameters<typeof lineChart.spec>[0])
    .marks.filter(m => m.type === 'line')
    .map(m => m.options as { x: ArrayLike<number>; y: ArrayLike<number> });
  const rows = props.data as { mean: number }[];
  expect(Array.from(now!.y)).toEqual(rows.slice(365).map(r => r.mean));
  expect(Array.from(then!.y)).toEqual(rows.slice(0, 365).map(r => r.mean));
  expect(Array.from(then!.x)).toEqual(Array.from(now!.x));
});

test('the downpour tooltip gives each period read its days once, the printed code as the chart', () => {
  const { tooltip } = evaluateProps(
    resolve(downpoursChart as EasyExample, {}),
    downpoursChart.data,
    downpoursChart.id,
  ) as {
    tooltip: {
      after: (x: number, series: { label: string; y: number | null; visible: boolean }[]) => unknown;
    };
  };
  const at94 = [
    { label: '1961-1990', y: 0.08214, visible: true },
    { label: '1961-1990, under 10 days', y: 0.08214, visible: true },
    { label: '1991-2020', y: 0.2, visible: true },
    { label: '1991-2020, under 10 days', y: null, visible: true },
  ];
  const want = [
    { label: '1961-1990', value: '9 of 10,957 days' },
    { label: '1991-2020', value: '22 of 10,958 days' },
  ];
  expect(tooltip.after(94, at94)).toEqual(want);
  const printed = (downpoursChart as EasyExample).props.tooltip as { after: { source: string } };
  expect((runInNewContext(`(${printed.after.source})`) as typeof tooltip.after)(94, at94)).toEqual(want);
  expect(tooltip.after(120, [{ label: '1961-1990, under 10 days', y: 0.00913, visible: true }])).toEqual([
    { label: '1961-1990', value: '1 of 10,957 days' },
  ]);
  expect(
    tooltip.after(
      120,
      at94.map(s => ({ ...s, visible: false })),
    ),
  ).toEqual([]);
});

test('the every-day keyboard reads a day by its date, nothing off the ends or between days, the printed code as the chart', () => {
  const rows = (everyDayChart.data as { rows: unknown }).rows as {
    date: string;
    low: number;
    high: number;
  }[];
  const { args } = everyDayChart.tree.use!.find(f => f.id === 'a11y')!;
  const { source, impl: after } = (args as { after: { source: string; impl: (x: number) => unknown } }).after;
  const printed = runInNewContext(`(${source})`, { rows }) as typeof after;
  const day = (r: { low: number; high: number }) => [
    { label: 'Low', value: `${r.low} C` },
    { label: 'High', value: `${r.high} C` },
  ];
  const t0 = Date.parse(rows[0]!.date);
  for (const [x, want] of [
    [t0, day(rows[0]!)],
    [Date.parse(rows.at(-1)!.date), day(rows.at(-1)!)],
    [t0 - 86400000, []],
    [Date.parse(rows.at(-1)!.date) + 86400000, []],
    [t0 + 43200000, []],
  ] as const) {
    expect(after(x)).toEqual(want);
    expect(printed(x)).toEqual(want);
  }
  expect((runInNewContext(`(${source})`, { rows: [] }) as typeof after)(t0)).toEqual([]);
});

test('the every-day pointer reads the nearest day, held to the first and the last, in the printed code as in the chart', () => {
  const rows = (everyDayChart.data as { rows: unknown }).rows as { date: string }[];
  const { args } = everyDayChart.tree.use!.find(f => f.id === 'hover')!;
  type Fn = { source: string; impl: (x: number) => unknown };
  const { snap, after } = args as { snap: Fn; after: Fn };
  const printed = runInNewContext(`(${snap.source})`, { rows }) as (x: number) => number;
  const [t0, t1] = [Date.parse(rows[0]!.date), Date.parse(rows.at(-1)!.date)];
  for (const [x, want] of [
    [t0 + 0.4 * 86400000, t0],
    [t0 + 0.6 * 86400000, t0 + 86400000],
    [t0 - 5 * 86400000, t0],
    [t1 + 5 * 86400000, t1],
    [t1 - 0.5 * 86400000, t1],
  ] as const) {
    expect(snap.impl(x)).toBe(want);
    expect(printed(x)).toBe(want);
    expect(after.impl(want)).toHaveLength(2);
  }
  expect(everyDayChart.tree.use!.find(f => f.id === 'a11y')!.args).toBe(args);
});

describe('dateRange', () => {
  test('gives each calendar date its lowest and highest mean, from 1 January, across years and 29 February', () => {
    const d = lows('1943-12-30', [5, 6, 7, ...Array<number>(363).fill(0), 1, 9, -2]);
    // 1943-12-30 to 1945-01-01: the dates of 1944, a leap year, once, and 30 Dec to 1 Jan twice.
    const rows = dateRange(d);
    expect(rows).toHaveLength(366);
    expect([rows[0], rows[1], rows[59], rows.at(-2), rows.at(-1)]).toEqual([
      { day: '01-01', low: -2, high: 7 },
      { day: '01-02', low: 0, high: 0 },
      { day: '02-29', low: 0, high: 0 },
      { day: '12-30', low: 1, high: 5 },
      { day: '12-31', low: 6, high: 9 },
    ]);
  });

  test('gives none for no days', () => {
    expect(dateRange(lows('1940-01-02', []))).toEqual([]);
  });

  test('covers every date the newest days can reach, and gives the figures of the prose with the last 60 days', async () => {
    const d = await daily();
    const range = dateRange(d);
    expect(range).toHaveLength(366);
    const shown = newestDays(d, 60);
    expect([shown[0]!.date, shown.at(-1)!.date]).toEqual(['2026-07-03', '2026-08-31']);
    const of = new Map(range.map(r => [r.day, r]));
    const at = (key: 'low' | 'high') => shown.filter(r => r.mean === of.get(r.date.slice(5))![key]);
    expect(at('high')).toEqual([{ date: '2026-08-01', mean: 31.3 }]);
    expect(at('low')).toEqual([]);
  });
});

describe('the newest days chart', () => {
  test('newDays reads each whole Tokyo day from 15:00Z of the last date, up to the first missing hour, and none without that hour', async () => {
    vi.stubGlobal('document', { getElementById: () => null, documentElement: { dataset: {} } });
    // A plain import's type would be Chart.tsx's where the file system ignores case, as TypeScript tries chart.tsx first.
    const [chart] = Object.values(
      import.meta.glob<{
        newDays: (response: unknown, lastDate: string) => { date: string; mean: number }[];
      }>('../src/stories/weather/scripted/newest/chart.js'),
    );
    const { newDays } = await chart!();
    const answer = (from: string, values: readonly (number | null)[]) => ({
      latitude: 35.75,
      longitude: 139.75,
      utc_offset_seconds: 0,
      hourly: {
        time: values.map((_, i) =>
          new Date(Date.parse(`${from}Z`) + i * 3_600_000).toISOString().slice(0, 16),
        ),
        temperature_2m: values,
      },
    });
    const hours = (n: number, v: number) => Array<number>(n).fill(v);
    const one = { date: '2026-09-01', mean: 20 };
    const read = (from: string, values: readonly (number | null)[]) =>
      newDays(answer(from, values), '2026-08-31');
    expect(read('2026-08-31T00:00', hours(15 + 23, 20))).toEqual([]);
    expect(read('2026-08-31T00:00', hours(15 + 24, 20))).toEqual([one]);
    expect(read('2026-08-31T00:00', [...hours(15 + 24, 20), ...hours(23, 30)])).toEqual([one]);
    expect(read('2026-08-31T00:00', [...hours(15 + 24, 20), ...hours(24, 30)])).toEqual([
      one,
      { date: '2026-09-02', mean: 30 },
    ]);
    expect(
      read('2026-08-31T00:00', [...hours(15 + 24, 20), ...hours(10, 30), null, ...hours(13, 30)]),
    ).toEqual([one]);
    expect(read('2026-08-31T16:00', hours(48, 20))).toEqual([]);
    expect(read('2026-08-31T00:00', [])).toEqual([]);
  });

  test('the React and Vue charts ask, cut, mark and say as chart.js does', () => {
    const read = (file: string) =>
      readFileSync(new URL(`../src/stories/weather/scripted/newest/${file}`, import.meta.url), 'utf8');
    const parts = (source: string) =>
      [
        /const HOUR = [\s\S]*?\nconst ranges = .*\n/,
        /  'https:\/\/archive-api[\s\S]*?timezone=GMT`;/,
        /  const \{ time, temperature_2m[\s\S]*?\n  return added;/,
        /  fetch\(query\(last, new Date\(\)\)\)[\s\S]*?newDays\(body, last\)\);/,
        /  `\$\{added\.size\}.*/,
        /  const x = rows\.map[\s\S]*?\n  \];/,
        /const theme = .*/,
        /\n  mode: 'x',[\s\S]*?\nconst use = .*/,
      ].map(part => source.match(part)![0]);
    const js = parts(read('chart.js'));
    expect(parts(read('Chart.tsx'))).toEqual(js);
    expect(parts(read('Chart.vue'))).toEqual(js);
  });
});

describe('percentile', () => {
  test('interpolates between the two nearest ranks, whatever the order of the values', () => {
    const values = Array.from({ length: 20 }, (_, i) => 20 - i);
    // The nearest rank would give 19.
    expect(percentile(values, 0.95)).toBeCloseTo(19.05, 10);
    expect([percentile(values, 0), percentile(values, 1), percentile([7], 0.95)]).toEqual([1, 20, 7]);
    expect(percentile([3, 1, 3, 3], 0.5)).toBe(3);
  });

  test('throws for no values', () => {
    expect(() => percentile([], 0.95)).toThrow('no values');
  });
});

describe('cityCounts', () => {
  const DAY = 86_400_000;
  const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
  const early = days('1961-01-01', '1991-01-01');
  const all = days('1961-01-01', '2021-01-01');

  test('counts the highs that reach 30 C and those strictly above the 95th percentile of 1961-1990', () => {
    const max = Array<number>(all).fill(20);
    // The top 600 highs of the first period are all 31 C, so its percentile is 31 C and no day there is above it.
    max.fill(31, early - 600, early);
    max.fill(29.9, early, early + 20);
    max.fill(30, early + 20, early + 120);
    max.fill(31.1, early + 120, early + 170);
    expect(cityCounts(lows('1961-01-01', max))).toEqual({ threshold: 31, hot: [600, 150], above: [0, 50] });
  });

  test('throws where a year of either period is not whole', () => {
    const max = Array<number>(all - 1).fill(20);
    expect(() => cityCounts(lows('1961-01-02', max))).toThrow('not every year from 1961 to 1990 is whole');
    expect(() => cityCounts(lows('1961-01-01', max))).toThrow('not every year from 1991 to 2020 is whole');
  });

  test("gives Tokyo's days of 30 C of the opening paragraph, and is what cities.json holds for Tokyo", async () => {
    const d = await daily();
    const tokyo = cityCounts(d);
    expect(tokyo.hot.map(n => (n / 30).toFixed(1))).toEqual(['31.1', '41.5']);
    const { default: cities } = await import('../src/stories/weather/data/cities.json');
    expect(cities.periods).toEqual(CITY_PERIODS);
    expect(cities.cities.find(c => c.city === 'Tokyo')).toEqual({ city: 'Tokyo', ...tokyo });
  });
});

describe('the five cities chart', () => {
  type Row = { city: string; period: string; days: number };
  const rowsOf = async (cities?: unknown) => {
    vi.resetModules();
    if (cities)
      vi.doMock('../src/stories/weather/scripted/files', () => ({ files: { 'cities.json': () => cities } }));
    vi.stubGlobal('document', { getElementById: () => null });
    const [chart] = Object.values(
      import.meta.glob<{ rowsFor: (metric: 'hot' | 'above') => Row[] }>(
        '../src/stories/weather/scripted/cities/chart.js',
      ),
    );
    const { rowsFor } = await chart!();
    vi.doUnmock('../src/stories/weather/scripted/files');
    return rowsFor;
  };
  const city = (name: string, hot: number[], above: number[]) => ({ city: name, threshold: 30, hot, above });
  const made = {
    periods: [
      [1961, 1990],
      [1991, 2020],
    ],
    cities: [city('B', [30, 60], [90, 60]), city('C', [31, 30], [0, 1]), city('A', [0, 30], [30, 30])],
  };
  const pair = (name: string, early: number, late: number) => [
    { city: name, period: '1961-1990', days: early },
    { city: name, period: '1991-2020', days: late },
  ];

  test('sorts the cities by the change, a tie by name, and writes it beside each, a fall too and a change under 0.05 as 0.0', async () => {
    const rowsFor = await rowsOf(made);
    expect(rowsFor('hot')).toEqual([
      ...pair('A (+1.0)', 0, 1),
      ...pair('B (+1.0)', 1, 2),
      ...pair('C (0.0)', 1, 1),
    ]);
    expect(rowsFor('above')).toEqual([
      ...pair('C (0.0)', 0, 0),
      ...pair('A (0.0)', 1, 1),
      ...pair('B (-1.0)', 3, 2),
    ]);
  });

  test("orders the real cities differently for the two counts, each city's rows its own", async () => {
    const rowsFor = await rowsOf();
    const { default: data } = await import('../src/stories/weather/data/cities.json');
    for (const metric of ['hot', 'above'] as const) {
      const rows = rowsFor(metric);
      expect(rows).toHaveLength(2 * data.cities.length);
      for (const c of data.cities) {
        const own = rows.filter(r => r.city.startsWith(`${c.city} (`));
        expect(own.map(r => [r.period, r.days])).toEqual([
          ['1961-1990', Math.round(c[metric][0]! / 3) / 10],
          ['1991-2020', Math.round(c[metric][1]! / 3) / 10],
        ]);
      }
    }
    const order = (metric: 'hot' | 'above') => [...new Set(rowsFor(metric).map(r => r.city.split(' (')[0]))];
    expect(order('hot')).not.toEqual(order('above'));
  });

  test('gives the figures of the prose', async () => {
    const rowsFor = await rowsOf();
    const { default: data } = await import('../src/stories/weather/data/cities.json');
    const names = (metric: 'hot' | 'above') => [...new Set(rowsFor(metric).map(r => r.city))];
    expect(names('hot')).toEqual([
      'Tokyo (+10.4)',
      'Phoenix (+8.3)',
      'Sydney (+5.7)',
      'New York (+4.1)',
      'London (+0.6)',
    ]);
    expect(names('above')).toEqual([
      'London (+10.7)',
      'Tokyo (+10.0)',
      'Phoenix (+7.6)',
      'New York (+4.2)',
      'Sydney (+3.9)',
    ]);
    const of = (name: string) => data.cities.find(c => c.city === name)!;
    const perYear = (n: number) => (n / 30).toFixed(1);
    expect([perYear(of('Phoenix').hot[0]!), ...of('London').hot.map(perYear)]).toEqual([
      '180.4',
      '0.5',
      '1.1',
    ]);
    expect([of('London').threshold.toFixed(1), of('Phoenix').threshold.toFixed(1)]).toEqual(['22.9', '42.4']);
    const early = data.cities.map(c => c.above[0]! / 30);
    expect([Math.min(...early), Math.max(...early)].map(v => v.toFixed(1))).toEqual(['17.4', '18.3']);
    expect(perYear(of('London').above[1]!)).toBe('29.0');
  });

  test('the React and Vue charts sort and name the rows as chart.js does', () => {
    const read = (file: string) =>
      readFileSync(new URL(`../src/stories/weather/scripted/cities/${file}`, import.meta.url), 'utf8');
    const parts = (source: string) =>
      [/\n  \{ metric: 'hot'[\s\S]*?\n\];/, /\nconst change = [\s\S]*?\n\}\n/].map(part =>
        source
          .match(part)![0]
          .replace(/\/\*\*[\s\S]*?\*\/\s*/g, '')
          .replace(/\(metric: Metric\)/g, '(metric)')
          .replace(/export /g, ''),
      );
    const js = parts(read('chart.js'));
    expect(parts(read('Chart.tsx'))).toEqual(js);
    expect(parts(read('Chart.vue'))).toEqual(js);
  });
});
