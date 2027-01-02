import { expect, test, vi } from 'vitest';

import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  heatmapChart,
  histogramChart,
  lineChart,
  pieChart,
  scatterChart,
} from '../src/charts/index.js';
import { define } from '../src/element/index.js';
import { onLayout, plot, sync } from '../src/index.js';
import '../src/navigator.js';
import '../src/syncing.js';
import type { Layout, Options } from '../src/types.js';
import { host, nextFrame, rangeOf, wheel } from './helpers.js';

const SIZE = { width: 400, height: 300, animate: false } as const;
const day = (d: number, hour = 0) => Date.UTC(2026, 9, d, hour);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const daily = Array.from({ length: 30 }, (_, i) => ({ d: iso(day(i + 1)), v: i % 7 }));
const LINE = { ...SIZE, data: daily, x: 'd', y: 'v' } as const;
const WHOLE = [day(1), day(30)];

type Chart = { update(props: object): void };
type Kind = (el: HTMLElement, props: object) => Chart;
const draw = (kind: unknown, props: object) => {
  const el = host();
  let layout: Layout;
  const c = (kind as Kind)(el, { ...props, onLayout: (l: Layout) => (layout = l) });
  return { el, update: (p: object) => c.update(p), x: () => [...layout.x!.domain] };
};

test.each([
  ['a day alone is its midnight in UTC', {}, ['2026-10-05', '2026-10-09'], [day(5), day(9)]],
  ['a day with a time', {}, ['2026-10-05T06:00', '2026-10-09 18:00'], [day(5, 6), day(9, 18)]],
  ['an offset is an instant', {}, ['2026-10-05T00:00+02:00', '2026-10-09T00:00Z'], [day(4, 22), day(9)]],
  ['Date and ms together', {}, [new Date(day(5)), day(9)], [day(5), day(9)]],
  ['utc: true', { utc: true }, ['2026-10-05', '2026-10-09'], [day(5), day(9)]],
  ['timeZone', { timeZone: 'Europe/Paris' }, ['2026-10-05', '2026-10-09'], [day(4, 22), day(8, 22)]],
  // The tests run in New York.
  ["the system's zone", { utc: false }, ['2026-10-05', '2026-10-09'], [day(5, 4), day(9, 4)]],
])('view.x and xAxis.domain of dates: %s', (_, xAxis, ends, shown) => {
  expect(draw(lineChart, { ...LINE, xAxis, view: { x: ends } }).x()).toEqual(shown);
  expect(draw(lineChart, { ...LINE, xAxis: { ...xAxis, domain: ends } }).x()).toEqual(shown);
  const c = draw(lineChart, { ...LINE, xAxis });
  c.update({ view: { x: ends } });
  expect(c.x()).toEqual(shown);
  c.update({ view: { x: [day(5), day(9)] } });
  expect(c.x()).toEqual([day(5), day(9)]);
  c.update({ view: {}, xAxis: { ...xAxis, domain: ends } });
  expect(c.x()).toEqual(shown);
});

const candles = daily.map(({ d, v }) => ({ d, open: v, high: v + 2, low: v - 1, close: v + 1 }));
test.each([
  ['areaChart', areaChart, LINE],
  ['scatterChart', scatterChart, LINE],
  ['comboChart', comboChart, { ...SIZE, data: daily, x: 'd', bars: 'v' }],
  ['candlestickChart', candlestickChart, { ...SIZE, data: candles, x: 'd' }],
])('%s takes dates as text in view and domain, and in a new zone reads them again', (_, kind, props) => {
  const ends = ['2026-10-05', '2026-10-09'];
  const view = draw(kind, { ...props, view: { x: ends } });
  expect(view.x()).toEqual([day(5), day(9)]);
  view.update({ xAxis: { timeZone: 'Europe/Paris' } });
  expect(view.x()).toEqual([day(4, 22), day(8, 22)]);
  expect(draw(kind, { ...props, xAxis: { domain: ends } }).x()).toEqual([day(5), day(9)]);
});

test('spec() reads the dates of view and domain in the zone of the chart, and plot() draws them', () => {
  const xAxis = { timeZone: 'Asia/Tokyo' } as const;
  const view = { x: ['2026-10-05', '2026-10-09'], y: [1, 3] } as const;
  const given = lineChart.spec({ ...LINE, xAxis, view: { x: view.x, y: [1, 3] } });
  expect(given.view).toEqual({ x: [day(4, 15), day(8, 15)], y: [1, 3] });
  const own = lineChart.spec({ ...LINE, xAxis: { ...xAxis, domain: view.x } });
  expect(own.x!.domain).toEqual([day(4, 15), day(8, 15)]);
  expect(() => plot(host(), given)).not.toThrow();
  expect(barChart.spec({ ...LINE, view: { x: view.x } }).view!.x).toEqual([3.5, 8.5]);
  expect(Object.hasOwn(lineChart.spec(LINE), 'view')).toBe(false);
});

const slots = (days: (string | Date)[], x: unknown, more: object = {}) =>
  draw(barChart, { ...SIZE, data: days.map((d, v) => ({ d, v })), x: 'd', y: 'v', view: { x }, ...more });
// Monday to Friday, twice, from October 5.
const weekdays = [5, 6, 7, 8, 9, 12, 13, 14, 15, 16].map(d => iso(day(d)));
const OUT_OF_ORDER = ['2026-01-01', '2026-01-20', '2026-01-02'];

test.each([
  ['from a Sunday to a Saturday', weekdays, ['2026-10-11', '2026-10-17'], [4.5, 9.5]],
  ['both ends on a slot', weekdays, ['2026-10-06', '2026-10-08'], [0.5, 3.5]],
  ['one day', weekdays, ['2026-10-06', '2026-10-06'], [0.5, 1.5]],
  ['none between: a weekend', weekdays, ['2026-10-10', '2026-10-11'], [-0.5, 9.5]],
  ['past both ends', weekdays, ['2020-01-01', '2030-01-01'], [-0.5, 9.5]],
  ['Dates', weekdays, [new Date(day(6)), new Date(day(8))], [0.5, 3.5]],
  ['dates out of order', OUT_OF_ORDER, ['2026-01-01', '2026-01-02'], [-0.5, 2.5]],
  ['two numbers stay slots', weekdays, [1.5, 4.25], [1.5, 4.25]],
])('a view of dates on bars shows the slots between them: %s', (_, days, ends, shown) => {
  expect(slots(days, ends).x()).toEqual(shown);
});

test('a view of dates on bars follows new rows and the zone, and keeps its y', () => {
  const c = slots(weekdays, ['2026-10-12', '2026-10-13']);
  expect(c.x()).toEqual([4.5, 6.5]);
  c.update({ data: weekdays.slice(3).map((d, v) => ({ d, v })) });
  expect(c.x()).toEqual([1.5, 3.5]);
  // Midnight in New York is four hours into the day that the instants stand for.
  const at = weekdays.map(d => new Date(Date.parse(d) + 4 * 36e5));
  const zoned = slots(at, ['2026-10-06', '2026-10-07'], { xAxis: { timeZone: 'America/New_York' } });
  expect(zoned.x()).toEqual([0.5, 2.5]);
  const { view } = barChart.spec({ ...LINE, view: { x: ['2030-01-01', '2030-01-02'], y: [0, 2] } });
  expect([view!.x, view!.y]).toEqual([undefined, [0, 2]]);
});

test.each([
  ['lineChart', lineChart],
  ['barChart', barChart],
])(
  'what onViewChange gives on a %s of dates is numbers, which view takes back unchanged',
  async (_, kind) => {
    const onViewChange = vi.fn();
    const view = { x: ['2026-10-05', '2026-10-20'] };
    const c = draw(kind, { ...LINE, zoom: true, view, onViewChange });
    const was = c.x();
    wheel(c.el, 200, 100, -300, { ctrlKey: true });
    await nextFrame();
    const { x } = onViewChange.mock.lastCall![0] as { x: number[] };
    expect(x.every(v => typeof v === 'number')).toBe(true);
    expect(x[1]! - x[0]!).toBeLessThan(was[1]! - was[0]!);
    c.update({ view: { x } });
    expect(c.x()).toEqual(x);
    c.update({ view });
    expect(c.x()).toEqual(was);
  },
);

test('a window given as dates is remembered as numbers: kept with no view, and over a chart made again', () => {
  const x = ['2026-10-05', '2026-10-09'];
  for (const [kind, shown] of [
    [lineChart, [day(5), day(9)]],
    [barChart, [3.5, 8.5]],
  ] as const) {
    const first = draw(kind, { ...LINE, view: { x } });
    first.update({ view: undefined, tooltip: false });
    expect(first.x()).toEqual(shown);
    const later = draw(kind, LINE);
    later.update({ view: { x } });
    later.update({ view: undefined, tooltip: false });
    expect(later.x()).toEqual(shown);
    const remade = draw(kind, LINE);
    remade.update({ view: { x }, tooltip: false });
    remade.update({ view: undefined, tooltip: true });
    expect(remade.x()).toEqual(shown);
  }
});

test('with no rows dates in view and domain wait for rows of dates, and throw once the rows are numbers', () => {
  const x = ['2026-10-05', '2026-10-09'];
  const numbers = [
    { d: 1, v: 2 },
    { d: 9, v: 3 },
  ];
  for (const [kind, shown] of [
    [lineChart, [day(5), day(9)]],
    [scatterChart, [day(5), day(9)]],
    [barChart, [3.5, 8.5]],
  ] as const)
    for (const data of [[], null]) {
      const c = draw(kind, { ...LINE, data, view: { x } });
      expect(() => c.update({ data: numbers })).toThrow('view.x with dates does not apply to');
      c.update({ data: daily });
      expect(c.x()).toEqual(shown);
      c.update({ data });
      c.update({ data: daily });
      expect(c.x()).toEqual(shown);
    }
  for (const [kind, rows] of [
    [lineChart, daily],
    [candlestickChart, candles],
  ] as const) {
    const c = draw(kind, { ...SIZE, x: 'd', data: [], xAxis: { domain: x, label: 'Day' } });
    expect(c.x()).toEqual([day(5), day(9)]);
    // The empty frame is on dates already, not on the ms of them.
    expect(c.el.textContent).toContain('Oct');
    expect(c.el.textContent).toContain('Day');
    c.update({ data: rows });
    expect(c.x()).toEqual([day(5), day(9)]);
  }
  const c = draw(lineChart, { ...LINE, data: [], xAxis: { domain: x } });
  expect(() => c.update({ data: numbers })).toThrow('xAxis.domain with dates does not apply to numbers');
  c.update({ data: daily });
  expect(c.x()).toEqual([day(5), day(9)]);
});

const TAKES = "takes two numbers or two dates, each a Date, in ms or as ISO text such as '2026-10-01'";
const CATEGORIES = daily.map(({ v }, i) => ({ d: `c${i}`, v }));
const NUMBERS = daily.map(({ v }, d) => ({ d, v }));
const DATES = ['2026-10-05', '2026-10-09'];
const HOLE = Object.assign([] as string[], { 1: '2026-10-09' });
test.each([
  ['lineChart', lineChart, {}, { x: ['soon', '2026-10-09'] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { x: ['2026-02-30', '2026-10-09'] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { x: ['', '2026-10-09'] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { x: ['2026-10-05'] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { x: ['2026-10-05', undefined] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { x: HOLE }, `view.x ${TAKES}`],
  ['barChart', barChart, {}, { x: HOLE }, `view.x ${TAKES}`],
  ['lineChart', lineChart, { data: NUMBERS }, { x: ['2026-10-05', new Date(day(9))] }, 'view.x with dates'],
  ['lineChart', lineChart, {}, { x: [new Date(Number.NaN), day(9)] }, `view.x ${TAKES}`],
  ['lineChart', lineChart, {}, { y: DATES }, 'view.y takes two numbers'],
  ['lineChart', lineChart, {}, { y2: DATES }, 'view.y2 takes two numbers'],
  ['lineChart', lineChart, { data: NUMBERS }, { x: DATES }, 'view.x with dates does not apply to numbers'],
  [
    'lineChart',
    lineChart,
    { data: CATEGORIES },
    { x: DATES },
    'view.x with dates does not apply to categories',
  ],
  ['barChart', barChart, { data: CATEGORIES }, { x: ['c1', 'c4'] }, `view.x ${TAKES}`],
  ['barChart', barChart, { data: NUMBERS }, { x: DATES }, 'view.x with dates does not apply to categories'],
  ['barChart', barChart, {}, { x: ['2026-10-05', 4] }, `view.x ${TAKES}`],
  ['barChart', barChart, {}, { x: [new Date(day(5)), 4] }, `view.x ${TAKES}`],
  ['barChart', barChart, { horizontal: true }, { x: DATES }, 'view.x with dates does not apply to numbers'],
  [
    'histogramChart',
    histogramChart,
    { x: 'v', y: undefined },
    { x: DATES },
    'view.x with dates does not apply to numbers',
  ],
])(
  '%s refuses a view that is no dates of its x, at build, in spec() and at update(): %#',
  (name, kind, more, view, message) => {
    const props = { ...LINE, ...more };
    const said = `${name}: ${message}`;
    expect(() => draw(kind, { ...props, view })).toThrow(said);
    expect(() => (kind as unknown as { spec(p: object): unknown }).spec({ ...props, view })).toThrow(said);
    const c = draw(kind, props);
    const was = c.x();
    expect(() => c.update({ view })).toThrow(said);
    // With a theme of its own and another option, so that the chart is built again.
    expect(() => c.update({ view, theme: 'dark', tooltip: false })).toThrow(said);
    c.update({ width: 300 });
    expect(c.x()).toEqual(was);
  },
);

test.each([
  ['lineChart', lineChart, {}, ['soon', '2026-10-09'], TAKES],
  ['lineChart', lineChart, {}, ['nice', 'later'], TAKES],
  ['lineChart', lineChart, {}, ['2026-10-05', 'nice'], TAKES],
  ['lineChart', lineChart, { data: [] }, ['2026-10-05', 'nice'], TAKES],
  ['lineChart', lineChart, {}, HOLE, TAKES],
  ['lineChart', lineChart, {}, ['nice', new Date(day(9))], TAKES],
  ['lineChart', lineChart, { data: NUMBERS }, ['nice', '2026-10-09'], TAKES],
  ['barChart', barChart, {}, [new Date(day(5)), new Date(day(9))], 'with dates does not apply to categories'],
  ['lineChart', lineChart, { data: NUMBERS }, DATES, 'with dates does not apply to numbers'],
  ['lineChart', lineChart, { data: CATEGORIES }, DATES, 'with dates does not apply to categories'],
  ['barChart', barChart, {}, DATES, 'with dates does not apply to categories'],
  ['barChart', barChart, { horizontal: true }, DATES, 'with dates does not apply to numbers'],
  ['candlestickChart', candlestickChart, { data: candles, y: undefined }, ['soon', day(3)], TAKES],
  ['histogramChart', histogramChart, { x: 'v', y: undefined }, DATES, 'with dates does not apply to numbers'],
])(
  '%s refuses an xAxis.domain that is no dates of its x, at build and at update(): %#',
  (name, kind, more, domain, message) => {
    const props = { ...LINE, ...more };
    const said = `${name}: xAxis.domain ${message}`;
    expect(() => draw(kind, { ...props, xAxis: { domain } })).toThrow(said);
    const c = draw(kind, props);
    const was = c.x();
    expect(() => c.update({ xAxis: { domain } })).toThrow(said);
    c.update({ width: 300 });
    expect(c.x()).toEqual(was);
  },
);

test('`Date`s on an x of numbers, text or the values of bars are passed over in view and domain, as in 0.26', () => {
  const [a, b] = [new Date(day(5)), new Date(day(9))];
  const ms = daily.map(({ v }, i) => ({ d: day(i + 1), v }));
  const histogram = { x: 'd', y: undefined };
  for (const [kind, more] of [
    [lineChart, { data: ms }],
    [lineChart, { data: NUMBERS }],
    [lineChart, { data: ms, xAxis: { maxTicks: 5 } }],
    [lineChart, { data: CATEGORIES }],
    [scatterChart, { data: ms }],
    [barChart, { data: CATEGORIES }],
    [barChart, { horizontal: true }],
    [histogramChart, { data: ms, ...histogram }],
  ] as const)
    for (const x of [
      [a, b],
      [b, a],
      [a, new Date(Number.NaN)],
    ]) {
      const props = { ...LINE, ...more };
      const c = draw(kind, props);
      const whole = c.x();
      expect(draw(kind, { ...props, view: { x, y: [a, b] } }).x()).toEqual(whole);
      c.update({ view: { x } });
      expect(c.x()).toEqual(whole);
    }
  for (const [kind, data, more] of [
    [lineChart, ms, {}],
    [lineChart, NUMBERS, {}],
    [lineChart, ms, { maxTicks: 5, format: { maximumFractionDigits: 0 } }],
    [scatterChart, ms, {}],
  ] as const) {
    const at = (domain: unknown) => draw(kind, { ...LINE, data, xAxis: { ...more, domain } }).x();
    const [first, last] = [data[0]!.d, data.at(-1)!.d];
    expect(at([a, b])).toEqual([first, last]);
    expect(at([new Date(Number.NaN), b])).toEqual([first, last]);
    expect(at([first + 1, b])).toEqual([first + 1, last]);
    expect(at(['nice', b])).toEqual([at('nice')[0], last]);
  }
  const c = draw(lineChart, { ...LINE, data: [], view: { x: [a, b] }, xAxis: { domain: [a, b] } });
  expect(c.x()).toEqual([day(5), day(9)]);
  c.update({ data: NUMBERS });
  expect(c.x()).toEqual([0, 29]);
  c.update({ data: daily });
  expect(c.x()).toEqual([day(5), day(9)]);
});

const ENDS = [5, day(5), Number.NaN, Infinity, null, undefined, new Date(day(5)), new Date(Number.NaN)];
const WORDS = ['nice', 'data'];
const TEXTS = ['2026-10-05', 'soon', ''];
const paired = (a: readonly unknown[], b = a) => a.flatMap(v => b.map(w => [v, w]));
const outcome = (run: () => unknown) => {
  try {
    return run();
  } catch (e) {
    return String(e);
  }
};
// What plot() draws from ends it is handed as they are is what 0.26.0 drew: no easy chart read them then.
test.each([
  ['lineChart of numbers', lineChart, { data: NUMBERS }],
  ['lineChart of numbers, ticked', lineChart, { data: NUMBERS, xAxis: { maxTicks: 5 } }],
  ['areaChart of one number', areaChart, { data: [{ d: 5, v: 1 }] }],
  ['scatterChart of numbers', scatterChart, { data: NUMBERS }],
  ['barChart lying', barChart, { horizontal: true }],
  ['histogramChart', histogramChart, { x: 'v', y: undefined }],
  ['lineChart of text', lineChart, { data: CATEGORIES }],
  ['barChart of text', barChart, { data: CATEGORIES }],
  ['barChart of numbers', barChart, { data: NUMBERS }],
  ['barChart of dates', barChart, {}],
  ['heatmapChart', heatmapChart, { y: 'v', value: 'v' }],
  ['boxPlotChart', boxPlotChart, {}],
] as const)('%s takes ends of x with no text as plot() does, and no text', (title, kind, more) => {
  const props = { ...LINE, xAxis: {}, ...more };
  const bare = (kind as unknown as { spec(p: object): Options }).spec(props);
  const banded = 'categories' in bare.x!;
  const refuses = banded && kind !== heatmapChart && kind !== boxPlotChart;
  const plotted = (
    el: HTMLElement,
    { onLayout: told, ...options }: Options & { onLayout?: (l: Layout) => void },
  ) => plot(el, { ...options, use: [...(options.use ?? []), onLayout(told!)] });
  const core = (options: object) => draw(plotted, { ...bare, ...options }).x();
  const whole = core({});
  const c = draw(kind, props);
  const both = (given: object) => {
    const fresh = outcome(() => draw(kind, { ...props, ...given }).x());
    const updated = outcome(() => {
      c.update({ view: {}, xAxis: props.xAxis, ...given });
      return c.x();
    });
    expect(updated, JSON.stringify(given)).toEqual(fresh);
    return fresh;
  };
  const three = [1, 9, new Date(day(5))];
  for (const domain of [...paired([...ENDS, ...WORDS]), three, [], [5], ...WORDS, null]) {
    const open = Array.isArray(domain) && !(typeof domain[0] === 'number' && typeof domain[1] === 'number');
    const drawn = both({ xAxis: { ...props.xAxis, domain } });
    const said = `${title}: ${String(domain)}`;
    if (refuses && open) expect(drawn, said).toMatch(/xAxis\.domain (with|takes) /);
    else
      expect(drawn, said).toEqual(
        banded ? whole : core({ x: { ...bare.x, domain: domain ?? bare.x!.domain } }),
      );
  }
  const dated = title === 'barChart of dates';
  for (const x of [...paired(ENDS), three, [], [5], null])
    if (!dated || !(x ?? []).some(v => v instanceof Date))
      expect(both({ view: { x } }), `${title}: view ${String(x)}`).toEqual(core({ view: { x } }));
  for (const ends of [...paired(TEXTS), ...paired(TEXTS, [...ENDS, ...WORDS]), ...paired(ENDS, TEXTS)]) {
    expect(both({ xAxis: { ...props.xAxis, domain: ends } }), String(ends)).toMatch(
      /xAxis\.domain (with|takes) /,
    );
    if (!dated) expect(both({ view: { x: ends } }), String(ends)).toMatch(/view\.x (with|takes) /);
  }
});

test('with no rows a `Date` beside an end that is none is passed over, and read once rows of dates come', () => {
  for (const domain of [
    ['nice', new Date(day(9))],
    [new Date(Number.NaN), day(9)],
  ]) {
    const c = draw(lineChart, { ...LINE, data: [], xAxis: { domain } });
    c.update({ data: NUMBERS });
    expect(c.x()[0]).toBe(0);
    expect(() => c.update({ data: daily })).toThrow(`lineChart: xAxis.domain ${TAKES}`);
  }
});

test('on an x of dates two words of a domain are two open ends, and throw as before', () => {
  for (const kind of [lineChart, barChart])
    for (const domain of paired(WORDS))
      expect(() => draw(kind, { ...LINE, xAxis: { domain } })).toThrow('xAxis.domain with one open end');
});

test('a domain of numbers keeps one open end, by either word', () => {
  const at = (domain: unknown) => draw(lineChart, { ...LINE, data: NUMBERS, xAxis: { domain } }).x();
  expect(at([-7, 'nice'])).toEqual([-7, 30]);
  expect(at([-7, 'data'])).toEqual([-7, 29]);
  expect(at(['nice', 37])).toEqual([0, 37]);
  expect(at(['data', 37])).toEqual([0, 37]);
});

test('a view written in place is read again, and one that threw throws again', () => {
  for (const [kind, first, second] of [
    [lineChart, [day(5), day(9)], [day(6), day(9)]],
    [barChart, [3.5, 8.5], [4.5, 8.5]],
  ] as const) {
    const from = new Date(day(5));
    const x: unknown[] = [from, '2026-10-09'];
    const c = draw(kind, { ...LINE, view: { x } });
    c.update({ onHover: () => {} });
    expect(c.x()).toEqual(first);
    from.setTime(day(6));
    c.update({ view: { x } });
    expect(c.x()).toEqual(second);
    x[1] = 'soon';
    for (let i = 0; i < 2; i++) expect(() => c.update({ view: { x } })).toThrow(TAKES);
    expect(c.x()).toEqual(second);
    x[1] = '2026-10-09';
    c.update({ view: { x, y: [1, 2] } });
    expect(c.x()).toEqual(second);
  }
});

test('numbers, ends from high to low and a chart without axes take a view as before', () => {
  expect(draw(lineChart, { ...LINE, view: { x: [day(5), day(9)] } }).x()).toEqual([day(5), day(9)]);
  // Either form of a window that runs backwards shows the whole axis.
  for (const x of [[day(9), day(5)], DATES.toReversed()]) {
    expect(draw(lineChart, { ...LINE, view: { x } }).x()).toEqual(WHOLE);
    expect(draw(barChart, { ...LINE, view: { x } }).x()).toEqual([-0.5, 29.5]);
  }
  const down = draw(lineChart, { ...LINE, xAxis: { domain: DATES.toReversed() } });
  expect(down.x()).toEqual([day(9), day(5)]);
  const same = draw(lineChart, { ...LINE, xAxis: { domain: [DATES[0], DATES[0]] } });
  expect(same.x()).toEqual([day(5) - 1000, day(5) + 1000]);
  expect(() => (pieChart as unknown as Kind)(host(), { ...SIZE, data: [1, 2], view: {} })).not.toThrow();
});

test('the types take dates in view.x and xAxis.domain alone', () => {
  const [a, b] = ['2026-10-05', new Date(day(9))] as const;
  lineChart.spec({ data: daily, view: { x: [a, b] }, xAxis: { domain: [a, b] } });
  // @ts-expect-error an axis of values takes no dates
  lineChart.spec({ data: daily, yAxis: { domain: [a, b] } });
  // @ts-expect-error a histogram counts numbers
  expect(() => histogramChart.spec({ data: [1, 2], xAxis: { domain: [a, b] } })).toThrow('with dates');
  // @ts-expect-error nor does its window
  expect(() => histogramChart.spec({ data: [1, 2], view: { x: ['2026-10-05', a] } })).toThrow('with dates');
  histogramChart.spec({ data: [1, 2], view: { x: [1, 2], y: [0, 1] } });
});

test('the navigator and a linked chart take a window given as dates, and give numbers', async () => {
  const onViewChange = vi.fn();
  const props = { ...LINE, view: { x: DATES }, onViewChange, navigator: true };
  const c = draw(lineChart, props);
  await nextFrame();
  expect(rangeOf(c.el)).toEqual([
    '2026-10-05 00:00',
    '2026-10-05 00:00 to 2026-10-09 00:00',
    '2026-10-09 00:00',
  ]);

  const link = sync();
  const shared = { ...LINE, zoom: true, sync: { key: link, view: true } };
  const told = vi.fn();
  const a = draw(lineChart, { ...shared, view: { x: DATES }, onViewChange: told });
  const b = draw(lineChart, shared);
  wheel(b.el, 200, 100, -300, { ctrlKey: true });
  await nextFrame();
  expect(told.mock.lastCall![0].x).toEqual(b.x());
  expect(a.x()).toEqual([day(5), day(9)]);
});

test('<swift-plot> takes dates as text in the view and the domain of a JSON spec', () => {
  define({ line: lineChart as never, bar: barChart as never });
  const el = document.createElement('swift-plot');
  host().append(el);
  const onLayout = vi.fn<(l: Layout) => void>();
  const shown = () => [...onLayout.mock.lastCall![0].x!.domain];
  el.spec = { chart: 'line', props: { ...LINE, onLayout, view: { x: DATES } } };
  expect(shown()).toEqual([day(5), day(9)]);
  el.spec = { chart: 'line', props: { ...LINE, onLayout } };
  expect(shown()).toEqual(WHOLE);
  el.spec = { chart: 'line', props: { ...LINE, onLayout, xAxis: { domain: DATES } } };
  expect(shown()).toEqual([day(5), day(9)]);
  el.spec = { chart: 'bar', props: { ...LINE, onLayout, view: { x: DATES } } };
  expect(shown()).toEqual([3.5, 8.5]);
});
