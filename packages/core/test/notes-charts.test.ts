import { describe, expect, onTestFinished, test, vi } from 'vitest';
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
  scatterChart,
  type LineChartProps,
  type Note,
} from '../src/charts/index.js';
import { notesOn } from '../src/charts/noted.js';
import { define } from '../src/element/index.js';
import { plot } from '../src/index.js';
import '../src/endText.js';
import '../src/notes.js';
import type { Internals, Options } from '../src/types.js';
import { internalsOf, ZERO, zoomIn } from './charts-support.js';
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

const FRAME = { width: 400, height: 300, margin: ZERO, animate: false, legend: false };
const rows = [0, 1, 2, 3, 4].map(x => ({ x, a: 10 + x, b: 20 - x }));
const named = rows.map(({ x, ...r }) => ({ c: 'pqrst'[x]!, ...r }));
const KINDS: [name: string, chart: Loose, props: object][] = [
  ['lineChart', line, { data: rows, x: 'x', y: ['a', 'b'] }],
  ['areaChart', area, { data: rows, x: 'x', y: ['a', 'b'] }],
  ['barChart', bar, { data: named, x: 'c', y: ['a', 'b'] }],
  ['scatterChart', scatter, { data: rows, x: 'x', y: 'a', zoom: true }],
  ['comboChart', combo, { data: named, x: 'c', bars: 'a', lines: 'b' }],
];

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

describe.each(KINDS)('%s', (name, chart, props) => {
  const x = name === 'barChart' || name === 'comboChart' ? 'r' : 2;
  const y = 12;
  const note = { x, y, text: 'Here' };

  test('writes a note where its rules stand, and an update of notes alone adds, changes and removes them on the same chart', async () => {
    const el = uiHost();
    const c = chart(el, { ...FRAME, ...props, zoom: true });
    const { chart: plotted } = c;
    await zoomIn(el);
    const window = JSON.stringify(internalsOf(c).view());
    expect(window).not.toBe(JSON.stringify(internalsOf(chart(host(), { ...FRAME, ...props })).view()));
    const at = ruled(chart, props, { x }).x;
    const { y: up } = ruled(chart, props, { y });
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
      [{ ...note, x: null }, 'notes[1].x takes a number, a string or a Date'],
      [{ ...note, x: {} }, 'notes[1].x takes a number, a string or a Date'],
      [{ ...note, y: 'q' }, 'notes[1].y takes a number'],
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

  test('its spec() draws the notes on plot()', () => {
    const el = host();
    plot(el, chart.spec({ ...FRAME, ...props, notes: [note] }));
    expect(said(el)).toEqual(['Here']);
  });
});

test('the charts that take no notes yet draw as without them', () => {
  const candles = rows.map(r => ({
    date: `2024-01-0${r.x + 1}`,
    open: r.a,
    high: r.b + 9,
    low: r.a - 5,
    close: r.b,
  }));
  for (const [chart, props] of [
    [histogramChart, { data: [1, 2, 2, 5] }],
    [boxPlotChart, { data: named.flatMap(r => [r, r]), x: 'c', y: 'a' }],
    [candlestickChart, { data: candles }],
    [heatmapChart, { data: named, x: 'c', y: 'c', value: 'a' }],
  ] as unknown as [Loose, object][]) {
    const el = host();
    chart(el, { ...FRAME, ...props, notes: [{ x: 2, y: 12, text: 'Here' }] });
    expect(said(el)).toEqual([]);
  }
});

const DAY = 864e5;
const day = Date.UTC(2024, 0, 3);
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

test('types: a Note takes a date or a category, and one of y and y2', () => {
  const notes: Note[] = [
    { x: 'a', y: 1, text: 'a', at: 'top', ring: true, leader: false, color: 'red' },
    { x: new Date(day), y2: 1, text: 'a' },
    { x: 1, y: 'b', text: 'a' },
  ];
  const props: Pick<LineChartProps<typeof rows>, 'notes'> = { notes };
  expect(props.notes).toBe(notes);
  // @ts-expect-error -- one of y and y2
  const both: Note = { x: 1, y: 1, y2: 1, text: 'a' };
  // @ts-expect-error -- a text is needed
  const none: Note = { x: 1, y: 1 };
  expect([both, none]).toHaveLength(2);
});
