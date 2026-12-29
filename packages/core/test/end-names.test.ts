import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';

import { area, band, dark, dots, fonts, light, line, monotoneX, plot } from '../src/index.js';
import type { Axis, Col, Internals, Mark, Options } from '../src/index.js';
import { endNames, type EndNames, type EndRows } from '../src/features/endNames.js';
import type { Margin, Span } from '../src/types.js';
import { BLUE, fitted, GREEN, grab, inFace, isRed, RED, rgb, tickValues } from './core-support.js';
import { at, clickUnder, host, middleOf, pixel, runOf, snapshot, uiHost } from './helpers.js';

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
  format?: (v: number) => string;
};

function named(ys: Record<string, Col>, given: Given = {}) {
  const { x = X, mark = line, more, format = String, el = given.el ?? host() } = given;
  const rowsOf = (of: Record<string, Col>, totals = of) =>
    new Map(
      Object.entries(of).map(([id, y]): [string, EndRows] => [id, { ys: y, totals: totals[id]!, format }]),
    );
  const marksOf = (of: Record<string, Col>, along = x): Mark[] =>
    Object.entries(of).map(([label, y], i) =>
      (mark as typeof line)({ x: along, y, label, color: COLORS[i]!, ...more }),
    );
  const now: EndNames = {
    series: rowsOf(ys, given.totals),
    name: true,
    value: true,
    left: true,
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
  const rows = () => [...el.querySelectorAll<HTMLElement>('[role=button],[role=group]')];
  /** Each name as [text, middle], with its thin line's style where it has one, and 'dot' beside it where it has that. */
  const seen = () =>
    rows().map((e, i) => {
      const [thin, dot] = [...e.parentElement!.children].slice(2 * i) as [HTMLElement, HTMLElement];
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
  const s = (rows()[0]!.parentElement!.children[2 * i] as HTMLElement).style;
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
  const n = named({ Germany: [1, 2, 7], Italy: [3, 4, 2.5] }, { el: uiHost() });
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
    expect(stub.getBoundingClientRect().left - chart.left).toBeCloseTo(400 - right + 8, 3);
    expect(stub.getBoundingClientRect().width).toBe(10);
    expect([getComputedStyle(name).fontWeight, getComputedStyle(value).fontWeight]).toEqual(['400', '700']);
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(chart.right - 4);
    expect(getComputedStyle(row).color).toBe(rgb(light.text));
  }
});

test('the column is as wide as the parts it writes, and as the longest value once that passes six digits', () => {
  const right = (names: Given['names'], format?: Given['format'], options?: Given['options']) =>
    named({ Germany: [1, 2, 7] }, { el: uiHost(), names, format, options }).c.margin().right;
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

test('a margin the app gave stays exact, and another keeps the first x label on the chart', () => {
  // The first tick stands inside the plot, so a wider right side moves its label to the left.
  const x: Axis = {
    domain: [0, 10],
    label: '',
    scale: () => ({ lo: 0, hi: 10, ticks: [{ value: 1, label: 'the first of September' }] }),
  };
  const y = { ...FRAME.y, hidden: true };
  for (const rotate of [undefined, -45, 45]) {
    const made = (margin: Partial<Margin>, names: Given['names']) => {
      const options = { margin, x: { ...x, rotate }, y };
      return named({ Germany: [1, 2, 3] }, { el: uiHost(), names: { rotate, ...names }, options });
    };
    const free = made({}, { left: false });
    const { left, right } = free.c.margin();
    // What the core alone gives where the right margin is that one from the start.
    const core = made({ right }, { left: true, right: true });
    expect(left).toBeCloseTo(core.c.margin().left, 6);
    expect(made({ left: 20 }, { left: true }).c.margin()).toMatchObject({ left: 20, right });
    expect(made({ right: 150 }, { left: false, right: true }).c.margin().right).toBe(150);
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
});

test('a chart made with no room writes its names once it has some, and again after it had none', () => {
  const n = named({ a: [1, 2, 5], b: [1, 1, 5] }, { options: { width: 0, height: 0 } });
  const root = n.el.firstElementChild as HTMLElement;
  expect([root.style.visibility, n.rows().length]).toEqual(['hidden', 0]);
  for (const size of [
    { width: 400, height: 300 },
    { width: 40, height: 300 },
    { width: 400, height: 300 },
  ]) {
    n.chart.update(size);
    expect(root.style.visibility).toBe(size.width === 40 ? 'hidden' : '');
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
