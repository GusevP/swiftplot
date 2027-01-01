import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  a11y,
  animate,
  band,
  bare,
  brush,
  bar,
  crosshair,
  dots,
  errorBars,
  hoverFocus,
  legend,
  light,
  line,
  log,
  monotoneX,
  nearestOnLine,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  plot,
  sharedZero,
  table,
  ticked,
  time,
  toBlob,
  tooltip,
  zoom,
} from '../src/index.js';
import type {
  Axis,
  BarOptions,
  Feature,
  Hover,
  Internals,
  Layout,
  Mark,
  Options,
  Smooth,
} from '../src/index.js';
import type { Span, View } from '../src/types.js';
import { lineChart, mount } from '../src/charts/index.js';
import {
  host,
  pixel,
  hover,
  press,
  release,
  click,
  tap,
  entriesOf,
  middleOf,
  tipOf,
  decode,
  tipLines,
  reddish,
  bluish,
  runOf,
} from './helpers.js';
import { dataOf, groupOf, keys, viewData } from './keyboard.js';
import {
  ABC,
  BLUE,
  BLUE_PIXEL,
  BOTH,
  CATEGORY,
  FIRST,
  GREEN,
  INK,
  type Lit,
  type Place,
  RED,
  RED_PIXEL,
  SECOND,
  SPOTS,
  WHITE_TEXT,
  barLabels,
  bubble,
  curved,
  easeClock,
  eased,
  fakeClock,
  flat,
  frame,
  grab,
  imageOf,
  internalsOf,
  laidOut,
  lastMark,
  leave,
  level,
  linesAt,
  nice,
  padded,
  partway,
  ringAt,
  sameImage,
  second,
  series,
  seriesAB,
  settling,
  spots,
  textOf,
  twoBars,
  twoLines,
  windowed,
  xText,
  xTip,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('bars of 140,000 alternating colours on a 16-bit depth buffer keep every row, the later on top, and a focused row over all', () => {
  const { prototype } = WebGL2RenderingContext;
  const native = <K extends 'getParameter' | 'depthRange'>(name: K) =>
    Object.getOwnPropertyDescriptor(prototype, name)!.value as WebGL2RenderingContext[K];
  const [getParameter, depthRange] = [native('getParameter'), native('depthRange')];
  // WebGL cannot ask for a 16-bit depth buffer; this context reports 16 bits and keeps depths to that step.
  vi.spyOn(prototype, 'getParameter').mockImplementation(function (this: WebGL2RenderingContext, p: number) {
    return p === this.DEPTH_BITS ? 16 : getParameter.call(this, p);
  });
  vi.spyOn(prototype, 'depthRange').mockImplementation(function (this: WebGL2RenderingContext, near, far) {
    const q = (v: number) => Math.round(v * 65535) / 65535;
    depthRange.call(this, q(near), q(far));
  });
  const n = 140_000;
  const column = (...set: [row: number, value: number][]) => {
    const c = new Float64Array(n).fill(NaN);
    for (const [i, v] of set) c[i] = v;
    return c;
  };
  const colors = Array.from({ length: n }, (_, i) => (i % 2 ? BLUE : RED));
  const marks = [
    bar({
      x1: column([0, 1], [255, 6], [256, 6], [301, 2]),
      x2: column([0, 5], [255, 8], [256, 8], [301, 3]),
      y: column([0, 1], [255, 1], [256, 1], [301, 1]),
      color: RED,
      colors,
      label: 'a',
    }),
  ];
  const { el } = windowed({
    marks,
    dim: 0.2,
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => '' })],
  });
  expect([pixel(el, 15, 50, 1), pixel(el, 25, 50, 1), pixel(el, 70, 50, 1)]).toEqual([
    RED_PIXEL,
    BLUE_PIXEL,
    RED_PIXEL,
  ]);
  hover(el, 15, 50);
  expect(pixel(el, 25, 50, 1)).toEqual(RED_PIXEL);
  const rows = Array.from({ length: 302 }, (_, i) => i);
  const chosen = windowed({ marks, selected: [{ id: 'a', rows }] }).el;
  expect([pixel(chosen, 15, 50, 1), pixel(chosen, 25, 50, 1), pixel(chosen, 70, 50, 1)]).toEqual([
    RED_PIXEL,
    BLUE_PIXEL,
    RED_PIXEL,
  ]);
}, 60_000);

test.each([1, 2])(
  'at dpr %i a line with hit answers within 20 px of a segment with the nearer end, and nothing past 20 px or with no hit',
  dpr => {
    vi.stubGlobal('devicePixelRatio', dpr);
    onTestFinished(() => void vi.unstubAllGlobals());
    const { chart } = internalsOf({
      marks: [
        line({ x: [0, 10], y: [0.5, 0.5], color: RED, hit: nearestOnLine }),
        line({ x: [0, 10], y: [0.9, 0.9], color: BLUE }),
      ],
    });
    expect(chart.hit(30, 120, 20)).toMatchObject({ row: 0, x: 0, y: 0.5, distance: 19.25 });
    expect(chart.hit(170, 80, 20)).toMatchObject({ row: 1, x: 10, y: 0.5 });
    expect([chart.hit(30, 122, 20), chart.hit(30, 20, 20)]).toEqual([null, null]);
    expect(chart.hit(30, 100.5, 0)).toMatchObject({ row: 0, distance: 0 });
  },
);

test('a step line answers in the middle of a plateau with the row that starts it, and on a riser with the last row at its x', () => {
  const { chart } = internalsOf({
    width: 400,
    marks: [
      line({ x: [0, 5, 5, 10], y: [0.25, 0.5, 0.75, 0.75], curve: 'step', color: RED, hit: nearestOnLine }),
    ],
  });
  const row = (px: number, py: number) => chart.hit(px, py, 20)?.row ?? null;
  expect([row(100, 150), row(200, 120), row(200, 60), row(300, 50), row(100, 120)]).toEqual([
    0,
    2,
    2,
    2,
    null,
  ]);
});

test('a sparse smooth line answers on the curve it draws, away from the chord between its points', () => {
  const { chart } = internalsOf({
    width: 400,
    height: 400,
    marks: [line({ x: [0, 5, 6], y: [0, 1, 0], curve: monotoneX, color: RED, hit: nearestOnLine })],
  });
  // Half-way along the first cubic, 22 px from the chord between (0, 400) and (200, 0).
  expect(chart.hit(100, 150, 20)).toMatchObject({ row: 1 });
  expect(chart.hit(100, 150, 20)!.distance).toBeLessThan(1);
});

test('a custom Smooth answers where its cubic is drawn, x controls and all', () => {
  const pulled: Smooth = {
    trace(path, xs, ys, n) {
      for (let k = 1; k < n; k++)
        path.bezierCurveTo(xs[k - 1]!, ys[k - 1]!, xs[k - 1]!, ys[k]!, xs[k]!, ys[k]!);
    },
    sample: (x, y, a, t) => y[a - 1]! + t * (y[a]! - y[a - 1]!),
  };
  const { chart } = internalsOf({
    width: 400,
    height: 400,
    marks: [line({ x: [0, 10], y: [0, 1], curve: pulled, color: RED, hit: nearestOnLine })],
  });
  // From (0, 400) to (400, 0) with controls (0, 400) and (0, 0): drawn through (50, 200), not (200, 200).
  expect(chart.hit(50, 200, 2)!.distance).toBeLessThan(1);
  expect(chart.hit(200, 200, 2)).toBeNull();
});

test('three rows 0, 100, 0 in one pixel column answer at the spike with the middle one', () => {
  const { chart } = internalsOf({
    y: { domain: [0, 100], label: '' },
    marks: [line({ x: [0, 5, 5.01, 5.02, 10], y: [0, 0, 90, 0, 0], color: RED, hit: nearestOnLine })],
  });
  expect(chart.hit(100, 22, 20)).toMatchObject({ row: 2, y: 90 });
  expect(chart.hit(100, 198, 20)?.row).toBe(1);
});

test('a gap answers nothing, and with join the bridge answers with the input row', () => {
  const x = [0, 2, 5, 8, 10];
  const y = [0.5, 0.5, NaN, 0.5, 0.5];
  const gap = internalsOf({ marks: [line({ x, y, color: RED, hit: nearestOnLine })] }).chart;
  expect([gap.hit(100, 100, 20), gap.hit(50, 100, 20)?.row]).toEqual([null, 1]);
  const { chart } = internalsOf({ marks: [line({ x, y, color: RED, hit: nearestOnLine, join: true })] });
  expect([chart.hit(90, 100, 20)?.row, chart.hit(110, 100, 20)?.row, chart.hit(190, 100, 20)?.row]).toEqual([
    1, 3, 4,
  ]);
  expect([chart.row(lastMark(chart), 3), chart.row(lastMark(chart), 2)]).toEqual([
    { x: 8, y: 0.5, distance: 0, row: 3, px: 160, py: 100 },
    null,
  ]);
});

test.each([false, true])(
  'a gap at a repeated x answers with the row on the pointer’s side of it, with join %s',
  join => {
    const x = [0, 5, 5, 5, 10];
    const linear = internalsOf({
      marks: [line({ x, y: [0.2, 0.2, NaN, 0.8, 0.8], color: RED, hit: nearestOnLine, join })],
    });
    expect(linear.chart.hit(95, 160, 20)).toMatchObject({ row: 1, y: 0.2, distance: 0 });
    expect(linear.chart.hit(105, 40, 20)).toMatchObject({ row: 3, y: 0.8 });
    const step = internalsOf({
      marks: [line({ x, y: [0.2, 0.5, NaN, 0.8, 0.8], curve: 'step', color: RED, hit: nearestOnLine, join })],
    });
    expect(step.chart.hit(100, 130, 20)).toMatchObject({ row: 1, y: 0.5 });
    expect(step.chart.hit(150, 40, 20)).toMatchObject({ row: 3, y: 0.8 });
  },
);

test('a smooth line with a gap answers with the row of the nearer end on each side of it', () => {
  const { chart } = internalsOf({
    marks: [
      line({
        x: [0, 4, 5, 6, 10],
        y: [0.2, 0.3, NaN, 0.7, 0.8],
        curve: monotoneX,
        color: RED,
        hit: nearestOnLine,
      }),
    ],
  });
  expect([chart.hit(75, 142, 20)?.row, chart.hit(125, 62, 20)?.row, chart.hit(195, 42, 20)?.row]).toEqual([
    1, 3, 4,
  ]);
});

test('a line answers where it shows: not past the top of the plot, nor wholly above it', () => {
  const { chart } = internalsOf({
    marks: [
      line({ x: [0, 10], y: [0.5, 1.5], color: RED, hit: nearestOnLine }),
      line({ x: [0, 10], y: [1.05, 1.05], color: BLUE, hit: nearestOnLine }),
    ],
  });
  expect(chart.hit(60, 45, 20)).toMatchObject({
    row: 0,
    distance: expect.closeTo(Math.SQRT1_2 * 5 - 0.75, 5),
  });
  // The blue line is 12 px above the pointer, past the plot's top.
  expect(chart.hit(10, 2, 20)).toBeNull();
  // The red line leaves the plot at (100, 0); the pointer's foot on the whole segment, (105, -5), is past it.
  expect(chart.hit(112, 2, 20)).toMatchObject({
    row: 1,
    distance: expect.closeTo(Math.hypot(12, 2) - 0.75, 5),
  });
  expect(chart.hit(112, 2, 10)).toBeNull();
  // This one enters through the bottom at (100, 200); the foot (95, 205) is before it.
  const rising = internalsOf({
    marks: [line({ x: [0, 10], y: [-0.5, 0.5], color: RED, hit: nearestOnLine })],
  }).chart;
  expect(rising.hit(88, 198, 20)).toMatchObject({
    row: 0,
    distance: expect.closeTo(Math.hypot(12, 2) - 0.75, 5),
  });
});

test.each(
  (['smooth', 'step', 'join'] as const).flatMap(kind => [
    [kind, 0, 2000],
    [kind, 2000, 0],
  ]),
)('a %s hit line on x %i to %i weighs only the columns within reach of the pointer', (kind, from, to) => {
  const n = 2000;
  const { chart } = internalsOf({
    width: n,
    x: { domain: [from, to], label: '' },
    marks: [
      line({
        x: Array.from({ length: n }, (_, i) => i),
        y: Array.from({ length: n }, (_, i) => (i % 4 === 3 ? NaN : 0.5)),
        curve: kind === 'join' ? 'linear' : curved(kind),
        join: kind === 'join',
        color: RED,
        hit: nearestOnLine,
      }),
    ],
  });
  const hypot = vi.spyOn(Math, 'hypot');
  onTestFinished(() => hypot.mockRestore());
  expect(chart.hit(1000.2, 105, 20)).toMatchObject({ row: 1000, distance: expect.closeTo(4.25, 1) });
  expect(hypot.mock.calls.length).toBeLessThan(3000);
});

test('a long sparse smooth line answers on its curve between any two points and at both ends of the plot', () => {
  const n = 67;
  const mark = line({
    x: Array.from({ length: n }, (_, i) => i),
    y: Array.from({ length: n }, (_, i) => (i % 2 ? 0.8 : 0.2)),
    curve: monotoneX,
    color: RED,
    hit: nearestOnLine,
  });
  const { chart } = internalsOf({ width: 1980, x: { domain: [0, 66], label: '' }, marks: [mark] });
  for (const v of [0.05, 0.3, 10.37, 20.45, 33.81, 47.2, 65.7, 65.95]) {
    const hit = chart.hit(v * 30, (1 - (mark.sampleAtX!(v, false) as number)) * 200, 1);
    expect(hit, `at ${v}`).toMatchObject({ row: Math.round(v), distance: expect.closeTo(0, 0) });
  }
});

test.each(
  [1, 2].flatMap(dpr =>
    (['linear', 'step'] as const).flatMap(
      (curve): [number, 'linear' | 'step', [number, number], number][] => [
        [dpr, curve, [0, 10], 121],
        [dpr, curve, [10, 0], 79],
      ],
    ),
  ),
)(
  'at dpr %i a %s line on x %o with three segments in one column answers the first from the edge of its reach',
  (dpr, curve, domain, px) => {
    vi.stubGlobal('devicePixelRatio', dpr);
    onTestFinished(() => void vi.unstubAllGlobals());
    const { chart } = internalsOf({
      x: { domain, label: '' },
      marks: [
        line({
          x: [5, 5, 5, 5, 5, 5, 5, 5],
          y: [0.8, 0.7, NaN, 0.3, 0.2, NaN, 0.1, 0.05],
          curve,
          width: 2,
          color: RED,
          hit: nearestOnLine,
        }),
      ],
    });
    expect(chart.hit(px, 50, 20)).toMatchObject({ x: 5, distance: 20 });
    expect(chart.hit(px, 50, 20)!.y).toBeGreaterThan(0.6);
    expect(chart.hit(px, 50, 19)).toBeNull();
  },
);

test('between two points drawn at one place, a curve answers along its loop and one that goes nowhere does not', () => {
  const at = new Float64Array([100, 100]);
  const c = {
    n: 2,
    col: new Int32Array(at),
    start: new Int32Array([0, 1, 2]),
    lo: at,
    hi: at,
    first: at,
    last: at,
    at,
    runs: [[0, 2, 2, false]] as [number, number, number, boolean][],
  };
  const view = { dpr: 1, ox: 0, kx: 20, oy: 200, ky: 200, left: 0, top: 0, width: 200, height: 200 } as View;
  const src = { x: [5, 5], y: [0.5, 0.5] };
  const reaching = (out: number): Smooth => ({
    trace(path, xs, ys, n) {
      for (let k = 1; k < n; k++) {
        const [x0, y0, x1, y1] = [xs[k - 1]!, ys[k - 1]!, xs[k]!, ys[k]!];
        path.bezierCurveTo(x0 - out, y0 - out, x1 + out, y1 - out, x1, y1);
      }
    },
    sample: (_, y, a) => y[a]!,
  });
  const hitOf = (curve: Smooth) =>
    nearestOnLine(
      view,
      c,
      at,
      pen => (pen.moveTo(at[0]!, at[0]!, 0), curve.trace(pen, at, at, 2)),
      false,
      1.5,
      src.x,
      src.y,
      undefined,
      src,
    ).hit!;
  expect(hitOf(reaching(80))(100, 40, 5)).toMatchObject({ row: 0, x: 5, y: 0.5, distance: 0 });
  expect(hitOf(reaching(0))(100, 100, 20)).toBeNull();
});

test('line() gives a curve no two points of one pixel column: a run that has them is drawn straight', () => {
  const trace = vi.fn<Smooth['trace']>();
  const curve: Smooth = { trace, sample: (_, y, a) => y[a]! };
  const drawn = (x: number[]) => (
    trace.mockClear(),
    internalsOf({ marks: [line({ x, y: x.map(() => 0.5), curve, color: RED, hit: nearestOnLine })] })
  );
  for (const x of [
    [2.5, 5, 5, 10],
    [2.5, 4.999, 5.001, 10],
  ]) {
    expect(drawn(x).chart.hit(100, 100, 5)).toMatchObject({ distance: 0 });
    expect(trace).not.toHaveBeenCalled();
  }
  drawn([2.5, 5, 5.1, 10]);
  expect(trace.mock.lastCall![3]).toBe(4);
});

test('a lone point between gaps draws nothing and answers nothing', () => {
  const { chart } = internalsOf({
    marks: [line({ x: [0, 1, 5, 9, 10], y: [0.5, NaN, 0.5, NaN, 0.5], color: RED, hit: nearestOnLine })],
  });
  expect(chart.hit(100, 100, 20)).toBeNull();
});

test('a line answers alike on a reversed x and a log y, and gives each row its place', () => {
  const reversed = internalsOf({
    x: { domain: [10, 0], label: '' },
    marks: [line({ x: [0, 4, 10], y: [0.2, 0.8, 0.2], color: RED, hit: nearestOnLine })],
  }).chart;
  expect([
    reversed.hit(118, 42, 20)?.row,
    reversed.hit(5, 160, 20)?.row,
    reversed.hit(195, 160, 20)?.row,
  ]).toEqual([1, 2, 0]);
  const { chart } = internalsOf({
    y: log({ label: '', domain: [1, 100] }),
    marks: [line({ x: [0, 4, 10], y: [0, 1, 0], color: RED, hit: nearestOnLine })],
  });
  expect([chart.hit(82, 102, 20)?.row, chart.hit(5, 198, 20)?.row]).toEqual([1, 0]);
  expect(chart.row(lastMark(chart), 1)).toEqual({ x: 4, y: 1, distance: 0, row: 1, px: 80, py: 100 });
  const plain = internalsOf({ marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED })] }).chart;
  expect([plain.hit(30, 100, 20), plain.row(lastMark(plain), 0)]).toEqual([null, null]);
});

test('a hit line of 200,000 rows answers from its columns, reading the rows of one column of its data', () => {
  const n = 200_000;
  let reads = 0;
  let counting = false;
  const counted = (f: (i: number) => number) =>
    new Proxy(
      Array.from({ length: n }, (_, i) => f(i)),
      {
        get(target, key, receiver) {
          if (counting && typeof key === 'string' && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver);
        },
      },
    );
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const x = counted(i => i);
  const make = (shift: number) =>
    line({ x: counted(i => i + shift), y: counted(i => 0.25 + (i % 2) / 2), color: RED, hit: nearestOnLine });
  const { el, chart, made } = internalsOf({
    x: { domain: [0, n], label: '' },
    marks: [line({ x, y: counted(i => 0.25 + (i % 2) / 2), color: RED, hit: nearestOnLine })],
    use: [onHoverOf(onHover)],
  });
  counting = true;
  const hit = chart.hit(100, 100, 20)!;
  counting = false;
  expect(reads).toBeLessThan(n / 100);
  const tail = internalsOf({
    x: { domain: [0, n], label: '' },
    marks: [
      line({
        x,
        y: counted(i => (i < n / 4 ? [0.5, 0.6, 0.4, 0.55][Math.max(0, i - 49_996)]! : NaN)),
        color: RED,
        hit: nearestOnLine,
      }),
    ],
  }).chart;
  reads = 0;
  counting = true;
  const end = tail.hit(52, 100, 400)!;
  counting = false;
  expect([end.row, reads < n / 100]).toEqual([49_999, true]);
  expect(Math.abs(hit.row! / 1000 - 100)).toBeLessThanOrEqual(0.5);
  hover(el, 100, 100);
  expect(onHover.mock.lastCall![0]!.hit!.row).toBe(hit.row);
  made.update({ marks: [make(50_000)] });
  expect(Math.abs(chart.hit(100, 100, 20)!.row! / 1000 - 50)).toBeLessThanOrEqual(0.5);
});

test.each([
  ['the canvas', 1],
  ['WebGL', 20_000],
] as const)(
  'on %s a dot within reach wins over a hit line through it, whichever is declared first',
  (_, n) => {
    const through = line({ x: [0, 10], y: [0.5, 0.5], color: BLUE, hit: nearestOnLine, label: 'line' });
    for (const marks of [
      [bubble(n, 5, 3, 'dot'), through],
      [through, bubble(n, 5, 3, 'dot')],
    ]) {
      const { chart } = internalsOf({ marks });
      const label = (px: number, py: number) => chart.hit(px, py, 20)?.mark.label;
      expect([label(100, 110), label(108, 100), label(40, 100)]).toEqual(['dot', 'dot', 'line']);
    }
  },
);

test("a combo's hit line gives the bar inside it and answers between bars, in both orders", () => {
  const bars = bar({ x1: [4], x2: [6], y: [0.5], color: RED, label: 'bar' });
  const through = line({ x: [0, 10], y: [0.3, 0.3], color: BLUE, hit: nearestOnLine, label: 'line' });
  for (const marks of [
    [bars, through],
    [through, bars],
  ]) {
    const { chart } = internalsOf({ marks });
    const label = (px: number, py: number) => chart.hit(px, py, 20)?.mark.label;
    expect([label(100, 140), label(85, 140), label(40, 140)]).toEqual(['bar', 'bar', 'line']);
  }
});

test('of two hit lines the nearer answers, whichever is drawn on top', () => {
  const a = line({ x: [0, 10], y: [0.5, 0.5], color: RED, hit: nearestOnLine, label: 'a' });
  const b = line({ x: [0, 10], y: [0.45, 0.45], color: BLUE, hit: nearestOnLine, label: 'b' });
  for (const marks of [
    [a, b],
    [b, a],
  ]) {
    const { chart } = internalsOf({ marks });
    expect([chart.hit(50, 104, 20)?.mark.label, chart.hit(50, 107, 20)?.mark.label]).toEqual(['a', 'b']);
  }
});

test('a hit line answers onHover and the nearest tooltip on plot(), and its rows reach the keys and the table', async () => {
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const t = { mode: 'nearest', text: (label: string, x: number, y: number) => `${label} ${x} ${y}` } as const;
  const el = host();
  plot(el, {
    ...frame,
    width: 200,
    height: 200,
    marks: [line({ x: [0, 5, 10], y: [0.2, 0.8, 0.2], color: RED, hit: nearestOnLine, label: 'L' })],
    use: [onHoverOf(onHover), tooltip(t), a11y(t), table(t)],
  });
  hover(el, 98, 42);
  expect(onHover.mock.lastCall![0]!.hit).toMatchObject({ row: 1, x: 5, y: 0.8, px: 100, py: 40 });
  expect(tipLines(el)).toEqual(['L 5 0.8']);
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(onHover.mock.lastCall![0]).toMatchObject({ px: 100, py: 40, hit: { row: 1 } });
  expect(ringAt(el)).toEqual([expect.closeTo(100, 1), expect.closeTo(40, 1)]);
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([['L 0 0.2'], ['L 5 0.8'], ['L 10 0.2']]);
});

test('line() given hit: true, as written for 0.12, throws naming nearestOnLine, and false or none answers nothing', () => {
  const flat = { x: [0, 10], y: [0.5, 0.5], color: RED };
  expect(() => line({ ...flat, hit: true as never })).toThrow(
    new TypeError('line: hit true is the nearestOnLine import'),
  );
  for (const hit of [false, undefined] as const) {
    const { chart } = internalsOf({ marks: [line({ ...flat, hit })] });
    expect([chart.hit(30, 100, 20), chart.row(lastMark(chart), 0)]).toEqual([null, null]);
  }
});

test.each([
  ['no rows', [], []],
  ['its rows all past the right of the plot', [20, 30], [0.5, 0.5]],
])('a line with nearestOnLine and %s answers nothing', (_, x, y) => {
  const { chart } = internalsOf({
    x: { domain: [0, 10], label: '' },
    marks: [line({ x, y, color: RED, hit: nearestOnLine })],
  });
  expect([chart.hit(199, 100, 20), chart.row(lastMark(chart), 0)]).toEqual([null, null]);
});

test('a line with nearestOnLine given to mount() in marks reports its row to onHover and onClick', () => {
  const [onHover, onClick] = [vi.fn<(hover: Hover | null) => void>(), vi.fn()];
  const el = host();
  mount(el, {
    ...frame,
    width: 200,
    height: 200,
    marks: [line({ x: [0, 5, 10], y: [0.2, 0.8, 0.2], color: RED, hit: nearestOnLine })],
    onHover,
    onClick,
  });
  hover(el, 98, 42);
  expect(onHover.mock.lastCall![0]!.hit).toMatchObject({ row: 1, x: 5, y: 0.8, px: 100, py: 40 });
  click(el, 98, 42);
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 1, x: 5, y: 0.8 });
});

test.each([
  ['the canvas', 1, 0],
  ['WebGL', 15_000, 1],
])(
  'on %s the dim eases in over 150 ms, and back after 50 ms with the focused series on top until it ends',
  (_, n, nth) => {
    const { el, internals } = eased({ marks: seriesAB('label', n) });
    const [a, b, both] = [20, 80, 50].map(x => () => pixel(el, x, 45, nth)) as [
      () => number[],
      () => number[],
      () => number[],
    ];
    expect(el.querySelectorAll('canvas').length).toBe(nth + 1);
    internals.focus('A');
    expect([a(), b(), both()]).toEqual([RED_PIXEL, BLUE_PIXEL, RED_PIXEL]);
    vi.advanceTimersByTime(60);
    expect(partway(b()[3]!)).toBe(true);
    expect(both()).toEqual(RED_PIXEL);
    vi.advanceTimersByTime(100);
    expect(b()[3]).toBeCloseTo(77, -0.5);
    internals.focus(null);
    vi.advanceTimersByTime(40);
    expect(b()[3]).toBeCloseTo(77, -0.5);
    vi.advanceTimersByTime(70);
    expect(partway(b()[3]!)).toBe(true);
    expect([a(), both()]).toEqual([RED_PIXEL, RED_PIXEL]);
    vi.advanceTimersByTime(120);
    expect([a(), b(), both()]).toEqual([RED_PIXEL, BLUE_PIXEL, BLUE_PIXEL]);
  },
);

test('focus moved to another series mid-ease lights it at once, and the third series does not jump', () => {
  const { internals, alpha } = eased(ABC);
  internals.focus('A');
  vi.advanceTimersByTime(60);
  const c = alpha(0.85);
  expect(partway(c)).toBe(true);
  internals.focus('B');
  expect([alpha(0.25), alpha(0.55), alpha(0.85)]).toEqual([c, 255, c]);
  vi.advanceTimersByTime(100);
  expect([alpha(0.25), alpha(0.55), alpha(0.85)]).toEqual([77, 255, 77]);
});

test('focus lost and back within the wait changes no pixel, and lost for 50 ms starts the way back', () => {
  const { el, internals, alpha } = eased(ABC);
  internals.focus('A');
  vi.advanceTimersByTime(200);
  const held = imageOf(el);
  internals.focus(null);
  for (let i = 0; i < 3; i++) {
    expect(sameImage(imageOf(el), held)).toBe(true);
    vi.advanceTimersByTime(16);
  }
  internals.focus('A');
  expect(sameImage(imageOf(el), held)).toBe(true);
  vi.advanceTimersByTime(300);
  expect(sameImage(imageOf(el), held)).toBe(true);
  internals.focus(null);
  vi.advanceTimersByTime(49);
  expect(alpha(0.55)).toBe(77);
  vi.advanceTimersByTime(40);
  expect(partway(alpha(0.55))).toBe(true);
});

test('a focused row, the focused prop and the legend focus ease too', () => {
  const rows = eased({
    marks: [bar({ x1: [0, 4, 8], x2: [2, 6, 10], y: [1, 1, 1], color: RED, label: 'only' })],
  });
  rows.internals.focus(null, { mark: rows.internals.marks()[0]!, row: 1 });
  vi.advanceTimersByTime(60);
  expect(partway(rows.alpha(0.25, 10))).toBe(true);
  expect(rows.alpha(0.25, 50)).toBe(255);
  vi.advanceTimersByTime(100);
  expect(rows.alpha(0.25, 10)).toBe(77);

  const prop = eased(ABC);
  prop.chart.update({ focused: 'A' });
  expect(prop.alpha(0.55)).toBe(255);
  vi.advanceTimersByTime(60);
  expect(partway(prop.alpha(0.55))).toBe(true);
  vi.advanceTimersByTime(100);
  expect(prop.alpha(0.55)).toBe(77);

  const keyed = eased(ABC, [legend()]);
  const entry = [...keyed.el.querySelectorAll('span')].find(s => s.textContent === 'A')!;
  entry.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  vi.advanceTimersByTime(60);
  expect(partway(keyed.alpha(0.55))).toBe(true);
  vi.advanceTimersByTime(100);
  expect(keyed.alpha(0.55)).toBe(77);
});

test('a first paint with focused given is dimmed at once, and a focus during the entrance switches at once', async () => {
  easeClock();
  let internals!: Internals;
  const given = host();
  plot(given, { ...frame, dim: 0.3, focused: 'A', ...ABC, use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(100);
  expect(pixel(given, 5, 45)[3]).toBe(77);

  const el = host();
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    ...ABC,
    use: [animate({ duration: 600 }), grab(c => (internals = c))],
  });
  vi.advanceTimersByTime(100);
  internals.focus('A');
  expect(pixel(el, 5, 45)[3]).toBe(77);
  const wait = settling(chart);
  await vi.advanceTimersByTimeAsync(450);
  expect(wait.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(100);
  expect(wait.settled).toBe(true);
  expect(pixel(el, 50, 45)[3]).toBe(77);
});

test('an update of selected or of dim alone is painted at once, as is what a selection or focused shows once hover leaves', () => {
  const dimmed = eased(ABC);
  dimmed.internals.focus('A');
  vi.advanceTimersByTime(200);
  dimmed.chart.update({ dim: 0.6 });
  expect(dimmed.alpha(0.55)).toBe(153);

  const tip = tooltip({ mode: 'nearest', text: label => label });
  const picked = eased({ marks: twoBars() }, [hoverFocus({ mode: 'nearest' }), tip]);
  const alphas = () => [5, 45, 65, 85].map(x => pixel(picked.el, x, 75)[3]! > 200);
  picked.chart.update({ selected: [{ id: 'a', rows: [2] }] });
  expect(alphas()).toEqual([false, true, false, false]);
  hover(picked.el, 65, 75);
  vi.advanceTimersByTime(200);
  expect(alphas()).toEqual([false, false, true, true]);
  leave(picked.el);
  expect(alphas()).toEqual([false, true, false, false]);
  vi.advanceTimersByTime(300);
  expect(alphas()).toEqual([false, true, false, false]);
  picked.chart.update({ selected: [] });
  expect(alphas()).toEqual([true, true, true, true]);

  const held = eased({ ...ABC, focused: 'A' });
  held.internals.focus('B');
  vi.advanceTimersByTime(200);
  held.internals.focus(null);
  expect([held.alpha(0.25), held.alpha(0.55)]).toEqual([255, 77]);
  vi.advanceTimersByTime(300);
  expect([held.alpha(0.25), held.alpha(0.55)]).toEqual([255, 77]);
});

test('with reduced motion, in a hidden tab, with dim 1, and without animate() the dim is final at once', () => {
  const real = window.matchMedia.bind(window);
  const media = vi
    .spyOn(window, 'matchMedia')
    .mockImplementation(q =>
      q.includes('reduced-motion')
        ? ({ matches: true, addEventListener() {}, removeEventListener() {} } as never)
        : real(q),
    );
  const still = eased(ABC);
  still.internals.focus('A');
  expect(still.alpha(0.55)).toBe(77);
  media.mockRestore();

  const hidden = eased(ABC);
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  onTestFinished(() => void delete (document as { hidden?: boolean }).hidden);
  hidden.internals.focus('A');
  expect(hidden.alpha(0.55)).toBe(77);
  delete (document as { hidden?: boolean }).hidden;

  const plain = eased({ ...ABC, dim: 1 });
  plain.internals.focus('A');
  expect(plain.alpha(0.55)).toBe(255);
  expect(vi.getTimerCount()).toBe(0);

  const el = host();
  let internals!: Internals;
  plot(el, { ...frame, dim: 0.3, ...ABC, use: [grab(c => (internals = c))] });
  internals.focus('A');
  expect(pixel(el, 50, 45)[3]).toBe(77);
});

test('whenSettled waits for the ease, and for the wait before the way back, and not for a focus back within it', async () => {
  const { chart, internals, alpha } = eased(ABC);
  internals.focus('A');
  const into = settling(chart);
  await vi.advanceTimersByTimeAsync(100);
  expect(into.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(80);
  expect(into.settled).toBe(true);

  internals.focus(null);
  const back = settling(chart);
  await vi.advanceTimersByTimeAsync(150);
  expect(back.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(100);
  expect(back.settled).toBe(true);
  expect(alpha(0.55)).toBe(255);

  internals.focus('A');
  await vi.advanceTimersByTimeAsync(200);
  internals.focus(null);
  const returned = settling(chart);
  await vi.advanceTimersByTimeAsync(20);
  internals.focus('A');
  await vi.advanceTimersByTimeAsync(1);
  expect(returned.settled).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

test('a paint that throws as a new ease starts resolves whenSettled and leaves the dim where it goes', async () => {
  let broken = false;
  const failing: Mark = {
    type: 'failing',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({
      paint: () => {
        if (broken) throw new Error('paint failed');
      },
    }),
  };
  for (const back of [false, true]) {
    const { chart, internals, alpha } = eased({ marks: [...ABC.marks, failing] });
    internals.focus('A');
    if (back) {
      vi.advanceTimersByTime(200);
      internals.focus(null);
      vi.advanceTimersByTime(20);
    } else vi.advanceTimersByTime(60);
    const wait = settling(chart);
    await vi.advanceTimersByTimeAsync(1);
    expect(wait.settled).toBe(false);
    broken = true;
    expect(() => internals.focus(back ? 'B' : null)).toThrow('paint failed');
    broken = false;
    await vi.advanceTimersByTimeAsync(1);
    expect(wait.settled, String(back)).toBe(true);
    expect(internals.shade()[0], String(back)).toBe(back);
    expect(vi.getTimerCount()).toBe(0);
    expect(internals.shade()[1]).toBe(false);
    if (!back) {
      chart.update({ selected: [{ id: 'A', rows: [0] }] });
      expect(alpha(0.55)).toBe(77);
    }
    chart.destroy();
  }
});

test('toBlob prints the dim where it goes and leaves the live canvas as it was, also when it fails', async () => {
  const { el, chart, internals, alpha } = eased(ABC);
  const settled = host();
  const blue = async () => (await decode(await toBlob(chart, { scale: 1 }))).at(50, 45);
  plot(settled, { ...frame, dim: 0.3, focused: 'A', ...ABC });
  internals.focus('A');
  vi.advanceTimersByTime(60);
  const easing = imageOf(el);
  const dimmed = (
    await decode(await toBlob(plot(host(), { ...frame, dim: 0.3, focused: 'A', ...ABC }), { scale: 1 }))
  ).at(50, 45);
  expect(await blue()).toEqual(dimmed);
  expect(sameImage(imageOf(el), easing)).toBe(true);
  await expect(toBlob(chart, { scale: 1e6 })).rejects.toThrow('the picture would be');
  expect(sameImage(imageOf(el), easing)).toBe(true);
  const was = alpha(0.55);
  vi.advanceTimersByTime(16);
  expect(alpha(0.55)).toBeLessThan(was);
  expect(partway(alpha(0.55))).toBe(true);
  vi.advanceTimersByTime(200);

  internals.focus(null);
  vi.advanceTimersByTime(20);
  const waiting = imageOf(el);
  expect(await blue()).toEqual(BLUE_PIXEL);
  expect(sameImage(imageOf(el), waiting)).toBe(true);
  vi.advanceTimersByTime(300);
  expect(alpha(0.55)).toBe(255);
});

test('toBlob whose capture paint throws rejects and leaves the live canvas as it was, easing or waiting', async () => {
  let breaks = 0;
  const failing: Mark = {
    type: 'failing',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({
      paint: () => {
        if (breaks && breaks--) throw new Error('paint failed');
      },
    }),
  };
  const edge = dots({ x: [5], y: [1], r: [6], color: BLUE, label: 'D' });
  const { el, chart, internals } = eased({
    marks: [...ABC.marks, edge, failing],
    margin: { ...frame.margin, top: 10 },
  });
  const check = async () => {
    const live = imageOf(el);
    breaks = 1;
    await expect(toBlob(chart, { scale: 1 })).rejects.toThrow('paint failed');
    expect(breaks).toBe(0);
    expect(pixel(el, 50, 7)[3]).toBeGreaterThan(0);
    expect(sameImage(imageOf(el), live)).toBe(true);
  };
  internals.focus('A');
  vi.advanceTimersByTime(60);
  await check();
  vi.advanceTimersByTime(200);
  internals.focus(null);
  vi.advanceTimersByTime(20);
  await check();
});

test('a bar update mid-ease moves its bars at the settled dim, and whenSettled waits for the move', async () => {
  const pair = (top: number) => [
    bar({ x1: [1], x2: [3], y1: [0], y2: [0.4], color: RED, label: 'A' }),
    bar({ x1: [6], x2: [8], y1: [0], y2: [top], color: BLUE, label: 'B' }),
  ];
  const { chart, internals, alpha } = eased({ grid: false, marks: pair(0.4) });
  internals.focus('A');
  vi.advanceTimersByTime(60);
  expect(partway(alpha(0.2, 70))).toBe(true);
  chart.update({ marks: pair(0.8) });
  expect(alpha(0.2, 70)).toBe(77);
  const wait = settling(chart);
  await vi.advanceTimersByTimeAsync(150);
  expect([alpha(0.45, 70), alpha(0.7, 70)]).toEqual([77, 0]);
  expect(wait.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(500);
  expect(wait.settled).toBe(true);
  expect([alpha(0.7, 70), alpha(0.2, 20)]).toEqual([77, 255]);
});

test('a resize mid-ease with focused held leaves the ease running', () => {
  const { chart, alpha } = eased(ABC);
  chart.update({ focused: 'A' });
  vi.advanceTimersByTime(60);
  const was = alpha(0.55);
  chart.update({ width: 120 });
  expect(alpha(0.55)).toBe(was);
  vi.advanceTimersByTime(16);
  expect(partway(alpha(0.55))).toBe(true);
  expect(alpha(0.55)).toBeLessThan(was);
  vi.advanceTimersByTime(150);
  expect(alpha(0.55)).toBe(77);
});

test('a line update mid-ease cross-fades pictures at the settled dim, and toBlob during it prints none half dimmed', async () => {
  const { chart, internals, alpha } = eased(ABC);
  internals.focus('A');
  vi.advanceTimersByTime(60);
  chart.update({ marks: [series('A', 0.25), series('B', 0.55, BLUE), series('C', 0.95, GREEN)] });
  expect(alpha(0.55)).toBe(77);
  vi.advanceTimersByTime(100);
  expect(alpha(0.55)).toBeCloseTo(77, -0.5);
  expect(alpha(0.25)).toBe(255);
  const still = plot(host(), { ...frame, dim: 0.3, focused: 'A', ...ABC });
  const [png, want] = await Promise.all([chart, still].map(async c => decode(await toBlob(c, { scale: 1 }))));
  // Two pictures blended rest a colour step off one painted once on some rasterizers; half dimmed is ~90 steps off.
  for (const [x, y] of [
    [50, 45],
    [50, 75],
  ] as const) {
    const [got, at] = [png!.at(x, y), want!.at(x, y)];
    expect(Math.max(...got.map((v, i) => Math.abs(v - at[i]!))), `${x}, ${y}`).toBeLessThanOrEqual(1);
  }
});

test('hiding the tab during the wait or the ease ends it and resolves whenSettled', async () => {
  for (const after of [20, 100]) {
    const { chart, internals, alpha } = eased(ABC);
    internals.focus('A');
    vi.advanceTimersByTime(200);
    internals.focus(null);
    vi.advanceTimersByTime(after);
    const wait = settling(chart);
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete (document as { hidden?: boolean }).hidden;
    await vi.advanceTimersByTimeAsync(1);
    expect(wait.settled).toBe(true);
    expect(alpha(0.55)).toBe(255);
    chart.destroy();
  }
});

test('no frame is asked for once the ease ends, or once the chart is destroyed mid-ease, and a slow repaint ends it', () => {
  const { internals } = eased(ABC);
  internals.focus('A');
  vi.advanceTimersByTime(200);
  expect(vi.getTimerCount()).toBe(0);
  for (const [lost, after] of [
    [false, 60],
    [true, 20],
    [true, 100],
  ] as const) {
    const { chart, internals: other } = eased(ABC);
    other.focus('A');
    if (lost) {
      vi.advanceTimersByTime(200);
      other.focus(null);
    }
    vi.advanceTimersByTime(after);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    chart.destroy();
    expect(vi.getTimerCount(), `${lost} ${after}`).toBe(0);
  }

  let slow = false;
  const lag: Mark = {
    type: 'lag',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint: () => void (slow && vi.advanceTimersByTime(10)) }),
  };
  const { alpha, internals: lagging } = eased({ marks: [...ABC.marks, lag] });
  lagging.focus('A');
  slow = true;
  vi.advanceTimersByTime(16);
  slow = false;
  expect(alpha(0.55)).toBe(77);
  expect(vi.getTimerCount()).toBe(0);
});

test('the dim a mark is painted at is exactly dim once settled, with or without animate()', () => {
  for (const use of [[], [animate({ duration: 600 })]]) {
    easeClock();
    const seen: number[] = [];
    const probe: Mark = {
      type: 'probe',
      color: RED,
      label: 'probe',
      options: {},
      points: 0,
      channels: { x: [], y: [] },
      places: [],
      prepare: () => ({ paint: (s: number) => void seen.push(s) }),
    };
    let internals!: Internals;
    plot(host(), {
      ...frame,
      dim: 0.3,
      marks: [series('A', 0.25), probe],
      use: [...use, grab(c => (internals = c))],
    });
    vi.advanceTimersByTime(700);
    internals.focus('A');
    vi.advanceTimersByTime(200);
    expect(seen.at(-1)).toBe(0.3);
  }
});

test.each([
  ['canvas', 0],
  ['WebGL', 1],
])('maxWidth caps each bar across on the %s, a dodge together and centred, a stack as one bar', (_, nth) => {
  const col = (...v: number[]) => (nth ? padded(...v) : v);
  const one = (o: object) => bar({ x: col(0), y: col(1), color: RED, ...o } as BarOptions);
  const drawn = (marks: Mark[], o: Partial<Options> = {}) => {
    const el = host();
    plot(el, { ...CATEGORY, ...o, marks });
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    return el;
  };
  expect(runOf(drawn([one({ dodge: 'd', maxWidth: 40 })]), 50, nth)).toEqual([30, 70]);
  expect(runOf(drawn([one({ dodge: 'd' })]), 50, nth)).toEqual([10, 90]);
  const own = drawn([bar({ x1: col(-0.4), x2: col(0.4), y: col(1), color: RED, maxWidth: 40 })]);
  expect(runOf(own, 50, nth)).toEqual([30, 70]);
  const off = drawn([bar({ x1: col(-0.45), x2: col(0.05), y: col(1), color: RED, maxWidth: 10 })], {
    x: bare([-0.5, 0.5]),
  });
  expect(runOf(off, 50, nth)).toEqual([25, 35]);
  const pair = drawn([one({ dodge: 'd', maxWidth: 20 }), one({ dodge: 'd', maxWidth: 20, color: BLUE })]);
  expect([runOf(pair, 50, nth, reddish), runOf(pair, 50, nth, bluish)]).toEqual([
    [30, 50],
    [50, 70],
  ]);
  const half = (o: object) => one({ y: col(0.5), ...o });
  const stacked = drawn([
    half({ stack: 's', maxWidth: 40 }),
    half({ stack: 's', maxWidth: 40, color: BLUE }),
  ]);
  expect([runOf(stacked, 75, nth, reddish), runOf(stacked, 25, nth, bluish)]).toEqual([
    [30, 70],
    [30, 70],
  ]);
  const stacks = drawn([
    half({ stack: 'a', dodge: 'd', maxWidth: 20 }),
    half({ stack: 'a', dodge: 'd', maxWidth: 20 }),
    half({ stack: 'b', dodge: 'd', maxWidth: 20, color: BLUE }),
  ]);
  expect([runOf(stacks, 25, nth, reddish), runOf(stacks, 75, nth, bluish)]).toEqual([
    [30, 50],
    [50, 70],
  ]);
  const lying = drawn(
    [bar({ x: col(1), y: col(0), dodge: 'd', horizontal: true, color: RED, maxWidth: 40 })],
    { x: bare([0, 1]), y: bare([-0.5, 0.5]) },
  );
  expect(runOf(lying, 50, nth, undefined, true)).toEqual([30, 70]);
  expect(runOf(drawn([one({ dodge: 'd', maxWidth: 40, gap: 4 })]), 50, nth)).toEqual([30, 66]);
  expect(runOf(drawn([one({ dodge: 'd', maxWidth: 0 })]), 50, nth)).toEqual([50, 51]);
  expect(runOf(drawn([one({ dodge: 'd', maxWidth: 2, gap: 4 })]), 50, nth)).toEqual([49, 50]);
  const thin = drawn([bar({ x1: col(-0.005), x2: col(0.005), y: col(1), color: RED, gap: 4 })]);
  expect(runOf(thin, 50, nth)).toEqual([50, 51]);
  const flat = drawn(
    [bar({ x: col(1), y: col(0), dodge: 'd', horizontal: true, color: RED, maxWidth: 2, gap: 4 })],
    { x: bare([0, 1]), y: bare([-0.5, 0.5]) },
  );
  expect(runOf(flat, 50, nth, undefined, true)).toEqual([49, 50]);
});

test.each([
  ['canvas', 0],
  ['WebGL', 1],
])('capped dodged bars meet with no seam at a fractional pixel density on the %s', (_, nth) => {
  const was = devicePixelRatio;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: 1.1, configurable: true });
    const col = (...v: number[]) => (nth ? padded(...v) : v);
    const el = host();
    const one = () => bar({ x: col(0), y: col(1), color: RED, dodge: 'd', maxWidth: 23 });
    plot(el, { ...frame, x: bare([-0.45, 0.55]), marks: [one(), one()] });
    const source = el.querySelectorAll('canvas')[nth]!;
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [source.width, source.height];
    const g = copy.getContext('2d')!;
    g.drawImage(source, 0, 0);
    const row = [...g.getImageData(0, 55, source.width, 1).data].filter((_, i) => i % 4 === 3);
    const [first, last] = [row.findIndex(a => a > 0), row.findLastIndex(a => a > 0)];
    expect(last - first).toBeGreaterThan(45);
    expect(row.slice(first, last + 1).every(a => a === 255)).toBe(true);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test.each([
  ['canvas', 0],
  ['WebGL', 1],
])(
  'a capped bar on the %s answers, focuses, selects and writes its label within its cap; the layout is as without',
  (_, nth) => {
    const col = (...v: number[]) => (nth ? padded(...v) : v);
    const two = (maxWidth?: number, text?: BarOptions['text']) => [
      bar({ x: col(0), y: col(0.5), color: RED, dodge: 'd', stack: 'a', maxWidth, label: 'a', text }),
      bar({ x: col(0), y: col(0.5), color: BLUE, dodge: 'd', stack: 'b', maxWidth, label: 'b' }),
    ];
    const onHover = vi.fn<(h: Hover | null) => void>();
    const onLayout = vi.fn<(l: Layout) => void>();
    const { el, chart } = windowed({
      ...CATEGORY,
      dim: 0.2,
      marks: two(20),
      use: [onHoverOf(onHover), onLayoutOf(onLayout)],
    });
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    hover(el, 10, 75);
    expect(onHover.mock.lastCall![0]?.hit).toBeNull();
    hover(el, 29, 75);
    expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 0, distance: 1, mark: { label: 'a' } });
    hover(el, 31, 75);
    expect(onHover.mock.lastCall![0]?.hit).toMatchObject({
      row: 0,
      x: expect.closeTo(-0.1),
      mark: { label: 'a' },
    });
    expect(pixel(el, 31, 75, nth)).toEqual(RED_PIXEL);
    expect(pixel(el, 25, 75, nth)[3]).toBe(0);
    hover(el, 69, 75);
    expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 0, mark: { label: 'b' } });
    hover(el, 71, 75);
    expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 0, distance: 1, mark: { label: 'b' } });
    hover(el, 90, 75);
    expect(onHover.mock.lastCall![0]?.hit).toBeNull();
    chart.update({ pointer: null, selected: [{ id: 'a', rows: [0] }] });
    expect([pixel(el, 30, 75, nth), pixel(el, 40, 75, nth)]).toEqual([INK, RED_PIXEL]);
    expect(pixel(el, 25, 75, nth)[3]).toBe(0);
    const capped = onLayout.mock.lastCall![0];
    const labelled = host();
    plot(labelled, { ...CATEGORY, marks: two(20, () => 'ab') });
    expect(barLabels(labelled).map(l => l.mid)).toEqual([40]);
    const wide = host();
    plot(wide, { ...CATEGORY, marks: two(undefined, () => 'ab') });
    expect(barLabels(wide).map(l => l.mid)).toEqual([30]);
    const uncapped = vi.fn<(l: Layout) => void>();
    windowed({ ...CATEGORY, marks: two(), use: [onLayoutOf(uncapped)] });
    expect(JSON.stringify(uncapped.mock.lastCall![0])).toBe(JSON.stringify(capped));
    const fit = (o: BarOptions) => {
      const at = host();
      plot(at, { ...frame, marks: [bar({ ...o, text: () => 'ab' })] });
      return barLabels(at).map(l => [l.mid, l.color]);
    };
    expect(fit({ x1: col(4), x2: col(6), y: col(1), color: RED })).toEqual([[50, WHITE_TEXT]]);
    expect(fit({ x1: col(4), x2: col(6), y: col(1), color: RED, maxWidth: 4 })).toEqual([[50, '']]);
    const lying = { x: col(8), y1: col(0.4), y2: col(0.6), color: RED };
    expect(fit(lying).map(l => l[1])).toEqual([WHITE_TEXT]);
    expect(fit({ ...lying, maxWidth: 10 }).map(l => l[1])).toEqual(['']);
  },
);

test('a bar morphs between two caps on the canvas, and past MORPH_MAX or on WebGL the cross-fade ends on the capped bar', () => {
  fakeClock();
  const col = (v: number, n: number) => Object.assign(new Float64Array(n).fill(NaN), [v]);
  const at = (maxWidth: number, n: number) =>
    bar({ key: 'a', x: col(0, n), y: col(1, n), dodge: 'd', color: RED, maxWidth });
  const moving = (n: number) => {
    const el = host();
    const chart = plot(el, { ...CATEGORY, marks: [at(20, n)], use: [animate({ duration: 600 })] });
    vi.advanceTimersByTime(700);
    chart.update({ marks: [at(60, n)] });
    vi.advanceTimersByTime(150);
    return el;
  };
  for (const n of [1, 2_000]) {
    const el = moving(n);
    const [l, r] = runOf(el, 50);
    expect([l! > 20 && l! < 40, r! > 60 && r! < 80]).toEqual([true, true]);
    vi.advanceTimersByTime(700);
    expect(runOf(el, 50)).toEqual([20, 80]);
  }
  for (const [n, nth] of [
    [2_001, 0],
    [10_000, 1],
  ] as const) {
    const el = moving(n);
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    vi.advanceTimersByTime(700);
    expect(runOf(el, 50, nth)).toEqual([20, 80]);
  }
});

test('a capped bar shared by two WebGL plots of different widths repaints the first where its hit is', () => {
  const shared = bar({
    x1: padded(1, 6),
    x2: padded(4, 9),
    y: padded(1, 1),
    color: BLUE,
    maxWidth: 20,
    label: 'a',
  });
  const [el, wide] = [host(), host()];
  const onHover = vi.fn<(h: Hover | null) => void>();
  const chart = plot(el, {
    ...frame,
    dim: 0.2,
    marks: [shared],
    use: [
      onHoverOf(onHover),
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
    ],
  });
  plot(wide, { ...frame, width: 200, marks: [shared] });
  expect(runOf(wide, 50, 1, bluish)).toEqual([40, 60]);
  hover(el, 16, 50);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 0 });
  expect([runOf(el, 50, 1, bluish), pixel(el, 75, 50, 1)[3]]).toEqual([[15, 35], 51]);
  leave(el);
  chart.update({ selected: [{ id: 'a', rows: [0] }] });
  expect([runOf(el, 50, 1, bluish), pixel(el, 15, 50, 1), pixel(el, 25, 50, 1)]).toEqual([
    [16, 34],
    INK,
    BLUE_PIXEL,
  ]);
});

test('WebGL bars resolve a translucent outline once per selection, however many rows are selected', () => {
  const el = host();
  const shared = bar({ x1: padded(1, 5), x2: padded(2, 6), y: padded(0.5, 1), color: BLUE, label: 'a' });
  const chart = plot(el, { ...frame, theme: { ...light, text: 'rgba(255, 0, 0, 0.5)' }, marks: [shared] });
  plot(host(), { ...frame, width: 200, marks: [shared] });
  const Real = OffscreenCanvas;
  let made = 0;
  vi.stubGlobal(
    'OffscreenCanvas',
    class extends Real {
      constructor(w: number, h: number) {
        super(w, h);
        made++;
      }
    },
  );
  const upload = vi.spyOn(WebGL2RenderingContext.prototype, 'bufferData');
  const count = (rows: number[]) => {
    made = 0;
    upload.mockClear();
    chart.update({ selected: [{ id: 'a', rows }] });
    return [made, upload.mock.calls.length];
  };
  expect(count([])).toEqual([0, 0]);
  expect(count([0])).toEqual([1, 0]);
  expect(count([...Array(1_000).keys()])).toEqual([1, 0]);
  const ring = pixel(el, 50, 50, 1);
  expect([ring[0]! > ring[2]!, ring[3]]).toEqual([true, 255]);
});

test('bar() marks of one dodge or stack with different caps all take the least, also after one is hidden', () => {
  const one = (label: string, color: string, o: object) =>
    bar({ x: [0], y: [0.5], color, label, ...o } as BarOptions);
  const drawn = (marks: Mark[]) => windowed({ ...CATEGORY, marks });
  for (const other of [40, undefined]) {
    const { el } = drawn([
      one('a', RED, { dodge: 'd', maxWidth: 20 }),
      one('b', BLUE, { dodge: 'd', maxWidth: other }),
    ]);
    expect([runOf(el, 75, 0, reddish), runOf(el, 75, 0, bluish)]).toEqual([
      [30, 50],
      [50, 70],
    ]);
  }
  const { el, chart } = drawn([
    one('a', RED, { stack: 's', maxWidth: 20 }),
    one('b', BLUE, { stack: 's', maxWidth: 40 }),
  ]);
  expect([runOf(el, 75, 0, reddish), runOf(el, 25, 0, bluish)]).toEqual([
    [40, 60],
    [40, 60],
  ]);
  chart.update({ hidden: ['b'] });
  expect(runOf(el, 75, 0, reddish)).toEqual([40, 60]);
  const dodged = drawn([
    one('a', RED, { dodge: 'd', maxWidth: 20 }),
    one('b', BLUE, { dodge: 'd', maxWidth: 40 }),
  ]);
  dodged.chart.update({ hidden: ['b'] });
  expect(runOf(dodged.el, 75, 0, reddish)).toEqual([40, 60]);
});

test.each([
  ['canvas', 0],
  ['WebGL', 1],
])('a capped bar holds its cap as the %s zooms in and out, and shrinks under it', (_, nth) => {
  const col = (...v: number[]) => (nth ? padded(...v) : v);
  const { el, chart } = windowed({
    ...frame,
    x: bare([-2, 2]),
    marks: [bar({ x: col(0), y: col(1), dodge: 'd', color: RED, maxWidth: 40 })],
  });
  expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
  expect(runOf(el, 50, nth)).toEqual([40, 60]);
  const upload = vi.spyOn(WebGL2RenderingContext.prototype, 'bufferData');
  chart.update({ view: { x: [-0.1, 0.1] } });
  expect(runOf(el, 50, nth)).toEqual([30, 70]);
  chart.update({ view: { x: [-0.15, 0.1] } });
  expect(runOf(el, 50, nth)).toEqual([40, 80]);
  chart.update({ view: { x: [-0.3, 0.2] } });
  expect(runOf(el, 50, nth)).toEqual([40, 80]);
  expect(upload).not.toHaveBeenCalled();
  upload.mockRestore();
});

test('a WebGL zoom under a binding cap cuts no columns until a hit asks for one', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el, chart } = windowed({
    ...frame,
    x: bare([-2, 2]),
    marks: [bar({ x: padded(0), y: padded(1), dodge: 'd', color: RED, maxWidth: 40 })],
    use: [onHoverOf(onHover)],
  });
  const n = padded(0).length;
  const from = vi.spyOn(Float64Array, 'from');
  const cuts = () => from.mock.calls.filter(([c]) => (c as unknown as Float64Array).length === n).length;
  chart.update({ view: { x: [-0.1, 0.1] } });
  chart.update({ view: { x: [-0.15, 0.1] } });
  expect([runOf(el, 50, 1), cuts()]).toEqual([[40, 80], 0]);
  hover(el, 60, 50);
  expect([onHover.mock.lastCall![0]?.hit, cuts()]).toMatchObject([{ row: 0, x: 0 }, 2]);
  from.mockRestore();
});

test('maxWidth takes 0 or more: a negative, infinite or NaN one, or a string, throws, on a dodge and alone', () => {
  for (const maxWidth of [-1, Number.NaN, Infinity, -Infinity, '2'])
    for (const o of [
      { x: [0], y: [1] },
      { x: [0], y: [1], dodge: 'd' },
      { x1: [0], x2: [1], y: [1] },
    ]) {
      expect(() => bar({ ...o, color: RED, maxWidth } as BarOptions)).toThrow(/^maxWidth takes 0 or more$/);
      const { el, chart } = windowed({ ...CATEGORY, marks: [bar({ ...o, color: RED } as BarOptions)] });
      const before = runOf(el, 50);
      expect(() => chart.update({ marks: [bar({ ...o, color: RED, maxWidth } as BarOptions)] })).toThrow(
        /^maxWidth takes 0 or more$/,
      );
      expect(runOf(el, 50)).toEqual(before);
    }
  for (const maxWidth of [0, 0.5, 1e9])
    expect(() => bar({ x: [0], y: [1], color: RED, maxWidth })).not.toThrow();
});

const tickedAt = (axis: Axis, extent: [number, number], locale?: string) =>
  axis.scale!(axis, () => extent, undefined, undefined, locale).ticks;
const ruled = line({ x: [21, 63], y: [0.2, 0.8], color: RED });

test('ticked() draws exactly its ticks and grid lines, in any order and once each, with the bounds the axis has without it', () => {
  const axis: Axis = { label: '', domain: 'nice' };
  const plain = laidOut({ x: axis, marks: [ruled] }).layout().x!;
  const { el, layout } = laidOut({
    x: ticked(axis, [65, 40, 20, 30, 40, 99]),
    grid: 'x',
    marks: [ruled],
  });
  const shown = layout().x!;
  expect(shown.domain).toEqual(plain.domain);
  expect(shown.domain).toEqual([20, 65]);
  expect(shown.ticks).toEqual([
    { value: 20, label: '20' },
    { value: 30, label: '30' },
    { value: 40, label: '40' },
    { value: 65, label: '65' },
  ]);
  expect(textOf(el, '99')).toBeUndefined();
  const xPx = layout().xPx!;
  expect(pixel(el, Math.round(xPx(30)), 5)[3]).toBeGreaterThan(0);
  expect(pixel(el, Math.round(xPx(35)), 5)[3]).toBe(0);
  expect(pixel(el, Math.round(xPx(25)), 5)[3]).toBe(0);
});

test('ticked() draws eleven touching labels where step thins them, and an empty list draws none', () => {
  const values = Array.from({ length: 11 }, (_, i) => i);
  const drawn = (x: Axis) => {
    const el = host();
    plot(el, { ...frame, width: 200, margin: undefined, x, y: { ...frame.y, hidden: true }, marks: [] });
    return values.filter(v => textOf(el, String(v))).length;
  };
  expect(drawn(ticked({ domain: [0, 10], label: '' }, { step: 1 }))).toBeLessThan(11);
  expect(drawn(ticked({ domain: [0, 10], label: '' }, values))).toBe(11);
  expect(drawn(ticked({ domain: [0, 10], label: '' }, []))).toBe(0);
});

test('ticked() in a zoom window draws only the ticks inside it, on x, y and y2, a reversed y too', () => {
  const list = [0, 2, 4, 6, 8, 10];
  const { layout } = laidOut({
    x: ticked({ domain: [0, 10], label: '' }, list),
    y: ticked({ domain: [10, 0], label: '' }, list),
    y2: ticked({ domain: [0, 10], label: '' }, [5]),
    view: { x: [2, 6], y: [3, 9] },
  });
  const values = (a?: Layout['x']) => a!.ticks.map(t => t.value);
  expect(values(layout().x)).toEqual([2, 4, 6]);
  expect(values(layout().y)).toEqual([8, 6, 4]);
  expect(values(layout().y2)).toEqual([5]);
});

test('ticked() labels by format, turns with rotate and draws nothing hidden', () => {
  const el = host();
  const x = ticked({ domain: [0, 10], label: '', format: v => `${v}%`, rotate: 45 }, [3, 7]);
  plot(el, { ...frame, width: 200, margin: undefined, x, marks: [] });
  expect(textOf(el, '3%').style.transform).toContain('rotate(45deg)');
  expect(textOf(el, '7')).toBeUndefined();
  const hidden = laidOut({ x: { ...x, hidden: true } });
  expect(hidden.layout().x!.ticks).toEqual([]);
  expect(textOf(hidden.el, '3%')).toBeUndefined();
});

test('ticked(log()) puts real values at their logarithms with real labels, and refuses one at or below zero', () => {
  const axis = ticked(log({ label: '', domain: [1, 100] }), [30, 1, 3, 10, 1000]);
  expect(tickedAt(axis, [1, 100])).toEqual([
    { value: 0, label: '1' },
    { value: Math.log10(3), label: '3' },
    { value: 1, label: '10' },
    { value: Math.log10(30), label: '30' },
  ]);
  expect(axis.col([100])).toEqual([2]);
  for (const v of [0, -1])
    expect(() => ticked(log({ label: '' }), [1, v])).toThrow('ticked() takes a list of finite values');
});

test("ticked(time()) writes dates with no time at midnights in the axis' zone, the time when one is off it, the locale's text and format", () => {
  const day = Date.UTC(2026, 0, 1);
  const utc = ticked(time({ label: '' }), [day, Date.UTC(2026, 1, 1)]);
  expect(tickedAt(utc, [day, Date.UTC(2026, 2, 1)]).map(t => t.label)).toEqual([
    'Jan 1, 2026',
    'Feb 1, 2026',
  ]);
  const timed = ticked(time({ label: '' }), [day, day + 13.5 * 36e5]);
  expect(tickedAt(timed, [day, day + 864e5]).map(t => t.label)).toEqual([
    'Jan 1, 2026 00:00',
    'Jan 1, 2026 13:30',
  ]);
  const paris = Date.UTC(2025, 11, 31, 23);
  const zoned = ticked(time({ label: '', timeZone: 'Europe/Paris' }), [paris]);
  expect(tickedAt(zoned, [paris, paris + 864e5]).map(t => t.label)).toEqual(['Jan 1, 2026']);
  const off = ticked(time({ label: '', timeZone: 'Europe/Paris' }), [day]);
  expect(tickedAt(off, [day, day + 864e5]).map(t => t.label)).toEqual(['Jan 1, 2026 01:00']);
  const second = ticked(time({ label: '' }), [day, day + 61e3]);
  expect(tickedAt(second, [day, day + 864e5]).map(t => t.label)).toEqual([
    'Jan 1, 2026 00:00:00',
    'Jan 1, 2026 00:01:01',
  ]);
  const local = new Date(2026, 0, 1).getTime();
  const system = ticked(time({ label: '', utc: false }), [local]);
  expect(tickedAt(system, [local, local + 864e5]).map(t => t.label)).toEqual(['Jan 1, 2026']);
  const de = new Intl.DateTimeFormat('de', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  expect(tickedAt(utc, [day, Date.UTC(2026, 2, 1)], 'de').map(t => t.label)).toEqual([
    de.format(day),
    de.format(Date.UTC(2026, 1, 1)),
  ]);
  const iso = (v: number) => new Date(v).toISOString().slice(0, 10);
  const formatted = ticked(time({ label: '', format: iso }), [day]);
  expect(tickedAt(formatted, [day, day + 864e5]).map(t => t.label)).toEqual(['2026-01-01']);
});

test('ticked() hands format only its own values on time() and log(), and writes a tick 1 ms past midnight with its time', () => {
  const only = (want: number, label: string) => (v: number) => {
    if (v !== want) throw new Error(`format got ${v}`);
    return label;
  };
  const dated = ticked(time({ label: '', domain: [0, 864e5], format: only(1, 'one') }), [1]);
  expect(tickedAt(dated, [0, 864e5])).toEqual([{ value: 1, label: 'one' }]);
  const logged = ticked(log({ label: '', domain: [1, 100], format: only(10, 'ten') }), [10]);
  expect(tickedAt(logged, [1, 100])).toEqual([{ value: 1, label: 'ten' }]);
  const past = ticked(time({ label: '' }), [0, 1]);
  expect(tickedAt(past, [0, 864e5]).map(t => t.label)).toEqual(['Jan 1, 1970 00:00', 'Jan 1, 1970 00:00']);
  expect(tickedAt(ticked(time({ label: '' }), [0]), [0, 864e5]).map(t => t.label)).toEqual(['Jan 1, 1970']);
  const de = new Intl.DateTimeFormat('de', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  expect(tickedAt(past, [0, 864e5], 'de').map(t => t.label)).toEqual([de.format(0), de.format(1)]);
});

test('ticked(time()) writes the time of day only when a tick drawn inside the axis is off midnight', () => {
  const day = Date.UTC(2026, 0, 1);
  const end = Date.UTC(2026, 0, 31);
  const outside = ticked(time({ label: '' }), [
    day - 12.5 * 36e5 + 30e3,
    day,
    Date.UTC(2026, 0, 15),
    Date.UTC(2026, 1, 3, 12),
  ]);
  expect(tickedAt(outside, [day, end]).map(t => t.label)).toEqual(['Jan 1, 2026', 'Jan 15, 2026']);
  const de = new Intl.DateTimeFormat('de', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  expect(tickedAt(outside, [day, end], 'de').map(t => t.label)).toEqual([
    de.format(day),
    de.format(Date.UTC(2026, 0, 15)),
  ]);
  const atEnd = ticked(time({ label: '' }), [day, end - 36e5]);
  expect(tickedAt(atEnd, [day, end - 36e5]).map(t => t.label)).toEqual([
    'Jan 1, 2026 00:00',
    'Jan 30, 2026 23:00',
  ]);
  expect(tickedAt(outside, [Date.UTC(2026, 5, 1), Date.UTC(2026, 6, 1)])).toEqual([]);
});

test('ticked() of a ticked axis draws its own list alone and does not recurse', () => {
  const axis: Axis = { domain: [0, 10], label: '' };
  const twice = ticked(ticked(axis, [1]), [2]);
  expect(tickedAt(twice, [0, 10])).toEqual([{ value: 2, label: '2' }]);
  expect(twice.scale === ticked(axis, [2]).scale).toBe(true);
});

test('ticked() gives its ticks from the low end of the axis to the high, on a reversed domain and a log of a base below 1 too', () => {
  const values = (a: Axis, extent: [number, number]) => tickedAt(a, extent).map(t => t.label);
  expect(values(ticked({ domain: [10, 0], label: '' }, [2, 8, 5]), [0, 1])).toEqual(['8', '5', '2']);
  expect(values(ticked(log({ label: '', base: 0.5, domain: [1, 8] }), [2, 4]), [0, 1])).toEqual(['2', '4']);
});

test("ticked() leaves out an x label that would run past the chart's edge, with its tick mark and grid line drawn", () => {
  const long = (v: number) => (v === 9.5 ? 'a long end label' : String(v));
  const x = ticked({ domain: [0, 10], label: '', format: long }, [4, 9.5]);
  const { el, layout } = laidOut({ x, grid: 'x', view: { x: [2, 10] } });
  expect(layout().x!.ticks.map(t => t.value)).toEqual([4, 9.5]);
  expect(textOf(el, '4')).toBeDefined();
  expect(textOf(el, 'a long end label')).toBeUndefined();
  expect(pixel(el, Math.round(layout().xPx!(9.5)), 5)[3]).toBeGreaterThan(0);
});

test('ticked() on a half-open domain builds and updates, as the probe of plot() calls it with no room or number text', () => {
  const axis = (list: number[]) => ticked({ domain: [0, 'nice'], label: '' }, list);
  const { chart, layout } = laidOut({ y: axis([1, 2]), marks: [flat(3.2)] });
  expect(layout().y!.domain).toEqual([0, 3.5]);
  expect(layout().y!.ticks.map(t => t.value)).toEqual([1, 2]);
  chart.update({ y: axis([3]) });
  expect(layout().y!.ticks.map(t => t.value)).toEqual([3]);
});

test('ticked(): an equal copy of the list sends nothing, and a new list redraws the axis without preparing the marks', () => {
  let prepares = 0;
  let paints = 0;
  const mark: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint: () => paints++ }),
  };
  const el = host();
  const x = (list: number[]) => ticked({ domain: [0, 10], label: '' }, list);
  const chart = plot(el, { ...frame, width: 200, x: x([2, 4]), marks: [mark] });
  [prepares, paints] = [0, 0];
  chart.update({ x: x([4, 2, 4]) });
  expect([prepares, paints]).toEqual([0, 0]);
  chart.update({ x: x([5]) });
  expect(prepares).toBe(0);
  expect(textOf(el, '5')).toBeDefined();
  expect(textOf(el, '2')).toBeUndefined();
});

/** ticked(axis, by) resolved alone on a vertical axis of so many pixels, or with no room. */
const counted = (by: object, domain: Axis['domain'], of: Span, length?: number) => {
  const a: Axis = ticked({ domain, label: '' }, by as { integer: boolean });
  const { lo, hi, ticks, lines } = a.scale!(a, () => of, length ? { length, horizontal: false } : undefined);
  return { ends: [lo, hi], ticks: ticks.map(t => t.value), lines: lines?.map(t => t.value) };
};
const multiples = (lo: number, hi: number, by: number) =>
  Array.from({ length: Math.round((hi - lo) / by) + 1 }, (_, i) => lo + i * by);

test('ticked() with integer takes no step under 1 and thins as a plain axis does, its end labelled and its grid lines kept', () => {
  const by = { integer: true };
  for (const length of [160, 400, undefined])
    expect(counted(by, 'nice', [0, 3], length)).toEqual({ ends: [0, 3], ticks: [0, 1, 2, 3] });
  expect(counted(by, 'nice', [0, 175], 130)).toEqual({
    ends: [0, 180],
    ticks: [0, 60, 120, 180],
    lines: multiples(0, 180, 20),
  });
  expect(counted(by, 'nice', [0, 175], 400)).toEqual({ ends: [0, 180], ticks: multiples(0, 180, 20) });
  expect(counted(by, 'nice', [0, 7], 90)).toEqual({
    ends: [0, 7],
    ticks: [0, 2, 4, 7],
    lines: multiples(0, 7, 1),
  });
  expect(counted(by, 'nice', [-2.5, 0.5], 400)).toEqual({ ends: [-3, 1], ticks: [-3, -2, -1, 0, 1] });
  expect(counted(by, 'nice', [0, 0], 400)).toEqual({ ends: [-1, 1], ticks: [-1, 0, 1] });
  expect(counted(by, [2.2, 2.8], [0, 1], 400)).toEqual({ ends: [2.2, 2.8], ticks: [] });
  expect(counted(by, [0, 0.5], [0, 1], 400)).toEqual({ ends: [0, 0.5], ticks: [0] });
  expect(counted({ integer: false }, 'nice', [0, 3], 400).ticks).toEqual(multiples(0, 3, 0.5));
  for (const maxTicks of [undefined, 2])
    expect(counted({ integer: true, maxTicks }, 'nice', [0, Number.MIN_VALUE], 400)).toEqual({
      ends: [0, 1],
      ticks: [0, 1],
    });
  expect(counted({ integer: true, step: 1.5 }, 'nice', [0, 5], 400).ticks).toEqual([0, 2, 4, 6]);
  expect(counted({ integer: true, step: 0.2 }, 'nice', [0, 3], 400).ticks).toEqual([0, 1, 2, 3]);
});

test('ticked() with maxTicks moves a nice end to the finest step that gives no more ticks, at any size', () => {
  const at = (n: number, domain: Axis['domain'], of: Span, length?: number) =>
    counted({ maxTicks: n }, domain, of, length);
  for (const length of [130, 400, undefined]) {
    expect(at(5, 'nice', [0, 175], length)).toEqual({ ends: [0, 200], ticks: multiples(0, 200, 50) });
    expect(at(5, 'nice', [40, 240], length)).toEqual({ ends: [0, 300], ticks: multiples(0, 300, 100) });
  }
  expect(at(5, 'nice', [0, 175], 70)).toEqual({
    ends: [0, 200],
    ticks: [0, 100, 200],
    lines: multiples(0, 200, 50),
  });
  expect(at(4, 'nice', [-175, 0], 400)).toEqual({ ends: [-200, 0], ticks: [-200, -100, 0] });
  expect(at(5, 'nice', [0, 0], 400)).toEqual({ ends: [-0.5, 0.5], ticks: [-0.5, 0, 0.5] });
  expect(at(5, [0.5, 5.6], [0, 1], 400)).toEqual({ ends: [0.5, 5.6], ticks: [1, 2, 3, 4, 5] });
  expect(at(5, [0, 'nice'], [3, 175], 400).ends).toEqual([0, 200]);
  expect(at(5, 'data', [3, 175], 400)).toEqual({ ends: [3, 175], ticks: [50, 100, 150] });
  for (const of of [
    [-1, 1],
    [-0.3, 1],
  ] as Span[])
    expect(at(2, 'nice', of, 400)).toEqual({ ends: [-1, 1], ticks: [-1, 0, 1] });
  expect(at(2, 'nice', [-3, 1], 400).ticks).toEqual([-5, 0, 5]);
  expect(at(2, 'nice', [100, 101], 400).ticks).toEqual([100, 101]);
  expect(counted({ maxTicks: 5, integer: true }, 'nice', [0, 1], 400).ticks).toEqual([0, 1]);
  expect(counted({ maxTicks: 5, integer: true }, 'nice', [0, 175], 400).ticks).toEqual(multiples(0, 200, 50));
  expect(counted({ maxTicks: 5, step: 3 }, 'nice', [0, 20], 400).ticks).toEqual([0, 6, 12, 18, 24]);
  expect(counted({ maxTicks: 9, step: 3 }, 'nice', [0, 20], 400).ticks).toEqual(multiples(0, 21, 3));
});

test('ticked() with maxTicks never passes it, whatever the data, but by one at 2 across zero, and ends where it has no finite step', () => {
  for (const n of [2, 3, 4, 5, 7, 12, 1000])
    for (const lo of [-1e9, -240, -1, -0.07, 0, 0.1 + 0.2, 40, 1e6])
      for (const span of [1e-3, 0.3, 1, 7, 99, 175, 1e5, 3e8]) {
        const { ticks, ends } = counted({ maxTicks: n }, 'nice', [lo, lo + span]);
        const across = n === 2 && ends[0]! < 0 && ends[1]! > 0;
        const name = `${n}: ${lo} + ${span}`;
        expect(ticks.length, name).toBeLessThanOrEqual(across ? 3 : n);
        expect([ticks[0], ticks.at(-1)], name).toEqual(ends);
      }
  for (const by of [{ maxTicks: 2 }, { maxTicks: 5 }, { integer: true }])
    for (const of of [
      [-Number.MAX_VALUE, Number.MAX_VALUE],
      [0, Number.MAX_VALUE],
      [0, 5e-324],
      [1e17, 1e17 + 64],
    ] as Span[]) {
      const { ends } = counted(by, 'nice', of);
      expect(ends[0]).toBeLessThanOrEqual(of[0]);
      // scale() itself gives infinite ends where the span is past the largest number.
      if (Number.isFinite(of[1] - of[0])) expect(ends.every(Number.isFinite), String(of)).toBe(true);
    }
  const reversed: Axis = { domain: [10, 0], label: '' };
  expect(counted({ maxTicks: 5 }, reversed.domain, [0, 1], 400).ends).toEqual([10, 0]);
});

test('ticked() with maxTicks near the 1000 ticks an axis holds counts them once the ends are rounded', () => {
  const at = (n: number, hi: number, domain: Axis['domain'] = 'nice') => {
    const { ends, ticks } = counted({ maxTicks: n }, domain, [0, hi]);
    return [ends[1], ticks.length, ticks.at(-1)];
  };
  expect(at(990, 989)).toEqual([989, 990, 989]);
  expect(at(990, 990)).toEqual([990, 496, 990]);
  expect(at(995, 995)).toEqual([996, 499, 996]);
  expect(at(996, 995)).toEqual([995, 996, 995]);
  for (const n of [1000, 1001, 5000]) {
    expect(at(n, 995)).toEqual([995, 996, 995]);
    expect(at(n, 998.5)).toEqual([999, 1000, 999]);
    expect(at(n, 999)).toEqual([999, 1000, 999]);
    expect(at(n, 999.5)).toEqual([1000, 501, 1000]);
    expect(at(n, 1000)).toEqual([1000, 501, 1000]);
    expect(at(n, 1001)).toEqual([1002, 502, 1002]);
    expect(at(n, 0, [0.5, 1000.4])).toEqual([1000.4, 1000, 1000]);
  }
  expect(at(5, 0, [0, 4.9999])).toEqual([4.9999, 5, 4]);
});

test('ticked() with maxTicks near the largest number keeps finite ends and ticks', () => {
  const MAX = Number.MAX_VALUE;
  for (const hi of [1.2e308, MAX])
    expect(counted({ maxTicks: 2 }, 'nice', [0, hi])).toEqual({ ends: [0, MAX], ticks: [0, 1e308] });
  expect(counted({ maxTicks: 4 }, 'nice', [0, MAX])).toEqual({
    ends: [0, MAX],
    ticks: [0, 5e307, 1e308, 1.5e308],
  });
  expect(counted({ maxTicks: 2 }, 'nice', [-1e307, 1.6e308])).toEqual({
    ends: [-1e308, MAX],
    ticks: [-1e308, 0, 1e308],
  });
});

test('ticked() with maxTicks ends on finite ticks within it at every size a number has, the smallest too', () => {
  const at = (n: number, domain: Axis['domain'], of: Span) => counted({ maxTicks: n }, domain, of);
  expect(at(2, 'nice', [0, 6e-323])).toEqual({ ends: [0, 1e-322], ticks: [0, 1e-322] });
  expect(at(2, 'nice', [1e-322, 1.3e-322])).toEqual({ ends: [1e-322, 1.5e-322], ticks: [1e-322, 1.5e-322] });
  expect(at(3, 'nice', [0, 1.5e-323])).toEqual({ ends: [0, 2e-323], ticks: [0, 1e-323, 2e-323] });
  expect(at(2, [0, 6e-323], [0, 1])).toEqual({ ends: [0, 6e-323], ticks: [0, 5e-323] });
  for (const size of [5e-324, 1e-323, 1.5e-323, 1e-322, 1e-320, 1e-308, 1e-300, 1e-9, 1, 1e15, 1e300, 1e307])
    for (const n of [2, 3, 5, 989, 1000])
      for (const by of [{}, { integer: true }, { step: size }, { step: size, integer: true }])
        for (const [a, b] of [
          [0, 1],
          [0, 12],
          [1, 4],
          [-1, 2],
          [-12, 0],
          [0.5, 1000],
        ] as Span[]) {
          const of: Span = [a * size, b * size];
          if (!Number.isFinite(of[1] - of[0])) continue;
          const { ends, ticks } = counted({ ...by, maxTicks: n }, 'nice', of);
          const name = `${n} ${JSON.stringify(by)}: ${of.join()}`;
          const across = n === 2 && ends[0]! < 0 && ends[1]! > 0;
          expect(ticks.length, name).toBeLessThanOrEqual(across ? 3 : n);
          expect([...ends, ...ticks].every(Number.isFinite), name).toBe(true);
          expect(
            ticks.every((t, i) => !i || t > ticks[i - 1]!),
            name,
          ).toBe(true);
          expect(ends[0]! <= of[0] && ends[1]! >= of[1], name).toBe(true);
        }
});

test('ticked() with integer and maxTicks goes on y2 with sharedZero and under zoom, and update() changes each', () => {
  const marks = [level([0, 175]), second([0, 3], { curve: 'linear' })];
  const { chart, layout } = laidOut({
    height: 400,
    y: ticked(nice, { maxTicks: 5 }),
    y2: { ...ticked(nice, { integer: true }), align: sharedZero },
    marks,
  });
  const values = (k: 'y' | 'y2') => layout()[k]!.ticks.map(t => t.value);
  expect([values('y'), values('y2')]).toEqual([multiples(0, 200, 50), [0, 1, 2, 3]]);
  chart.update({ y: ticked(nice, { maxTicks: 3 }) });
  expect(values('y')).toEqual([0, 100, 200]);
  chart.update({ y2: { ...nice, align: sharedZero } });
  expect(values('y2')).toEqual(multiples(0, 3, 0.5));
  chart.update({ y: ticked(nice, { integer: true, maxTicks: 3 }), view: { y: [0, 1.5] } });
  expect(values('y')).toEqual([0, 1]);
  chart.update({ view: { y: [10, 90] }, y: ticked(nice, { maxTicks: 4 }) });
  expect(layout().y!.domain).toEqual([10, 90]);
  expect(values('y')).toEqual([20, 40, 60, 80]);
  chart.update({ marks: [level([-40, 240]), second([-1, 3])], view: undefined });
  expect(values('y').length).toBeLessThanOrEqual(4);
  expect(values('y2')).toContain(0);
});

test('ticked() with integer or maxTicks takes a linear axis alone, a whole number of 2 or more, and no list after it', () => {
  const axis: Axis = { domain: [0, 10], label: '' };
  for (const [k, by] of [
    ['integer', { integer: true }],
    ['maxTicks', { maxTicks: 5 }],
  ] as const) {
    for (const a of [log({ label: '' }), time({ label: '' }), ticked(axis, [1])])
      expect(() => ticked(a, by)).toThrow(`ticked() with ${k} takes a linear axis`);
    expect(() => ticked(band({ label: '', categories: ['a'] }), by)).toThrow(
      'ticked() does not apply to categories',
    );
    expect(() => ticked(ticked(axis, by), [1])).toThrow(`ticked() does not apply with ${k}`);
    expect(() => ticked({ ...axis, ...by }, [1])).toThrow(`ticked() does not apply with ${k}`);
    expect(tickedAt(ticked(ticked(axis, by), { step: 4 }), [0, 1]).map(t => t.value)).toEqual([0, 4, 8]);
  }
  for (const bad of [1, 0, -5, 2.5, NaN, Infinity, '5'])
    expect(() => ticked(axis, { maxTicks: bad as number }), String(bad)).toThrow(
      'ticked(): maxTicks takes a whole number, 2 or more',
    );
});

test("ticked() on x goes with y2.align 'zero', and a tick list on y or y2 meets the core's throw naming it, at build and on update", () => {
  const nice: Axis = { domain: 'nice', label: '' };
  const aligned = { ...nice, align: sharedZero };
  const marks = [flat(0.5)];
  const listed = (k: string) => new RegExp(`^y2\\.align sharedZero does not apply with a tick list on ${k}$`);
  const draw = (y: Axis, y2: Axis) => () =>
    plot(host(), { ...frame, y, y2: { ...y2, align: sharedZero }, marks });
  expect(() =>
    plot(host(), { ...frame, x: ticked(frame.x, [1]), y: nice, y2: aligned, marks }),
  ).not.toThrow();
  expect(draw(ticked(nice, [1]), nice)).toThrow(listed('y'));
  expect(draw(nice, ticked(nice, [1]))).toThrow(listed('y2'));
  expect(draw(ticked(nice, [1]), ticked(nice, [2]))).toThrow(listed('y'));
  expect(draw(ticked(nice, []), nice)).toThrow(listed('y'));
  expect(draw(ticked(ticked(nice, [1]), [2]), nice)).toThrow(listed('y'));
  expect(draw(ticked(log({ label: '' }), [1]), nice)).toThrow(
    'y2.align sharedZero needs a linear y, not log(), time() or band()',
  );
  expect(draw(nice, ticked(time({ label: '' }), [0]))).toThrow(
    'y2.align sharedZero needs a linear y2, not log(), time() or band()',
  );
  for (const data of [
    [1, 2, 3],
    [1.5, 2, 3],
  ])
    for (const yAxis of [undefined, { integer: false }]) {
      const y = lineChart.spec({ data, yAxis }).y!;
      expect(draw(y, y)).not.toThrow();
      expect(draw(ticked(y, [1, 2]), nice)).toThrow(listed('y'));
      expect(draw(y, ticked(y, [1, 2]))).toThrow(listed('y2'));
      const roomed = lineChart.spec({ data, yAxis, rules: [{ y: 5 }] }).y!;
      expect(draw(nice, roomed)).toThrow('y2.align sharedZero does not apply with room for rules on y2');
    }
  const chart = plot(host(), { ...frame, y: nice, y2: aligned, marks });
  expect(() => chart.update({ y: ticked(nice, [1]) })).toThrow(listed('y'));
  expect(() => chart.update({ y2: { ...ticked(nice, [1]), align: sharedZero } })).toThrow(listed('y2'));
});

test('ticked() takes a list of finite values, no step, unit or every, and no categories', () => {
  const axis: Axis = { domain: [0, 10], label: '' };
  const list = 'ticked() takes a list of finite values';
  for (const bad of [1, '1', null, [1, NaN], [Infinity], [1, '2'], Array(2)])
    expect(() => ticked(axis, bad as never), String(bad)).toThrow(list);
  for (const bad of [{}, Float64Array.of(2, 5)]) expect(() => ticked(axis, bad as never)).toThrow(list);
  expect(() => ticked({ ...axis, step: 1 }, [1])).toThrow('ticked() does not apply with step');
  expect(() => ticked(time({ label: '', unit: 'day' }), [1])).toThrow('ticked() does not apply with unit');
  expect(() => ticked({ ...time({ label: '' }), every: 2 }, [1])).toThrow(
    'ticked() does not apply with every',
  );
  expect(() => ticked(band({ label: '', categories: ['a'] }), [0])).toThrow(
    'ticked() does not apply to categories',
  );
});

test('step on a linear axis throws naming ticked() at build and on update; an axis with a scale of its own may carry it', () => {
  const old = (axis: object) => axis as Axis;
  const named = 'plot: step is ticked(axis, { step })';
  for (const k of ['x', 'y', 'y2'] as const)
    expect(
      () => plot(host(), { ...frame, [k]: old({ domain: [0, 10], label: '', step: 5 }), marks: [] }),
      k,
    ).toThrow(named);
  const chart = plot(host(), { ...frame, marks: [] });
  expect(() => chart.update({ y: old({ domain: [0, 1], label: '', step: 0 }) })).toThrow(named);
  for (const y of [
    old({ domain: [0, 1], label: '', step: undefined }),
    old({ ...bare([0, 1]), step: 5 }),
    old({ domain: [0, 1], label: '', step: 5, scale: () => ({ lo: 0, hi: 1, ticks: [] }) }),
  ])
    expect(() => plot(host(), { ...frame, y, marks: [] })).not.toThrow();
});

test('ticked() with a step takes a linear axis alone, steps again in place of its step, and refuses a list after it', () => {
  const axis: Axis = { domain: [0, 10], label: '' };
  const linearOnly = 'ticked() with step takes a linear axis';
  for (const a of [log({ label: '' }), time({ label: '' }), ticked(axis, [1])])
    expect(() => ticked(a, { step: 1 })).toThrow(linearOnly);
  expect(() => ticked(band({ label: '', categories: ['a'] }), { step: 1 })).toThrow(
    'ticked() does not apply to categories',
  );
  expect(() => ticked(time({ label: '', unit: 'day' }), { step: 1 })).toThrow(
    'ticked() does not apply with unit',
  );
  expect(() => ticked(ticked(axis, { step: 2 }), [1])).toThrow('ticked() does not apply with step');
  const again = ticked(ticked(axis, { step: 2 }), { step: 5 });
  expect(tickedAt(again, [0, 10]).map(t => t.value)).toEqual([0, 5, 10]);
  expect(tickedAt(ticked(bare([0, 10]), { step: 5 }), [0, 10]).map(t => t.label)).toEqual(['0', '5', '10']);
});

test('ticked() with a step ticks the axis of a spec() with rules, which keeps its room for them', () => {
  const spec = (extra: object = {}) => lineChart.spec({ data: [1, 2, 3], rules: [{ y: 5 }], ...extra });
  const y = ticked(spec().y!, { step: 2 });
  const { layout } = laidOut({ ...spec(), height: 300, y });
  expect([layout().y!.domain, layout().y!.ticks.map(t => t.value)]).toEqual([
    [0, 6],
    [0, 2, 4, 6],
  ]);
  expect(tickedAt(ticked(y, { step: 3 }), [1, 3]).map(t => t.value)).toEqual([0, 3, 6]);
  const linearOnly = 'ticked() with step takes a linear axis';
  for (const a of [
    spec({ yAxis: { scale: 'log' } }).y!,
    spec({ yAxis: { ticks: [1, 2] } }).y!,
    ticked(spec().y!, [1, 2]),
  ])
    expect(() => ticked(a, { step: 2 })).toThrow(linearOnly);
});

const OVER_RULES: [
  name: string,
  yAxis: object | undefined,
  passes: Parameters<typeof ticked>[1][],
  ticks: number[],
][] = [
  ['a list', undefined, [[1, 5]], [1, 5]],
  [
    'a list over a list',
    undefined,
    [
      [1, 2],
      [3, 5],
    ],
    [3, 5],
  ],
  ["a list over the chart's own ticks", { ticks: [1, 2] }, [[3, 5]], [3, 5]],
  ["two lists over the chart's own ticks", { ticks: [1, 2] }, [[2], [1, 5]], [1, 5]],
  ["a list of none over the chart's own ticks", { ticks: [1, 2] }, [[]], []],
  ['a list on a log axis', { scale: 'log' }, [[1, 5]], [1, 5]],
  ["a list over the chart's own ticks on a log axis", { scale: 'log', ticks: [1, 2] }, [[1, 5]], [1, 5]],
  ['a step', undefined, [{ step: 2 }], [0, 2, 4, 6]],
  ['a step over a step', undefined, [{ step: 2 }, { step: 3 }], [0, 3, 6]],
  ["a step over the chart's own", { step: 2 }, [{ step: 3 }], [0, 3, 6]],
  ['integer over a step', undefined, [{ step: 2 }, { integer: true }], [1, 2, 3, 4, 5]],
  ['maxTicks over integer', undefined, [{ integer: true }, { maxTicks: 3 }], [0, 2, 4]],
  ["maxTicks over the chart's own step", { step: 1 }, [{ maxTicks: 3 }], [0, 2, 4]],
];
test.each(OVER_RULES)('ticked() with %s on the axis of a spec() with rules', (_, yAxis, passes, ticks) => {
  const spec = lineChart.spec({ data: [1, 2, 3], rules: [{ y: 5 }, { y: 4 }], yAxis });
  const y = passes.reduce<Axis>((a, by) => ticked(a, by), spec.y!);
  const { layout } = laidOut({ ...spec, height: 300, y });
  expect(layout().y!.ticks.map(t => +t.value.toFixed(9))).toEqual(ticks);
});

test('ticked() on the axis of a spec() with rules refuses a list with a step in either order', () => {
  const on = (yAxis?: object) => lineChart.spec({ data: [1, 2, 3], rules: [{ y: 5 }], yAxis }).y!;
  for (const by of [{ step: 2 }, { integer: true }, { maxTicks: 3 }]) {
    expect(() => ticked(ticked(on(), by), [1, 2])).toThrow('ticked() does not apply with');
    expect(() => ticked(ticked(on(), [1, 2]), by)).toThrow('takes a linear axis');
    expect(() => ticked(on({ ticks: [1, 2] }), by)).toThrow('takes a linear axis');
  }
});

test('ticked() with a step: a half-open domain rounds its open end to the step on x, y and y2, and a window on y2 shows the multiples inside it', () => {
  const marks = [line({ x: [1, 23], y: [1, 23], color: RED }), second([1, 23], { x: [1, 23] })];
  const { layout } = laidOut({
    height: 300,
    width: 300,
    x: ticked({ domain: [0, 'nice'], label: '' }, { step: 7 }),
    y: ticked({ domain: ['nice', 30], label: '' }, { step: 7 }),
    y2: ticked({ domain: [0, 'data'], label: '' }, { step: 7 }),
    marks,
  });
  const l = layout();
  expect([l.x!.domain, l.x!.ticks.map(t => t.value)]).toEqual([
    [0, 28],
    [0, 7, 14, 21, 28],
  ]);
  expect([l.y!.domain, l.y!.ticks.map(t => t.value)]).toEqual([
    [0, 30],
    [0, 7, 14, 21, 28],
  ]);
  expect([l.y2!.domain, l.y2!.ticks.map(t => t.value)]).toEqual([
    [0, 23],
    [0, 7, 14, 21],
  ]);
  const zoomed = laidOut({
    height: 300,
    y2: ticked({ domain: [0, 100], label: '' }, { step: 7 }),
    view: { y2: [20, 50] },
    marks: [second([0, 100])],
  }).layout().y2!;
  expect(zoomed.ticks.map(t => t.value)).toEqual([21, 28, 35, 42, 49]);
});
const LINES: Lit = {
  mode: 'x',
  marks: twoLines,
  at: [
    [50, 75],
    [50, 25],
  ],
  app: [
    [5, 0.25],
    [5, 0.75],
  ],
};
const lights = ({ mode, marks, at }: Lit, use: Feature[] = [hoverFocus({ mode })]) => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    grid: false,
    dim: 0.3,
    marks: marks(),
    use: [grab(c => (internals = c)), ...use],
  });
  /** Which of the two series are at full strength. */
  const lit = () => at.map(([x, y]) => pixel(el, x, y)[3] === 255);
  return { el, chart, internals, lit };
};
const tipIn = (mode: 'x' | 'nearest') =>
  mode === 'x' ? xTip() : tooltip({ mode, text: label => `tip ${label}` });

const many = (n: number, ...first: number[]) => {
  const column = new Float64Array(n).fill(NaN);
  column.set(first);
  return column;
};
const barsAt = (n: number, group: string, ...at: number[]) =>
  bar({
    x1: many(n, ...at.map(x => x - 1)),
    x2: many(n, ...at.map(x => x + 1)),
    y: many(n, ...at.map(() => 0.8)),
    color: RED,
    group,
  });
test.each<[string, number, Lit['mode'], (n: number) => Mark[], Place, Place, Place]>([
  ['a line', 2, 'x', twoLines, [20, 70], [20, 75], [20, 25]],
  ...[2, 20_000].flatMap((n): [string, number, Lit['mode'], (n: number) => Mark[], Place, Place, Place][] => [
    ['a bar', n, 'nearest', n => [barsAt(n, 'a', 2), barsAt(n, 'b', 8)], [20, 50], [20, 60], [80, 60]],
    [
      'a dot',
      n,
      'nearest',
      n =>
        [2, 8].map(x =>
          dots({ x: many(n, x), y: many(n, 0.5), r: new Float64Array(n).fill(6), color: RED, group: `${x}` }),
        ),
      [20, 50],
      [20, 50],
      [80, 50],
    ],
    [
      'the bar under an error bar',
      n,
      'nearest',
      n => [
        barsAt(n, 'a', 2, 8),
        errorBars({ x: many(n, 2, 8), y1: many(n, 0.7, 0.7), y2: many(n, 0.9, 0.9), color: RED, group: 'a' }),
      ],
      [20, 25],
      [15, 60],
      [75, 60],
    ],
  ]),
])(
  'onHover and hoverFocus with no tooltip light %s of %i rows in mode %s',
  (_, n, mode, marks, at, own, other) => {
    const el = host();
    const onHover = vi.fn();
    const use = [onHoverOf(onHover), hoverFocus({ mode })];
    const chart = plot(el, { ...frame, grid: false, dim: 0.2, marks: marks(n), use });
    const strengths = () => [own, other].map(([x, y]) => pixel(el, x, y, n > 2 ? 1 : 0)[3]);
    hover(el, ...at);
    expect(strengths()).toEqual([255, 51]);
    expect(onHover.mock.lastCall![0]).toMatchObject({ px: at[0], py: at[1] });
    leave(el);
    expect(strengths()).toEqual([255, 255]);
    hover(el, ...at);
    chart.update({ dim: 1 });
    expect(strengths()).toEqual([255, 255]);
  },
);

test.each([
  ['dots', SPOTS, false],
  ['dots and a tooltip', SPOTS, true],
  ['lines', LINES, false],
  ['lines and a tooltip', LINES, true],
] as const)("a tap, a click, Escape and the app's pointer move hoverFocus on %s", (_, kind, box) => {
  const { mode, app } = kind;
  const [a, b] = kind.at;
  const { el, chart, lit } = lights(kind, [hoverFocus({ mode }), ...(box ? [tipIn(mode)] : [])]);
  const point = ([x, y]: Place) => chart.update({ pointer: { x, y } });
  const escape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  tap(el, ...a);
  expect(lit()).toEqual(FIRST);
  hover(el, ...b);
  leave(el);
  expect(lit()).toEqual(FIRST);
  host().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
  expect(lit()).toEqual(BOTH);

  tap(el, ...b);
  expect(lit()).toEqual(SECOND);
  escape();
  expect(lit()).toEqual(BOTH);

  hover(el, ...a);
  click(el, ...a);
  hover(el, ...b);
  expect(lit()).toEqual(FIRST);
  click(el, ...b);
  expect(lit()).toEqual(SECOND);
  chart.update({ dim: 0.2 });
  expect(lit()).toEqual(BOTH);
  leave(el);

  point(app[1]);
  expect(lit()).toEqual(SECOND);
  hover(el, ...a);
  expect(lit()).toEqual(FIRST);
  leave(el);
  expect(lit()).toEqual(SECOND);
  tap(el, ...a);
  expect(lit()).toEqual(FIRST);
  escape();
  expect(lit()).toEqual(SECOND);
  chart.update({ pointer: { x: app[1][0] } });
  expect(lit()).toEqual(BOTH);
  point(app[0]);
  expect(lit()).toEqual(FIRST);
  chart.update({ pointer: null });
  expect(lit()).toEqual(BOTH);
});

test.each([
  ['dots', SPOTS],
  ['lines', LINES],
] as const)('tooltip() alone lights nothing on %s', async (_, kind) => {
  const { el, internals, lit } = lights(kind, [tipIn(kind.mode), a11y(xText)]);
  const focus = vi.spyOn(internals, 'focus');
  hover(el, ...kind.at[0]);
  expect(tipOf(el)()).toBe(true);
  expect(lit()).toEqual(BOTH);
  leave(el);
  groupOf(el).focus();
  await keys('{ArrowRight}', '{Escape}');
  expect(focus).not.toHaveBeenCalled();
});

test.each([
  ['dots', SPOTS],
  ['lines', LINES],
] as const)(
  'a leave, a drag, new marks and a key press move what hoverFocus alone lights on %s',
  async (_, kind) => {
    const { mode } = kind;
    const [a, b] = kind.at;
    const text = mode === 'x' ? xText : ({ mode, text: String } as const);
    const { el, chart, internals, lit } = lights(kind, [hoverFocus({ mode }), zoom(), a11y(text)]);
    const focus = vi.spyOn(internals, 'focus');
    hover(el, ...a);
    expect(lit()).toEqual(FIRST);
    hover(el, ...b);
    expect(lit()).toEqual(SECOND);
    leave(el);
    expect(lit()).toEqual(BOTH);

    hover(el, ...a);
    press(el, 'pointerdown', ...a);
    press(el, 'pointermove', a[0] + 20, a[1]);
    expect(internals.drag.active).toBe(true);
    expect(focus.mock.lastCall![0]).toBeNull();
    release(el, a[0] + 20, a[1]);
    await new Promise(r => setTimeout(r, 0));
    leave(el);

    hover(el, ...a);
    expect(lit()).toEqual(FIRST);
    chart.update({ marks: kind.marks().slice(1) });
    expect(pixel(el, ...b)[3]).toBe(255);
    chart.update({ marks: kind.marks() });
    expect(lit()).toEqual(FIRST);
    leave(el);

    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(lit()).toEqual(FIRST);
    await keys('{ArrowDown}');
    expect(lit()).toEqual(SECOND);
    await keys('{Escape}');
    expect(lit()).toEqual(BOTH);
  },
);

test.each([false, true])('the focus is set before onHover is told, listed before it or after (%s)', after => {
  const seen: boolean[][] = [];
  const tell = onHoverOf(() => seen.push(made.lit()));
  const focus = hoverFocus({ mode: 'nearest' });
  const made = lights(SPOTS, after ? [focus, tell] : [tell, focus]);
  const { el, chart } = made;
  const steps: [() => void, boolean[]][] = [
    [() => hover(el, 20, 50), FIRST],
    [() => hover(el, 80, 50), SECOND],
    [() => leave(el), BOTH],
    [() => hover(el, 20, 50), FIRST],
    [() => press(el, 'pointercancel', 20, 50), BOTH],
    [() => hover(el, 80, 50), SECOND],
    // The second dot leaves the pointer and its pixel.
    [() => chart.update({ marks: spots(2, 5) }), FIRST],
  ];
  for (const [i, [step, lit]] of steps.entries()) {
    step();
    expect([seen.length, seen.at(-1)], `step ${i}`).toEqual([i + 1, lit]);
  }
});

test.each([false, true])(
  'one move makes one pick for hoverFocus and two tooltips (focus first: %s)',
  first => {
    const inOrder = (list: Feature[]) => (first ? list : list.toReversed());
    const { el, chart, internals } = lights(
      SPOTS,
      inOrder([hoverFocus({ mode: 'nearest' }), tipIn('nearest'), tipIn('nearest')]),
    );
    const hit = vi.spyOn(internals, 'hit');
    hover(el, 20, 50);
    expect(hit).toHaveBeenCalledTimes(1);
    chart.update({ dim: 0.4 });
    expect(hit).toHaveBeenCalledTimes(2);
    hover(el, 50, 5);
    expect(hit).toHaveBeenCalledTimes(3);
    expect(hit).toHaveLastReturnedWith(null);
    expect(el.innerText).not.toContain('tip');

    const sampleAtX = vi.fn<(x: number) => number>(() => 0.5);
    const snap = () => 3;
    const on = host();
    plot(on, {
      ...frame,
      dim: 0.3,
      marks: [{ ...twoLines()[0]!, sampleAtX }, twoLines()[1]!],
      use: inOrder([hoverFocus({ snap }), tooltip({ mode: 'x', title: String, value: String, snap })]),
    });
    hover(on, 80, 50);
    expect(sampleAtX.mock.calls).toEqual([[3]]);
    expect(pixel(on, 50, 25)[3]).toBe(77);
  },
);

test.each(['focus first', 'tooltip first', 'mount()'])(
  'hoverFocus and tooltip given one tip call its snap once a move and read one x: %s',
  how => {
    const xs = [0, 10, 0];
    const tip = {
      mode: 'x' as const,
      title: (x: number) => `x=${x}`,
      value: String,
      calls: 0,
      snap() {
        return xs[this.calls++]!;
      },
    };
    let internals!: Internals;
    const options: Options = {
      ...frame,
      marks: [
        line({ x: [0, 10], y: [0.2, 0.8], color: RED, group: 'up', label: 'up' }),
        line({ x: [0, 10], y: [0.8, 0.2], color: RED, group: 'down', label: 'down' }),
      ],
      use: [grab(c => (internals = c))],
    };
    const el = host();
    if (how === 'mount()') mount(el, { ...options, theme: 'light', tooltip: tip });
    else {
      const both = [hoverFocus(tip), tooltip(tip)];
      plot(el, { ...options, use: [...options.use!, ...(how === 'focus first' ? both : both.reverse())] });
    }
    const focus = vi.spyOn(internals, 'focus');
    const y = internals.yPx(0.2);
    for (const [i, group] of ['up', 'down', 'up'].entries()) {
      expect(hover(el, 50, y).innerText).toContain(`x=${xs[i]}\n`);
      expect(focus.mock.lastCall![0]).toBe(group);
      expect(tip.calls).toBe(i + 1);
    }
    hover(el, -5, y);
    expect(tip.calls).toBe(3);
  },
);

test('hoverFocus calls snap on the object it was given, and takes a chart of no marks', () => {
  class Own {
    mode = 'x' as const;
    at = 3;
    snap() {
      return this.at;
    }
  }
  const sampleAtX = vi.fn<(x: number) => number>(() => 0.5);
  const el = host();
  plot(el, { ...frame, marks: [{ ...twoLines()[0]!, sampleAtX }], use: [hoverFocus(new Own())] });
  hover(el, 80, 50);
  expect(sampleAtX.mock.calls).toEqual([[3]]);

  for (const mode of ['x', 'nearest'] as const) {
    const { internals } = lights({ ...SPOTS, mode, marks: () => [] });
    const focus = vi.spyOn(internals, 'focus');
    hover(internals.root.parentElement!, 50, 50);
    expect(focus.mock.calls.every(([group]) => group === null)).toBe(true);
  }
});

test.each([false, true])(
  'with no tooltip a legend entry keeps its focus while the pointer is on it (legend first: %s)',
  first => {
    const both = [legend({ toggle: false }), hoverFocus()];
    const { el, chart, internals } = lights(LINES, first ? both : both.reverse());
    const alphas = () => [0.25, 0.75].map(y => pixel(el, 50, internals.yPx(y))[3] === 255);
    const entry = entriesOf(el)[1]!;
    hover(el, 50, internals.yPx(0.25));
    expect(alphas()).toEqual(FIRST);
    entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    expect(alphas()).toEqual(SECOND);
    chart.update({ onViewChange: vi.fn() });
    chart.update({ pointer: { x: 4, y: 0.25 } });
    expect(alphas()).toEqual(SECOND);
    hover(el, 50, internals.yPx(0.25));
    expect(alphas()).toEqual(FIRST);
  },
);

test('crosshair() with onHover and no tooltip follows the pointer and a key press, and hides on a leave and a drag', async () => {
  const el = host();
  const onHover = vi.fn();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    marks: twoLines(),
    use: [onHoverOf(onHover), crosshair(), zoom(), a11y(xText), grab(c => (internals = c))],
  });
  hover(el, 33.5, 50);
  expect(linesAt(el)).toEqual(['33.5px']);
  expect(onHover.mock.lastCall![0]).toMatchObject({ px: 33.5, py: 50 });
  hover(el, 70, 50);
  expect(linesAt(el)).toEqual(['70px']);
  leave(el);
  expect(linesAt(el)).toEqual([]);

  hover(el, 50, 50);
  press(el, 'pointerdown', 50, 50);
  press(el, 'pointermove', 70, 50);
  expect(internals.drag.active).toBe(true);
  expect(linesAt(el)).toEqual([]);
  release(el, 70, 50);
  await new Promise(r => setTimeout(r, 0));
  leave(el);
  chart.update({ view: {} });

  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(linesAt(el)).toEqual(['0px']);
  await keys('{ArrowRight}');
  expect(linesAt(el)).toEqual(['100px']);
  await keys('{Escape}');
  expect(linesAt(el)).toEqual([]);
});

test('crosshair() hides during a brush drag and comes back after it', async () => {
  const el = host();
  plot(el, { ...frame, marks: twoLines(), use: [crosshair(), brush({ onSelect() {} })] });
  hover(el, 20, 50);
  press(el, 'pointerdown', 20, 50);
  press(el, 'pointermove', 60, 50);
  expect(linesAt(el)).toEqual([]);
  release(el, 60, 50);
  await new Promise(r => setTimeout(r, 0));
  hover(el, 40, 50);
  expect(linesAt(el)).toEqual(['40px']);
});
