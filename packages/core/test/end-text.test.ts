import { expect, onTestFinished, test, vi } from 'vitest';
import {
  areaChart,
  barChart,
  comboChart,
  lineChart,
  mount,
  scatterChart,
  type LineChartProps,
} from '../src/charts/index.js';
import { geometryOf } from '../src/geometry.js';
import { captures } from '../src/chart.js';
import { onLayout, plot, toBlob } from '../src/index.js';
import '../src/endText.js';
import '../src/navigator.js';
import '../src/syncing.js';
import type { Internals, Layout, Options } from '../src/types.js';
import {
  click,
  entriesOf,
  host,
  hover,
  middleOf,
  nextFrame,
  rangeOf,
  shows,
  tipBoxOf,
  uiHost,
  wheel,
} from './helpers.js';

type Loose = {
  (el: HTMLElement, props: object): { update(props: object): void; readonly chart: unknown };
  spec(props: object): Options;
};
const CHARTS = [
  ['lineChart', lineChart as unknown as Loose],
  ['areaChart', areaChart as unknown as Loose],
] as const;
const line = lineChart as unknown as Loose;
const area = areaChart as unknown as Loose;

const YEARS = [1950, 1986, 2022];
const rows = YEARS.map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
const base = { data: rows, x: 'x', y: ['a', 'b'], width: 600, height: 300, animate: false };

const rowsIn = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(
    d => d.style.display === 'flex' && d.parentElement!.style.inset === '0px',
  );
/** The texts of the names at the ends. */
const named = (el: HTMLElement) => rowsIn(el).map(d => d.textContent);
const listed = (el: HTMLElement) => entriesOf(el).map(e => e.textContent);
const pressed = (el: HTMLElement) =>
  [...el.querySelectorAll('[role=button]')].map(e => e.getAttribute('aria-pressed'));
const clickOn = (e: HTMLElement) => e.dispatchEvent(new MouseEvent('click', middleOf(e)));
/** What stands in a chart of these props: the names at the ends, and the entries of the legend. */
const stands = (chart: Loose, props: object) => {
  const el = uiHost();
  chart(el, { ...base, ...props });
  return [named(el), listed(el)];
};
/** A chart that keeps its layouts, with the last one's window on x and ticks. */
const laid = (chart: Loose, props: object) => {
  const el = uiHost();
  const told = vi.fn<(l: Layout) => void>();
  const c = chart(el, { ...base, onLayout: told, ...props });
  const last = () => told.mock.lastCall![0];
  return { el, c, told, last, shown: () => last().x!.domain, ticks: () => last().x!.ticks.map(t => t.value) };
};

const BOTH = ['a 3', 'b 7'];
const LEGEND = ['a', 'b'];

test.each(CHARTS)('%s writes the parts text asks for, and draws as before without it', (_, chart) => {
  for (const text of [
    true,
    ['name', 'value'],
    ['value', 'name'],
    {},
    { show: ['name', 'value'] },
    { show: null },
  ])
    expect(stands(chart, { text }), JSON.stringify(text)).toEqual([BOTH, []]);
  for (const text of ['name', ['name'], { show: 'name' }])
    expect(stands(chart, { text }), JSON.stringify(text)).toEqual([LEGEND, []]);
  for (const text of ['value', ['value'], { show: ['value'] }])
    expect(stands(chart, { text }), JSON.stringify(text)).toEqual([['3', '7'], LEGEND]);
  const without = chart.spec(base);
  for (const text of [undefined, null, false, { show: false }, { show: false, format: String }]) {
    expect(stands(chart, { text }), JSON.stringify(text)).toEqual([[], LEGEND]);
    const spec = chart.spec({ ...base, text });
    expect([spec.marks.length, spec.use!.length, spec.x]).toEqual([
      without.marks.length,
      without.use!.length,
      without.x,
    ]);
  }
});

test('names stand in for the legend, which an app gets beside them by asking, and which comes back where they do not fit', () => {
  const [wide, narrow] = [{}, { width: 120 }];
  const cases: [legend: unknown, text: unknown, size: object, names: string[], entries: string[]][] = [
    [undefined, true, wide, BOTH, []],
    [undefined, true, narrow, [], LEGEND],
    [undefined, 'value', wide, ['3', '7'], LEGEND],
    [true, true, wide, BOTH, LEGEND],
    [true, true, narrow, [], LEGEND],
    [{ rows: 1 }, 'name', wide, LEGEND, LEGEND],
    [{}, true, wide, BOTH, LEGEND],
    [false, true, wide, BOTH, []],
    [false, true, narrow, [], []],
    [false, 'value', wide, ['3', '7'], []],
    [false, { show: false }, wide, [], []],
    [null, true, wide, BOTH, []],
  ];
  for (const [legend, text, size, names, entries] of cases)
    expect(stands(line, { legend, text, ...size }), JSON.stringify({ legend, text, size })).toEqual([
      names,
      entries,
    ]);
  const el = uiHost();
  const c = line(el, base);
  for (const [legend, text, size, names, entries] of [...cases, ...[...cases].reverse()]) {
    c.update({ width: 600, legend, text, ...size });
    expect([named(el), listed(el)], JSON.stringify({ legend, text, size })).toEqual([names, entries]);
  }
});

test('one series has its name and no legend behind it, and a sparkline its names with no legend unless it is given', () => {
  expect(stands(line, { y: 'a', text: true })).toEqual([['a 3'], []]);
  expect(stands(line, { y: 'a', text: true, width: 60 })).toEqual([[], []]);
  for (const sparkline of [true, { last: true }]) {
    expect(stands(line, { sparkline, text: true })).toEqual([BOTH, []]);
    expect(stands(line, { sparkline, text: true, width: 80, height: 32 })).toEqual([[], []]);
    expect(stands(line, { sparkline, text: true, legend: true })).toEqual([BOTH, LEGEND]);
  }
  for (const [, chart] of CHARTS) {
    expect(stands(chart, { data: [], text: true })).toEqual([[], []]);
    expect(stands(chart, { data: [], text: true, empty: 'none' })).toEqual([[], []]);
  }
});

test('a legend that does not toggle makes names that do not, given at first or later', () => {
  const el = uiHost();
  const c = line(el, { ...base, text: true, legend: { toggle: false } });
  expect([named(el), pressed(el)]).toEqual([BOTH, []]);
  c.update({ legend: undefined });
  expect([named(el), pressed(el)]).toEqual([BOTH, ['true', 'true']]);
  c.update({ legend: { toggle: false } });
  expect(pressed(el)).toEqual([]);
});

test('a click on a name hides its series, told to onHiddenChange alone, and it stays hidden and zoomed as text goes and comes', async () => {
  const onHiddenChange = vi.fn();
  const onClick = vi.fn();
  const { el, c, shown } = laid(line, { text: true, zoom: true, onHiddenChange, onClick });
  wheel(el, 200, 150, -300, { ctrlKey: true });
  await nextFrame();
  const window = shown();
  expect(window[1]).toBeLessThan(2022);
  clickOn(rowsIn(el)[0]!);
  expect(onHiddenChange.mock.lastCall).toEqual([['a']]);
  expect(onClick).not.toHaveBeenCalled();
  expect(pressed(el)).toEqual(['false', 'true']);
  const both = named(el);
  for (const [text, names] of [
    [undefined, []],
    ['name', LEGEND],
    [{ show: false }, []],
    [true, both],
  ] as const) {
    c.update({ text });
    expect(named(el)).toEqual(names);
    expect(pressed(el)).toEqual(['false', 'true']);
    expect(shown()[0]).toBeCloseTo(window[0], 6);
    expect(shown()[1]).toBeCloseTo(window[1], 6);
  }
});

test('new functions as format keep the chart and lay nothing out, and one that writes a longer text widens the column, told to onLayout', () => {
  const { el, c, told, last } = laid(line, { text: { format: (v: number) => 'x' + v } });
  const { chart } = c;
  const calls = told.mock.calls.length;
  c.update({ text: { format: (v: number) => 'y' + v } });
  expect(named(el)).toEqual(['a y3', 'b y7']);
  expect(told).toHaveBeenCalledTimes(calls);
  const { right } = last().margin;
  c.update({ text: { format: (v: number) => 'much longer ' + v } });
  expect(named(el)).toEqual(['a much longer 3', 'b much longer 7']);
  expect(told).toHaveBeenCalledTimes(calls + 1);
  expect(last().margin.right).toBeGreaterThan(right);
  expect(last().xPx!(2022)).toBeCloseTo(600 - last().margin.right, 6);
  for (const e of rowsIn(el)) {
    const value = e.lastElementChild!;
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth + 1);
  }
  c.update({ text: { format: { style: 'percent' } }, locale: 'de-DE' });
  expect(named(el)).toEqual(['a 300\xa0%', 'b 700\xa0%']);
  c.update({ text: true, locale: undefined });
  expect(named(el)).toEqual(BOTH);
  expect(c.chart).toBe(chart);
});

test('values are written by the format of their own axis, not its valueFormat, unless text has a format', () => {
  const props = {
    y: 'a',
    y2: 'b',
    yAxis: { format: (v: number) => v + '!', valueFormat: () => 'no' },
    y2Axis: { format: { style: 'percent' } },
  };
  expect(stands(line, { ...props, text: true })).toEqual([['a 3!', 'b 700%'], []]);
  expect(stands(line, { ...props, text: { format: (v: number) => '=' + v } })).toEqual([
    ['a =3', 'b =7'],
    [],
  ]);
  const el = uiHost();
  const c = line(el, { ...base, ...props, text: true });
  c.update({ yAxis: { format: (v: number) => v + '?' } });
  expect(named(el)).toEqual(['a 3?', 'b 700%']);
});

test('names beside a second axis stand past the text of its ticks, and by the plot where a sparkline hides it', () => {
  const props = { y: 'a', y2: 'b', y2Axis: { label: 'Title' }, text: true };
  const { el, last } = laid(line, props);
  const from = (e: HTMLElement) => e.getBoundingClientRect().left - el.getBoundingClientRect().left;
  const plain = laid(line, { ...props, text: undefined, legend: false }).last().margin.right;
  expect(from(rowsIn(el)[0]!)).toBeGreaterThan(600 - last().margin.right + 8);
  expect(last().margin.right).toBeGreaterThan(plain);
  const spark = laid(line, { ...props, y2Axis: undefined, sparkline: true });
  const left = rowsIn(spark.el)[0]!.getBoundingClientRect().left - spark.el.getBoundingClientRect().left;
  expect(left).toBeCloseTo(600 - spark.last().margin.right + 8, 0);
});

test('stacked layers and running totals say what their rows hold, a missing last one the value before it', () => {
  expect(stands(area, { stack: true, text: true })).toEqual([BOTH, []]);
  expect(stands(line, { cumulative: true, text: true })).toEqual([['a 6', 'b 24'], []]);
  const data = rows.map((r, i) => (i === 2 ? { ...r, a: null } : r));
  expect(stands(area, { data, stack: true, text: true })).toEqual([['a 2', 'b 7'], []]);
  const long = rows.flatMap(({ x, a, b }) => [
    { x, k: 'a', v: a },
    ...(x === 2022 ? [] : [{ x, k: 'b', v: b }]),
  ]);
  expect(stands(area, { data: long, y: 'v', series: 'k', stack: true, text: true })).toEqual([
    ['a 3', 'b 8'],
    [],
  ]);
});

test('a 0 on a log axis is a gap: the value before it is written, from the row and not from its logarithm', () => {
  const data = [
    { x: 1, a: 0.1, b: 3 },
    { x: 2, a: 0.3, b: 1000 },
    { x: 3, a: 0, b: 5 },
  ];
  const format = vi.fn(String);
  expect(stands(line, { data, yAxis: { scale: 'log' }, text: { format } })).toEqual([['a 0.3', 'b 5'], []]);
  for (const [v] of format.mock.calls) expect(data.flatMap(r => [r.a, r.b])).toContain(v);
});

test('compare names its earlier series as the legend does, also where both have a row at each x', () => {
  const days = [1, 2, 3, 4].map(d => ({ d: new Date(Date.UTC(2024, 0, d)), v: 10 * d }));
  const props = { data: days, x: 'd', y: 'v' };
  expect(stands(line, { ...props, compare: { days: 2 }, text: true })).toEqual([['v 40', 'Previous 20'], []]);
  const el = uiHost();
  const c = line(el, { ...base, ...props, compare: { days: 2, label: 'Before' }, text: true });
  expect(named(el)).toEqual(['v 40', 'Before 20']);
  c.update({ compare: { days: 2, label: 'Last week' } });
  expect(named(el)).toEqual(['v 40', 'Last week 20']);
});

test('an x axis of numbers ends at the last x where text is written, with ticks at tidy years, whether names or the legend stand', () => {
  const plain = laid(line, { xAxis: { domain: 'nice' } }).shown();
  expect(plain[1]).toBeGreaterThan(2022);
  const { shown, ticks } = laid(line, { text: true });
  expect(shown()).toEqual([plain[0], 2022]);
  expect(ticks().length).toBeGreaterThan(2);
  for (const t of ticks()) expect(t % 5).toBe(0);
  expect(laid(line, { text: true, width: 120 }).shown()).toEqual([plain[0], 2022]);
  expect(laid(line, { text: 'value' }).shown()).toEqual([plain[0], 2022]);
  expect(laid(line, { text: { show: false } }).shown()).toEqual([plain[0], 2022]);
  expect(laid(area, { text: true, xAxis: { step: 20 } }).shown()[1]).toBe(2022);
});

test('a domain the app gives wins over the end at the last x', () => {
  const ends = (domain: unknown) => laid(line, { text: true, xAxis: { domain } }).shown();
  const plain = (domain: unknown) => laid(line, { xAxis: { domain } }).shown();
  for (const domain of [[1900, 2100], 'nice', 'data', ['data', 'nice'], [1940, 'nice']])
    expect(ends(domain), JSON.stringify(domain)).toEqual(plain(domain));
  expect(ends(undefined)[1]).toBe(2022);
  expect(ends(null)[1]).toBe(2022);
});

test('the end follows new data and counts hidden series, also with fit shown, and is right for zero, negative and lone ones', () => {
  const long = [
    { x: 3, k: 'a', v: 1 },
    { x: 17, k: 'a', v: 2 },
    { x: 17, k: 'b', v: 1 },
    { x: 33, k: 'b', v: 2 },
  ];
  const { c, shown } = laid(line, { data: long, y: 'v', series: 'k', text: true });
  expect(shown()[1]).toBe(33);
  c.update({ hidden: ['b'] });
  expect(shown()[1]).toBe(33);
  c.update({ xAxis: { fit: 'shown' } });
  expect(shown()[1]).toBe(33);
  c.update({ hidden: undefined, xAxis: undefined, data: [...long, { x: 41, k: 'a', v: 1 }] });
  expect(shown()[1]).toBe(41);
  for (const [xs, end] of [
    [[-30, -20, -7], -7],
    [[-9, 0], 0],
  ] as const)
    expect(laid(line, { data: xs.map(x => ({ x, a: 1, b: 2 })), text: true }).shown()[1]).toBe(end);
  for (const x of [2022, 0, -4]) {
    const one = laid(line, { data: [{ x, a: 1, b: 2 }], text: true });
    expect(one.shown()[1]).toBe(x);
    expect(one.shown()[0], String(x)).toBeLessThan(x);
    expect(named(one.el)).toEqual(['a 1', 'b 2']);
  }
});

test.each([
  [[2020], [1000, 2020], [1000, 3500]],
  [
    [7, 7],
    [3, 7],
    [3, 11],
  ],
])('with text an x of %j alone ends at it, and rounds both ends without', (xs, named, plain) => {
  const data = xs.map(x => ({ x, a: 1, b: 2 }));
  const { c, shown } = laid(line, { data, text: true });
  expect(shown()).toEqual(named);
  c.update({ text: false });
  expect(shown()).toEqual(plain);
  c.update({ text: true });
  expect(shown()).toEqual(named);
});

const combo = comboChart as unknown as Loose;
const scatter = scatterChart as unknown as Loose;
const ENDING = [
  ['lineChart', line, { y: ['a', 'b'] }],
  ['areaChart', area, { y: ['a', 'b'] }],
  ['areaChart stacked', area, { y: ['a', 'b'], stack: true }],
  ['comboChart with no bars', combo, { y: undefined, lines: 'a', y2Lines: 'b' }],
] as const;
const nice = { xAxis: { domain: 'nice' } };

test.each(ENDING)('with no text %s ends a number x at its last value, its low end rounded', (_, chart, y) => {
  const at = (xs: readonly number[], props: object = {}) =>
    laid(chart, { ...y, data: xs.map(x => ({ x, a: 1, b: 2 })), ...props }).shown();
  for (const xs of [
    [1953, 2022, 1986],
    [-30, -20, -7],
    [-9, 0],
    [0.1, 0.25, 0.37],
    [3, 3, 8],
    [0, 1e308],
    [1e-9, 2.3e-9],
  ])
    expect(at(xs), String(xs)).toEqual([at(xs, nice)[0], Math.max(...xs)]);
  for (const xs of [[2020], [0], [-4], [7, 7], [1e300], []]) expect(at(xs), String(xs)).toEqual(at(xs, nice));
  const xs = [1953, 1986, 2022];
  for (const domain of ['nice', 'data', [1940, 'nice'], ['data', 'nice'], [1900, 2100]])
    expect(at(xs, { xAxis: { domain } }), String(domain)).toEqual(
      laid(scatter, { y: 'a', data: xs.map(x => ({ x, a: 1 })), xAxis: { domain } }).shown(),
    );
  for (const xAxis of [{ step: 20 }, { maxTicks: 4 }, { integer: true }, { ticks: [1960, 2000, 2030] }, {}])
    expect(at(xs, { xAxis })[1], JSON.stringify(xAxis)).toBe(2022);
  expect(at(xs, { xAxis: false })[1]).toBe(2022);
});

test('ticks, a step and maxTicks stay tidy on an x that ends at its last value, and a tick past it is not drawn', () => {
  const ticks = (xAxis: object) => laid(line, { xAxis }).ticks();
  expect(ticks({ ticks: [1960, 2000, 2030] })).toEqual([1960, 2000]);
  expect(ticks({ step: 20 })).toEqual([1940, 1960, 1980, 2000, 2020]);
  expect(ticks({ maxTicks: 4 })).toEqual([1950, 2000]);
});

test('bars, dots and an x of dates end where they did', () => {
  for (const [chart, props] of [
    [combo, { y: undefined, lines: 'a', bars: 'b' }],
    [combo, { y: undefined, y2Bars: 'b' }],
    [scatter, { y: 'a' }],
  ] as const)
    expect(laid(chart, props).shown()).toEqual(laid(chart, { ...props, ...nice }).shown());
  expect(laid(line, { sparkline: true }).shown()).toEqual([1950, 2022]);
});

const SPLIT = [
  { x: 3, k: 'a', v: 1 },
  { x: 33, k: 'b', v: 2 },
  { x: 17, k: 'a', v: 2 },
  { x: 7, k: 'b', v: 1 },
];
test('with the longest series hidden x ends at the last value shown, and again at its own once shown, the navigator and follow with it', async () => {
  for (const more of [{}, { stack: true }, { yAxis: { scale: 'log' } }]) {
    const chart = 'stack' in more ? area : line;
    const onViewChange = vi.fn();
    const props = {
      data: SPLIT,
      y: 'v',
      series: 'k',
      navigator: true,
      follow: true,
      zoom: true,
      onViewChange,
    };
    const { el, c, shown } = laid(chart, { ...props, ...more });
    const ends = () => [shown()[1], rangeOf(el)[2]];
    // A stack lays every series over the x of all, hidden ones too.
    const alone = 'stack' in more ? 33 : 17;
    expect(ends()).toEqual([33, '33']);
    c.update({ hidden: ['b'] });
    expect(ends()).toEqual([alone, String(alone)]);
    c.update({ xAxis: { fit: 'all' } });
    expect(ends()).toEqual([33, '33']);
    c.update({ xAxis: undefined, hidden: [] });
    expect(ends()).toEqual([33, '33']);
    clickOn(entriesOf(el)[1]!);
    expect(ends()).toEqual([alone, String(alone)]);
    clickOn(entriesOf(el)[1]!);
    expect(ends()).toEqual([33, '33']);
    c.update({ view: { x: [20, 50] } });
    expect(shown()).toEqual([3, 33]);
    c.update({ view: { x: [23, 33] } });
    expect(shown()).toEqual([23, 33]);
    c.update({ data: [...SPLIT, { x: 41, k: 'b', v: 1 }] });
    await nextFrame();
    await nextFrame();
    expect(onViewChange.mock.lastCall![0].x).toEqual([31, 41]);
  }
});

test('x ends at new data, and a hide or an update that leaves one x gives the axis of a lone row', () => {
  const { c, shown } = laid(line, { data: SPLIT, y: 'v', series: 'k' });
  const fresh = (props: object) => laid(line, { data: SPLIT, y: 'v', series: 'k', ...props }).shown();
  c.update({ data: [...SPLIT, { x: 41, k: 'a', v: 1 }] });
  expect(shown()[1]).toBe(41);
  c.update({ data: SPLIT.slice(0, 1) });
  expect(shown()).toEqual(fresh({ data: SPLIT.slice(0, 1), ...nice }));
  c.update({ data: [] });
  expect(shown()).toEqual([0, 1]);
  c.update({ data: SPLIT });
  expect(shown()[1]).toBe(33);
  c.update(nice);
  expect(shown()).toEqual(fresh(nice));
  c.update({ xAxis: undefined });
  expect(shown()[1]).toBe(33);
  const lone = [...SPLIT.filter(r => r.k === 'b'), { x: 20, k: 'a', v: 1 }];
  c.update({ data: lone, hidden: ['b'] });
  expect(shown()).toEqual(fresh({ data: lone, hidden: ['b'], ...nice }));
  c.update({ hidden: [] });
  expect(shown()[1]).toBe(33);
  // With names a hidden series counts.
  c.update({ text: true, hidden: ['b'] });
  expect(shown()[1]).toBe(33);
  const last = [...SPLIT.filter(r => r.k === 'b'), { x: 33, k: 'a', v: 1 }];
  c.update({ data: last });
  expect(shown()).toEqual([16, 33]);
  c.update({ text: undefined });
  expect(shown()).toEqual(fresh({ data: last, hidden: ['b'], ...nice }));
});

test('a spec() ends x on plot() and mount() as the chart does, and a domain put in it wins', () => {
  const spec = line.spec(base);
  for (const draw of [plot, mount] as const) {
    const at = (x: object) => {
      const told = vi.fn<(l: Layout) => void>();
      draw(host(), { ...spec, x: { ...spec.x, ...x }, onLayout: undefined, use: [onLayout(told)] } as never);
      return told.mock.lastCall![0].x!.domain;
    };
    expect(at({})[1]).toBe(2022);
    expect(at({ domain: 'nice' })).toEqual(laid(line, nice).shown());
    expect(at({ domain: [1900, 2100] })).toEqual([1900, 2100]);
  }
});

test('dates and text on x keep the axis they had', () => {
  const dates = rows.map(({ x, ...r }) => ({ ...r, x: `${x}-03-05` }));
  const words = rows.map(({ x, ...r }) => ({ ...r, x: `y${x}` }));
  for (const data of [dates, words]) {
    expect(laid(line, { data, text: true }).shown()).toEqual(laid(line, { data }).shown());
    expect(stands(line, { data, text: true })).toEqual([BOTH, []]);
  }
});

test('text on and off keeps a zoom inside the data, and clamps one that reached the rounded end to the last x', async () => {
  const inside = laid(line, { zoom: true });
  wheel(inside.el, 200, 150, -300, { ctrlKey: true });
  await nextFrame();
  const was = inside.shown();
  expect(was[1]).toBeLessThan(2022);
  for (const text of [true, undefined]) {
    inside.c.update({ text });
    expect(inside.shown()[0]).toBeCloseTo(was[0], 6);
    expect(inside.shown()[1]).toBeCloseTo(was[1], 6);
  }
  const past = laid(line, { zoom: true, xAxis: { domain: 'nice' } });
  wheel(past.el, 600 - past.last().margin.right - 1, 150, -300, { ctrlKey: true });
  await nextFrame();
  expect(past.shown()[0]).toBeGreaterThan(1950);
  expect(past.shown()[1]).toBeGreaterThan(2022);
  past.c.update({ text: true, xAxis: undefined });
  expect(past.shown()[1]).toBeCloseTo(2022, 6);
});

test('margins the app gives stay exact, a right one too narrow for the names brings the legend, and hidden axes ask for no room', () => {
  const margin = { left: 33, right: 90 };
  expect(laid(line, { text: true, margin }).last().margin).toMatchObject(margin);
  expect(stands(line, { text: true, margin })).toEqual([BOTH, []]);
  expect(stands(line, { text: true, margin: { right: 20 } })).toEqual([[], LEGEND]);
  const bare = { xAxis: false, yAxis: false };
  expect(laid(line, { ...bare, text: true }).last().margin.left).toBe(
    laid(line, { ...bare, legend: false }).last().margin.left,
  );
});

test('a spec() with text draws the names on plot() and mount(), and on two charts at once each with its own', () => {
  const spec = line.spec({ ...base, text: true });
  const els = [uiHost(), uiHost(), uiHost()];
  plot(els[0]!, spec);
  plot(els[1]!, { ...spec, width: 420 });
  mount(els[2]!, spec as never);
  for (const el of els) expect([named(el), listed(el)]).toEqual([BOTH, []]);
  clickOn(rowsIn(els[1]!)[1]!);
  expect(els.map(pressed)).toEqual([
    ['true', 'true'],
    ['true', 'false'],
    ['true', 'true'],
  ]);
});

test.each([
  ['plot()', plot],
  ['mount()', mount],
] as const)('an update of %s with another spec() writes the names of that spec', (_, draw) => {
  const open = (options: Options) => {
    const el = uiHost();
    let c!: Internals;
    const use = [...options.use!, (i: Internals) => ((c = i), { destroy() {} })];
    const chart = draw(el, { ...options, use } as never);
    const places = () => rowsIn(el).map(e => [e.textContent, e.style.left, e.style.top, e.style.width]);
    return { el, chart, seen: () => [places(), c.margin()] };
  };
  const first = { ...base, text: true };
  // A first label wide enough to hold the left margin, which the names keep on the chart.
  const texts = { yAxis: { hidden: true }, xAxis: { type: 'category' } };
  const short = rows.map(r => ({ ...r, x: String(r.x) }));
  const long = short.map((r, i) =>
    i ? r : { ...r, x: `the name of ${r.x}, which is by far the longest one` },
  );
  for (const [chart, from, props] of [
    [line, first, { data: rows.map(r => ({ ...r, a: r.a * 10, c: 5 })), y: ['a', 'c'] }],
    [line, first, { data: [...rows, { x: 2030, a: 2, b: 4 }] }],
    [line, first, { data: rows.slice(0, 1), y: 'b' }],
    [line, first, { text: { format: (v: number) => `${v} t` } }],
    [line, { ...first, text: 'value' }, { text: 'value', data: rows.slice(0, 2) }],
    [line, first, {}],
    [line, { ...first, data: [] }, { data: rows }],
    [line, { ...first, ...texts, data: short }, { ...texts, data: long }],
    [area, { ...first, stack: true }, { stack: true, data: rows.map(r => ({ ...r, b: r.b + 20 })) }],
  ] as const) {
    const next = () => chart.spec({ ...from, ...props });
    const c = open(chart.spec(from));
    c.chart.update(next() as never);
    expect(c.seen()).toEqual(open(next()).seen());
    c.chart.update(chart.spec(from) as never);
    expect(c.seen()).toEqual(open(chart.spec(from)).seen());
  }
  const c = open(line.spec(first));
  // What is written is fixed with `use`, as the legend is that gave way to the names.
  c.chart.update(line.spec({ ...first, text: 'value' }) as never);
  expect([named(c.el), listed(c.el)]).toEqual([BOTH, []]);
  for (const gone of [{ text: undefined }, { data: [] }]) {
    c.chart.update(line.spec({ ...first, ...gone }) as never);
    expect(named(c.el)).toEqual([]);
    c.chart.update(line.spec(first) as never);
    expect(named(c.el)).toEqual(BOTH);
  }
});

test.each([
  ['plot()', plot],
  ['mount()', mount],
] as const)(
  'names from a spec() keep to the margin %s has, which a spec() without one leaves as it is',
  (_, draw) => {
    const seen = (el: HTMLElement) => [
      rowsIn(el).map(e => [e.textContent, e.style.left, e.style.width]),
      listed(el),
      [...el.querySelectorAll('div')].filter(e => /^19\d\d$/.test(e.textContent)).map(e => e.style.left),
    ];
    const spec = (chart: Loose, props: object) => chart.spec({ ...base, text: true, ...props });
    for (const [, chart] of CHARTS)
      // The dots of `points` size the margins of all marks, where they are drawn.
      for (const props of [{}, { points: { r: 8 } }]) {
        const next = spec(chart, props);
        const given = (margin: object | undefined) => {
          const el = uiHost();
          draw(el, { ...next, margin } as never);
          return seen(el);
        };
        expect(given(undefined)[0]).toHaveLength(2);
        for (const [margin, names] of [
          [{ right: 40 }, []],
          [{ right: 0 }, []],
          [{ right: 140 }, BOTH],
          [{ left: 90 }, BOTH],
          [{ left: 0, right: 140 }, BOTH],
        ] as const) {
          const el = uiHost();
          const c = draw(el, spec(chart, { ...props, margin }) as never);
          expect([named(el), seen(el)]).toEqual([names, given(margin)]);
          c.update(next as never);
          expect([named(el), seen(el)]).toEqual([names, given(margin)]);
          c.update({ margin: undefined });
          expect(seen(el)).toEqual(given(undefined));
          c.update({ margin });
          expect([named(el), seen(el)]).toEqual([names, given(margin)]);
          c.update(spec(chart, { ...props, margin: { right: 160 } }) as never);
          expect(seen(el)).toEqual(given({ right: 160 }));
        }
      }
  },
);

test.each([
  ['plot()', plot],
  ['mount()', mount],
] as const)(
  'two series on %s have a legend where their names do not fit, though the first spec() had one series',
  (_, draw) => {
    for (const legend of [undefined, true])
      for (const first of [{ y: 'a' }, { data: [] }])
        for (const [, chart] of CHARTS) {
          const el = uiHost();
          const spec = (props: object) => chart.spec({ ...base, text: true, legend, ...props }) as never;
          const c = draw(el, spec({ margin: { right: 20 }, ...first }));
          expect([named(el), listed(el)]).toEqual([[], []]);
          c.update(spec({ margin: { right: 20 } }));
          expect([named(el), listed(el)]).toEqual([[], LEGEND]);
          clickOn(entriesOf(el)[0]!);
          expect(pressed(el)).toEqual(['false', 'true']);
          c.update(spec({ margin: { right: 20 }, y: 'a' }));
          expect([named(el), listed(el)]).toEqual([[], []]);
        }
  },
);

test('the names add nothing to the tooltip, the table or the geometry', () => {
  const read = (text: unknown) => {
    const el = uiHost();
    const own = { margin: { right: 120 }, xAxis: { domain: 'data' }, legend: false, table: true, text };
    const c = lineChart(el, { ...base, ...own } as unknown as LineChartProps<typeof rows>);
    hover(el, 250, 150);
    expect(shows(tipBoxOf(el))).toBe(true);
    return [
      tipBoxOf(el)!.textContent,
      el.querySelector('table')!.textContent,
      geometryOf(c)!
        .items()
        .map(i => [i.seriesId, i.row, i.value]),
    ];
  };
  expect(read(true)).toEqual(read(undefined));
});

const over = (e: Element) => e.dispatchEvent(new PointerEvent('pointermove', middleOf(e)));
const shotOf = (el: HTMLElement) => el.querySelector('canvas')!.toDataURL();
const upTo = (end: number) => Array.from({ length: end + 1 }, (_, x) => ({ x, a: x, b: 2 * x }));

test('under follow the names say the newest values as data comes, and those in view once the window is panned back', async () => {
  const { el, c, shown } = laid(line, { data: upTo(10), text: true, zoom: true, follow: true });
  const inside = captures.get(c.chart as never)!(true) as Internals;
  inside.propose({ x: [5, 10] });
  for (const end of [12, 14]) {
    c.update({ data: upTo(end) });
    await nextFrame();
    expect([shown()[1], named(el)]).toEqual([end, [`a ${end}`, `b ${2 * end}`]]);
  }
  inside.propose({ x: [2, 7] });
  expect(named(el)).toEqual(['a 7', 'b 14']);
  c.update({ data: upTo(16) });
  await nextFrame();
  expect([shown(), named(el)]).toEqual([
    [2, 7],
    ['a 7', 'b 14'],
  ]);
});

test('live data moves the names in place, keeps the one with the keyboard focus, and a hidden one hidden', () => {
  const onHiddenChange = vi.fn();
  const { el, c } = laid(line, { data: upTo(10), text: true, onHiddenChange });
  const items = rowsIn(el);
  clickOn(items[0]!);
  items[0]!.focus();
  onHiddenChange.mockClear();
  for (let end = 11; end < 15; end++) {
    c.update({ data: upTo(end) });
    expect([named(el), pressed(el)]).toEqual([
      [`a ${end}`, `b ${2 * end}`],
      ['false', 'true'],
    ]);
  }
  expect(rowsIn(el)).toEqual(items);
  expect(document.activeElement).toBe(items[0]);
  expect(onHiddenChange).not.toHaveBeenCalled();
});

test.each(CHARTS)(
  '%s keeps the keyboard focus and the chart as its series go from one to two and back, with no legend for one',
  (_, chart) => {
    const { el, c, last } = laid(chart, { y: 'a', text: true });
    const { chart: was } = c;
    const [name] = rowsIn(el);
    name!.focus();
    const alone = () => {
      const plain = laid(chart, { y: 'a', text: true, legend: false });
      expect([named(el), listed(el), last().margin]).toEqual([['a 3'], [], plain.last().margin]);
    };
    alone();
    for (let i = 0; i < 2; i++) {
      c.update({ y: ['a', 'b'] });
      expect([named(el), listed(el)]).toEqual([BOTH, []]);
      expect(document.activeElement === rowsIn(el)[0]).toBe(true);
      c.update({ y: 'a' });
      alone();
      expect(document.activeElement === rowsIn(el)[0]).toBe(true);
    }
    // The room the names need goes, so the legend stands for two series and nothing for one.
    c.update({ width: 80 });
    expect([named(el), listed(el)]).toEqual([[], []]);
    c.update({ y: ['a', 'b'] });
    expect([named(el), listed(el)]).toEqual([[], LEGEND]);
    c.update({ data: [] });
    expect([named(el), listed(el)]).toEqual([[], []]);
    c.update({ data: rows, y: 'a', width: 600 });
    alone();
    expect(c.chart).toBe(was);
  },
);

test.each(
  CHARTS.flatMap(([name, chart]) =>
    [true, {}, { rows: 1 }, { toggle: false }].map(l => [name, l, chart] as const),
  ),
)(
  '%s with legend: %j beside its names keeps the focus and the chart from one series to two and back',
  (_, legend, chart) => {
    const { el, c, last } = laid(chart, { y: 'a', text: true, legend });
    const { chart: was } = c;
    const inert = typeof legend === 'object' && 'toggle' in legend;
    const states = (n: number) => (inert ? [] : Array<string>(n).fill('true'));
    const alone = (names = ['a 3']) => {
      const plain = laid(chart, {
        y: 'a',
        text: true,
        legend: false,
        width: el.firstElementChild!.clientWidth,
      });
      expect([named(el), listed(el), pressed(el)]).toEqual([names, [], states(names.length)]);
      expect(last().margin).toEqual(plain.last().margin);
      expect(shotOf(el)).toBe(shotOf(plain.el));
    };
    alone();
    if (!inert) rowsIn(el)[0]!.focus();
    const held = () => inert || document.activeElement === rowsIn(el)[0];
    for (let i = 0; i < 2; i++) {
      c.update({ y: ['a', 'b'] });
      expect([named(el), listed(el), pressed(el), held()]).toEqual([BOTH, LEGEND, states(4), true]);
      c.update({ y: 'a' });
      alone();
      expect(held()).toBe(true);
    }
    c.update({ width: 80 });
    alone([]);
    c.update({ y: ['a', 'b'], width: 120 });
    expect([named(el), listed(el), pressed(el)]).toEqual([[], LEGEND, states(2)]);
    c.update({ data: [] });
    expect([named(el), listed(el)]).toEqual([[], []]);
    c.update({ data: rows, y: 'a', width: 600 });
    alone();
    expect(c.chart).toBe(was);
  },
);

test('an entry with the keyboard focus hands it to the name of its series as the legend beside the names empties', () => {
  const { el, c } = laid(line, { text: true, legend: true });
  entriesOf(el)[0]!.focus();
  c.update({ y: 'a' });
  expect([named(el), listed(el)]).toEqual([['a 3'], []]);
  expect(document.activeElement).toBe(rowsIn(el)[0]);
});

test('other rows or toggle reach the legend beside the names, given while it lists one series or two', () => {
  const y = [
    { field: 'a', label: 'a name as long as the plot' },
    { field: 'b', label: 'another as long as the plot' },
  ];
  const { el, c } = laid(line, { y, text: true, legend: true, width: 260 });
  const more = () => el.textContent.includes('+1 more');
  expect([listed(el).length, more(), pressed(el).length]).toEqual([2, false, 2]);
  c.update({ legend: { rows: 1 } });
  expect([listed(el).length, more(), pressed(el).length]).toEqual([1, true, 1]);
  c.update({ y: y.slice(0, 1) });
  expect([listed(el).length, more()]).toEqual([0, false]);
  c.update({ legend: { toggle: false } });
  c.update({ y });
  expect([listed(el).length, more(), pressed(el).length]).toEqual([2, false, 0]);
});

test('from one series to two, values alone have the legend that is given, and legend: false and a sparkline none', () => {
  const cases: [props: object, one: string[], two: string[], entries: string[]][] = [
    [{ text: 'value', legend: true }, ['3'], ['3', '7'], LEGEND],
    [{ text: 'value' }, ['3'], ['3', '7'], LEGEND],
    [{ text: true, legend: false }, ['a 3'], BOTH, []],
    [{ text: true, sparkline: true }, ['a 3'], BOTH, []],
    [{ text: true, sparkline: true, legend: true }, ['a 3'], BOTH, LEGEND],
  ];
  for (const [props, one, two, entries] of cases) {
    const { el, c } = laid(line, { ...props, y: 'a' });
    expect([named(el), listed(el)], JSON.stringify(props)).toEqual([one, []]);
    c.update({ y: ['a', 'b'] });
    expect([named(el), listed(el)], JSON.stringify(props)).toEqual([two, entries]);
    c.update({ y: 'a' });
    expect([named(el), listed(el)], JSON.stringify(props)).toEqual([one, []]);
  }
});

test('charts that share a window through sync each say their own values at its end', async () => {
  const group = { data: upTo(10), text: true, zoom: true, sync: { key: 'end-text', view: true } };
  const [one, two] = [laid(line, group), laid(area, { ...group, y: 'b' })];
  wheel(one.el, 100, 150, -300, { ctrlKey: true });
  await nextFrame();
  const [, end] = one.shown();
  expect(end).toBeLessThan(10);
  expect(two.shown()[1]).toBeCloseTo(end, 6);
  const row = Math.floor(end);
  expect([named(one.el), named(two.el)]).toEqual([[`a ${row}`, `b ${2 * row}`], [`b ${2 * row}`]]);
  clickOn(rowsIn(one.el)[1]!);
  expect([pressed(one.el), pressed(two.el)]).toEqual([['true', 'false'], ['true']]);
});

test('a name pointed at is lit over focused until the pointer leaves it, but not over a pinned set', () => {
  const props = { text: true, dim: 0.3, focused: 'a' };
  const lit = (focused: unknown) => shotOf(laid(line, { ...props, focused }).el);
  const [a, b] = [lit('a'), lit('b')];
  expect(a).not.toBe(b);
  const { el, c } = laid(line, props);
  const away = () => over(el.querySelector('canvas')!);
  for (const focused of ['a', ['a']]) {
    c.update({ focused });
    expect(shotOf(el)).toBe(a);
    over(rowsIn(el)[1]!);
    expect(shotOf(el)).toBe(b);
    away();
    expect(shotOf(el)).toBe(a);
  }
  c.update({ focused: { ids: ['a'], pin: true } });
  over(rowsIn(el)[1]!);
  expect(shotOf(el)).toBe(a);
});

test('names show the hidden the app gives, which it hears of from a click and not from its own update', () => {
  const onHiddenChange = vi.fn();
  const { el, c } = laid(line, { text: true, hidden: ['b'], onHiddenChange });
  expect([named(el), pressed(el)]).toEqual([BOTH, ['true', 'false']]);
  c.update({ hidden: ['a', 'b'] });
  expect(pressed(el)).toEqual(['false', 'false']);
  c.update({ hidden: ['a', 'nobody'] });
  expect(pressed(el)).toEqual(['false', 'true']);
  expect(onHiddenChange).not.toHaveBeenCalled();
  clickOn(rowsIn(el)[1]!);
  expect(onHiddenChange.mock.calls).toEqual([[['a', 'nobody', 'b']]]);
  c.update({ hidden: [] });
  expect(pressed(el)).toEqual(['true', 'true']);
});

test.each([
  ['a name', rowsIn],
  ['an entry of the legend', entriesOf],
] as const)('a pinned tooltip stays while %s is pointed at and goes with a click on it', (_, items) => {
  const { el } = laid(line, { text: true, legend: true });
  el.scrollIntoView();
  hover(el, 200, 150);
  click(el, 200, 150);
  const text = tipBoxOf(el)!.textContent;
  const item = items(el).filter(e => e.getAttribute('role') === 'button')[1]!;
  over(item);
  expect([shows(tipBoxOf(el)), tipBoxOf(el)!.textContent]).toEqual([true, text]);
  clickOn(item);
  expect(shows(tipBoxOf(el))).toBe(false);
  expect(pressed(el).filter(p => p === 'false')).toHaveLength(2);
});

test('a PNG of a chart with a navigator tells no callback, and leaves its names, its window and a pinned tooltip', async () => {
  const told = vi.fn();
  const { el, c } = laid(line, {
    text: true,
    zoom: true,
    navigator: true,
    onLayout: told,
    onViewChange: told,
    onHiddenChange: told,
    onHover: told,
    onClick: told,
  });
  wheel(el, 200, 100, -300, { ctrlKey: true });
  await nextFrame();
  hover(el, 200, 100);
  click(el, 200, 100);
  const was = el.innerHTML;
  told.mockClear();
  await toBlob(c as never, { scale: 1 });
  await expect(toBlob(c as never, { scale: 1e6 })).rejects.toThrow('the picture would be');
  expect(told).not.toHaveBeenCalled();
  expect(shows(tipBoxOf(el))).toBe(true);
  expect(el.innerHTML).toBe(was);
});

const LISTED = "'name', 'value' or a list of them, each once";
const KIND = "text takes true, false, 'name', 'value', a list of them or { show, format }";
const WORDS = `text takes ${LISTED}. For words of your own, use notes, or the text of rules or zones.`;
const SHOW = `text.show takes false, ${LISTED}`;
const FORMAT = 'text.format takes a function or number-format options';
test.each<[unknown, string]>([
  ['Germany', WORDS],
  ['share', WORDS],
  ['', WORDS],
  [[], WORDS],
  [['name', 'name'], WORDS],
  [['name', 'share'], WORDS],
  [[undefined], WORDS],
  [0, KIND],
  [() => '', KIND],
  [{ show: true }, SHOW],
  [{ show: 'share' }, SHOW],
  [{ show: [] }, SHOW],
  [{ show: ['value', 'value'] }, SHOW],
  [{ at: 'end' }, "text.at takes 'inside', on an areaChart with stack"],
  [{ style: 'percent' }, 'text.style is not an option. Pass show or format.'],
  [{ show: false, only: 'last' }, 'text.only is not an option. Pass show or format.'],
  [{ format: 'x' }, FORMAT],
  [{ show: false, format: 2 }, FORMAT],
  [{ format: ['percent'] }, FORMAT],
  [{ show: false, format: [] }, FORMAT],
  [{ format: { style: 'currency' } }, 'text.format takes options Intl.NumberFormat accepts'],
])(
  'text refuses %o at build and in an update, with rows and without, and leaves the chart as it was',
  (text, wrong) => {
    for (const [name, chart] of CHARTS)
      for (const data of [rows, []]) {
        const el = uiHost();
        const c = chart(el, { ...base, data, text: true });
        const { chart: was } = c;
        const seen = [named(el), listed(el)];
        expect(() => c.update({ text })).toThrow(`${name}: ${wrong}`);
        expect([named(el), listed(el)]).toEqual(seen);
        expect(c.chart).toBe(was);
        c.update({ height: 280 });
        expect([named(el), listed(el)]).toEqual(seen);
        expect(() => chart(uiHost(), { ...base, data, text })).toThrow(`${name}: ${wrong}`);
        expect(() => chart.spec({ ...base, data, text })).toThrow(`${name}: ${wrong}`);
      }
  },
);

test('the other charts take text as they did', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const combo = { y: undefined, lines: ['a', 'b'] };
  for (const text of [true, 'Germany', 0]) {
    expect(stands(comboChart as unknown as Loose, { ...combo, text })).toEqual([[], LEGEND]);
    expect(stands(scatterChart as unknown as Loose, { y: 'a', text })).toEqual([[], []]);
  }
  const bar = barChart as unknown as Loose;
  expect(stands(bar, { text: true })).toEqual([[], LEGEND]);
  expect(() => bar.spec({ ...base, text: 'name' })).toThrow(
    'barChart: text takes true, false, a function or',
  );
  expect(error).not.toHaveBeenCalled();
});
