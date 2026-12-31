import { expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';

import {
  animate,
  area,
  band,
  cumulate,
  dark,
  dots,
  fonts,
  legend,
  light,
  line,
  log,
  monotoneX,
  plot,
  ticked,
  time,
  toBlob,
} from '../src/index.js';
import type { Axis, Col, Internals, Mark, Options } from '../src/index.js';
import { create, type Build, type ControllerProps } from '../src/charts/controller.js';
import { aligned } from '../src/charts/xyShared.js';
import { endNames, type EndNames, type EndRows } from '../src/features/endNames.js';
import { legendOf } from '../src/features/legend.js';
import { navigator } from '../src/features/navigator.js';
import type { Margin, Span } from '../src/types.js';
import { BLUE, fakeClock, fitted, GREEN, grab, inFace, isRed, RED, rgb, tickValues } from './core-support.js';
import {
  at,
  clickUnder,
  decode,
  entriesOf,
  host,
  middleOf,
  pixel,
  runOf,
  snapshot,
  stripOf,
  uiHost,
} from './helpers.js';

const COLORS = [RED, GREEN, BLUE, '#ff00ff'];
const X = [0, 5, 10];
/** 28 px a unit on y, from 10 px down, and a chart that sizes its right margin alone. */
const FRAME = {
  width: 400,
  height: 300,
  margin: { top: 10, bottom: 10, left: 10 },
  x: { domain: [0, 10], label: '' },
  y: { domain: [0, 10], label: '' },
} satisfies Partial<Options>;
const yAt = (v: number) => 10 + (10 - v) * 28;
/** The height of a line of names at 12 px. */
const LINE = 16;

type Given = {
  x?: Col;
  /** What is written, by series, where it is not what is plotted. */
  totals?: Record<string, Col>;
  names?: Partial<Omit<EndNames, 'series'>>;
  toggle?: boolean;
  options?: Partial<Options>;
  el?: HTMLElement;
  mark?: typeof line | typeof area;
  more?: object;
  /** Options of one series' mark. */
  each?: Record<string, object>;
  format?: (v: number) => string;
  /** The format of one series, where it has its own. */
  formats?: Record<string, (v: number) => string>;
};

/** The thin line and the dot of the nth name, past the element that holds the focus of a name that went. */
const drawnBy = (row: HTMLElement, i: number) =>
  [...row.parentElement!.querySelectorAll<HTMLElement>(':scope > :not([tabindex="-1"])')].slice(2 * i) as [
    HTMLElement,
    HTMLElement,
  ];

function named(ys: Record<string, Col>, given: Given = {}) {
  const { x = X, mark = line, more, each, format = String, formats, el = given.el ?? host() } = given;
  const rowsOf = (of: Record<string, Col>, totals = of) =>
    new Map(
      Object.entries(of).map(([id, y]): [string, EndRows] => [
        id,
        { ys: y, totals: totals[id]!, format: formats?.[id] ?? format },
      ]),
    );
  const marksOf = (of: Record<string, Col>, along = x): Mark[] =>
    Object.entries(of).map(([label, y], i) =>
      (mark as typeof line)({ x: along, y, label, color: COLORS[i]!, ...more, ...each?.[label] }),
    );
  const now: EndNames = {
    series: rowsOf(ys, given.totals),
    name: true,
    value: true,
    ...given.names,
  };
  const ends = endNames(() => now, given.toggle);
  let c!: Internals;
  const { marks = [], use = [], ...options } = given.options ?? {};
  const chart = plot(el, {
    ...FRAME,
    ...options,
    marks: [...marksOf(ys), ...marks, ends.mark],
    use: [ends.feature, ...use, grab(i => (c = i))],
  });
  // Not the entries of a legend, whose box is not the size of the chart.
  const rows = () =>
    [...el.querySelectorAll<HTMLElement>('[role=button],[role=group]')].filter(
      e => e.parentElement!.style.inset === '0px',
    );
  /** Each name as [text, middle], with its thin line's style where it has one, and 'dot' beside it where it has that. */
  const seen = () =>
    rows().map((e, i) => {
      const [thin, dot] = drawnBy(e, i);
      return [
        e.textContent,
        Math.round((parseFloat(e.style.top) + parseFloat(e.style.height) / 2) * 1000) / 1000,
        ...(thin.style.display === 'none' ? [] : [thin.style.borderTopStyle]),
        ...(dot.style.display === 'none' ? [] : ['dot']),
      ];
    });
  return {
    el,
    c,
    chart,
    now,
    rows,
    seen,
    places: () => seen().map(s => s[1]),
    data(of: Record<string, Col>, along?: Col) {
      now.series = rowsOf(of);
      chart.update({ marks: [...marksOf(of, along), ...marks, ends.mark] });
    },
  };
}
/** The ends of the nth thin line, as [x, y, x, y] from left to right in the chart. */
const thinOf = ({ rows }: ReturnType<typeof named>, i: number) => {
  const s = drawnBy(rows()[0]!, i)[0].style;
  const [long, left, top] = [s.width, s.left, s.top].map(parseFloat) as [number, number, number];
  const turn = parseFloat(/rotate\((.*)rad/.exec(s.transform)![1]!);
  const [mx, dx, dy] = [left + long / 2, (Math.cos(turn) * long) / 2, (Math.sin(turn) * long) / 2];
  return [mx - dx, top - dy, mx + dx, top + dy];
};
const close = (got: number[], want: number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 2));
/** The middle of the nth name in the chart. */
const spotOf = ({ el, rows }: ReturnType<typeof named>, i: number) => {
  const [r, o] = [rows()[i]!.getBoundingClientRect(), el.firstElementChild!.getBoundingClientRect()];
  return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2] as const;
};

test('each name stands right of the plot at the height of its end, with a stub in its colour and its value in bold', () => {
  const n = named({ Germany: [1, 2, 7], Italy: [3, 4, 2.5] }, { el: uiHost(), options: { width: 600 } });
  expect(n.seen()).toEqual([
    ['Germany 7', yAt(7)],
    ['Italy 2.5', yAt(2.5)],
  ]);
  const button = page.elementLocator(n.el).getByRole('button', { name: 'Germany 7', exact: true });
  expect(button.element()).toBe(n.rows()[0]);
  const own = inFace('', 'Germany') + inFace('700 ', '000000');
  const { right } = n.c.margin();
  expect(right).toBe(Math.ceil(8 + 10 + 5 + own + 4 + 4));
  const chart = n.el.firstElementChild!.getBoundingClientRect();
  for (const [i, row] of n.rows().entries()) {
    const [stub, name, value] = [...row.children] as HTMLElement[] as [HTMLElement, HTMLElement, HTMLElement];
    expect(stub.style.backgroundColor).toBe(rgb(COLORS[i]!));
    expect(stub.getBoundingClientRect().left - chart.left).toBeCloseTo(600 - right + 8, 3);
    expect(stub.getBoundingClientRect().width).toBe(10);
    expect([getComputedStyle(name).fontWeight, getComputedStyle(value).fontWeight]).toEqual(['400', '700']);
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(chart.right - 4);
    expect(getComputedStyle(row).color).toBe(rgb(light.text));
  }
});

test('the column is as wide as the parts it writes, and as the longest value once that passes six digits', () => {
  const right = (names: Given['names'], format?: Given['format'], options?: Given['options']) =>
    named(
      { Germany: [1, 2, 7] },
      { el: uiHost(), names, format, options: { width: 900, ...options } },
    ).c.margin().right;
  const [name, six] = [inFace('', 'Germany'), inFace('700 ', '000000')];
  expect(right({ value: false })).toBe(Math.ceil(27 + name));
  expect(right({ name: false })).toBe(Math.ceil(27 + six));
  const long = '1,234,567.89 EUR';
  expect(right({}, () => long)).toBe(Math.ceil(31 + name + inFace('700 ', long)));
  expect(right({}, () => long, { hidden: ['Germany'] })).toBe(Math.ceil(31 + name + inFace('700 ', long)));
  const big = fonts({ legend: { size: 18, style: 'italic' } });
  expect(right({}, undefined, { use: [big] })).toBe(
    Math.ceil(31 + inFace('italic ', 'Germany', 18) + inFace('italic 700 ', '000000', 18)),
  );
});

test.each([undefined, 18])(
  'names and values of digits alone have all the width they are drawn in, with a legend font size of %s',
  size => {
    const el = host();
    // Its digits are wider than the 7/12 em that plain numbers are estimated at.
    el.style.fontFamily = 'monospace';
    const values = ['12,234,567', '9,876,543', '1'];
    const n = named(
      { 2022: [1, 2, 0], 2024: [1, 2, 1], '+1.5 %': [1, 2, 2] },
      {
        el,
        format: v => values[v]!,
        options: { width: 640, use: size ? [fonts({ legend: { size } })] : [] },
      },
    );
    const pen = document.createElement('canvas').getContext('2d')!;
    const wide = (face: string, s: string) => {
      pen.font = `${face}${size ?? 12}px monospace`;
      return pen.measureText(s).width;
    };
    expect(wide('', '2022')).toBeGreaterThan((4 * 7 * (size ?? 12)) / 12);
    expect(n.c.margin().right).toBe(Math.ceil(31 + wide('', '+1.5 %') + wide('700 ', values[0]!)));
    expect(n.rows()).toHaveLength(3);
    for (const row of n.rows()) {
      const value = row.lastElementChild!;
      expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    }
  },
);

test('a margin the app gave stays exact, and another keeps the first x label on the chart', () => {
  // The first tick stands inside the plot, so a wider right side moves its label to the left.
  const x: Axis = {
    domain: [0, 10],
    label: '',
    scale: () => ({ lo: 0, hi: 10, ticks: [{ value: 1, label: 'the first of September' }] }),
  };
  const y = { ...FRAME.y, hidden: true };
  for (const rotate of [undefined, -45, 45]) {
    const made = (margin: Partial<Margin>) => {
      const options = { width: 600, margin, x: { ...x, rotate }, y };
      return named({ Germany: [1, 2, 3] }, { el: uiHost(), names: { rotate }, options });
    };
    const free = made({});
    const { left, right } = free.c.margin();
    // What the core alone gives where the right margin is that one from the start.
    const core = made({ right });
    expect(left).toBeCloseTo(core.c.margin().left, 6);
    expect(made({ left: 20 }).c.margin()).toMatchObject({ left: 20, right });
    expect(made({ right: 150 }).c.margin().right).toBe(150);
  }
});

test('the mark that hands over the axis leaves the margins as they are, also beside dots that ask for room', () => {
  const x = { domain: [0, 10], label: 'x' } satisfies Axis;
  const { mark } = endNames(() => ({ series: new Map(), name: true, value: true }));
  for (const marks of [
    [line({ x: X, y: [1, 2, 3], color: RED })],
    [dots({ x: [0, 10], y: [0, 10], r: [30, 30], color: RED })],
  ]) {
    const plain = fitted({ x, y: FRAME.y, marks }).c.margin();
    expect(fitted({ x, y: FRAME.y, marks: [...marks, mark] }).c.margin()).toEqual(plain);
  }
});

test('the value is what the row holds before stacking, through format, and never one that is no number', () => {
  const format = vi.fn((v: number) => `${v} t`);
  const n = named(
    { a: [0, 1, 2], b: [NaN, NaN, NaN], c: [1, 2, 3], d: [4, 5, 6] },
    { format, totals: { a: [1, 10, 100], b: [1, 2, 3], c: [1, 2, 0], d: [1, 2, Infinity] } },
  );
  expect(n.rows().map(e => e.textContent)).toEqual(['a 100 t', 'b —', 'c 0 t', 'd —']);
  expect(format.mock.calls.flat().every(Number.isFinite)).toBe(true);
  expect(n.seen()[1]).toEqual(['b —', 290 - LINE / 2]);
});

test('names that would touch are moved apart, with a thin line where one moves by more than half a line', () => {
  const two = named({ a: [1, 2, 5], b: [9, 9, 5] });
  expect(two.seen()).toEqual([
    ['a 5', yAt(5) - 8],
    ['b 5', yAt(5) + 8],
  ]);
  const three = named({ a: [1, 2, 5], b: [9, 9, 5], c: [0, 0, 5] });
  expect(three.seen()).toEqual([
    ['a 5', yAt(5) - 16, 'solid'],
    ['b 5', yAt(5)],
    ['c 5', yAt(5) + 16, 'solid'],
  ]);
  const { right } = three.c.margin();
  close(thinOf(three, 0), [400 - right, yAt(5), 400 - right + 8, yAt(5) - 16]);
});

test('a name whose end is past the top or the bottom of the plot stands at that edge, with no line to it', () => {
  const n = named({ a: [1, 1, 40], b: [1, 1, 30], c: [1, 1, -20], d: [1, 1, 10] });
  expect(n.seen()).toEqual([
    ['a 40', 10 + 8],
    ['b 30', 10 + 24],
    ['c -20', 290 - 8],
    ['d 10', 10 + 40, 'solid'],
  ]);
});

const YEARS = [1950, 1990, 2022];
test.each([
  ['years on an axis rounded past the last', YEARS, { domain: 'nice', label: '' }],
  ['categories', [0, 1, 2], band({ categories: ['x', 'y', 'z'], label: '' })],
] as const)(
  'with %s, only the series that ends before the others has a dashed line, from its last row',
  (_, x, axis) => {
    const n = named({ a: [1, 2, 8], b: [1, 3, NaN], c: [1, 2, 1] }, { x, options: { x: axis as Axis } });
    expect(n.c.view().x[1]).toBeGreaterThan(x[2]);
    expect(n.seen()).toEqual([
      ['a 8', yAt(8)],
      ['b 3', yAt(3), 'dashed', 'dot'],
      ['c 1', yAt(1)],
    ]);
    close(thinOf(n, 1), [n.c.xPx(x[1]), yAt(3), 400 - n.c.margin().right + 8, yAt(3)]);
    const dot = n.rows()[0]!.parentElement!.children[3] as HTMLElement;
    close([parseFloat(dot.style.left) + 3, parseFloat(dot.style.top) + 3], [n.c.xPx(x[1]), yAt(3)]);
    expect(dot.style.backgroundColor).toBe(rgb(GREEN));
    // Early is judged by the series shown: without the two others this one ends last.
    n.c.hide(['a', 'c']);
    expect(n.seen()[1]).toEqual(['b 3', yAt(3)]);
  },
);

test('a series ends at its last value, before a gap at the end or after one inside, joined or not', () => {
  const x = [0, 2, 4, 6, 10];
  const ys = { a: [1, 2, 3, NaN, NaN], b: [5, NaN, NaN, 6, 7], c: [8, 8, NaN, 9, NaN] };
  for (const join of [false, true]) {
    const n = named(ys, { x, more: { join } });
    expect(n.seen()).toEqual([
      ['a 3', yAt(3), 'dashed', 'dot'],
      ['b 7', yAt(7)],
      ['c 9', yAt(9), 'dashed', 'dot'],
    ]);
    close(thinOf(n, 0).slice(0, 2), [n.c.xPx(4), yAt(3)]);
    // The window ends inside the gaps of two, where only joined lines are drawn.
    n.chart.update({ view: { x: [0, 4] } });
    expect(n.seen()[1]).toEqual(['b 5', join ? expect.closeTo(yAt(5 + 4 / 6), 2) : 290 - 24]);
  }
});

test.each([line, area])(
  'a window that cuts a segment reads the height at its edge, and the last row inside it',
  mark => {
    const n = named({ a: [0, 10] }, { x: [0, 10], mark });
    n.chart.update({ view: { x: [0, 6] } });
    expect(n.seen()).toEqual([['a 0', yAt(6)]]);
    n.chart.update({ view: { x: [2, 6] } });
    expect(n.seen()).toEqual([['a —', yAt(6)]]);
    n.chart.update({ view: { x: [2, 10] } });
    expect(n.seen()).toEqual([['a 10', 10 + 8]]);
  },
);

test.each([
  ['line', line, false],
  ['joined line', line, true],
  ['area', area, false],
  ['joined area', area, true],
] as const)('a %s ends at its last value where a row with none has the same x', (_, mark, join) => {
  const given = { mark, more: { join } };
  const early = named({ a: [1, 8, NaN, NaN], b: [2, 2, 2, 2] }, { ...given, x: [0, 5, 5, 10] });
  expect(early.seen()).toEqual([
    ['a 8', yAt(8), 'dashed', 'dot'],
    ['b 2', yAt(2)],
  ]);
  close(thinOf(early, 0).slice(0, 2), [early.c.xPx(5), yAt(8)]);
  const dot = early.rows()[0]!.parentElement!.children[1] as HTMLElement;
  close([parseFloat(dot.style.left) + 3, parseFloat(dot.style.top) + 3], [early.c.xPx(5), yAt(8)]);

  const latest = named({ a: [1, 2, 5, NaN], b: [2, 2, 2, 2] }, { ...given, x: [0, 5, 10, 10] });
  expect(latest.seen()).toEqual([
    ['a 5', yAt(5)],
    ['b 2', yAt(2)],
  ]);

  const cut = named({ a: [1, 8, NaN, 3] }, { ...given, x: [0, 5, 5, 10] });
  cut.chart.update({ view: { x: [0, 5] } });
  expect(cut.seen()).toEqual([['a 8', yAt(8)]]);
});

test('a layer that ends before a row with no value at the same x stands at the middle of its last row', () => {
  const ys = { base: [2, 2, 2, 2], a: [1, 4, NaN, NaN] };
  const n = named(ys, { x: [0, 5, 5, 10], mark: area, more: { stack: 's' } });
  expect(n.seen()).toEqual([
    ['base 2', yAt(1)],
    ['a 4', yAt(4), 'dashed', 'dot'],
  ]);
});

test('a colour sets the colour of a stub, a dot and a thin line, and no other property', () => {
  const extra = ';position:fixed;inset:0;background-image:url(//x)';
  for (const more of ['', extra]) {
    const n = named(
      { a: [1, 8, NaN], b: [2, 2, 2] },
      { more: { color: RED + more }, options: { theme: { ...light, muted: light.muted + more } } },
    );
    const [thin, dot] = [...n.rows()[0]!.parentElement!.children] as [HTMLElement, HTMLElement];
    const stub = n.rows()[0]!.firstElementChild as HTMLElement;
    expect([stub, dot, thin].map(e => [e.style.position, e.style.backgroundImage, e.style.right])).toEqual([
      ['', '', ''],
      ['absolute', '', ''],
      ['absolute', '', ''],
    ]);
    if (more) continue;
    expect([stub, dot].map(e => e.style.backgroundColor)).toEqual([rgb(RED), rgb(RED)]);
    expect([thin.style.borderTopColor, thin.style.borderTopStyle, thin.style.borderTopWidth]).toEqual([
      rgb(light.muted),
      'dashed',
      '1px',
    ]);
  }
});

test('a series that ended before the window stands at the bottom with a dash and no line, a step that holds on too', () => {
  const x = [0, 2, 10];
  const ys = { a: [9, 9, NaN], b: [5, 5, 5] };
  for (const curve of ['step', 'linear']) {
    const n = named(ys, { x, more: { curve } });
    expect(n.seen()[0]).toEqual(['a 9', yAt(9), 'dashed', 'dot']);
    n.chart.update({ view: { x: [2, 8] } });
    expect(n.seen()[0]).toEqual(['a 9', yAt(9), 'dashed', 'dot']);
    n.chart.update({ view: { x: [4, 8] } });
    expect(n.seen()).toEqual([
      ['a —', 290 - 8],
      ['b —', yAt(5)],
    ]);
  }
});

test.each([
  ['line', line, [0, 1, 4, 10]],
  ['line with rows that share a pixel column', line, [0, 0.001, 4, 10]],
  ['area', area, [0, 1, 4, 10]],
  ['area with rows that share a pixel column', area, [0, 0.001, 4, 10]],
] as const)('the name of a smooth %s stands where the curve is drawn at the edge', (_, mark, x) => {
  const n = named({ a: [2, 2, 3, 10] }, { x, mark, more: { curve: monotoneX }, options: { grid: false } });
  n.chart.update({ view: { x: [0, 7] } });
  const [smooth, straight] = [false, true].map(s => {
    const got = n.c.marks()[0]!.sampleAtX!(7, s);
    return yAt(typeof got === 'object' ? got.y2 : got!);
  }) as [number, number];
  expect(Math.abs(smooth - straight)).toBeGreaterThan(5);
  const middle = n.places()[0] as number;
  expect(middle).toBeCloseTo(x[1] === 1 ? smooth : straight, 2);
  const edge = 400 - Math.ceil(n.c.margin().right) - 1;
  const [top, end] = runOf(snapshot(n.el), edge, 0, isRed, true, 288) as Span;
  expect(Math.abs((mark === line ? (top + end) / 2 : top) - middle)).toBeLessThan(1.5);
});

test('the name of a smooth band after a gap in its lower edge stands where the curve is drawn, past rows in one column', () => {
  const x = [0, 0.001, 1, 2, 6, 10];
  const y1 = [0, 0, NaN, 0, 0, 0];
  const band = ({ y, ...o }: Parameters<typeof line>[0]) =>
    area({ ...o, stroke: undefined, fill: undefined, y1, y2: y });
  const a = [5, 5, 5, 1, 9, 2];
  const totals = { a: [NaN, NaN, NaN, 1, 9, 2] };
  const n = named(
    { a },
    { x, totals, mark: band as typeof area, more: { curve: monotoneX }, options: { grid: false } },
  );
  n.chart.update({ view: { x: [0, 8.5] } });
  const [curved, straight] = [false, true].map(
    s => (n.c.marks()[0]!.sampleAtX!(8.5, s) as { y2: number }).y2 / 2,
  );
  expect(Math.abs(yAt(curved!) - yAt(straight!))).toBeGreaterThan(4);
  expect(n.places()[0]).toBeCloseTo(yAt(curved!), 2);
  const edge = 400 - Math.ceil(n.c.margin().right) - 1;
  const [top, end] = runOf(snapshot(n.el), edge, 0, isRed, true, 288) as Span;
  expect(Math.abs((top + end) / 2 - yAt(curved!))).toBeLessThan(1.5);
});

test.each([
  ['lines', line, {}, { a: [1, 2, 5], b: [9, 9, 5] }],
  ['areas', area, {}, { a: [1, 2, 5], b: [9, 9, 5] }],
  ['layers', area, { stack: 's' }, { base: [1, 2, 4], a: [1, 2, 0], b: [9, 9, 0] }],
] as const)(
  'of two %s at one height, a click on a name hides its series and another there shows it, also after a resize',
  (_, mark, more, ys) => {
    const onHiddenChange = vi.fn();
    const n = named(ys, { mark, more, options: { onHiddenChange } });
    const first = Object.keys(ys).indexOf('a');
    for (const [i, id] of [
      [first, 'a'],
      [first + 1, 'b'],
    ] as const) {
      const placed = n.places();
      const spot = spotOf(n, i);
      clickUnder(n.el, ...spot);
      expect(onHiddenChange).toHaveBeenLastCalledWith([id]);
      const row = n.rows()[i]!;
      expect([row.style.opacity, row.getAttribute('aria-pressed')]).toEqual(['0.4', 'false']);
      expect(n.places()[i]).toBe(placed[i]);
      clickUnder(n.el, ...spot);
      expect(onHiddenChange).toHaveBeenLastCalledWith([]);
      expect([row.style.opacity, row.getAttribute('aria-pressed')]).toEqual(['', 'true']);
      expect(n.places()).toEqual(placed);

      clickUnder(n.el, ...spot);
      n.chart.update({ height: 580 });
      const moved = spotOf(n, i);
      expect(Math.abs(moved[1] - n.c.yPx(mark === area && first ? 4 : 5))).toBeLessThanOrEqual(LINE);
      clickUnder(n.el, ...moved);
      expect(onHiddenChange).toHaveBeenLastCalledWith([]);
      n.chart.update({ height: 300 });
      expect(n.places()).toEqual(placed);
    }
  },
);

test('the names hidden one after another keep their places, and the last one clicked holds its own as the axis moves', () => {
  const n = named({ a: [1, 2, 5], b: [9, 9, 5], c: [0, 0, 5] });
  const placed = n.places();
  n.rows()[0]!.click();
  expect(n.places()).toEqual(placed);
  n.rows()[2]!.click();
  expect(n.places()).toEqual(placed);

  const nice = named({ a: [0, 0, 100], b: [0, 0, 20] }, { options: { y: { domain: 'nice', label: '' } } });
  const [top, low] = nice.places() as [number, number];
  const spot = spotOf(nice, 0);
  clickUnder(nice.el, ...spot);
  // Alone, the other line fills the axis: its name comes up to the one that is held.
  expect(nice.places()).toEqual([top, top + LINE]);
  clickUnder(nice.el, ...spot);
  expect(nice.places()).toEqual([top, low]);
});

test('a name hidden from the start is at the bottom, stays there when it is shown, and goes to its end with a new size', () => {
  const n = named({ a: [1, 2, 8], b: [1, 1, 5], c: [1, 2, 6] }, { options: { hidden: ['a', 'c'] } });
  expect(n.seen()).toEqual([
    ['a 8', 290 - 24],
    ['b 5', yAt(5)],
    ['c 6', 290 - 8],
  ]);
  n.rows()[0]!.click();
  expect(n.seen()[0]).toEqual(['a 8', 290 - 24, 'solid']);
  n.chart.update({ width: 420 });
  expect(n.seen()).toEqual([
    ['a 8', yAt(8)],
    ['b 5', yAt(5)],
    ['c 6', 290 - 8],
  ]);
});

test('a name held after a click is let go by the next one and by other series, not by new data', () => {
  const n = named({ a: [1, 2, 5], b: [1, 1, 5] });
  n.rows()[0]!.click();
  n.data({ a: [1, 2, 5], b: [1, 1, 8] });
  expect(n.places()).toEqual([yAt(5) - 8, yAt(8)]);
  n.rows()[1]!.click();
  expect(n.places()).toEqual([yAt(5), yAt(8)]);
  n.rows()[1]!.click();
  n.data({ a: [1, 2, 5], b: [1, 1, 7] });
  expect(n.places()).toEqual([yAt(5), yAt(8)]);
  n.data({ a: [1, 2, 5], b: [1, 1, 7], c: [1, 1, 1] });
  expect(n.places()).toEqual([yAt(5), yAt(7), yAt(1)]);
  // Several at once are the app's doing, and none of them was clicked.
  n.chart.update({ hidden: ['b', 'c'] });
  expect(n.places()).toEqual([yAt(5), yAt(7), yAt(1)]);
});

test('pointing at a name lights its series until the pointer leaves, and Enter and Space hide it and show it', () => {
  const n = named({ a: [2, 2, 2], b: [8, 8, 8] }, { options: { dim: 0.3, grid: false }, more: { width: 4 } });
  const lit = () => [2, 8].map(v => pixel(n.el, 100, yAt(v))[3]! > 200);
  const over = (e: Element) => e.dispatchEvent(new PointerEvent('pointermove', middleOf(e)));
  over(n.rows()[1]!);
  expect(lit()).toEqual([false, true]);
  over(n.c.canvas);
  expect(lit()).toEqual([true, true]);
  const row = n.rows()[0]!;
  row.focus();
  for (const [key, pressed] of [
    ['Enter', 'false'],
    [' ', 'true'],
  ] as const) {
    row.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    expect(row.getAttribute('aria-pressed')).toBe(pressed);
    expect(document.activeElement).toBe(row);
  }
});

test('the name that comes under a pointer at rest is the one lit', () => {
  const n = named({ a: [2, 2, 2], b: [8, 8, 8] }, { options: { dim: 0.3, grid: false }, more: { width: 4 } });
  const row = n.rows()[0]!;
  row.dispatchEvent(new PointerEvent('pointermove', middleOf(row)));
  const focus = vi.spyOn(n.c, 'focus');
  n.data({ a: [8, 8, 8], b: [2, 2, 2] });
  expect(n.places()).toEqual([yAt(8), yAt(2)]);
  expect(focus).toHaveBeenLastCalledWith('b', undefined);
});

test('names that do not toggle light their series and are no buttons', () => {
  const n = named(
    { a: [2, 2, 2], b: [8, 8, 8] },
    { toggle: false, options: { dim: 0.3, grid: false }, more: { width: 4 } },
  );
  expect(n.rows()).toEqual([]);
  const [name] = [...n.el.querySelectorAll('span')].filter(s => s.textContent === 'a');
  clickUnder(n.el, middleOf(name!).clientX - at(n.el, 0, 0).clientX, yAt(2));
  expect(n.c.hidden()).toEqual([]);
  expect((name!.parentElement as HTMLElement).tabIndex).toBe(-1);
  name!.dispatchEvent(new PointerEvent('pointermove', middleOf(name!)));
  expect(pixel(n.el, 100, yAt(8))[3]).toBeLessThan(100);
});

test('a value alone is named by its series for a screen reader, and takes no pointer and no focus', () => {
  const n = named({ a: [2, 2, 2], b: [8, 8, 8] }, { names: { name: false } });
  expect(n.seen()).toEqual([
    ['2', yAt(2)],
    ['8', yAt(8)],
  ]);
  expect(n.rows().map(e => [e.getAttribute('role'), e.getAttribute('aria-label'), e.tabIndex])).toEqual([
    ['group', 'a', -1],
    ['group', 'b', -1],
  ]);
  const { clientX, clientY } = middleOf(n.rows()[0]!);
  expect(n.rows()[0]!.contains(document.elementFromPoint(clientX, clientY))).toBe(false);
  n.c.hide(['a']);
  expect(n.rows().map(e => e.style.opacity)).toEqual(['0.4', '']);
});

test('new data, a new theme and a new font are written in the names in place', () => {
  const type = fonts();
  const n = named({ a: [1, 2, 3], b: [1, 1, 8] }, { options: { use: [type] } });
  const [row] = n.rows();
  row!.focus();
  n.data({ a: [1, 2, 4], b: [1, 1, NaN] });
  expect(n.rows()[0]).toBe(row);
  expect(n.seen()).toEqual([
    ['a 4', yAt(4)],
    ['b 1', yAt(1), 'dashed', 'dot'],
  ]);
  n.chart.update({ theme: dark });
  const thin = row!.parentElement!.children[2] as HTMLElement;
  expect([getComputedStyle(row!).color, thin.style.borderTopColor]).toEqual([
    rgb(dark.text),
    rgb(dark.muted),
  ]);
  const { right } = n.c.margin();
  type.set({ legend: { size: 24 } });
  expect(n.c.margin().right).toBeGreaterThan(right + 20);
  const big = n.rows()[0]!;
  expect([getComputedStyle(big).fontSize, big.style.height]).toEqual(['24px', '32px']);
  expect(document.activeElement).toBe(big);
  n.data({ b: [1, 1, 6] });
  expect(n.seen()).toEqual([['b 6', yAt(6)]]);
  const held = document.activeElement!;
  expect([held.parentElement, held.textContent]).toEqual([n.rows()[0]!.parentElement, '']);
});

test.each([
  ['lines', line],
  ['areas', area],
] as const)('names stand at their final place while an entrance or a move of %s runs', (_, mark) => {
  fakeClock();
  onTestFinished(() => void vi.useRealTimers());
  const n = named({ a: [1, 2, 3], b: [1, 1, 8] }, { mark, options: { use: [animate({ duration: 600 })] } });
  const picture = () => {
    const at = snapshot(n.el);
    return Array.from({ length: 300 }, (_, y) => [100, 200, 300].map(x => at(x, y)));
  };
  const runs = (want: unknown[]) => {
    expect(n.seen()).toEqual(want);
    vi.advanceTimersByTime(200);
    const during = picture();
    expect(n.seen()).toEqual(want);
    vi.advanceTimersByTime(1000);
    expect(picture()).not.toEqual(during);
    expect(n.seen()).toEqual(want);
  };
  runs([
    ['a 3', yAt(3)],
    ['b 8', yAt(8)],
  ]);
  n.data({ a: [2, 5, 6], b: [9, 3, 1] });
  runs([
    ['a 6', yAt(6)],
    ['b 1', yAt(1)],
  ]);
});

test('a chart made with no room writes its names once it has some, and again after it had none', () => {
  const n = named({ a: [1, 2, 5], b: [1, 1, 5] }, { options: { width: 0, height: 0 } });
  const root = n.el.firstElementChild as HTMLElement;
  expect([root.style.visibility, n.rows().length]).toEqual(['hidden', 0]);
  for (const size of [
    { width: 400, height: 300 },
    { width: 20, height: 300 },
    { width: 400, height: 300 },
  ]) {
    n.chart.update(size);
    expect(root.style.visibility).toBe(size.width === 20 ? 'hidden' : '');
    expect(n.seen()).toEqual([
      ['a 5', yAt(5) - 8],
      ['b 5', yAt(5) + 8],
    ]);
  }
});

test('with no series to name the chart is as without names, and they go with the chart', () => {
  const n = named({ a: [1, 2, 3] });
  n.data({});
  expect(n.rows()).toEqual([]);
  expect(n.c.margin().right).toBe(16);
  n.data({ a: [1, 2, 3] });
  expect(n.seen()).toEqual([['a 3', yAt(3)]]);
  expect(tickValues(n.el).length).toBeGreaterThan(0);
  const removed = vi.spyOn(document, 'removeEventListener');
  n.chart.destroy();
  expect(n.el.childElementCount).toBe(0);
  expect(removed).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
});

const areas = { mark: area, more: { stack: 's' } } as const;
test.each(['wide', 'long'])(
  'of %s data a layer with a missing row at the end says its last value and is early, one with a 0 says 0 at the edge',
  shape => {
    const own = { base: [2, 2, 2], a: [4, 5, NaN], b: [1, 2, 0] };
    const rows = Object.entries(own).map(([name, y]) => {
      const kept = shape === 'long' ? X.map((_, i) => i).filter(i => !Number.isNaN(y[i])) : [0, 1, 2];
      return { name, x: kept.map(i => X[i]!), y: kept.map(i => y[i]!), rows: kept };
    });
    const ys = Object.fromEntries(aligned(rows).map(r => [r.name, r.y]));
    const n = named(ys, areas);
    expect(n.seen()).toEqual([
      ['base 2', yAt(1)],
      ['a 5', yAt(2 + 5 / 2), 'dashed', 'dot'],
      ['b 0', yAt(2)],
    ]);
    n.c.hide(['base']);
    expect(n.seen()).toEqual([
      ['base 2', yAt(1)],
      ['a 5', yAt(5 / 2), 'dashed', 'dot'],
      ['b 0', 290 - LINE / 2],
    ]);
  },
);

test('a running total says its total, which a missing row carries on to the edge', () => {
  const n = named({ a: cumulate([2, 3]), b: cumulate([1, NaN]) }, { x: [0, 10], ...areas });
  expect(n.seen()).toEqual([
    ['a 5', yAt(2.5)],
    ['b 1', yAt(5.5)],
  ]);
});

test('on a log axis a 0 at the end is a gap: the series says the value before it and ends early', () => {
  const y = log({ label: '', domain: [1, 10] });
  const totals = { a: [5, 0], b: [2, 8] };
  const ys = { a: y.col!(totals.a), b: y.col!(totals.b) };
  const n = named(ys, { x: [0, 10], totals, options: { y } });
  const at = (v: number) => expect.closeTo(290 - 280 * Math.log10(v), 2) as number;
  expect(n.seen()).toEqual([
    ['a 5', at(5), 'dashed', 'dot'],
    ['b 8', at(8)],
  ]);
});

const Y2 = { domain: [0, 1000], label: '' } satisfies Axis;
test.each([
  ['a title', 'Second axis', 12],
  ['a title in a large font', 'Second axis', 20],
  ['no title', '', 12],
] as const)(
  'beside a second axis with %s its ticks, the names and the title stand apart, each value in its own format',
  (_, label, size) => {
    const el = uiHost();
    const given = {
      el,
      names: { y2: { titled: !!label } },
      each: { b: { yAxis: 'y2' } },
      formats: { a: (v: number) => `${v} EUR`, b: (v: number) => `${v} km` },
      options: { width: 900, y2: { ...Y2, label }, use: [fonts({ axisTitle: { size } })] },
    };
    const n = named({ a: [1, 2, 5], b: [100, 200, 800] }, given);
    expect(n.seen()).toEqual([
      ['a 5 EUR', yAt(5)],
      ['b 800 km', yAt(8)],
    ]);
    const chart = el.firstElementChild!.getBoundingClientRect();
    const of = (turn: string) =>
      [...el.querySelectorAll<HTMLElement>('div')].filter(e => e.textContent && e.style.transform === turn);
    const ticks = of('translate(0px, -50%)').map(e => e.getBoundingClientRect());
    const titles = of('translate(-50%, -50%) rotate(90deg)').map(e => e.getBoundingClientRect());
    expect([ticks.length > 1, titles.length]).toEqual([true, label ? 1 : 0]);
    const names = n.rows().map(e => e.getBoundingClientRect());
    const plotEnd = chart.right - n.c.margin().right;
    expect(Math.min(...ticks.map(t => t.left))).toBeGreaterThan(plotEnd);
    for (const name of names) {
      expect(name.left).toBeGreaterThan(Math.max(...ticks.map(t => t.right)));
      expect(name.right).toBeLessThanOrEqual(Math.min(chart.right - 4, ...titles.map(t => t.left)));
    }
    for (const e of n.rows())
      expect(e.lastElementChild!.scrollWidth).toBeLessThanOrEqual(e.lastElementChild!.clientWidth);
  },
);

/** The planned column of these names at 12 px in system-ui: with six digits for the value, less the 4 px to the chart's edge. */
const columnOf = (names: string[], value = '000000') =>
  Math.ceil(31 - 4 + Math.max(...names.map(s => inFace('', s))) + inFace('700 ', value));
/** What the chart shows: its names or the legend that stands in for them. */
const standing = ({ el, rows }: ReturnType<typeof named>) =>
  rows().length ? 'names' : entriesOf(el).length ? 'legend' : 'none';
const fallback = legendOf({}, true);

test('names stand while their column takes 30% of the width, to the pixel, also with the longest one hidden', () => {
  const ys = { a: [1, 2, 5], Switzerland: [1, 2, 8] };
  const n = named(ys, { el: uiHost(), options: { width: 900, use: [fallback] } });
  const least = Math.ceil((columnOf(['Switzerland']) * 10) / 3);
  for (const [width, shows] of [
    [least, 'names'],
    [least - 1, 'legend'],
    [least, 'names'],
  ] as const) {
    n.chart.update({ width });
    expect(standing(n)).toBe(shows);
    n.c.hide(['Switzerland']);
    expect(standing(n)).toBe(shows);
    n.c.hide([]);
    expect(standing(n)).toBe(shows);
  }
});

test('the text and the title of a second axis count towards the 30%', () => {
  const ys = { a: [1, 2, 5], b: [100, 200, 800] };
  for (const label of ['', 'Second axis']) {
    const options = { width: 900, y2: { ...Y2, label } };
    const own = named(ys, { el: uiHost(), each: { b: { yAxis: 'y2' } }, options }).c;
    const bare = fitted({ ...FRAME, ...options, marks: [...own.listed()].slice(0, 2) }).c.margin().right;
    const n = named(ys, {
      el: uiHost(),
      each: { b: { yAxis: 'y2' } },
      names: { y2: { titled: !!label } },
      options: { ...options, use: [fallback] },
    });
    const least = Math.ceil(((columnOf(['a', 'b']) + bare) * 10) / 3);
    n.chart.update({ width: least });
    expect([standing(n), n.c.margin().right]).toEqual(['names', columnOf(['a', 'b']) + bare]);
    n.chart.update({ width: least - 1 });
    expect([standing(n), n.c.margin().right]).toEqual(['legend', bare]);
  }
});

const DOTS = dots({ x: [5], y: [5], r: [10], color: RED });
test.each([
  ['alone', {}, 0],
  ['beside an explicit legend', { use: [legend()] }, 24],
  ['with dots of radius 10', { marks: [DOTS] }, 20],
] as const)(
  'names %s stand while each has its line in the plot: one pixel less, or one name more, is too much',
  (kind, extra, room) => {
    const ys = { a: [1, 2, 5], b: [1, 2, 8], c: [1, 2, 2] };
    const use = 'use' in extra ? [...extra.use] : [fallback];
    const n = named(ys, {
      names: { radius: kind.startsWith('with dots') ? 10 : undefined },
      options: { marks: 'marks' in extra ? [...extra.marks] : [], use },
    });
    const least = 3 * LINE + 20 + room;
    for (const [height, shows] of [
      [least, 'names'],
      [least - 1, 'legend'],
      [least, 'names'],
    ] as const) {
      n.chart.update({ height });
      expect(standing(n)).toBe(shows);
      if (shows === 'names') {
        const { top, bottom } = n.c.margin();
        for (const y of n.places()) {
          expect(y as number).toBeGreaterThanOrEqual(top + LINE / 2);
          expect(y as number).toBeLessThanOrEqual(height - bottom - LINE / 2);
        }
        n.rows()[0]!.click();
        expect(standing(n)).toBe('names');
        n.rows()[0]!.click();
      }
      if (kind.startsWith('beside')) expect(entriesOf(n.el).length).toBeGreaterThanOrEqual(3);
    }
    n.data({ ...ys, d: [1, 2, 3] });
    expect(standing(n)).toBe('legend');
  },
);

test('above a navigator names give way as the plot gets low, and come back where the strip gives up', () => {
  const ys = Object.fromEntries('abcdefg'.split('').map((id, i) => [id, [1, 2, i]]));
  const n = named(ys, { options: { use: [fallback, navigator()] } });
  for (const [height, shows] of [
    [180, 'names'],
    [179, 'legend'],
    [148, 'legend'],
    [147, 'names'],
    [132, 'names'],
    [131, 'legend'],
  ] as const) {
    n.chart.update({ height });
    expect([height, standing(n)]).toEqual([height, shows]);
  }
});

test('a given right margin holds the planned column or the legend stands, and always beside a second axis', () => {
  const ys = { a: [1, 2, 5], b: [1, 2, 8] };
  const column = columnOf(['a', 'b']);
  const made = (right: number, names: Given['names'] = {}, options: Partial<Options> = {}) =>
    named(ys, {
      el: uiHost(),
      names,
      format: () => '1,234,567,890',
      options: { margin: { ...FRAME.margin, right }, use: [fallback], ...options },
    });
  for (const [right, shows] of [
    [column, 'names'],
    [column - 1, 'legend'],
    [0, 'legend'],
  ] as const) {
    const n = made(right);
    expect([standing(n), n.c.margin().right]).toEqual([shows, right]);
  }
  const value = made(column).rows()[0]!.lastElementChild!;
  expect(value.scrollWidth).toBeGreaterThan(value.clientWidth);
  const y2 = made(200, { y2: { titled: true } }, { width: 900, y2: { ...Y2, label: 'Second' } });
  expect([standing(y2), y2.c.margin().right]).toEqual(['legend', 200]);
});

test('an x axis from right to left has the legend, also under a window', () => {
  const x = { domain: [10, 0], label: '' } satisfies Axis;
  const n = named({ a: [1, 2, 5], b: [1, 2, 8] }, { options: { x, use: [fallback] } });
  expect(standing(n)).toBe('legend');
  n.chart.update({ view: { x: [8, 2] } });
  expect(standing(n)).toBe('legend');
});

test('a value too long for the room is cut and its name is whole, also beside a wide left axis', () => {
  const format = () => 'EUR 1,234,567,890,123,456.00';
  for (const left of [10, 150]) {
    const n = named(
      { a: [1, 2, 5], b: [1, 2, 8] },
      {
        el: uiHost(),
        format,
        options: {
          width: 320,
          margin: { ...FRAME.margin, left },
          use: [fonts({ legend: { size: 10 } }), fallback],
        },
      },
    );
    expect(standing(n)).toBe('names');
    for (const row of n.rows()) {
      const [, name, value] = [...row.children] as [Element, Element, Element];
      expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth + 1);
      expect(value.scrollWidth).toBeGreaterThan(value.clientWidth);
      expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(n.el.getBoundingClientRect().left + 320);
    }
  }
});

test('a value is cut, too, where its width would wrap an explicit legend into the lines the names need', () => {
  const names = ['a', 'b', 'c', 'd', 'e'];
  const ys = Object.fromEntries(names.map((id, i) => [id, [1, 2, 2 * i]]));
  const long = '1,234,567.89';
  const [wide, planned] = [columnOf(names, long), columnOf(names)];
  const entries = names.reduce((sum, s) => sum + 16 + inFace('', s), 4 * 14);
  // One row of the legend fits beside the planned column and not beside the wide one.
  const left = Math.floor(500 - planned - 4 - entries - (wide - planned) / 2);
  const made = (height: number) =>
    named(ys, {
      el: uiHost(),
      format: () => long,
      options: { width: 500, height, margin: { ...FRAME.margin, left }, use: [legend({ rows: 2 })] },
    });
  const low = made(20 + 24 + 5 * LINE);
  expect([standing(low), low.c.margin()]).toEqual([
    'names',
    expect.objectContaining({ top: 34, right: planned + 4 }),
  ]);
  expect(made(300).c.margin()).toMatchObject({ top: 54, right: wide + 4 });
});

test('the column keeps the widest value it has shown under a pan, until the size or the series change', () => {
  const long = '1,234,567';
  const n = named(
    { a: [1, 2, 5] },
    { el: uiHost(), format: v => (v === 5 ? long : String(v)), options: { width: 900 } },
  );
  const [wide, planned] = [columnOf(['a'], long) + 4, columnOf(['a']) + 4];
  expect(n.c.margin().right).toBe(wide);
  n.chart.update({ view: { x: [0, 6] } });
  expect([n.rows()[0]!.textContent, n.c.margin().right]).toEqual(['a 2', wide]);
  n.chart.update({ width: 880 });
  expect(n.c.margin().right).toBe(planned);
  n.chart.update({ view: undefined });
  expect(n.c.margin().right).toBe(wide);
  n.data({ b: [1, 2, 3] });
  expect(n.c.margin().right).toBe(columnOf(['b']) + 4);
});

test('a column takes no more than half the chart, also where a negative left margin widens the plot', () => {
  const planned = columnOf(['a']);
  const long = Array.from({ length: 40 }, (_, i) => '1'.repeat(i + 7)).find(s => columnOf(['a'], s) > 160)!;
  expect(320 + 40 - 2 * columnOf(['a'], long)).toBeGreaterThan(4);
  const options = { width: 320, margin: { ...FRAME.margin, left: -40 }, use: [fallback] };
  const n = named({ a: [1, 2, 5] }, { el: uiHost(), format: () => long, options });
  expect([standing(n), n.c.margin().right]).toEqual(['names', planned + 4]);
});

/** Two series on a second axis with no domain: with the large one hidden, its tick text is the shorter. */
const magnitudes = (more: Partial<Axis> = {}, big: Col = [1e6, 2e6, 4e6], width = 900) => {
  const ys = { big, small: [100, 300, 800] };
  const y2 = (label = ''): Axis => ({ domain: 'nice', label, format: v => v.toLocaleString('en'), ...more });
  const n = named(ys, {
    el: uiHost(),
    each: { big: { yAxis: 'y2' }, small: { yAxis: 'y2' } },
    names: { y2: { titled: false } },
    options: { width, y2: y2(), use: [fallback] },
  });
  const own = () => n.c.margin().right - columnOf(['big', 'small']);
  /** The least width at which names stand beside text of this room. */
  const least = (room: number) => Math.ceil(((columnOf(['big', 'small']) + room) * 10) / 3);
  return { ...n, own, least, axis: y2 };
};

test('a click that shortens the text of a second axis turns neither names into the legend nor back, and a resize decides afresh', () => {
  const n = magnitudes();
  const wide = n.own();
  n.c.hide(['big']);
  const short = n.own();
  expect(wide - short).toBeGreaterThan(15);
  const inside = Math.round((n.least(wide) + n.least(short)) / 2);
  for (const [hidden, stands] of [
    [[], 'legend'],
    [['big'], 'names'],
  ] as const) {
    n.c.hide([...hidden]);
    n.chart.update({ width: inside - 1 });
    n.chart.update({ width: inside });
    expect(standing(n)).toBe(stands);
    for (let i = 0; i < 2; i++) {
      const entry = stands === 'names' ? n.rows()[0]! : entriesOf(n.el)[0]!;
      (entry as HTMLElement).click();
      expect([n.c.hidden().length, standing(n)]).toEqual([(hidden.length + i + 1) % 2, stands]);
    }
    // Written anew in each update, as an inline one is.
    n.chart.update({ y2: n.axis(), hidden: hidden.length ? [] : ['big'] });
    expect(standing(n)).toBe(stands);
  }
  // The large one shows now, whose text leaves names no room once the size is new.
  n.c.hide([]);
  n.chart.update({ width: inside + 1 });
  expect(standing(n)).toBe('legend');
  n.c.hide(['big']);
  expect(standing(n)).toBe('legend');
  n.chart.update({ y2: n.axis('km') });
  n.chart.update({ y2: n.axis() });
  expect(standing(n)).toBe('names');
  // The choice of the first draw holds, too.
  const fresh = magnitudes({}, undefined, inside);
  fresh.c.hide(['big']);
  expect(standing(fresh)).toBe('legend');
});

test('a pan and new data that widen the text of a second axis leave the names, until the plot is narrower than they are', () => {
  const small: Col = [1, 2, 4];
  const n = magnitudes({ fit: 'window', format: v => (v < 10 && v % 1 ? v.toFixed(9) : String(v)) }, small);
  n.data({ big: small, small: [1, 2, 800] });
  const before = n.own();
  n.chart.update({ view: { x: [0, 4] } });
  const after = n.own();
  expect(after - before).toBeGreaterThan(15);
  n.chart.update({ view: undefined, width: n.least(before) });
  expect(standing(n)).toBe('names');
  n.chart.update({ view: { x: [0, 4] } });
  expect([standing(n), n.own()]).toEqual(['names', after]);
  n.chart.update({ width: n.least(before) + 1 });
  expect(standing(n)).toBe('legend');
  n.chart.update({ view: undefined });
  expect(standing(n)).toBe('legend');

  const grown = magnitudes({}, [1, 2, 400]);
  grown.chart.update({ width: grown.least(grown.own()) });
  expect(standing(grown)).toBe('names');
  grown.data({ big: [1e6, 2e6, 4e6], small: [100, 300, 800] });
  expect([standing(grown), grown.own() > 40]).toEqual(['names', true]);
  grown.data({ big: [1e40, 2e40, 4e40], small: [100, 300, 800] });
  expect(standing(grown)).toBe('legend');
});

test('a choice made for one margin of the app does not hold for another', () => {
  const ys = { a: [1, 2, 5], b: [1, 2, 8] };
  const n = named(ys, { names: { bottom: true, top: true }, options: { use: [fallback] } });
  for (const [bottom, shows] of [
    [10, 'names'],
    [260, 'legend'],
    [10, 'names'],
  ] as const) {
    n.chart.update({ margin: { ...FRAME.margin, bottom } });
    expect(standing(n)).toBe(shows);
  }
});

test('where the remembered width no longer fits, a value has the width it needs itself, and new axis options forget it', () => {
  const [long, now] = ['12,345,678,901', '1,234,567'];
  const made = (left: number) => {
    const y = { ...FRAME.y, domain: [0, 10] as [number, number] };
    const n = named(
      { a: [1, 2, 5] },
      {
        el: uiHost(),
        format: v => (v === 5 ? long : now),
        options: { width: 320, margin: { top: 10, bottom: 10 }, y: { ...y, tickPadding: left } },
      },
    );
    return { ...n, y };
  };
  const [wide, own] = [columnOf(['a'], long) + 4, columnOf(['a'], now) + 4];
  const n = made(0);
  expect(n.c.margin().right).toBe(wide);
  n.chart.update({ view: { x: [0, 6] } });
  expect([n.rows()[0]!.textContent, n.c.margin().right]).toEqual([`a ${now}`, wide]);
  // The title and its padding leave the plot narrower than the wide column.
  const { left } = n.c.margin();
  const tickPadding = Math.ceil(320 - 2 * wide + 4 - left + 1);
  n.chart.update({ y: { ...n.y, label: 'y', tickPadding } });
  expect(n.c.margin().right).toBe(own);
  const value = n.rows()[0]!.lastElementChild!;
  expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
  n.chart.update({ y: { ...n.y, tickPadding: 0 } });
  expect(n.c.margin().right).toBe(own);
});

test('the widest room comes back after ticks crowded it out or cut a value, and the legend, once chosen, stays until an option changes', () => {
  const [long, now] = ['12,345,678,901', '1,234,567'];
  const [wide, own, planned] = [long, now, '000000'].map(v => columnOf(['a'], v)) as [number, number, number];
  /** The left margin past which a column of this width no longer fits. */
  const limit = (width: number) => 320 - 2 * width - 4;
  const text = (left: number) => 'i'.repeat(Math.round((left - 14) / inFace('', 'i')));
  /** By the largest value: the wide column fits, its own does, only the planned one does, none does. */
  const labels: Record<number, string> = {
    5: '5',
    6: text((limit(wide) + limit(own)) / 2),
    7: text((limit(own) + limit(planned)) / 2),
    8: text(limit(planned) + 20),
  };
  const y: Axis = {
    domain: 'nice',
    label: '',
    scale: (_, extent) => ({ lo: 0, hi: 10, ticks: [{ value: 5, label: labels[extent()[1]]! }] }),
  };
  const made = (most: number) => {
    const n = named(
      { a: [1, most, 5] },
      {
        el: uiHost(),
        format: v => (v === 5 ? long : now),
        options: { width: 320, margin: { top: 10, bottom: 10 }, y, use: [legendOf({}, false)] },
      },
    );
    const state = () => {
      if (standing(n) !== 'names') return standing(n);
      const value = n.rows()[0]!.lastElementChild!;
      return [n.c.margin().right - 4, value.scrollWidth > value.clientWidth ? 'cut' : 'whole'];
    };
    const step = (v: number) => {
      n.data({ a: [1, v, 5] });
      return state();
    };
    return { ...n, state, step };
  };
  const n = made(2);
  expect(n.state()).toEqual([wide, 'whole']);
  n.chart.update({ view: { x: [0, 6] } });
  expect([2, 6, 2, 7, 6, 2, 7, 2].map(n.step)).toEqual([
    [wide, 'whole'],
    [own, 'whole'],
    [wide, 'whole'],
    [planned, 'cut'],
    [own, 'whole'],
    [wide, 'whole'],
    [planned, 'cut'],
    [wide, 'whole'],
  ]);
  expect([8, 6, 2].map(n.step)).toEqual(['legend', 'legend', 'legend']);
  // As far from the plot as it is with none given.
  n.chart.update({ y: { ...y, tickPadding: 8 } });
  expect(n.state()).toEqual([own, 'whole']);
  n.chart.update({ view: undefined });
  expect(n.state()).toEqual([wide, 'whole']);
  n.chart.update({ view: { x: [0, 6] }, y });
  expect(n.state()).toEqual([own, 'whole']);

  // A width that never fitted is not one to come back to.
  const cut = made(6);
  expect(cut.state()).toEqual([planned, 'cut']);
  cut.chart.update({ view: { x: [0, 6] } });
  expect(cut.state()).toEqual([own, 'whole']);
  expect(cut.step(2)).toEqual([own, 'whole']);
});

const DAYS = [0, 45, 90].map(d => Date.UTC(2024, 0, 1 + d));
const UNIT = { domain: [0, 1], label: '' } satisfies Axis;
test.each<[string, Axis, Axis, 'names' | 'legend', number[]?]>([
  [
    'the unit of its dates',
    time({ label: '', unit: 'day', every: 15 }),
    time({ label: '', unit: 'year' }),
    'names',
    DAYS,
  ],
  ['a step', ticked(UNIT, { step: 0.125 }), ticked(UNIT, { step: 0.5 }), 'names'],
  ['a most of ticks', ticked(UNIT, { maxTicks: 20 }), ticked(UNIT, { maxTicks: 2 }), 'names'],
  ['ticks where it had none', ticked(UNIT, { step: 0.125 }), ticked(UNIT, [0, 1]), 'names'],
  ['another domain', UNIT, { ...UNIT, domain: [0, 10] }, 'legend'],
  ['other ticks', ticked(UNIT, [0, 0.125]), ticked(UNIT, [0, 1]), 'legend'],
  [
    'other categories',
    band({ label: '', categories: ['a long one', 'b'], keys: [1, 2] }),
    band({ label: '', categories: ['a', 'b', 'c'], keys: [1, 2, 3] }),
    'legend',
  ],
])('the legend chosen for lack of height under an x axis given %s: %#', (_, from, to, stands, x = [0, 1]) => {
  const names = ['a', 'b', 'c', 'd', 'e'];
  const made = (axis: Axis, height: number) =>
    named(Object.fromEntries(names.map((id, i) => [id, x.map(() => i)])), {
      x,
      el: uiHost(),
      options: {
        height,
        margin: { top: 10, left: 10 },
        x: { ...axis, rotate: -90 },
        use: [fallback],
      },
    });
  const [low, high] = [to, from].map(axis => made(axis, 300).c.margin().bottom) as [number, number];
  expect(high - low).toBeGreaterThan(4);
  const height = Math.round(10 + names.length * LINE + (low + high) / 2);
  expect(standing(made(to, height))).toBe('names');
  const n = made(from, height);
  expect(standing(n)).toBe('legend');
  n.chart.update({ x: { ...to, rotate: -90 } });
  expect(standing(n)).toBe(stands);
});

type Formatted = ControllerProps & { format: (v: number) => string; narrow?: boolean };
/** A chart from the controller that reads `format` live, as an easy chart reads a tooltip's functions. */
const reformatted = (format: Formatted['format'], width = 900, focused?: string) => {
  const el = uiHost();
  const told = vi.fn();
  const letGo = vi.fn();
  const read = vi.fn();
  let now = format;
  const { mark, feature } = endNames(() => {
    read();
    return {
      series: new Map(
        ['a', 'b'].map((id, i) => [id, { ys: [1, 2 + i], totals: [1, 2 + i], format: v => now(v) }]),
      ),
      name: true,
      value: true,
    };
  });
  const marks = [
    line({ x: [0, 10], y: [1, 2], color: RED, label: 'a' }),
    line({ x: [0, 10], y: [1, 3], color: BLUE, label: 'b' }),
    mark,
  ];
  let c!: Internals;
  const build: Build<Formatted> = p => ({
    options: { ...FRAME, width: p.width ?? width, marks },
    features: 0,
    texts: p.format,
    adopt: () => void (now = p.format),
    use: () => {
      now = p.format;
      return [feature, fallback, () => ({ letGo, destroy() {} }), grab(i => (c = i))];
    },
  });
  const easy = create<Formatted>(el, { format, focused, onLayout: told }, build);
  const rows = () => [...el.querySelectorAll<HTMLElement>('[role=button]')].map(e => e.textContent);
  told.mockClear();
  return { easy, chart: easy.chart, c, told, letGo, read, rows };
};

test('a new format whose text stays inside the six digits lays nothing out, and one longer does once, with onLayout told', () => {
  const n = reformatted(() => '1', 900, 'a');
  const { right } = n.c.margin();
  for (const text of ['12', '123456']) {
    n.read.mockClear();
    n.easy.update({ format: () => text });
    expect(n.rows()).toEqual([`a ${text}`, `b ${text}`]);
    expect([n.c.margin().right, n.read.mock.calls.length]).toEqual([right, 1]);
  }
  expect(n.told).not.toHaveBeenCalled();
  n.easy.update({ format: () => '12,345,678' });
  expect(n.rows()).toEqual(['a 12,345,678', 'b 12,345,678']);
  const wide = columnOf(['a', 'b'], '12,345,678') + 4;
  expect(n.c.margin().right).toBe(wide);
  expect(n.told).toHaveBeenCalledTimes(1);
  const layout = n.told.mock.lastCall![0] as { margin: Margin; xPx(v: number): number };
  expect([layout.margin.right, layout.xPx(10)]).toEqual([wide, 900 - wide]);
  for (const text of ['87,654,321', '7']) {
    n.easy.update({ format: () => text });
    expect([n.rows()[0], n.c.margin().right]).toEqual([`a ${text}`, wide]);
  }
  expect(n.told).toHaveBeenCalledTimes(1);
  expect(n.letGo).not.toHaveBeenCalled();
  expect(n.easy.chart).toBe(n.chart);
  n.easy.destroy();
});

test('a new format is laid out with a new focus, and written where the update laid out by itself', () => {
  const n = reformatted(() => '1');
  n.easy.update({ format: () => '12,345,678', focused: 'b' });
  expect(n.told).toHaveBeenCalledTimes(1);
  expect(n.rows()[0]).toBe('a 12,345,678');
  n.easy.update({ format: () => '123,456,789', width: 880 });
  expect(n.told).toHaveBeenCalledTimes(2);
  const wide = columnOf(['a', 'b'], '123,456,789') + 4;
  expect([n.rows()[0], n.c.margin().right]).toEqual(['a 123,456,789', wide]);
  const layout = n.told.mock.lastCall![0] as { width: number; xPx(v: number): number };
  expect([layout.width, layout.xPx(10)]).toEqual([880, 880 - wide]);
  n.easy.destroy();
});

test('a value that is cut lays nothing out again until a new format could fit, and the legend never makes way for one', () => {
  const huge = 'EUR 1,234,567,890,123,456';
  const n = reformatted(() => huge, 320);
  const planned = n.c.margin().right;
  expect(planned).toBe(columnOf(['a', 'b']) + 4);
  n.read.mockClear();
  n.easy.update({ format: () => `${huge}.00` });
  expect([n.rows()[0], n.read.mock.calls.length]).toEqual([`a ${huge}.00`, 1]);
  expect(n.told).not.toHaveBeenCalled();
  n.easy.update({ format: () => '1,234,567' });
  expect(n.c.margin().right).toBeGreaterThan(planned);
  expect(n.told).toHaveBeenCalledTimes(1);
  n.easy.destroy();

  const low = reformatted(() => huge, 150);
  low.easy.update({ format: () => '1' });
  expect(low.told).not.toHaveBeenCalled();
  expect(low.c.margin().right).toBe(16);
  low.easy.destroy();
});

test.each([1, 2.5])(
  'a PNG at scale %s has the stub, the ink and the thin dashed line of a name where the screen shows them',
  async scale => {
    const theme = { ...light, muted: BLUE, text: '#000000' };
    const ys = { a: [NaN, 5, 5, NaN, NaN], b: [1, 1, 1, 1, 1] };
    const n = named(ys, { x: [0, 1, 2, 9, 10], el: uiHost(), options: { theme, grid: false } });
    expect(n.seen()[0]).toEqual(['a 5', yAt(5), 'dashed', 'dot']);
    const png = await decode(await toBlob(n.chart, { scale }));
    expect([png.width, png.height]).toEqual([400 * scale, 300 * scale]);
    const of = (e: Element) => {
      const [r, o] = [e.getBoundingClientRect(), n.el.firstElementChild!.getBoundingClientRect()];
      return { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top };
    };
    const inside = (e: Element, is: (p: number[]) => boolean) => {
      const r = of(e);
      let count = 0;
      for (let y = Math.floor(r.top * scale); y < r.bottom * scale; y++)
        for (let x = Math.floor(r.left * scale); x < r.right * scale; x++) if (is(png.at(x, y))) count++;
      return count;
    };
    const dark = ([r, g, b]: number[]) => r! < 110 && g! < 110 && b! < 110;
    const blue = ([r, g, b]: number[]) => b! > 200 && r! < 160 && g! < 160;
    const [stub, name, value] = [...n.rows()[0]!.children] as [Element, Element, Element];
    const s = of(stub);
    expect(isRed(png.at(((s.left + s.right) / 2) * scale, ((s.top + s.bottom) / 2) * scale))).toBe(true);
    expect(inside(name, dark)).toBeGreaterThan(0);
    expect(inside(value, dark)).toBeGreaterThan(0);

    const [from, , to] = thinOf(n, 0) as [number, number, number, number];
    const along = Array.from({ length: Math.floor((to - from - 12) * scale) }, (_, i) =>
      [-1, 0, 1].some(d => blue(png.at((from + 6) * scale + i, yAt(5) * scale + d))),
    );
    const runs = (on: boolean) => along.filter((v, i) => v === on && along[i - 1] !== on).length;
    expect(runs(true)).toBeGreaterThan(10);
    expect(runs(false)).toBeGreaterThan(10);
  },
);

/** What a chart shows at the right and above, as the picture is taken: toBlob() calls the encoder while it is laid out. */
const inPicture = async <T>(chart: Parameters<typeof toBlob>[0], read: () => T) => {
  let got: T | undefined;
  const encode = Reflect.get(HTMLCanvasElement.prototype, 'toBlob') as (
    this: HTMLCanvasElement,
    ...given: Parameters<HTMLCanvasElement['toBlob']>
  ) => void;
  const spy = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    ...given
  ) {
    got = read();
    encode.apply(this, given);
  });
  try {
    const { all } = await decode(await toBlob(chart, { scale: 1 }));
    return [got!, all] as const;
  } finally {
    spy.mockRestore();
  }
};
const domOf = (el: HTMLElement) => el.firstElementChild!.outerHTML;
const sevenOf = () => Object.fromEntries('abcdefg'.split('').map((id, i) => [id, [1, 2, i]]));

test('above a navigator a PNG keeps the legend the screen shows, though its taller plot has room for the names', async () => {
  const n = named(sevenOf(), { options: { height: 179, use: [fallback, navigator()] } });
  const was = domOf(n.el);
  expect(standing(n)).toBe('legend');
  const [shows, all] = await inPicture(n.chart, () => [standing(n), n.c.margin().bottom]);
  expect(shows).toEqual(['legend', 10]);
  const plain = plot(host(), {
    ...FRAME,
    height: 179,
    marks: n.c.listed().filter(k => k.type === 'line'),
    use: [legend()],
  });
  const want = (await decode(await toBlob(plain, { scale: 1 }))).all;
  expect(all.length === want.length && all.every((v, i) => v === want[i])).toBe(true);
  expect(domOf(n.el)).toBe(was);
  expect(standing(named(sevenOf(), { options: { height: 179, use: [fallback] } }))).toBe('names');
});

/** A y axis whose ticks are `wide` where the plot has the strip's room too. */
const growing = (wide: string): Axis => ({
  domain: [0, 10],
  label: '',
  scale: (_axis, _extent, room) => ({
    lo: 0,
    hi: 10,
    ticks: [{ value: 0, label: room!.length > 240 ? wide : '0' }],
  }),
});

test('above a navigator a PNG keeps the names, also where its wider ticks leave them less than their fit', async () => {
  const el = uiHost();
  const [margin, y] = [{ top: 10, bottom: 10 }, growing('W'.repeat(20))];
  const n = named(
    { a: [1, 2, 5], b: [1, 2, 8] },
    { el, options: { margin, y, use: [fallback, navigator()] } },
  );
  const [was, right] = [domOf(el), n.c.margin().right];
  expect(standing(n)).toBe('names');
  const [{ shows, there, places, ends }] = await inPicture(n.chart, () => ({
    shows: standing(n),
    there: { ...n.c.margin() },
    places: n.places() as number[],
    ends: [5, 8].map(v => n.c.yPx(v)),
  }));
  expect(400 - there.left - there.right).toBeLessThan(right - 4);
  expect([shows, there.right]).toEqual(['names', right]);
  close(places, ends);
  expect(domOf(el)).toBe(was);
});

test.each([
  ['a given right margin', {}, { margin: { ...FRAME.margin, right: 120 } }],
  ['a second axis with a title', { y2: { titled: true } }, { y2: { ...Y2, label: 'Second axis' } }],
] as const)(
  'above a navigator a PNG of a chart with %s has the column of the screen',
  async (_, names, options) => {
    const n = named(
      { a: [1, 2, 5], b: [100, 200, 800] },
      {
        el: uiHost(),
        names,
        each: { b: 'y2' in names ? { yAxis: 'y2' } : {} },
        options: { width: 900, ...options, use: [fallback, navigator()] },
      },
    );
    const read = () => [standing(n), n.c.margin().right, ...n.rows().map(e => [e.style.left, e.style.width])];
    const was = [domOf(n.el), read()];
    expect(was[1]![0]).toBe('names');
    expect((await inPicture(n.chart, read))[0]).toEqual(was[1]);
    expect([domOf(n.el), read()]).toEqual(was);
  },
);

test('above a navigator a PNG keeps the width of the column where its plot has room for a value cut on the screen', async () => {
  const names = 'abcdefgh'.split('');
  const ys = Object.fromEntries(names.map((id, i) => [id, [1, 2, i]]));
  const long = '1,234,567.89';
  const [wide, planned] = [columnOf(names, long), columnOf(names)];
  const entries = names.reduce((sum, s) => sum + 16 + inFace('', s), 7 * 14);
  // As above: a legend on one row beside the planned column and on two beside the wide one.
  const left = Math.floor(900 - (planned + 4) - entries - (wide - planned) / 2);
  const n = named(ys, {
    el: uiHost(),
    format: () => long,
    options: {
      width: 900,
      height: 8 * LINE + 20 + 24 + 48,
      margin: { top: 10, bottom: 10, left },
      use: [legend(), navigator()],
    },
  });
  const read = () => [standing(n), n.c.margin().right, n.rows()[0]!.style.width];
  const was = [domOf(n.el), read()];
  expect(was[1]).toEqual(['names', planned + 4, `${planned - 8}px`]);
  expect((await inPicture(n.chart, read))[0]).toEqual(was[1]);
  expect([domOf(n.el), read()]).toEqual(was);
  // The next layout decides as if no picture had been taken.
  n.chart.update({ dim: 0.5, y: { ...FRAME.y } });
  expect(read()).toEqual(was[1]);
});

const throwing = () => {
  let left: number[] = [];
  const mark: Mark = {
    type: 'throwing',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({
      paint() {
        if (!left.length || --left[0]!) return;
        left.shift();
        throw new Error('paint failed');
      },
    }),
  };
  return { mark, fail: (...at: number[]) => (left = at), rest: () => left.length };
};

test.each([
  ['taken', undefined, [], undefined],
  ['too large, once it is laid out', 1e6, [], 'the picture would be'],
  ['whose own paint throws', 1, [1], 'paint failed'],
  ['after which the screen paints at the second attempt', 1, [3], undefined],
  ['after which the screen fails to paint once more', 1, [3, 1], 'paint failed'],
  ['after which the screen fails to paint to the end', 1, [3, 1, 1], 'paint failed'],
] as const)(
  'a picture %s leaves the names, their focus and the held one as they were, and tells the app nothing',
  async (_, scale, fails, wrong) => {
    const told = vi.fn();
    const { mark, fail, rest } = throwing();
    const n = named(
      { a: [1, 2, 5], b: [9, 9, 5], c: [0, 0, 5] },
      { options: { marks: [mark], use: [fallback, navigator()], onHiddenChange: told, onViewChange: told } },
    );
    const placed = n.places();
    const spot = spotOf(n, 0);
    clickUnder(n.el, ...spot);
    n.rows()[1]!.focus();
    const was = domOf(n.el);
    told.mockClear();
    for (const type of ['focusin', 'focusout']) n.el.addEventListener(type, told);
    fail(...fails);
    const blob = toBlob(n.chart, { scale });
    await (wrong ? expect(blob).rejects.toThrow(wrong) : blob);
    expect(rest()).toBe(0);
    expect(domOf(n.el)).toBe(was);
    expect(stripOf(n.el)).toBeDefined();
    expect(document.activeElement).toBe(n.rows()[1]);
    expect(told).not.toHaveBeenCalled();
    clickUnder(n.el, ...spot);
    expect(told).toHaveBeenLastCalledWith([]);
    expect(n.places()).toEqual(placed);
    await toBlob(n.chart, { scale: 1 });
    expect(n.places()).toEqual(placed);
  },
);

test.each([
  ['taken', 1, [], undefined],
  ['too large, once it is laid out', 1e6, [], 'the picture would be'],
  ['whose own paint throws', 1, [1], 'paint failed'],
] as const)(
  'a picture %s, whose legend has no room for the focused entry, gives it the focus back',
  async (_, scale, fails, wrong) => {
    const { mark, fail, rest } = throwing();
    const el = uiHost();
    const n = named(
      { alpha: [1, 2, 5], beta: [1, 2, 8] },
      {
        el,
        options: {
          margin: { top: 10, bottom: 10 },
          y: growing('W'.repeat(22)),
          marks: [mark],
          use: [legend({ rows: 1 }), navigator()],
        },
      },
    );
    const entry = () => entriesOf(el).find(e => e.textContent === 'beta');
    expect(standing(n)).toBe('names');
    entry()!.focus();
    const was = domOf(el);
    const box = entry()!.parentElement!.parentElement!;
    const went: EventTarget[] = [];
    el.addEventListener('focusin', e =>
      went.push(e.target === entry() ? e.target! : (e.target as Element).parentElement!),
    );
    fail(...fails);
    const blob = toBlob(n.chart, { scale });
    await (wrong ? expect(blob).rejects.toThrow(wrong) : blob);
    expect(rest()).toBe(0);
    expect(went).toEqual([box, entry()]);
    expect(document.activeElement).toBe(entry());
    expect(domOf(el)).toBe(was);
  },
);

test('names held where they were clicked stand by their ends in the taller plot of a PNG, in the order of the screen', async () => {
  const use = [navigator()];
  const n = named({ a: [1, 2, 5], b: [9, 9, 5] }, { options: { use } });
  const nice = named(
    { a: [0, 0, 100], b: [0, 0, 20] },
    { options: { y: { domain: 'nice', label: '' }, use } },
  );
  for (const k of [n, nice]) k.rows()[0]!.click();
  const was = [n.places(), nice.places()];
  const [[middle, places]] = await inPicture(n.chart, () => [n.c.yPx(5), n.places()] as const);
  expect(middle).toBe(yAt(5));
  expect(places).toEqual([middle - LINE / 2, middle + LINE / 2]);
  expect((await inPicture(nice.chart, nice.places))[0]).toEqual([18, 18 + LINE]);
  expect([n.places(), nice.places()]).toEqual(was);
  expect(was).toEqual([
    [126 - LINE / 2, 126 + LINE / 2],
    [18, 18 + LINE],
  ]);
});

test('a name beside an explicit legend and its entry light one series each in turn, there and back', () => {
  const n = named(
    { a: [2, 2, 2], b: [8, 8, 8] },
    { options: { dim: 0.3, grid: false, use: [legend()] }, more: { width: 4 } },
  );
  const lit = () => [2, 8].map(v => pixel(n.el, 100, n.c.yPx(v))[3]! > 200);
  const over = (e: Element) => e.dispatchEvent(new PointerEvent('pointermove', middleOf(e)));
  const entries = () => entriesOf(n.el).filter(e => e.getAttribute('role') === 'button');
  const [entry, name] = [(i: number) => entries()[i]!, (i: number) => n.rows()[i]!];
  for (const [e, want] of [
    [name(0), [true, false]],
    [entry(1), [false, true]],
    [name(1), [false, true]],
    [entry(0), [true, false]],
    [name(0), [true, false]],
    [n.c.canvas, [true, true]],
  ] as const) {
    over(e);
    expect(lit()).toEqual(want);
    // An update looks the pointer up in both lists again.
    n.chart.update({});
    expect(lit()).toEqual(want);
  }
  for (const [e, want] of [
    [name(0), 'false'],
    [entry(0), 'true'],
    [entry(1), 'false'],
    [name(1), 'true'],
  ] as const) {
    e.click();
    expect(e.getAttribute('aria-pressed')).toBe(want);
    expect(entries().map(k => k.getAttribute('aria-pressed'))).toEqual(
      n.rows().map(k => k.getAttribute('aria-pressed')),
    );
  }
});
