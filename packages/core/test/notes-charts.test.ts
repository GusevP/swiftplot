import { describe, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  heatmapChart,
  histogramChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type AreaChartProps,
  type BarChartProps,
  type BoxPlotChartProps,
  type CandlestickChartProps,
  type ComboChartProps,
  type HeatmapChartProps,
  type HistogramChartProps,
  type LineChartProps,
  type Note,
  type PlotOptions,
  type ScatterChartProps,
} from '../src/charts/index.js';
import { notesOn } from '../src/charts/noted.js';
import { define } from '../src/element/index.js';
import {
  bar as bars,
  dark,
  light,
  line as lines,
  loupe,
  notes as notesFeature,
  plot,
  sequential,
  time,
  zoom,
} from '../src/index.js';
import '../src/endText.js';
import '../src/notes.js';
import type { Internals, Options } from '../src/types.js';
import { internalsOf, ZERO, zoomIn } from './charts-support.js';
import { rgb } from './core-support.js';
import { entriesOf, host, nextFrame, uiHost } from './helpers.js';

type Easy = {
  update(props: object): void;
  destroy(): void;
  readonly chart: object;
};
type Loose = {
  (el: HTMLElement, props: object): Easy;
  spec(props: object): Options;
};
const line = lineChart as unknown as Loose;
const area = areaChart as unknown as Loose;
const bar = barChart as unknown as Loose;
const scatter = scatterChart as unknown as Loose;
const combo = comboChart as unknown as Loose;
const histogram = histogramChart as unknown as Loose;
const box = boxPlotChart as unknown as Loose;
const candlestick = candlestickChart as unknown as Loose;
const heat = heatmapChart as unknown as Loose;

const DAY = 864e5;
const day = Date.UTC(2024, 0, 3);

const FRAME = { width: 400, height: 300, margin: ZERO, animate: false, legend: false };
const rows = [0, 1, 2, 3, 4].map(x => ({ x, a: 10 + x, b: 20 - x }));
const named = rows.map(({ x, ...r }) => ({ c: 'pqrst'[x]!, ...r }));
const candles = rows.map(({ x, a, b }) => ({
  date: `2024-01-0${x + 1}`,
  c: 'pqrst'[x]!,
  open: a,
  high: b + 9,
  low: a - 5,
  close: b,
}));
const grouped = named.flatMap(r => [r, { ...r, a: r.a + 4 }]);
const cells = named.flatMap(({ c }, i) => ['one', 'two', 'three'].map((d, j) => ({ c, d, v: i * 3 + j })));
/** A chart of each kind, a point near its middle as a note gives it, and as the marks have it. */
const KINDS: [
  name: string,
  chart: Loose,
  props: object,
  point: { x: unknown; y: unknown },
  at: [x: number, y: number],
][] = [
  ['lineChart', line, { data: rows, x: 'x', y: ['a', 'b'] }, { x: 2, y: 12 }, [2, 12]],
  ['areaChart', area, { data: rows, x: 'x', y: ['a', 'b'] }, { x: 2, y: 12 }, [2, 12]],
  ['barChart', bar, { data: named, x: 'c', y: ['a', 'b'] }, { x: 'r', y: 12 }, [2, 12]],
  ['scatterChart', scatter, { data: rows, x: 'x', y: 'a' }, { x: 2, y: 12 }, [2, 12]],
  ['comboChart', combo, { data: named, x: 'c', bars: 'a', lines: 'b' }, { x: 'r', y: 12 }, [2, 12]],
  ['histogramChart', histogram, { data: [0, 1, 3, 4, 5, 5, 6, 7, 10] }, { x: 5, y: 1.5 }, [5, 1.5]],
  ['boxPlotChart', box, { data: grouped, x: 'c', y: 'a' }, { x: 'r', y: 14 }, [2, 14]],
  ['candlestickChart', candlestick, { data: candles, x: 'date' }, { x: '2024-01-03', y: 15 }, [day, 15]],
  ['heatmapChart', heat, { data: cells }, { x: 'r', y: 'two' }, [2, 1]],
];
/** The charts that refuse `zoom`. */
const UNZOOMED = ['boxPlotChart', 'heatmapChart'];

const linesOf = (el: ParentNode) =>
  [...el.querySelectorAll<HTMLElement>('div')].filter(e => e.style.paintOrder === 'stroke');
const said = (el: ParentNode) => linesOf(el).map(e => e.textContent);
const middleOf = (e: HTMLElement) => {
  const [l, t, w, h] = [e.style.left, e.style.top, e.style.width, e.style.lineHeight].map(parseFloat);
  return [l! + w! / 2, t! + h! / 2] as const;
};
const ringsOf = (el: ParentNode) =>
  [...el.querySelectorAll<HTMLElement>('div')].filter(
    e => e.style.borderRadius === '50%' && e.style.borderWidth === '1.5px',
  );

/** Where a free note stands beside the point (x, y) of the marks' space, in px. */
const off = (el: ParentNode, on: Internals, x: number, y: number, axis: 'y' | 'y2' = 'y') => {
  const [px, py] = middleOf(linesOf(el)[0]!);
  return [px - on.xPx(x), py - on.yPx(y, axis)].map(d => Math.round(d * 100) / 100 + 0);
};
/** The value a rule at x has on its axis. */
const ruled = (chart: Loose, props: object, rule: object) => {
  const { options } = chart.spec({ ...props, rules: [rule] }).marks.find(m => m.key === 'rule:0')!;
  return options as { x: number; y: number };
};

describe.each(KINDS)('%s', (name, chart, props, point, [at, up]) => {
  const note = { ...point, text: 'Here' };
  const zooms = !UNZOOMED.includes(name);
  const anyOn = { x: name !== 'histogramChart', y: name === 'heatmapChart' };
  const takes = (k: 'x' | 'y') => `notes[1].${k} takes a number${anyOn[k] ? ', a string or a Date' : ''}`;

  test('writes a note at its point, and an update of notes alone adds, changes and removes them on the same chart', async () => {
    const el = uiHost();
    const c = chart(el, { ...FRAME, ...props, ...(zooms && { zoom: true }) });
    const { chart: plotted } = c;
    if (zooms) await zoomIn(el);
    const window = JSON.stringify(internalsOf(c).view());
    const whole = JSON.stringify(internalsOf(chart(host(), { ...FRAME, ...props })).view());
    expect(window !== whole).toBe(zooms);
    c.update({ notes: [note] });
    expect(said(el)).toEqual(['Here']);
    expect(off(el, internalsOf(c), at, up)).toEqual([0, 0]);
    c.update({ notes: [{ ...note, text: 'There', ring: true }] });
    expect(said(el)).toEqual(['There']);
    expect(ringsOf(el)).toHaveLength(1);
    for (const none of [[], [note], undefined, [note], null]) {
      c.update({ notes: none });
      expect(said(el)).toEqual(none?.length ? ['Here'] : []);
      expect(ringsOf(el)).toHaveLength(0);
    }
    expect(c.chart).toBe(plotted);
    expect(JSON.stringify(internalsOf(c).view())).toBe(window);
  });

  test('refuses a wrong note at build, by update() and in the spec, and leaves the chart and its notes as they were', () => {
    const el = host();
    const c = chart(el, { ...FRAME, ...props, notes: [note] });
    const { chart: plotted } = c;
    for (const [wrong, message] of [
      [{ ...note, dx: 4 }, 'notes[1].dx is not an option'],
      [{ ...note, text: ' ' }, 'notes[1].text takes a string that is not empty'],
      [{ ...note, text: undefined }, 'notes[1].text takes a string that is not empty'],
      [{ ...note, x: null }, takes('x')],
      [{ ...note, x: {} }, takes('x')],
      [{ ...note, y: anyOn.y ? {} : 'q' }, takes('y')],
      [{ ...note, y: null }, 'notes[1] takes one of y and y2'],
      [{ ...note, y2: 1 }, 'notes[1] takes one of y and y2'],
      [{ ...note, y: undefined, y2: 1 }, 'notes[1] takes y2 on a chart with a second y axis'],
      [{ ...note, ring: 1 }, 'notes[1].ring takes true or false'],
      [{ ...note, leader: 'yes' }, 'notes[1].leader takes true or false'],
      [{ ...note, at: 'middle' }, "notes[1].at takes 'top', 'right', 'bottom' or 'left'"],
      [{ ...note, color: 7 }, 'notes[1].color takes a CSS colour'],
      ['Here', 'notes[1] takes an object of x, y or y2, and text'],
    ] as const) {
      const own = { ...props, notes: [note, wrong] };
      const full = `${name}: ${message}`;
      expect(() => chart(host(), { ...FRAME, ...own }), message).toThrow(full);
      expect(() => chart.spec(own), message).toThrow(full);
      expect(() => c.update({ notes: own.notes, height: 200 }), message).toThrow(full);
      expect(said(el)).toEqual(['Here']);
    }
    for (const wrong of ['Here', note, false])
      expect(() => c.update({ notes: wrong })).toThrow(`${name}: notes takes a list of notes`);
    expect(c.chart).toBe(plotted);
    c.update({ notes: [{ ...note, ring: null, leader: null, at: null, color: null, y2: null }] });
    expect(said(el)).toEqual(['Here']);
    expect(c.chart).toBe(plotted);
  });

  test('without rows writes no note, also beside its empty text and a rule, and checks them', () => {
    const el = host();
    const fixed = { xAxis: { domain: [0, 4] }, yAxis: { domain: [0, 20] } };
    const c = chart(el, {
      ...FRAME,
      data: [],
      ...fixed,
      notes: [{ ...note, x: 2 }],
      rules: [{ y: 5 }],
      empty: 'None',
    });
    expect(said(el)).toEqual([]);
    expect(el.textContent).toContain('None');
    expect(() => c.update({ notes: [{ x: 2, y: 5 }] })).toThrow(`${name}: notes[0].text takes`);
    c.update({ ...props, xAxis: undefined, notes: [note] });
    expect(said(el)).toEqual(['Here']);
    c.update({ data: [] });
    expect(said(el)).toEqual([]);
  });

  test('its spec() draws the notes on plot(), which an update with another spec() keeps', () => {
    const el = host();
    const c = plot(el, chart.spec({ ...FRAME, ...props, notes: [note] }));
    expect(said(el)).toEqual(['Here']);
    c.update(chart.spec({ ...FRAME, ...props, notes: [{ ...note, text: 'There' }] }));
    expect(said(el)).toEqual(['Here']);
  });

  test.each([
    ['plot()', plot as (el: HTMLElement, options: Options) => object],
    ['mount()', mount as (el: HTMLElement, options: Options) => object],
  ])(
    'its spec() with no notes takes a notes() of the app beside it on %s, and one with notes takes none',
    (_, draws) => {
      const own = [{ x: at, y: up, text: 'Own' }];
      const beside = (given: object) => {
        const el = host();
        const s = chart.spec({ ...FRAME, ...props, ...given });
        draws(el, { ...s, use: [...s.use!, notesFeature(own)] });
        return said(el);
      };
      for (const given of [{}, { notes: undefined }, { notes: null }]) expect(beside(given)).toEqual(['Own']);
      for (const given of [{ notes: [] }, { notes: [note] }])
        expect(() => beside(given)).toThrow('notes: one per chart');
    },
  );
});

test.each([
  ['light', '#ffffff'],
  ['dark', '#101014'],
] as const)(
  'a legend entry pointed at colours the notes by the dimmed fills, in the theme %s',
  async (_, surface) => {
    const el = uiHost();
    const theme = { ...(surface === '#ffffff' ? light : dark), surface };
    const NAVY = '#1e3a8a';
    const [full, white] = [rgb(NAVY), rgb('#ffffff')];
    const props = { ...FRAME, theme, legend: true, stack: true, colors: { a: NAVY, b: '#7f1d1d' } };
    const inks = () => linesOf(el).map(e => [e.style.color, e.style.webkitTextStrokeColor]);
    const notes = [
      { x: 2, y: 5, text: 'On a' },
      { x: 2, y: 20, text: 'On b' },
    ];
    const c = area(el, { ...props, data: rows, x: 'x', y: ['a', 'b'], opacity: 1, notes });
    const before = inks();
    expect(before[0]).toEqual([white, full]);
    const [, second] = entriesOf(el);
    await userEvent.hover(second!);
    await expect.poll(() => inks()[0]![1]).not.toBe(full);
    expect(inks()[0]![0]).toBe(surface === '#ffffff' ? rgb(light.text) : white);
    expect(inks()[1]).toEqual(before[1]);
    await userEvent.unhover(second!);
    await expect.poll(inks).toEqual(before);
    c.update({ focused: ['b'] });
    expect(inks()[0]![1]).not.toBe(full);
    c.destroy();
  },
);

test('update({ focused }) of mount() colours its notes by the dimmed fills', () => {
  const el = host();
  const block = (x1: number, color: string, label: string) =>
    bars({ x1: [x1], x2: [x1 + 5], y: [10], color, label });
  const c = mount(el, {
    ...FRAME,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 10], label: '' },
    marks: [block(0, '#1e3a8a', 'a'), block(5, '#7f1d1d', 'b')],
    notes: [{ x: 2.5, y: 5, text: 'On a' }],
  });
  const ink = () => linesOf(el)[0]!.style.color;
  expect(ink()).toBe(rgb('#ffffff'));
  c.update({ focused: 'b' });
  expect(ink()).toBe(rgb(light.text));
  c.update({ focused: null });
  expect(ink()).toBe(rgb('#ffffff'));
});

const dated = [1, 2, 3, 4, 5].map(d => ({ d: `2024-01-0${d}`, v: d + 10, w: d }));

test.each([
  ['a date text', line, { data: dated, x: 'd', y: 'v' }, '2024-01-03'],
  ['a Date', line, { data: dated, x: 'd', y: 'v' }, new Date(day)],
  ['a time in ms', area, { data: dated, x: 'd', y: 'v' }, day],
  [
    'a date text in the local zone',
    line,
    { data: dated, x: 'd', y: 'v', xAxis: { utc: false } },
    '2024-01-03',
  ],
  [
    'a date text in a zone',
    scatter,
    { data: dated, x: 'd', y: 'v', xAxis: { timeZone: 'Asia/Tokyo' } },
    '2024-01-03',
  ],
  [
    'a wall time in a zone',
    line,
    { data: dated, x: 'd', y: 'v', xAxis: { timeZone: 'Asia/Tokyo' } },
    '2024-01-03T12:30',
  ],
  ['a date of bars', bar, { data: dated, x: 'd', y: 'v' }, '2024-01-03'],
  ['a Date of bars', bar, { data: dated, x: 'd', y: 'v' }, new Date(day)],
  ['a category', line, { data: named, x: 'c', y: 'a' }, 'r'],
  ['a category of a combo', combo, { data: named, x: 'c', lines: 'a', bars: 'b' }, 'r'],
  ['a date of a combo', combo, { data: dated, x: 'd', lines: 'v', bars: 'w' }, '2024-01-03'],
  ['a number between rows', line, { data: rows, x: 'x', y: 'a' }, 2.25],
] as const)('%s stands where a rule at it does', (_, chart, props, x) => {
  const el = host();
  const c = chart(el, { ...FRAME, ...props, yAxis: { domain: [0, 20] }, notes: [{ x, y: 8, text: 'a' }] });
  const at = ruled(chart, props, { x }).x;
  expect(Number.isFinite(at)).toBe(true);
  expect(off(el, internalsOf(c), at, 8)).toEqual([0, 0]);
});

test.each([
  ['a category that is not there', bar, { data: named, x: 'c', y: 'a' }, { x: 'nope', y: 5 }],
  ['a date that has no bar', bar, { data: dated, x: 'd', y: 'v' }, { x: '2024-02-01', y: 5 }],
  ['a text on dates', line, { data: dated, x: 'd', y: 'v' }, { x: 'nope', y: 12 }],
  ['an invalid Date', line, { data: dated, x: 'd', y: 'v' }, { x: new Date(Number.NaN), y: 12 }],
  ['NaN', line, { data: rows, x: 'x', y: 'a' }, { x: 2, y: Number.NaN }],
  ['Infinity', line, { data: rows, x: 'x', y: 'a' }, { x: Infinity, y: 12 }],
  ['0 on a log axis', line, { data: rows, x: 'x', y: 'a', yAxis: { scale: 'log' } }, { x: 2, y: 0 }],
  [
    'a value below 0 on a log axis',
    line,
    { data: rows, x: 'x', y: 'a', yAxis: { scale: 'log' } },
    { x: 2, y: -5 },
  ],
  ['a point past the axis', line, { data: rows, x: 'x', y: 'a' }, { x: 40, y: 12 }],
  [
    'a category that lying bars do not have',
    bar,
    { data: named, x: 'c', y: 'a', horizontal: true },
    { x: 5, y: 'nope' },
  ],
  ['a category that a text y does not have', scatter, { data: named, x: 'a', y: 'c' }, { x: 12, y: 'nope' }],
] as const)('%s draws nothing, widens no axis and keeps the other notes', (_, chart, props, point) => {
  const [el, plain] = [host(), host()];
  const lying = 'horizontal' in props || ('y' in props && (props.y as string) === 'c');
  const c = chart(el, { ...FRAME, ...props, notes: [{ ...point, text: 'gone', ring: true }] });
  expect(said(el)).toEqual([]);
  expect(ringsOf(el)).toEqual([]);
  expect(internalsOf(c).view()).toEqual(internalsOf(chart(plain, { ...FRAME, ...props })).view());
  const good = lying
    ? { x: 'horizontal' in props ? 5 : 12, y: 'r' }
    : {
        x:
          chart === bar
            ? 'c' in props.data[0]!
              ? 'r'
              : '2024-01-03'
            : 'x' in props.data[0]!
              ? 2
              : '2024-01-03',
        y: 12.5,
      };
  c.update({
    notes: [
      { ...point, text: 'gone' },
      { ...good, text: 'kept' },
    ],
  });
  expect(said(el)).toEqual(['kept']);
});

test.each([
  ['a value past the bins', histogram, { data: [1, 2, 2, 5] }, { x: 40, y: 1 }, { x: 3, y: 1 }],
  ['a count past the bins', histogram, { data: [1, 2, 2, 5] }, { x: 2, y: 40 }, { x: 3, y: 1 }],
  [
    'a group that is not there',
    box,
    { data: grouped, x: 'c', y: 'a' },
    { x: 'nope', y: 14 },
    { x: 'r', y: 14 },
  ],
  [
    'a day past the last candle',
    candlestick,
    { data: candles, x: 'date' },
    { x: '2024-02-01', y: 15 },
    { x: '2024-01-03', y: 15 },
  ],
  [
    'a text that no candle has',
    candlestick,
    { data: candles, x: 'c' },
    { x: 'nope', y: 15 },
    { x: 'r', y: 15 },
  ],
  ['a column that is not there', heat, { data: cells }, { x: 'nope', y: 'two' }, { x: 'r', y: 'two' }],
  ['a row that is not there', heat, { data: cells }, { x: 'r', y: 'nope' }, { x: 'r', y: 'two' }],
  ['a place past the rows', heat, { data: cells }, { x: 'r', y: 3 }, { x: 'r', y: 'two' }],
] as const)('%s draws no text and no ring, and moves no axis', (_, chart, props, lost, kept) => {
  const [el, plain] = [host(), host()];
  const gone = { ...lost, text: 'gone', ring: true };
  const c = chart(el, { ...FRAME, ...props, notes: [gone] });
  expect(said(el)).toEqual([]);
  expect(ringsOf(el)).toEqual([]);
  expect(internalsOf(c).view()).toEqual(internalsOf(chart(plain, { ...FRAME, ...props })).view());
  c.update({ notes: [gone, { ...kept, text: 'kept' }] });
  expect(said(el)).toEqual(['kept']);
});

const inkOf = (el: ParentNode) => {
  const { color, webkitTextStrokeColor: outline } = linesOf(el)[0]!.style;
  return [color, outline];
};
const WHITE = 'rgb(255, 255, 255)';
const INKY = 'rgb(17, 17, 17)';
test('free text on the fill of a bin, a box and a candle is written for that fill', () => {
  const colors = ['#111111'];
  for (const [chart, props, point] of [
    [histogram, { data: [0, 1, 5, 5, 5, 5, 9, 10], colors }, { x: 5, y: 1 }],
    [histogram, { data: [0, 1, 5, 5, 5, 5, 9, 10], colors, cumulative: 'share' }, { x: 9.5, y: 0.5 }],
    [
      box,
      { data: [1, 5, 9, 13, 17], fill: { from: '#111111', to: '#111111' }, yAxis: { domain: [0, 18] } },
      { x: 0, y: 7 },
    ],
    [candlestick, { data: candles.slice(0, 2), x: 'c', up: '#111111' }, { x: 'p', y: 15 }],
  ] as const) {
    const el = host();
    chart(el, { ...FRAME, ...props, notes: [{ ...point, text: 'a' }] });
    expect(inkOf(el)).toEqual([WHITE, INKY]);
  }
});

test('text on a heatmap cell is written for the colour the cell has after new data and a new scale', () => {
  const el = host();
  const color = (...stops: [string, string]) => sequential({ stops, domain: [0, 1] });
  const data = (v: number) => cells.map(r => ({ ...r, v: r.c === 'r' && r.d === 'two' ? v : 0.5 }));
  const notes = [{ x: 'r', y: 'two', text: 'a' }];
  const c = heat(el, { ...FRAME, data: data(1), color: color('#ffffff', '#111111'), notes });
  expect(inkOf(el)).toEqual([WHITE, INKY]);
  c.update({ data: data(0) });
  expect(inkOf(el)[1]).toBe(WHITE);
  expect(inkOf(el)[0]).not.toBe(WHITE);
  c.update({ color: color('#111111', '#ffffff') });
  expect(inkOf(el)).toEqual([WHITE, INKY]);
  c.update({ data: data(1) });
  expect(inkOf(el)[1]).toBe(WHITE);
});

const SIDES = [
  ['text', ['p', 'q', 'r'], ['r', 2]],
  ['dates', ['2024-01-01', '2024-01-02', '2024-01-03'], ['2024-01-03', new Date(day), day]],
  ['numbers', [2021, 2022, 2030], [2030]],
] as const;
test.each(SIDES.flatMap(x => SIDES.map(y => [x[0], y[0], x, y] as const)))(
  'a heatmap reads %s along x and %s along y',
  (_, kind, [, xs, x], [, ys, y]) => {
    const data = xs.flatMap((a, i) => ys.map((b, j) => ({ a, b, v: i + j })));
    const props = { data, x: 'a', y: 'b', value: 'v' };
    const el = host();
    const c = heat(el, { ...FRAME, ...props });
    for (const given of x.flatMap(a => y.map(b => ({ x: a, y: b })))) {
      c.update({ notes: [{ ...given, text: 'a' }] });
      expect(off(el, internalsOf(c), 2, 2)).toEqual([0, 0]);
      // The first row of text is at the top, that of dates and numbers at the bottom.
      expect(middleOf(linesOf(el)[0]!)[1] > 150).toBe(kind === 'text');
    }
    for (const lost of ['nope', new Date(day + DAY), 2025, Number.NaN]) {
      c.update({
        notes: [
          { x: lost, y: y[0], text: 'gone', ring: true },
          { x: x[0], y: lost, text: 'gone' },
        ],
      });
      expect(said(el)).toEqual([]);
      expect(ringsOf(el)).toEqual([]);
    }
  },
);

test('a note on a heatmap whose rows are turned over goes with its row', () => {
  const el = host();
  const c = heat(el, { ...FRAME, data: cells, notes: [{ x: 'p', y: 'one', text: 'a' }] });
  expect(middleOf(linesOf(el)[0]!)[1]).toBeCloseTo(50, 0);
  c.update({ yAxis: { reverse: true } });
  expect(middleOf(linesOf(el)[0]!)[1]).toBeCloseTo(250, 0);
});

test.each([
  ['a text', ['b', 'a'], 'a', 1],
  ['a date', ['2024-01-03', '2024-01-01'], '2024-01-01', 1],
  ['a Date', ['2024-01-03', '2024-01-01'], new Date(day), 0],
  ['a number', [2030, 2020], 2020, 1],
  ['the one box by its place', [null], 0, 0],
] as const)('a box plot takes %s as x, in the order of its groups', (_, groups, x, at) => {
  const el = host();
  const data = groups.flatMap(g => [1, 5, 9].map(v => ({ g, v })));
  const c = box(el, {
    ...FRAME,
    data,
    x: groups[0] === null ? null : 'g',
    y: 'v',
    notes: [{ x, y: 5, text: 'a' }],
  });
  expect(off(el, internalsOf(c), at, 5)).toEqual([0, 0]);
});

test.each([
  ['a date text', { x: 'date' }, '2024-01-03', day],
  ['a Date', { x: 'date' }, new Date(day), day],
  ['a time in ms', { x: 'date' }, day, day],
  ['a time between two candles', { x: 'date' }, '2024-01-03T12:00', day + DAY / 2],
  ['a date text in a zone', { x: 'date', xAxis: { timeZone: 'Asia/Tokyo' } }, '2024-01-03', day - 9 * 36e5],
  [
    'a date text in the local zone',
    { x: 'date', xAxis: { utc: false } },
    '2024-01-03',
    +new Date(2024, 0, 3),
  ],
  ['a text', { x: 'c' }, 'r', 2],
  ['a number', { x: 'open', open: 'open' }, 12, 12],
] as const)('a candle is found by %s', (_, props, x, at) => {
  const el = host();
  const c = candlestick(el, { ...FRAME, data: candles, ...props, notes: [{ x, y: 15, text: 'a' }] });
  expect(off(el, internalsOf(c), at, 15)).toEqual([0, 0]);
});

test('of candles with one text the first is found, and one with none is not', () => {
  const el = host();
  const data = candles.map((r, i) => ({ ...r, c: ['', 'q', 'r', 'r', 't'][i] }));
  const c = candlestick(el, { ...FRAME, data, x: 'c', notes: [{ x: 'r', y: 15, text: 'a' }] });
  expect(off(el, internalsOf(c), 2, 15)).toEqual([0, 0]);
  c.update({ notes: [{ x: '', y: 15, text: 'a' }] });
  expect(said(el)).toEqual([]);
});

test('lying bars take a number as x and a category or a date as y', () => {
  for (const [data, x, y, at] of [
    [named, 'c', 'r', 2],
    [dated, 'd', '2024-01-03', 2],
    [dated, 'd', new Date(day), 2],
  ] as const) {
    const el = host();
    const own = { data, x, y: data === named ? 'a' : 'v', horizontal: true };
    const c = bar(el, { ...FRAME, ...own, notes: [{ x: 6, y, text: 'a' }] });
    expect(off(el, internalsOf(c), 6, at)).toEqual([0, 0]);
    c.update({ yAxis: { reverse: true } });
    expect(off(el, internalsOf(c), 6, at)).toEqual([0, 0]);
  }
  const own = { data: named, x: 'c', y: 'a', horizontal: true };
  for (const x of ['r', new Date(day), null])
    expect(() => bar.spec({ ...own, notes: [{ x, y: 'r', text: 'a' }] })).toThrow(
      /^barChart: notes\[0\]\.x takes a number$/,
    );
  expect(() => bar.spec({ ...own, notes: [{ x: 1, y: {}, text: 'a' }] })).toThrow(
    'barChart: notes[0].y takes a number, a string or a Date',
  );
  expect(() => bar.spec({ ...own, notes: [{ x: 1, y2: 1, text: 'a' }] })).toThrow(
    'barChart: notes[0] takes y2 on a chart with a second y axis',
  );
});

test('a scatter with text on y takes a category there, before its first rows too', () => {
  const el = host();
  const c = scatter(el, { ...FRAME, data: [], x: 'a', y: 'c', notes: [{ x: 12, y: 'r', text: 'a' }] });
  expect(said(el)).toEqual([]);
  c.update({ data: named });
  expect(off(el, internalsOf(c), 12, 2)).toEqual([0, 0]);
  c.update({ yAxis: { reverse: true } });
  expect(off(el, internalsOf(c), 12, 2)).toEqual([0, 0]);
  expect(() => scatter.spec({ data: rows, x: 'x', y: 'a', notes: [{ x: 2, y: 'r', text: 'a' }] })).toThrow(
    'scatterChart: notes[0].y takes a number',
  );
});

test('a note keeps clear of the text of a rule off the axis', () => {
  const at = (rules?: object[]) => {
    const el = host();
    lineChart(el, {
      ...FRAME,
      data: rows,
      x: 'x',
      y: 'a',
      rules,
      notes: [{ x: 3.6, y: 13.8, text: 'Near' }],
    } as never);
    return said(el);
  };
  expect(at()).toEqual(['Near']);
  expect(at([{ y: 900, text: 'A limit far off' }])).toEqual([]);
});

test('y2 is read on the second axis, on a log scale as its rules, and needs the axis', () => {
  for (const [chart, props] of [
    [line, { data: rows, x: 'x', y: 'a', y2: 'b' }],
    [area, { data: rows, x: 'x', y: 'a', y2: 'b' }],
    [combo, { data: rows, x: 'x', bars: 'a', y2Lines: 'b' }],
  ] as const) {
    const el = host();
    const notes = [{ x: 2, y2: 18, text: 'a' }];
    const c = chart(el, { ...FRAME, ...props, notes });
    expect(off(el, internalsOf(c), 2, 18, 'y2')).toEqual([0, 0]);
    if (chart !== area) {
      c.update({ y2Axis: { scale: 'log' } });
      expect(off(el, internalsOf(c), 2, Math.log10(18), 'y2')).toEqual([0, 0]);
    }
    expect(() => c.update({ y2: undefined, y2Lines: undefined })).toThrow(
      'notes[0] takes y2 on a chart with a second y axis',
    );
  }
  const el = host();
  const log = { data: rows, x: 'x', y: 'a', yAxis: { scale: 'log' } };
  const c = line(el, { ...FRAME, ...log, notes: [{ x: 2, y: 12, text: 'a' }] });
  expect(off(el, internalsOf(c), 2, ruled(line, log, { y: 12 }).y)).toEqual([0, 0]);
});

test('notes stand on a stack, over a compare and beside the names at the ends', () => {
  const own = { x: 2, y: 12, text: 'Coal' };
  const stacked = host();
  area(stacked, {
    ...FRAME,
    data: rows,
    x: 'x',
    y: ['a', 'b'],
    stack: true,
    colors: ['#111111', '#222222'],
    notes: [own],
  });
  expect(said(stacked)).toEqual(['Coal']);
  expect(linesOf(stacked)[0]!.style.color).toBe('rgb(255, 255, 255)');
  const compared = host();
  const data = Array.from({ length: 10 }, (_, i) => ({ d: new Date(day + i * DAY), v: i + 1 }));
  const c = line(compared, {
    ...FRAME,
    data,
    x: 'd',
    y: 'v',
    compare: { days: 5 },
    notes: [{ ...own, x: data[7]!.d, y: 5 }],
  });
  expect(off(compared, internalsOf(c), +data[7]!.d, 5)).toEqual([0, 0]);
  const ends = uiHost();
  const names = { data: rows, x: 'x', y: ['a', 'b'], text: true, width: 400, height: 300, animate: false };
  const n = line(ends, {
    ...names,
    notes: [
      { ...own, y: 15 },
      { x: 4, y: 14, text: 'End', ring: true },
    ],
  });
  expect(said(ends)).toEqual(['Coal', 'End']);
  expect(ends.textContent).toContain('a 14');
  const { width } = internalsOf(n).size();
  const [end] = linesOf(ends).slice(1);
  expect(parseFloat(end!.style.left) + parseFloat(end!.style.width)).toBeLessThanOrEqual(
    width - internalsOf(n).margin().right + 0.5,
  );
});

/** The point is so high that its text has no room above it: the text stands on the right. */
const HIGH = { x: 2, y: 19.5, text: 'High', ring: true };
/** Which side of its ring the first text stands on. */
const sideOf = (el: ParentNode) => {
  const [tx, ty] = middleOf(linesOf(el)[0]!);
  const [ring] = ringsOf(el);
  const [rx, ry] = [parseFloat(ring!.style.left) + 6, parseFloat(ring!.style.top) + 6];
  return Math.abs(tx - rx) > 1 ? (tx > rx ? 'right' : 'left') : ty < ry ? 'top' : 'bottom';
};
test('a note keeps its side while the data goes on and the same list comes again as a new one', async () => {
  const el = host();
  const upTo = (n: number) =>
    Array.from({ length: n }, (_, x) => ({ x, v: x === 0 ? 0 : 20 + (n - 5) * 10 }));
  const props = (n: number) => ({ data: upTo(n), notes: [{ ...HIGH }] });
  const c = line(el, { ...FRAME, x: 'x', y: 'v', yAxis: { domain: 'data' }, ...props(5) });
  expect(sideOf(el)).toBe('right');
  await nextFrame();
  const top = middleOf(linesOf(el)[0]!)[1];
  for (const n of [6, 7]) {
    c.update(props(n));
    expect(sideOf(el)).toBe('right');
    await nextFrame();
  }
  expect(middleOf(linesOf(el)[0]!)[1]).toBeGreaterThan(top + 20);
  const anew = host();
  line(anew, { ...FRAME, x: 'x', y: 'v', yAxis: { domain: 'data' }, ...props(7) });
  expect(sideOf(anew)).toBe('top');
});

test('a note on a category that the data moves, and one beside a note that is edited, keep their sides', async () => {
  const el = host();
  const names = 'abcdefgh'.split('');
  const window = (from: number) => names.slice(from, from + 5).map(c => ({ c, v: 15 }));
  const high = (text = 'Low') => [
    { ...HIGH, x: 'e' },
    { x: 'd', y: 5, text },
  ];
  const c = bar(el, { ...FRAME, data: window(1), x: 'c', y: 'v', yAxis: { domain: [0, 20] }, notes: high() });
  expect(sideOf(el)).toBe('right');
  await nextFrame();
  c.update({ data: window(2), yAxis: { domain: [0, 40] }, notes: high() });
  expect(off(el, internalsOf(c), 2, 0)[0]).not.toBe(0);
  expect(parseFloat(ringsOf(el)[0]!.style.left) + 6).toBeCloseTo(internalsOf(c).xPx(2), 1);
  expect(sideOf(el)).toBe('right');
  await nextFrame();
  c.update({ notes: high('Lower') });
  expect(said(el)).toEqual(['High', 'Lower']);
  expect(sideOf(el)).toBe('right');
  await nextFrame();
  c.update({ notes: [{ ...HIGH, x: 'e', color: 'red' }] });
  expect(sideOf(el)).toBe('top');
});

test('an update of the data with an equal list writes nothing of the notes again', () => {
  const el = host();
  const notes = () => [{ x: 2, y: 12, text: 'Here', ring: true }];
  const c = line(el, { ...FRAME, data: rows, x: 'x', y: 'a', notes: notes() });
  const [was] = linesOf(el);
  c.update({ notes: notes() });
  c.update({ data: rows.map(r => ({ ...r })), notes: notes() });
  expect(linesOf(el)[0]).toBe(was);
});

test('a ring whose text has no room keeps its button and the focus over an update of the data', async () => {
  const el = host();
  const word = 'Donaudampfschifffahrtsgesellschaft'.repeat(3);
  const props = () => ({ data: rows.map(r => ({ ...r })), notes: [{ x: 2, y: 12, text: word, ring: true }] });
  const c = line(el, { ...FRAME, x: 'x', y: 'a', ...props() });
  const button = el.querySelector<HTMLElement>(`[aria-label="${word}"]`)!;
  await userEvent.click(button);
  button.focus();
  c.update(props());
  await nextFrame();
  expect(document.activeElement).toBe(button);
});

test.each([
  ['a Date', ['a', 'b', 'c'], new Date(0).toISOString(), new Date(0)],
  ['a number', ['a', 'b', 'c'], '0', 0],
  ['a category', ['0', 'b', 'c'], Number.NaN, '0'],
])('a ring at %s keeps its button once a note its axis does not have goes', async (_, of, lost, y) => {
  const el = host();
  const word = 'Donaudampfschifffahrtsgesellschaft'.repeat(3);
  const [gone, stays] = [lost, y].map(at => ({ x: 2, y: at, text: word, ring: true }));
  const data = of.map((v, i) => ({ x: i + 1, v }));
  const c = scatter(el, { ...FRAME, data, x: 'x', y: 'v', notes: [gone, stays] });
  const button = el.querySelector<HTMLElement>(`[aria-label="${word}"]`)!;
  button.focus();
  expect(document.activeElement).toBe(button);
  c.update({ notes: [stays] });
  await nextFrame();
  expect(document.activeElement).toBe(button);
});

test('two notes have one key only where they were given alike', () => {
  const axis = { at: Number, any: () => true };
  const keys = (xs: unknown[]) =>
    notesOn(
      'lineChart',
      xs.map(x => ({ x, y: 1, text: 'a' })),
      { x: axis, y: axis },
      true,
      (_key, _deps, make) => make(),
    ).list.map(n => n.key);
  const day = new Date(0);
  const xs = [
    day,
    day.toISOString(),
    0,
    '0',
    new Date(1),
    new Date(NaN),
    NaN,
    'NaN',
    Infinity,
    -Infinity,
    'null',
    '',
  ];
  expect(new Set(keys(xs)).size).toBe(xs.length);
  expect(keys([new Date(0), 0])).toEqual(keys([day, -0]));
});

test('an update whose drawing throws goes back to the notes before it', () => {
  const el = host();
  const c = line(el, { ...FRAME, data: rows, x: 'x', y: 'a', notes: [{ x: 2, y: 12, text: 'Before' }] });
  const format = () => {
    throw new Error('no format');
  };
  for (const more of [{}, { table: true }]) {
    expect(() => c.update({ notes: [{ x: 1, y: 12, text: 'After' }], yAxis: { format }, ...more })).toThrow(
      'no format',
    );
    expect(said(el)).toEqual(['Before']);
  }
  c.update({ notes: [{ x: 1, y: 12, text: 'After' }] });
  expect(said(el)).toEqual(['After']);
});

test('notes stay as a hidden series, a change of the features and a new theme come', () => {
  const el = uiHost();
  const notes = [{ x: 2, y: 18, text: 'Here' }];
  const c = line(el, { data: rows, x: 'x', y: ['a', 'b'], width: 400, height: 300, animate: false, notes });
  entriesOf(el)[0]!.click();
  expect(internalsOf(c).hidden()).toEqual(['a']);
  expect(said(el)).toEqual(['Here']);
  c.update({ table: true });
  expect(internalsOf(c).hidden()).toEqual(['a']);
  expect(said(el)).toEqual(['Here']);
  c.update({ theme: 'dark' });
  expect(said(el)).toEqual(['Here']);
  c.destroy();
  expect(said(el)).toEqual([]);
});

test('<swift-plot> writes the notes of a JSON spec, and tells of a wrong one', () => {
  define({ line: lineChart });
  const el = host().appendChild(document.createElement('swift-plot'));
  el.style.cssText = 'display:block;width:400px;height:300px';
  const failed = vi.fn();
  el.addEventListener('swift-plot-error', failed);
  onTestFinished(() => el.remove());
  const show = (note: object) => {
    const spec = { chart: 'line', props: { data: dated, x: 'd', y: 'v', animate: false, notes: [note] } };
    el.spec = JSON.parse(JSON.stringify(spec)) as never;
  };
  show({ x: '2024-01-03', y: 12, text: 'Here', ring: null });
  expect(said(el.shadowRoot!)).toEqual(['Here']);
  show({ x: '2024-01-03', y: 12, text: 'Here', at: 'middle' });
  expect(failed.mock.calls.map(([e]) => (e as ErrorEvent).message)).toEqual([
    "lineChart: notes[0].at takes 'top', 'right', 'bottom' or 'left'",
  ]);
  expect(said(el.shadowRoot!)).toEqual(['Here']);
});

test('<swift-plot> keeps the notes over a change of kind, from a line chart to a heatmap and back', () => {
  define({ line: lineChart, heatmap: heatmapChart });
  const el = host().appendChild(document.createElement('swift-plot'));
  el.style.cssText = 'display:block;width:400px;height:300px';
  const failed = vi.fn();
  el.addEventListener('swift-plot-error', failed);
  onTestFinished(() => el.remove());
  const data = named.map(({ c, a }) => ({ c, n: a, v: a }));
  const show = (chart: string, own: object) => {
    const notes = [{ x: 'r', y: 12, text: 'Here', ring: true }];
    el.spec = { chart, props: { data, x: 'c', animate: false, legend: false, ...own, notes } } as never;
  };
  const place = () => {
    const [ring] = ringsOf(el.shadowRoot!);
    return parseFloat(ring!.style.top) + 6;
  };
  show('line', { y: 'v', yAxis: { domain: [0, 100] } });
  const low = place();
  for (const kind of ['heatmap', 'line']) {
    show(kind, kind === 'line' ? { y: 'v', yAxis: { domain: [0, 100] } } : { y: 'n', value: 'v' });
    expect(said(el.shadowRoot!)).toEqual(['Here']);
    expect(ringsOf(el.shadowRoot!)).toHaveLength(1);
    // Row 12 is the middle one of the five, and 12 is near the foot of a y axis up to 100.
    if (kind === 'line') expect(place()).toBe(low);
    else expect(place()).toBeLessThan(low - 50);
  }
  expect(failed).not.toHaveBeenCalled();
});

/** The options of a mount() over 0 to 4 across and 0 to 20 up. */
const plotted = (own: object = {}): PlotOptions => ({
  width: 400,
  height: 300,
  margin: ZERO,
  animate: false,
  x: { domain: [0, 4], label: '' },
  y: { domain: [0, 20], label: '' },
  marks: [lines({ key: 'a', x: [0, 4], y: [1, 1], color: '#2563eb', label: 'a' })],
  ...own,
});
const mounted = (own: object = {}) => {
  const el = uiHost();
  const c = mount(el, plotted(own));
  return { el, c, on: () => internalsOf(c), update: (props: object) => c.update(props) };
};
const at = (text: string, more: object = {}) => ({ x: 2, y: 12, text, ...more });
/** A word wider than the plot, whose note has room on no side of its ring. */
const WIDE = 'Donaudampfschifffahrtsgesellschaft'.repeat(3);
const buttonsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('button[aria-label]')];
const opened = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('div[aria-hidden=true]')].find(
    e => e.style.zIndex === '100' && e.style.display !== 'none',
  )?.textContent;

test.each([
  ['with none in use', () => ({})],
  ['with an empty notes() in use', () => ({ use: [zoom(), notesFeature()] })],
  [
    'with a notes() in use that kinds.ts does not know',
    () => {
      const own = notesFeature();
      return { use: [zoom(), (chart: Internals) => own(chart)] };
    },
  ],
  ['with no defaults', () => ({ defaults: false })],
])('mount() %s adds, changes, refuses and removes notes on the same chart', async (_, own) => {
  const { el, c, on, update } = mounted({ use: [zoom()], ...own() });
  const { chart } = c;
  await zoomIn(el);
  const window = JSON.stringify(on().view());
  update({ notes: [at('Here')] });
  expect(said(el)).toEqual(['Here']);
  expect(off(el, on(), 2, 12)).toEqual([0, 0]);
  update({ notes: [at('There', { ring: true, leader: null })] });
  expect(said(el)).toEqual(['There']);
  for (const [wrong, message] of [
    ['Here', 'notes takes a list of notes'],
    [false, 'notes takes a list of notes'],
    [[at('')], 'notes[0].text takes a string that is not empty'],
    [[at('Here'), at('Here', { x: '2' })], 'notes[1].x takes a number'],
    [[at('Here', { y: new Date(0) })], 'notes[0].y takes a number'],
    [[at('Here', { y2: 1 })], 'notes[0] takes one of y and y2'],
    [[at('Here', { dx: 1 })], 'notes[0].dx is not an option'],
  ] as const) {
    expect(() => mount(host(), plotted({ notes: wrong }))).toThrow(`mount: ${message}`);
    expect(() => update({ notes: wrong, height: 200 })).toThrow(`mount: ${message}`);
    expect(said(el)).toEqual(['There']);
    expect(ringsOf(el)).toHaveLength(1);
  }
  for (const none of [[], [at('Here')], null, [at('Here')], undefined]) {
    update({ notes: none });
    expect(said(el)).toEqual(none?.length ? ['Here'] : []);
    expect(ringsOf(el)).toHaveLength(0);
  }
  expect(c.chart).toBe(chart);
  expect(JSON.stringify(on().view())).toBe(window);
  c.destroy();
  expect(el.childElementCount).toBe(0);
});

test('the notes of mount() stand in place of those of a notes() in use, which come back with what it was set to meanwhile', () => {
  const n = notesFeature([at('Own')]);
  const { el, c, update } = mounted({ use: [n], notes: [at('Prop')] });
  const { chart } = c;
  expect(said(el)).toEqual(['Prop']);
  n.set([at('Later')]);
  expect(said(el)).toEqual(['Prop']);
  update({ notes: [] });
  expect(said(el)).toEqual([]);
  update({ notes: undefined });
  expect(said(el)).toEqual(['Later']);
  n.set([at('Last')]);
  expect(said(el)).toEqual(['Last']);
  update({ notes: [at('Prop')] });
  expect(said(el)).toEqual(['Prop']);
  // A new set of features makes the plot anew, with the list over the one in use.
  update({ tooltip: false });
  expect(c.chart).not.toBe(chart);
  expect(said(el)).toEqual(['Prop']);
  update({ notes: null });
  expect(said(el)).toEqual(['Last']);
});

test('the notes prop of one of two charts with one notes() is written on that chart alone', () => {
  const n = notesFeature([at('Own', { ring: true })]);
  const [a, b] = [mounted({ use: [n] }), mounted({ use: [n] })];
  const both = () => [said(a.el), said(b.el)];
  expect(both()).toEqual([['Own'], ['Own']]);
  a.update({ notes: [at('Prop')] });
  expect(both()).toEqual([['Prop'], ['Own']]);
  expect([a, b].map(({ el }) => ringsOf(el).length)).toEqual([0, 1]);
  n.set([at('Later')]);
  expect(both()).toEqual([['Prop'], ['Later']]);
  b.update({ height: 200 });
  a.update({ notes: undefined });
  expect(both()).toEqual([['Later'], ['Later']]);
  b.update({ notes: [at('Prop')] });
  a.c.destroy();
  n.set([at('Last')]);
  expect(said(b.el)).toEqual(['Prop']);
  b.update({ notes: undefined });
  expect(said(b.el)).toEqual(['Last']);
});

test('notes over those of a spec() given alike leave the ones of its other charts at their own points', () => {
  const data = rows.map(({ x, a }) => ({ d: `2024-01-0${x + 1}`, a }));
  const spec = line.spec({
    ...FRAME,
    data,
    x: 'd',
    y: 'a',
    yAxis: { domain: [0, 20] },
    notes: [{ x: day, y: 12, text: 'Day' }],
  });
  const [ea, eb] = [host(), host()];
  const [a, b] = [ea, eb].map(el => mount(el, spec as PlotOptions));
  expect([said(ea), said(eb)]).toEqual([['Day'], ['Day']]);
  const later = day + DAY / 2;
  a!.update({ notes: [{ x: later, y: 12, text: 'Day' }] });
  expect(off(ea, internalsOf(a!), later, 12)).toEqual([0, 0]);
  b!.update({ height: 200 });
  expect(off(eb, internalsOf(b!), day, 12)).toEqual([0, 0]);
  a!.update({ notes: undefined });
  expect(off(ea, internalsOf(a!), day, 12)).toEqual([0, 0]);

  // The same words on both: the time of a day, which is the third slot of the bars and far outside the window of the prop.
  const note = { x: day, y: 5, text: 'Slot' };
  const banded = bar.spec({ ...FRAME, data, x: 'd', y: 'a', notes: [note] });
  const [ec, ed] = [host(), host()];
  const [c, d] = [ec, ed].map(el => mount(el, banded as PlotOptions));
  c!.update({ notes: [note] });
  d!.update({ height: 200 });
  expect(said(ec)).toEqual([]);
  expect(off(ed, internalsOf(d!), 2, 5)).toEqual([0, 0]);
  c!.update({ notes: undefined });
  expect(off(ec, internalsOf(c!), 2, 5)).toEqual([0, 0]);
});

test('a note of a spec() whose button waits as the prop is given alike stays at its point on both charts', async () => {
  const data = rows.map(({ x, a }) => ({ d: `2024-01-0${x + 1}`, a }));
  const note = { x: day, y: 5, text: WIDE, ring: true };
  const spec = bar.spec({ ...FRAME, data, x: 'd', y: 'a', notes: [note] });
  const els = [uiHost(), uiHost()];
  const [a, b] = els.map(el => mount(el, spec as PlotOptions));
  const [[first], [second]] = els.map(buttonsOf) as [HTMLElement[], HTMLElement[]];
  const place = second!.style.cssText;
  first!.focus();
  a!.update({ notes: [] });
  a!.update({ notes: [note] });
  expect(ringsOf(els[0]!)).toHaveLength(0);
  b!.update({ height: 200 });
  b!.update({ height: 300 });
  expect(buttonsOf(els[1]!)[0]).toBe(second);
  expect(second!.style.cssText).toBe(place);
  a!.update({ notes: undefined });
  await nextFrame();
  expect(buttonsOf(els[0]!)[0]).toBe(first);
  expect(first!.style.cssText).toBe(place);
  expect(document.activeElement).toBe(first);
});

test.each([
  ['alone', () => ({})],
  ['over a notes() in use', () => ({ use: [notesFeature([at('Own')])] })],
])(
  'a list of mount() made anew, %s, keeps the side of a note, beside one that is edited too',
  async (_, own) => {
    const { el, update } = mounted(own());
    const props = (up: number, text = 'Low') => ({
      y: { domain: [0, up], label: '' },
      notes: [{ ...HIGH }, { x: 1, y: 5, text }],
    });
    update(props(20));
    expect(sideOf(el)).toBe('right');
    await nextFrame();
    for (const up of [40, 60]) {
      update(props(up));
      expect(sideOf(el)).toBe('right');
      await nextFrame();
    }
    const [was] = linesOf(el);
    update({ notes: props(60).notes });
    expect(linesOf(el)[0]).toBe(was);
    update(props(60, 'Lower'));
    expect(said(el)).toEqual(['High', 'Lower']);
    expect(sideOf(el)).toBe('right');
  },
);

test.each([
  ['alone', () => ({})],
  ['over a notes() in use', () => ({ use: [notesFeature([at('Own')])] })],
])('a list of mount() made anew, %s, keeps the open box, the button and its focus', async (_, own) => {
  const { el, update } = mounted(own());
  const list = (more: object[] = []) => ({ notes: [at(WIDE, { ring: true }), ...more] });
  update(list());
  const [button] = buttonsOf(el);
  button!.focus();
  expect(opened(el)).toBe(WIDE);
  update(list());
  await nextFrame();
  expect(opened(el)).toBe(WIDE);
  expect(() => update({ notes: [at('')] })).toThrow('mount: notes[0].text');
  expect(() => update({ ...list([{ x: 1, y: 5, text: 'New' }]), reach: -1 })).toThrow('reach takes');
  expect(opened(el)).toBe(WIDE);
  update(list([{ x: 1, y: 5, text: 'New' }]));
  await nextFrame();
  expect(buttonsOf(el)).toEqual([button]);
  expect(document.activeElement).toBe(button);
});

test('a button keeps its focus as its note goes from a notes() in use to the prop and back, also where set() gave it meanwhile', async () => {
  const shut = at(WIDE, { ring: true });
  const n = notesFeature([shut]);
  const { el, update } = mounted({ use: [n] });
  const [button] = buttonsOf(el);
  const kept = async () => {
    await nextFrame();
    expect(buttonsOf(el)).toEqual([button]);
    expect(document.activeElement).toBe(button);
  };
  button!.focus();
  update({ notes: [{ ...shut }] });
  await kept();
  update({ notes: undefined });
  await kept();
  update({ notes: [{ ...shut }] });
  n.set([]);
  await kept();
  n.set([shut]);
  update({ notes: undefined });
  await kept();
});

test('a button keeps its focus as the prop goes and its note comes back from a notes() that was under an empty list', async () => {
  const shut = at(WIDE, { ring: true });
  const { el, update } = mounted({ use: [notesFeature([shut])], notes: [] });
  update({ notes: [shut] });
  const [button] = buttonsOf(el);
  button!.focus();
  update({ notes: undefined });
  await nextFrame();
  expect(buttonsOf(el)).toEqual([button]);
  expect(document.activeElement).toBe(button);
});

test('each of two charts with one notes() keeps its own button and its focus over set(), under the prop too', async () => {
  const shut = at(WIDE, { ring: true });
  for (const props of [{ notes: [shut] }, {}]) {
    const n = notesFeature('notes' in props ? [] : [shut]);
    const both = [mounted({ use: [n], ...props }), mounted({ use: [n], ...props })];
    for (const { el } of both.toReversed()) {
      const [button] = buttonsOf(el);
      button!.focus();
      n.set([]);
      n.set([at('Other'), shut]);
      for (const { update } of both) update({ notes: undefined });
      await nextFrame();
      expect(both.map(({ el }) => buttonsOf(el).length)).toEqual([1, 1]);
      expect(buttonsOf(el)[0]).toBe(button);
      expect(document.activeElement).toBe(button);
      for (const { update } of both) update(props);
    }
  }
});

test('a note of a notes() in use keeps its side as the prop comes and goes within one change', async () => {
  const { el, update } = mounted({ use: [notesFeature([HIGH])], y: { domain: [0, 20], label: '' } });
  expect(sideOf(el)).toBe('right');
  await nextFrame();
  update({ y: { domain: [0, 40], label: '' } });
  await nextFrame();
  expect(sideOf(el)).toBe('right');
  update({ notes: [at('Prop')] });
  update({ notes: undefined });
  expect(sideOf(el)).toBe('right');
});

describe('a note takes the button of the one before it that it still is', () => {
  const ring = (x: unknown, more: object = {}) => ({ x, y: 5, text: WIDE, ring: true, ...more });
  const over = (options: object) => {
    const el = uiHost();
    const c = mount(el, options as PlotOptions);
    return { el, update: (props: object) => c.update(props) };
  };
  const easy = (notes: object[]) => {
    const el = uiHost();
    const c = bar(el, { ...FRAME, data: named, x: 'c', y: 'a', notes });
    return { el, update: (props: object) => c.update(props) };
  };
  const dates = rows.map(({ x, a }) => ({ d: `2024-01-0${x + 1}`, a }));
  const dated = (...notes: object[]) => bar.spec({ ...FRAME, data: dates, x: 'd', y: 'a', notes });
  const plain = (...notes: object[]) =>
    line.spec({ ...FRAME, data: rows, x: 'x', y: 'a', yAxis: { domain: [0, 20] }, notes });
  const y2 = {
    y2: { domain: [0, 10], label: '' },
    marks: [...plotted().marks, lines({ x: [0, 4], y: [1, 2], yAxis: 'y2', color: 'red' })],
  };
  // The third day is slot 2 on the bars of a spec(), and far outside the window in the marks' space of the prop.
  const [byDay, bySlot] = [ring(day), ring(2)];
  const onY2 = ring(1, { y: undefined, y2: 5 });

  const cases: [
    name: string,
    start: () => { el: HTMLElement; update: (props: object) => void },
    changes: object[],
    want: (0 | 1 | undefined)[],
  ][] = [
    [
      'by its key before its point, where the data moves it to the point of another',
      () => easy([ring('r'), ring('s')]),
      [{ data: named.slice(1), notes: [ring('s'), ring('r')] }],
      [1, 0],
    ],
    [
      'by its key and point before its order, in the prop',
      () => mounted({ notes: [ring(1), ring(2)] }),
      [{ notes: [ring(2), ring(1)] }],
      [1, 0],
    ],
    [
      'by its point before its order, where it is edited',
      () => mounted({ notes: [ring(1), ring(2)] }),
      [{ notes: [ring(3, { color: 'red' }), ring(1, { color: 'red' })] }],
      [1, 0],
    ],
    [
      'by its axis with its point',
      () => mounted({ ...y2, notes: [ring(1), onY2] }),
      [{ notes: [onY2, ring(1)].map(n => ({ ...n, color: 'red' })) }],
      [1, 0],
    ],
    [
      'by its order where all of them moved',
      () => mounted({ notes: [ring(1), ring(2)] }),
      [{ notes: [ring(2.5), ring(1.5)] }],
      [0, 1],
    ],
    [
      'and by nothing with another text',
      () => mounted({ notes: [ring(1), ring(2)] }),
      [{ notes: [ring(1, { text: `${WIDE}!` }), ring(2)] }],
      [undefined, 1],
    ],
    [
      'by its point from a notes() to the prop',
      () => mounted({ use: [notesFeature([ring(1), ring(2)] as never)] }),
      [{ notes: [ring(2), ring(1)] }],
      [1, 0],
    ],
    [
      'by its point from the prop to a notes()',
      () => mounted({ use: [notesFeature([ring(1), ring(2)] as never)], notes: [ring(2), ring(1)] }),
      [{ notes: undefined }],
      [1, 0],
    ],
    [
      'by its point from a spec() to the prop',
      () => over(plain(ring(1), ring(2))),
      [{ notes: [ring(2), ring(1)] }],
      [1, 0],
    ],
    [
      'by its point from a spec() to the prop, not by the same words',
      () => over(dated(byDay)),
      [{ notes: [byDay, bySlot] }],
      [0],
    ],
    ['the same with the words last', () => over(dated(byDay)), [{ notes: [bySlot, byDay] }], [0]],
    [
      'the same while its button waits',
      () => over(dated(byDay)),
      [{ notes: [] }, { notes: [byDay, bySlot] }],
      [0],
    ],
    [
      'by its point from the prop to a spec(), not by the same words',
      () => over({ ...dated(byDay), notes: [byDay, bySlot] }),
      [{ notes: undefined }],
      [0],
    ],
    [
      'the same there and back',
      () => over(dated(byDay)),
      [{ notes: [byDay, bySlot] }, { notes: undefined }, { notes: [byDay, bySlot] }],
      [0],
    ],
  ];
  test.each(cases)('%s', async (_, start, changes, want) => {
    const count = buttonsOf(start().el).length;
    for (let focused = 0; focused < count; focused++) {
      const { el, update } = start();
      const was = buttonsOf(el);
      was[focused]!.focus();
      for (const props of changes) update(props);
      await nextFrame();
      expect(buttonsOf(el).map(b => (was.includes(b) ? was.indexOf(b) : undefined))).toEqual(want);
      const kept = want.includes(focused as 0 | 1);
      expect(was.indexOf(document.activeElement as HTMLElement)).toBe(kept ? focused : -1);
    }
    expect(count).toBeGreaterThan(0);
  });
});

test('a button keeps its element where its note goes and comes back while the chart has no size', async () => {
  const { el, update } = mounted({ use: [notesFeature([at(WIDE, { ring: true })])] });
  const [button] = buttonsOf(el);
  update({ width: 0 });
  update({ notes: [at('Prop')] });
  await nextFrame();
  update({ notes: undefined });
  update({ width: 400 });
  await nextFrame();
  expect(buttonsOf(el)[0]).toBe(button);
});

test('an update of mount() that is refused or whose drawing throws leaves the notes as they were', () => {
  const n = notesFeature([at('Own')]);
  const format = () => {
    throw new Error('no format');
  };
  for (const use of [[], [n]]) {
    const { el, c, update } = mounted({ use, notes: [at('Before')] });
    const { chart } = c;
    for (const [own, message] of [
      [{ reach: -1 }, 'reach takes'],
      [{ loupe: 1 }, 'loupe takes'],
      [{ font: { size: -1 } }, 'font: size takes'],
      [{ sync: 1 }, 'sync takes'],
    ] as const) {
      expect(() => update({ notes: [at('After')], ...own })).toThrow(message);
      expect(said(el)).toEqual(['Before']);
    }
    expect(c.chart).toBe(chart);
    for (const more of [{}, { tooltip: false }]) {
      const y = { domain: [0, 20], label: '', format };
      expect(() => update({ notes: [at('After')], y, ...more })).toThrow('no format');
      expect(said(el)).toEqual(['Before']);
    }
    update({ notes: undefined });
    expect(said(el)).toEqual(use.length ? ['Own'] : []);
  }
});

test("mount() reads the points of its notes in the marks' space, and draws none that has no place there", () => {
  const { el, on, update } = mounted();
  update({
    notes: [
      { x: 1, y2: 5, text: 'Second' },
      { x: Number.NaN, y: 1, text: 'Lost' },
      { x: 9, y: 1, text: 'Out' },
    ],
  });
  expect(said(el)).toEqual([]);
  update({
    y2: { domain: [0, 10], label: '' },
    marks: [...plotted().marks, lines({ x: [0, 4], y: [1, 2], yAxis: 'y2', color: 'red' })],
  });
  expect(said(el)).toEqual(['Second']);
  expect(off(el, on(), 1, 5, 'y2')).toEqual([0, 0]);
  update({
    y2: undefined,
    marks: plotted().marks,
    x: time({ label: '', domain: [day, day + DAY] }),
    notes: [{ x: day + DAY / 2, y: 5, text: 'Noon' }],
  });
  expect(off(el, on(), day + DAY / 2, 5)).toEqual([0, 0]);
  update({ marks: [] });
  expect(said(el)).toEqual([]);
  const polar = mounted({ frame: 'polar', x: undefined, y: undefined, marks: [], notes: [at('Here')] });
  expect(said(polar.el)).toEqual([]);
});

test('mount() with a loupe beside its notes writes on a fill in white', () => {
  const fill = bars({ x1: [0], x2: [4], y: [20], color: '#1e3a8a' });
  const { el } = mounted({ marks: [fill], use: [loupe()], notes: [at('Here')] });
  expect(linesOf(el)[0]!.style.color).toBe('rgb(255, 255, 255)');
});

test('mountBare() has no notes prop, and writes those of a notes() in use', () => {
  const el = host();
  const n = notesFeature([at('Own')]);
  const c = mountBare(el, { ...plotted({ animate: undefined }), use: [n], notes: [at('Prop')] } as never);
  expect(said(el)).toEqual(['Own']);
  c.update({ notes: 'wrong' } as never);
  expect(said(el)).toEqual(['Own']);
  n.set([at('Later')]);
  expect(said(el)).toEqual(['Later']);
});

test("types: mount() takes in `notes` numbers of the marks' space, and mountBare() has no such option", () => {
  type Taken = NonNullable<PlotOptions['notes']>;
  expectTypeOf<
    [{ x: number; y: number; text: string; ring: true }, { x: number; y2: number; text: string }]
  >().toExtend<Taken>();
  expectTypeOf<{ x: string; y: number; text: string }[]>().not.toExtend<Taken>();
  expectTypeOf<{ x: number; y: number; y2: number; text: string }[]>().not.toExtend<Taken>();
  expectTypeOf<Parameters<typeof mountBare>[1]>().not.toHaveProperty('notes');
});

test('types: a Note takes a date or a category, and one of y and y2', () => {
  expectTypeOf<{
    x: string;
    y: number;
    text: string;
    at: 'top';
    ring: true;
    leader: false;
    color: string;
  }>().toExtend<Note>();
  expectTypeOf<{ x: Date; y2: number; text: string }>().toExtend<Note>();
  expectTypeOf<{ x: number; y: string; text: string }>().toExtend<Note>();
  expectTypeOf<{ x: number; y: number; y2: number; text: string }>().not.toExtend<Note>();
  expectTypeOf<{ x: number; y: number }>().not.toExtend<Note>();
});

test('types: y takes a number alone on line, area and combo charts, and what their axis has on bars and scatters', () => {
  type Data = typeof rows;
  type Text = { x: number; y: string; text: string };
  type Dated = { x: number; y: Date; text: string };
  type Second = { x: string; y2: number; text: string };
  type Two<T> = [T, T];
  type Three<T> = [T, T, T];
  type Narrow = [
    LineChartProps<Data>['notes'],
    AreaChartProps<Data>['notes'],
    ComboChartProps<Data>['notes'],
  ];
  type Open = [BarChartProps<Data>['notes'], ScatterChartProps<Data>['notes']];
  expectTypeOf<Three<Note<number>[]>>().toExtend<Narrow>();
  expectTypeOf<Two<Note<number>[]>>().toExtend<Open>();
  expectTypeOf<Three<Second[]>>().toExtend<Narrow>();
  expectTypeOf<Two<Note[]>>().toExtend<Open>();
  expectTypeOf<Two<Text[]>>().toExtend<Open>();
  expectTypeOf<Two<Dated[]>>().toExtend<Open>();
  expectTypeOf<Note[]>().not.toExtend<Narrow[number]>();
  expectTypeOf<Text[]>().not.toExtend<Narrow[number]>();
  expectTypeOf<Dated[]>().not.toExtend<Narrow[number]>();
});

test('types: a chart whose axes are fixed takes in `notes` only what they show', () => {
  type Taken<P extends { notes?: unknown }> = NonNullable<P['notes']>;
  type Histogram = Taken<HistogramChartProps<number[]>>;
  type Box = Taken<BoxPlotChartProps<typeof grouped>>;
  type Candles = Taken<CandlestickChartProps<typeof candles>>;
  type Heat = Taken<HeatmapChartProps<typeof cells>>;
  type At<X, Y> = { x: X; y: Y; text: string };
  type Second = { x: number; y2: number; text: string };

  type Numbers = readonly [At<number, number> & { at: 'top'; ring: true }];
  expectTypeOf<Numbers>().toExtend<Histogram>();
  expectTypeOf<Numbers>().toExtend<readonly Note[]>();
  type Named = [...Numbers, At<string, number>, At<Date, number>];
  expectTypeOf<Named>().toExtend<Box>();
  expectTypeOf<Named>().toExtend<Candles>();
  expectTypeOf<[...Named, At<string, string>, At<number, Date>]>().toExtend<Heat>();

  expectTypeOf<Note[]>().not.toExtend<Histogram>();
  expectTypeOf<Note[]>().not.toExtend<Box>();
  expectTypeOf<Note[]>().not.toExtend<Candles>();
  expectTypeOf<Note[]>().not.toExtend<Heat>();

  expectTypeOf<At<string, number>[]>().not.toExtend<Histogram>();
  expectTypeOf<At<Date, number>[]>().not.toExtend<Histogram>();
  expectTypeOf<At<number, string>[]>().not.toExtend<Histogram>();
  expectTypeOf<At<string, string>[]>().not.toExtend<Box>();
  expectTypeOf<At<Date, Date>[]>().not.toExtend<Candles>();

  expectTypeOf<Second[]>().not.toExtend<Histogram>();
  expectTypeOf<Second[]>().not.toExtend<Box>();
  expectTypeOf<Second[]>().not.toExtend<Candles>();
  expectTypeOf<Second[]>().not.toExtend<Heat>();
});
