import { expect, test } from 'vitest';

import {
  area,
  bar,
  box,
  candlestick,
  dark,
  gradient,
  heatmap,
  hoverFocus,
  light,
  line,
  log,
  monotoneX,
  rule,
  zone,
} from '../src/index.js';
import type { Col, Internals, Lighting, Mark, Options } from '../src/types.js';
import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  heatmapChart,
  histogramChart,
  lineChart,
} from '../src/charts/index.js';
import { captures } from '../src/chart.js';
import { groundAt } from '../src/features/ground.js';
import { inkOn } from '../src/paint.js';
import { atDensity, BLUE, channels, GREEN, internalsOf, NAVY, PALE, RED } from './core-support.js';
import { host, hover } from './helpers.js';

/** The chart's canvases as they lie over each other on the surface. Read in the task that drew them, as WebGL is not kept. */
const picture = (el: HTMLElement, surface = light.surface) => {
  const all = [...el.firstElementChild!.querySelectorAll<HTMLCanvasElement>(':scope > canvas')];
  const { width, height } = all[0]!;
  const copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  copy.fillStyle = surface;
  copy.fillRect(0, 0, width, height);
  for (const c of all) if (c.style.display !== 'none') copy.drawImage(c, 0, 0);
  const { data } = copy.getImageData(0, 0, width, height);
  return {
    width,
    height,
    at: (x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)],
  };
};
const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

/**
 * Compares groundAt() with the painted pixel over the plot, every `step` pixels, and gives how many were on a fill and off.
 * With `edges`, a pixel within a CSS pixel of one of another colour is left out, as a slanted edge is antialiased
 * there; with `inside`, one by the plot's sides or past them, where the axes are written, one on a line's own stroke,
 * and one beside even a little of another colour, as the edge of a fade is faint.
 */
const compared = (
  el: HTMLElement,
  chart: Internals,
  {
    step = 3,
    edges = false,
    inside = false,
    surface = light.surface,
    how = undefined as Lighting | undefined,
  } = {},
) => {
  const p = picture(el, surface);
  const dpr = devicePixelRatio;
  const wrong: string[] = [];
  const seen = { on: 0, off: 0 };
  const near = Array.from({ length: Math.ceil(dpr) }, (_, i) => i + 1);
  const m = chart.margin();
  const strokes = chart
    .marks()
    .flatMap(k =>
      k.type === 'line' || (k.options as { stroke?: string }).stroke ? [channels(k.color)] : [],
    );
  for (let y = 1; y < p.height - 1; y += step)
    for (let x = 1; x < p.width - 1; x += step) {
      const beyond =
        x < m.left * dpr + 2 ||
        y < m.top * dpr + 2 ||
        x > p.width - m.right * dpr - 3 ||
        y > p.height - m.bottom * dpr - 3;
      if (inside && beyond) continue;
      const painted = p.at(x, y);
      const beside = near.flatMap(d => [p.at(x + d, y), p.at(x - d, y), p.at(x, y + d), p.at(x, y - d)]);
      if (inside && strokes.some(c => apart(c, painted) < 2)) continue;
      if (edges && beside.some(q => apart(q, painted) > (inside ? 2 : 6))) continue;
      const got = groundAt(chart, (x + 0.5) / dpr, (y + 0.5) / dpr, how);
      seen[got ? 'on' : 'off']++;
      if (apart(channels(got ?? surface), painted) > 3) wrong.push(`${x},${y}: ${got} not ${painted.join()}`);
    }
  expect(wrong.slice(0, 5)).toEqual([]);
  return seen;
};

const drawn = (marks: Mark[], options: Partial<Options> = {}) =>
  internalsOf({ marks, grid: false, ...options });

const N = 24;
const at = Array.from({ length: N }, (_, i) => i);
let seed = 7;
const random = (least = 1, most = 9) =>
  at.map(() => least + (most - least) * ((seed = (seed * 16807) % 2147483647) / 2147483647));
const shuffled = at.map(i => (i * 7) % N);
const holed = (y: number[]) => y.map((v, i) => (i % 5 === 2 ? NaN : v));
const colors = at.map(i => [RED, BLUE, BLUE, GREEN][i % 4]!);
const lanes = { domain: [-1, N] as [number, number], label: '' };
const TEN = { domain: [0, 10] as [number, number], label: '' };
const upright = { x: lanes, y: TEN };
const lying = { x: TEN, y: lanes };
const SOFT = gradient(0.9, 0.2);
const X = [0, 2, 4, 5, 7, 10];

test.each([
  [
    'dodged',
    upright,
    () => ['a', 'b', 'c'].map(dodge => bar({ x: at, y: random(), dodge, color: RED, colors, gap: 1 })),
  ],
  [
    'stacked, with a gradient',
    upright,
    () => [0, 1].map(() => bar({ x: at, y: random(1, 5), stack: 's', color: RED, colors, fill: SOFT })),
  ],
  [
    'stacks side by side',
    upright,
    () =>
      ['s', 't'].map(stack =>
        bar({ x: at, y: random(), stack, dodge: 'd', color: stack === 's' ? RED : BLUE, alpha: 0.6 }),
      ),
  ],
  [
    'of a gradient to the baseline, below it too',
    { x: lanes, y: { domain: [-10, 10], label: '' } },
    () => [bar({ x: at, y: random(-9, 9), dodge: 'a', color: BLUE, fill: SOFT })],
  ],
  [
    'of a gradient across',
    upright,
    () => [bar({ x: at, y: random(), dodge: 'a', color: BLUE, fill: gradient(GREEN, NAVY, 'right') })],
  ],
  [
    'unsorted, with missing values and places',
    upright,
    () => [
      bar({ x: shuffled.map(i => (i === 9 ? null : i)), y: holed(random()), dodge: 'a', color: RED, colors }),
    ],
  ],
  [
    'capped, unsorted and dodged',
    upright,
    () => ['a', 'b'].map(dodge => bar({ x: shuffled, y: random(), dodge, color: RED, colors, maxWidth: 2 })),
  ],
  [
    'lying and stacked',
    lying,
    () =>
      [0, 1].map(() =>
        bar({ y: shuffled, x: random(1, 5), stack: 's', horizontal: true, color: RED, colors, fill: SOFT }),
      ),
  ],
  [
    'lying, dodged and capped',
    lying,
    () =>
      ['a', 'b'].map(dodge =>
        bar({ y: at, x: random(), dodge, horizontal: true, color: RED, colors, maxWidth: 2 }),
      ),
  ],
  [
    'of their own bounds, see-through and overlapping',
    upright,
    () => [
      bar({
        x1: random(0, 12),
        x2: random(8, 23),
        y1: random(0, 4),
        y2: random(5, 10),
        color: RED,
        colors,
        alpha: 0.4,
      }),
    ],
  ],
  [
    'overlapping, each with a gradient',
    upright,
    () => [
      bar({ x1: random(0, 12), x2: random(8, 23), y: random(), color: RED, colors, alpha: 0.5, fill: SOFT }),
    ],
  ],
  [
    'overlapping and capped about their own middles',
    upright,
    () => [
      bar({
        x1: random(0, 12),
        x2: random(8, 23),
        y: random(),
        color: RED,
        colors,
        alpha: 0.4,
        maxWidth: 20,
      }),
    ],
  ],
  [
    'of one fill over their colours, which still part them',
    upright,
    () => [bar({ x1: random(0, 12), x2: random(8, 23), y: random(), color: RED, colors, fill: '#00880080' })],
  ],
  [
    'on an axis from high to low',
    { x: { domain: [N, -1], label: '' }, y: { domain: [10, 0], label: '' } },
    () => [bar({ x: at, y: random(), dodge: 'a', color: RED, colors, fill: SOFT })],
  ],
] as [string, Partial<Options>, () => Mark[]][])(
  'the ground of bars %s is the painted pixel',
  (_, axes, marks) => {
    const { el, chart } = drawn(marks(), axes);
    const { on, off } = compared(el, chart, { step: 2 });
    expect(Math.min(on, off)).toBeGreaterThan(200);
  },
);

test('overlapping bars of one colour paint a pixel once, and one of another colour between them parts them', () => {
  const [x1, x2, y] = [
    [2, 4],
    [6, 8],
    [1, 1],
  ];
  const both = (colors?: string[], more: object = {}) =>
    drawn([bar({ x1: x1!, x2: x2!, y: y!, color: RED, colors, alpha: 0.5, ...more })]).chart;
  expect(groundAt(both(), 100, 100)).toBe('#ff8080');
  expect(groundAt(both([RED, RED]), 100, 100)).toBe('#ff8080');
  expect(groundAt(both([RED, '#ff0000ff']), 100, 100)).toBe('#ff4040');
  const parted = drawn([
    bar({ x1: [2, 9, 4], x2: [6, 10, 8], y: [1, 1, 1], color: RED, colors: [RED, BLUE, RED], alpha: 0.5 }),
  ]);
  expect(groundAt(parted.chart, 100, 100)).toBe('#ff4040');
  compared(parted.el, parted.chart);
});

test('dodged siblings panned along a lying axis, new data and a new width are read as they are drawn', () => {
  const marks = () =>
    ['a', 'b'].map(dodge =>
      bar({ y: at, x: random(), dodge, horizontal: true, color: RED, colors, alpha: 0.7 }),
    );
  const { el, chart, made } = drawn(marks(), lying);
  compared(el, chart);
  for (const y of [
    [3, 9],
    [5.3, 11.3],
    [18, 23.5],
  ] as [number, number][]) {
    made.update({ view: { y } });
    expect(compared(el, chart).on).toBeGreaterThan(500);
  }
  made.update({ marks: marks() });
  compared(el, chart);
  made.update({ width: 333, hidden: [] });
  compared(el, chart);
});

test.each([
  ['plain', {}, 1],
  ['of a gradient', { fill: gradient(0.7, 0.1) }, 1],
  ['of a gradient across', { fill: gradient(GREEN, NAVY, 'right'), alpha: 0.5 }, 1],
  ['capped', { maxWidth: 30 }, 1],
])('bars on WebGL, %s, overlapping, are read as the layer blends them', (_, more, step) => {
  const n = 12_000;
  const only = (...first: number[]) => {
    const c = new Float64Array(n).fill(NaN);
    c.set(first);
    return c;
  };
  const colors = Array.from({ length: n }, (_, i) => (i < 3 ? RED : BLUE));
  const { el, chart } = drawn([
    zone({ x1: 0, x2: 5, color: GREEN, alpha: 0.4 }),
    bar({
      x1: only(1, 3, 4, 2),
      x2: only(5, 7, 9, 8),
      y: only(0.9, 0.7, 0.5, 0.3),
      color: RED,
      colors,
      alpha: 0.5,
      ...more,
    }),
  ]);
  expect(el.querySelectorAll('canvas').length).toBeGreaterThan(1);
  const { on, off } = compared(el, chart, { step: 2 * step });
  expect(Math.min(on, off)).toBeGreaterThan(200);
});

test('the canvas fills blended rows one by one where WebGL keeps the first, and each is read so', () => {
  const rows = (n: number) => {
    const c = (...first: number[]) => Float64Array.from({ length: n }, (_, i) => first[i] ?? NaN);
    const mark = bar({ x1: c(1, 3), x2: c(7, 9), y: c(1, 1), color: RED, fill: gradient(0.5, 0.5) });
    return groundAt(drawn([mark]).chart, 100, 100);
  };
  expect(rows(2)).toBe('#ff4040');
  expect(rows(12_000)).toBe('#ff8080');
});

test.each([
  [
    'see-through, one over another',
    () => [
      area({ x: X, y: [1, 5, 3, 8, 6, 9], color: RED, alpha: 0.5 }),
      area({ x: X, y: [6, 2, 7, 4, 9, 1], color: BLUE, alpha: 0.3 }),
    ],
  ],
  [
    'stacked',
    () =>
      [RED, BLUE, GREEN].map(color => area({ x: X, y: [1, 3, 2, 3, 1, 2], stack: 's', color, alpha: 0.6 })),
  ],
  [
    'a gradient to 0, on both sides of it',
    () => [area({ x: X, y: [-4, 5, -3, 8, 6, -4], color: RED, fill: SOFT })],
  ],
  [
    'a band with a gradient',
    () => [
      area({
        x: X,
        y1: [1, 2, 1, 3, 4, 2],
        y2: [5, 7, 6, 9, 8, 7],
        color: BLUE,
        fill: gradient(GREEN, NAVY, 'up'),
      }),
    ],
  ],
  [
    'a band whose edges cross',
    () => [area({ x: X, y1: [1, 7, 1, 8, 4, 2], y2: [5, 3, 6, 2, 8, 7], color: BLUE })],
  ],
  ['in steps', () => [area({ x: X, y: [1, 5, 3, 8, 6, 9], curve: 'step', color: RED })]],
  ['smooth', () => [area({ x: X, y: [1, 8, 2, 9, 3, 7], curve: monotoneX, color: RED })]],
  [
    'smooth, with rows in one pixel column, so straight',
    () => [area({ x: [0, 0.001, 4, 5, 7, 10], y: [1, 1, 9, 2, 8, 3], curve: monotoneX, color: RED })],
  ],
  [
    'smooth after a gap in the lower edge, past rows in one column',
    () => [
      area({
        x: [0, 0.001, 1, 2, 6, 10],
        y1: [0, 0, NaN, 0, 0, 0],
        y2: [5, 5, 5, 1, 9, 2],
        curve: monotoneX,
        color: RED,
      }),
    ],
  ],
  ['with a gap', () => [area({ x: X, y: [5, 5, NaN, 5, null, 5], color: RED })]],
  [
    'joined over a gap',
    () => [area({ x: X, y: [5, 7, NaN, 2, null, 9], join: true, color: RED, fill: SOFT })],
  ],
  [
    'under a line, over a zone',
    () => [
      zone({ y1: 2, y2: 7, color: GREEN }),
      zone({ x1: 8.03, x2: 3.17, color: BLUE, alpha: 0.5 }),
      area({ x: X, y: [1, 5, 3, 8, 6, 9], color: RED, alpha: 0.5 }),
      rule({ y: 9.5, color: '#ffffff00' }),
    ],
  ],
  [
    'listed before a zone, which still lies under',
    () => [
      area({ x: X, y: [1, 5, 3, 8, 6, 9], color: RED, alpha: 0.5 }),
      zone({ y1: 2, y2: Infinity, color: GREEN, alpha: 0.9 }),
    ],
  ],
] as [string, () => Mark[]][])('the ground of areas %s is the painted pixel', (_, marks) => {
  const { el, chart } = drawn(marks(), { y: { domain: [-5, 10], label: '' } });
  const { on, off } = compared(el, chart, { edges: true });
  expect(Math.min(on, off)).toBeGreaterThan(200);
});

test.each([
  ['a colour', {}, {}],
  ['a gradient', { fill: gradient(0.6, 0) }, {}],
  ['a step line that ends before the axis', { curve: 'step' }, { x: { domain: [0, 14], label: '' } }],
  ['a smooth line', { curve: monotoneX }, {}],
  ['a line under the plot for a part', {}, { y: { domain: [4, 10], label: '' } }],
  ['a second axis', { yAxis: 'y2' }, { y: { domain: [0, 100], label: '' }, y2: TEN }],
  ['a log axis', {}, { y: log({ domain: [0.5, 1000], label: '' }) }],
  [
    'axes from high to low',
    { fill: gradient(0.6, 0) },
    { x: { domain: [10, 0], label: '' }, y: { domain: [10, 0], label: '' } },
  ],
] as [string, object, Partial<Options>][])('the shade under %s is the painted pixel', (_, more, axes) => {
  const mark = line({
    x: X,
    y: [2, 6, 3, 8, 7, 9].map(v => ('y' in axes && axes.y?.scale ? v / 4 : v)),
    color: RED,
    fill: '#0000ff80',
    width: 0.1,
    ...more,
  });
  const { el, chart } = drawn([mark], { y: TEN, ...axes });
  const { on } = compared(el, chart, { edges: true });
  expect(on).toBeGreaterThan(200);
});

test('a line with no fill, a row alone between gaps and a point off the plot have no ground', () => {
  const lone = [NaN, 5, NaN];
  const { chart } = drawn(
    [
      line({ x: [0, 10], y: [9, 9], color: RED }),
      area({ x: [1, 5.025, 9], y: lone, color: RED }),
      line({ x: [1, 5.025, 9], y: lone, color: RED, fill: RED }),
      line({ x: [0, 1, 5.025], y: [NaN, NaN, 5], curve: 'step', color: RED, fill: RED }),
    ],
    { y: TEN },
  );
  expect(chart.xPx(5.025)).toBe(100.5);
  expect(groundAt(chart, 100.5, 150)).toBeUndefined();
  expect(groundAt(chart, 20, 150)).toBeUndefined();
  const edge = drawn([zone({ y1: 0, y2: 1, color: RED, alpha: 1 })], {
    margin: { top: 20, right: 20, bottom: 20, left: 20 },
  }).chart;
  expect([20, 179, 19, 180, NaN].map(px => groundAt(edge, px, 100))).toEqual([
    RED,
    RED,
    undefined,
    undefined,
    undefined,
  ]);
  expect([20, 179, 19, 180].map(py => groundAt(edge, 100, py))).toEqual([RED, RED, undefined, undefined]);
});

test('boxes and candles are read inside their bodies, a falling candle over a rising one', () => {
  const boxes = {
    x: [2, 6],
    min: [1, 1],
    q1: [3, 2],
    median: [4, 5],
    q3: [7, 8],
    max: [9, 9],
    color: BLUE,
    width: 3,
  };
  for (const more of [
    {},
    { fill: RED, alpha: 0.5 },
    { fill: SOFT },
    { fill: gradient(GREEN, NAVY, 'right') },
  ]) {
    const { el, chart } = drawn([box({ ...boxes, ...more })], { y: TEN });
    const p = picture(el);
    for (const [x, v] of [
      [1.2, 6.1],
      [2.8, 3.3],
      [5, 7.5],
      [7, 2.5],
    ] as const) {
      const [px, py] = [Math.floor(chart.xPx(x)), Math.floor(chart.yPx(v))];
      expect(apart(channels(groundAt(chart, px, py)!), p.at(px, py)), `${x}, ${v}`).toBeLessThan(4);
    }
    expect(groundAt(chart, chart.xPx(4), chart.yPx(5))).toBeUndefined();
    expect(groundAt(chart, chart.xPx(1.2), chart.yPx(8.5))).toBeUndefined();
  }
  const candles = candlestick({
    x: [6, 3, 5],
    open: [8, 2, 3],
    close: [3, 7, 9],
    high: [9, 9, 9.5],
    low: [1, 1, 1],
    color: BLUE,
    up: GREEN,
    down: RED,
    alpha: 0.5,
    width: 3,
  });
  const { el, chart } = drawn([candles], { y: TEN });
  const p = picture(el);
  for (const [x, v, want] of [
    [6, 5, '#ff4040'],
    [2, 5, '#80ff80'],
    [4, 6.5, '#80ff80'],
    [7.2, 5, '#ff8080'],
  ] as const) {
    const [px, py] = [Math.floor(chart.xPx(x)), Math.floor(chart.yPx(v))];
    expect(apart(p.at(px, py), channels(groundAt(chart, px, py)!))).toBeLessThan(4);
    if (x !== 6) expect(groundAt(chart, px, py)).toBe(want);
  }
  expect(groundAt(chart, chart.xPx(3), chart.yPx(8.5))).toBeUndefined();
});

test('hundreds of bars to a pixel give the ground of the row painted there', () => {
  const n = 100_000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const y = x.map(i => 3 + (i % 5));
  const { el, chart, made } = drawn([bar({ x, y, dodge: 'a', color: RED })], {
    x: { domain: [-1, n], label: '' },
    y: TEN,
  });
  expect(groundAt(chart, 100, 190)).toBe(RED);
  expect(groundAt(chart, 100, 10)).toBeUndefined();
  made.update({ view: { x: [50_000, 50_040] } });
  compared(el, chart);
});

test('a bar as wide as the plot before a hundred thousand others has only the rows by the point measured', () => {
  const n = 100_001;
  const x1 = Float64Array.from({ length: n }, (_, i) => (i ? (i * 45) / n : 0));
  const x2 = x1.map((v, i) => (i ? v + 1e-4 : 100));
  const y = x1.map((_, i) => (i ? 0.9 : 0.5));
  const colors = Array.from(x1, (_, i) => (i ? BLUE : RED));
  const turned = (c: Float64Array) => Float64Array.from({ length: n }, (_, i) => c[(i + 7) % n]!);
  for (const [of, inks] of [
    [(c: Float64Array) => c, colors],
    [turned, colors.map((_, i) => colors[(i + 7) % n]!)],
  ] as const) {
    const mark = bar({ x1: of(x1), x2: of(x2), y: of(y), color: RED, colors: inks });
    const measured: number[] = [];
    const { chart } = drawn(
      [
        {
          ...mark,
          boxes: (view, columns, o) => {
            measured.push(columns.value.length);
            return mark.boxes!(view, columns, o);
          },
        },
      ],
      { x: { domain: [0, 100], label: '' } },
    );
    measured.length = 0;
    expect(groundAt(chart, 180, 150)).toBe(RED);
    expect(groundAt(chart, 180, 50)).toBeUndefined();
    expect(measured).toEqual([1, 1]);
    expect(groundAt(chart, 40, 50)).toBe(BLUE);
  }
});

test('a zone given both pairs of edges is read as the rectangle it paints', () => {
  for (const [edges, inside, outside] of [
    [{ x1: 2, x2: 8, y1: 2, y2: 8 }, [100, 100], [100, 20]],
    [{ x1: 8.03, x2: 3.17, y1: 7.6, y2: 2.2 }, [100, 100], [20, 100]],
    [{ x1: -5, x2: 4, y1: 6, y2: Infinity }, [20, 20], [20, 180]],
  ] as const) {
    const { el, chart } = drawn([zone({ ...edges, color: RED, alpha: 1 })], { y: TEN });
    expect(groundAt(chart, inside[0], inside[1])).toBe(RED);
    expect(groundAt(chart, outside[0], outside[1])).toBeUndefined();
    const { on, off } = compared(el, chart, { step: 1 });
    expect(Math.min(on, off)).toBeGreaterThan(2000);
  }
  const { el, chart } = drawn([zone({ x1: 2, x2: 8, y1: 5, y2: 5, color: RED, alpha: 1 })], { y: TEN });
  expect(compared(el, chart, { step: 1 }).on).toBe(0);
});

const EDGES = { x1: 2.03, x2: 8, y1: 7.6, y2: 2 };
const given = Array.from({ length: 16 }, (_, bits) =>
  Object.fromEntries(Object.entries(EDGES).filter((_, i) => bits & (1 << i))),
);

test.each([
  ...given,
  ...given.map(edges => ({ x1: undefined, x2: undefined, y1: undefined, y2: undefined, ...edges })),
  { x1: null, x2: 8 },
  { x1: NaN, x2: 8, y1: 2, y2: 8 },
  { x1: 5, x2: 5 },
  { x1: 11, x2: 20 },
  { x1: -Infinity, x2: Infinity, y1: 9, y2: 1e300 },
])(
  'a zone of the edges %o is read as it paints, and a mark that takes its name and paints nothing is not',
  edges => {
    for (const dpr of [1, 1.5])
      atDensity(dpr, () => {
        const real = zone({ ...edges, color: RED, alpha: 1 } as never);
        const { el, chart } = drawn([real], { y: TEN });
        compared(el, chart, { step: 1 });
        const own: Mark = {
          type: 'zone',
          color: RED,
          options: real.options,
          backdrop: true,
          points: 0,
          channels: { x: [], y: [] },
          prepare: () => ({ paint() {} }),
        };
        const other = drawn([own], { y: TEN });
        expect(compared(other.el, other.chart, { step: 7 }).on).toBe(0);
      });
  },
);

test('one zone on two charts, and on y2, is read by the axes of each', () => {
  const shared = zone({ y1: 0, y2: 5, yAxis: 'y2', color: RED, alpha: 1 });
  const [low, high] = [10, 20].map(top =>
    drawn([shared, line({ x: [0, 10], y: [0, 1], yAxis: 'y2', color: BLUE })], {
      y: TEN,
      y2: { domain: [0, top], label: '' },
    }),
  );
  for (const { el, chart } of [low!, high!]) compared(el, chart, { step: 1, edges: true, inside: true });
  expect([low!, high!].map(({ chart }) => groundAt(chart, 100, 120))).toEqual([RED, undefined]);
});

test('a zone of an easy chart with ends that are not there yet is read as it paints', () => {
  for (const ends of [
    { y: [undefined, undefined] },
    { y: [undefined, 8] },
    { y: [6, undefined] },
    { x: [undefined, 9] },
    { x: [4, 9] },
  ]) {
    const el = host();
    const zones = [{ ...ends, color: RED }] as never;
    lineChart(el, { ...xy, zones, width: 300, height: 200, animate: false, grid: false });
    compared(el, captures.get(el.firstElementChild!)!() as Internals, { edges: true, inside: true });
  }
});

const rounded = (n: number, more: object) => {
  const of = (...first: number[]) => Float64Array.from({ length: n }, (_, i) => first[i] ?? NaN);
  return box({
    x: of(3, 8),
    min: of(1, 1),
    q1: of(2, 4),
    median: of(5, 5),
    q3: of(7, 6),
    max: of(9, 9),
    color: BLUE,
    width: 4,
    ...more,
  });
};

test.each([
  ['faint', { radius: 30 }],
  ['of a colour', { radius: 30, fill: RED, alpha: 0.8 }],
  ['of a gradient', { radius: 30, fill: SOFT }],
  ['rounder than they are high or wide', { radius: 500, fill: RED }],
  ['of a radius too small to draw', { radius: 0.4, fill: RED }],
  ['of a radius below 0', { radius: -9, fill: RED }],
])('boxes with round corners, %s, over a zone are the painted pixel', (_, more) => {
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      const under = zone({ y1: 0, y2: 10, color: GREEN, alpha: 1 });
      const { el, chart } = drawn([under, rounded(2, more)], { y: TEN });
      expect(compared(el, chart, { step: 1, edges: true }).on).toBeGreaterThan(20_000);
    });
});

test('a point past the round corner of a box has the ground under it, on the canvas and not on WebGL', () => {
  const under = zone({ y1: 0, y2: 10, color: GREEN, alpha: 1 });
  const corners = [25, 95].flatMap(x => [65, 155].map(y => [x, y] as const));
  for (const [n, want] of [
    [2, GREEN],
    [20_000, RED],
  ] as const) {
    const mark = rounded(n, { radius: 40, fill: gradient(RED, RED) });
    const { el, chart } = drawn([under, mark], { y: TEN });
    expect(el.querySelectorAll('canvas').length > 1).toBe(n > 2);
    const p = picture(el);
    for (const [x, y] of corners) {
      expect(groundAt(chart, x, y), `${n}: ${x}, ${y}`).toBe(want);
      expect(apart(p.at(x, y), channels(want))).toBeLessThan(3);
    }
    expect(groundAt(chart, 40, 110)).toBe(RED);
  }
});

const cells = (columns: number, rows: number, of: (i: number) => number) => ({
  values: Float64Array.from({ length: columns * rows }, (_, i) => of(i)),
  columns,
});
test.each([
  ['cells with gaps, one of them empty', () => [heatmap(cells(5, 4, i => (i === 7 ? NaN : i)))]],
  ['cells with gaps, see-through', () => [heatmap({ ...cells(5, 4, i => i), alpha: 0.5 })]],
  ['cells of a few pixels', () => [heatmap(cells(37, 41, i => (i * 31) % 97))]],
  ['many cells under a pixel', () => [heatmap(cells(700, 900, i => (i * 7919) % 1013))]],
  ['a last row cut short', () => [heatmap({ values: [1, 2, 3, 4, 5, 6, 7], columns: 3 })]],
  [
    'two see-through layers',
    () => [
      heatmap({ ...cells(5, 4, i => i), alpha: 0.6, label: 'a' }),
      heatmap({
        ...cells(3, 3, i => (i === 4 ? NaN : -i)),
        x: [-0.5, 4.5],
        y: [-0.5, 3.5],
        alpha: 0.5,
        label: 'b',
      }),
    ],
  ],
] as [string, () => Mark[]][])('the ground of a heatmap of %s is the painted pixel', (_, marks) => {
  const nice = { domain: 'data', label: '' } as const;
  const { el, chart, made } = drawn(marks(), { x: nice, y: nice });
  compared(el, chart, { step: 1 });
  const { x } = chart.view();
  made.update({ view: { x: [x[0] + (x[1] - x[0]) * 0.23, x[1]] } });
  compared(el, chart, { step: 1 });
});

test('the ground is that at full strength while something is dimmed, and follows a hidden series', () => {
  const layers = [RED, BLUE].map((_, i) =>
    heatmap({ ...cells(2, 2, j => j + i), alpha: 0.5, label: 'ab'[i]!, x: [0, 10], y: [0, 1] }),
  );
  const { chart, made } = drawn(layers, { dim: 0.2 });
  const both = groundAt(chart, 50, 50);
  made.update({ focused: 'b' });
  expect(groundAt(chart, 50, 50)).toBe(both);
  made.update({ focused: null, hidden: ['b'] });
  const one = groundAt(chart, 50, 50);
  expect(one).not.toBe(both);
  made.update({ hidden: ['a', 'b'] });
  expect(groundAt(chart, 50, 50)).toBeUndefined();
  made.update({ hidden: [] });
  expect(groundAt(chart, 50, 50)).toBe(both);
  made.destroy();
  expect(groundAt(chart, 50, 50)).toBeUndefined();
});

const lower = [1, 1, 1, 1, 1, 1];
const wideBars = (label: string, color: string, more: object = {}) =>
  bar({ x1: [1, 4, 5], x2: [5, 8, 9], y: [0.9, 0.6, 0.4], color, label, ...more });
/** The same rows where WebGL draws them, as it does from ten thousand on. */
const manyBars = (label: string, color: string, more: object = {}) => {
  const c = (...first: number[]) => Float64Array.from({ length: 12_000 }, (_, i) => first[i] ?? NaN);
  return bar({ x1: c(1, 4, 5), x2: c(5, 8, 9), y: c(0.9, 0.6, 0.4), color, label, ...more });
};
const boxed = () =>
  box({
    x: [2, 4],
    min: [1, 1],
    q1: [2, 3],
    median: [4, 5],
    q3: [7, 8],
    max: [9, 9],
    color: BLUE,
    fill: RED,
    width: 3,
    alpha: 0.6,
  });
const candled = (label?: string) =>
  candlestick({
    x: [3, 4, 5],
    open: [2, 8, 3],
    close: [7, 3, 9],
    high: [9, 9, 9.5],
    low: [1, 1, 1],
    color: BLUE,
    up: GREEN,
    down: RED,
    alpha: 0.6,
    width: 3,
    label,
  });
type Lights = Partial<Options> | ((c: Internals) => void);
test.each<[string, () => Mark[], Lights, Partial<Options>?]>([
  [
    'areas with one of them lit, over a zone',
    () => [
      zone({ x1: 0, x2: 6, color: GREEN, alpha: 0.4 }),
      area({ x: X, y: [6, 5, 6, 8, 6, 9], color: RED, alpha: 0.5, label: 'a' }),
      area({ x: X, y: [5, 2, 7, 4, 9, 1], color: BLUE, alpha: 0.8, label: 'b' }),
      area({ x: X, y1: lower, y2: [3, 4, 3, 4, 3, 4], color: NAVY, label: 'c' }),
    ],
    { focused: 'b' },
    { y: TEN },
  ],
  [
    'bars with one series lit',
    () => [wideBars('a', RED), wideBars('b', BLUE, { alpha: 0.5 })],
    { focused: 'a' },
  ],
  [
    'bars of a gradient, dimmed',
    () => [wideBars('a', RED, { fill: SOFT }), wideBars('b', BLUE, { y: [0.2, 0.3, 0.1] })],
    { focused: 'b' },
  ],
  [
    'one bar lit in its series',
    () => [wideBars('a', RED)],
    c => c.focus(null, { mark: c.marks()[0]!, row: 1 }),
  ],
  [
    'one see-through bar lit in its series',
    () => [wideBars('a', RED, { fill: gradient(0.6, 0.6) })],
    c => c.focus(null, { mark: c.marks()[0]!, row: 1 }),
  ],
  [
    'selected bars of two series',
    () => [wideBars('a', RED), wideBars('b', BLUE, { alpha: 0.5 })],
    { selected: [{ id: 'a', rows: [0, 2] }] },
  ],
  ['one box lit', () => [boxed()], c => c.focus(null, { mark: c.marks()[0]!, row: 0 }), { y: TEN }],
  ['one candle lit', () => [candled()], c => c.focus(null, { mark: c.marks()[0]!, row: 0 }), { y: TEN }],
  [
    'candles dimmed beside a bar',
    () => [candled('a'), bar({ x1: [7], x2: [9], y: [5], color: NAVY, label: 'b' })],
    { focused: 'b' },
    { y: TEN },
  ],
  [
    'heatmaps, one of them lit',
    () =>
      ['a', 'b'].map((label, i) =>
        heatmap({ ...cells(2, 2, j => j + i), alpha: 0.5, label, x: [0, 10], y: [0, 1] }),
      ),
    { focused: 'b' },
  ],
  [
    'one cell lit',
    () => [heatmap({ ...cells(4, 3, i => i), x: [0, 10], y: [0, 1] })],
    c => c.focus(null, { mark: c.marks()[0]!, row: 5 }),
  ],
  [
    'bars on WebGL with one series lit, over a zone',
    () => [
      zone({ x1: 0, x2: 6, color: GREEN, alpha: 0.4 }),
      manyBars('a', RED, { alpha: 0.8 }),
      manyBars('b', BLUE, { alpha: 0.5 }),
    ],
    { focused: 'a' },
  ],
  [
    'bars on WebGL, all of them dimmed beside an area',
    () => [
      area({ x: X, y: [6, 5, 6, 8, 6, 9].map(v => v / 10), color: GREEN, label: 'c' }),
      manyBars('a', RED),
      manyBars('b', BLUE, { alpha: 0.5 }),
    ],
    { focused: 'c' },
  ],
  [
    'one bar lit on WebGL',
    () => [manyBars('a', RED, { alpha: 0.7 })],
    c => c.focus(null, { mark: c.marks()[0]!, row: 1 }),
  ],
  [
    'selected bars on WebGL',
    () => [manyBars('a', RED), manyBars('b', BLUE, { alpha: 0.5 })],
    { selected: [{ id: 'a', rows: [0, 2] }] },
  ],
])('the ground of %s is the painted pixel, at a dim of 0.3 and of 0', (_, marks, lights, axes) => {
  for (const dim of [0.3, 0]) {
    const { el, chart, made } = drawn(marks(), { dim, ...axes });
    let how: Lighting | undefined;
    chart.painted = (...next) => (how = next);
    if (typeof lights === 'function') lights(chart);
    else made.update(lights);
    const seen = compared(el, chart, { how, edges: true });
    expect(seen.on).toBeGreaterThan(200);
    expect(() => compared(el, chart, { edges: true })).toThrow();
  }
});

test.each([
  ['the canvas', wideBars],
  ['WebGL', manyBars],
])('a bar in its hoverColor on %s has that colour for its ground, the others theirs', (_, bars) => {
  const { el, chart } = drawn([bars('a', RED, { hoverColor: GREEN })], { dim: 0.3, use: [hoverFocus()] });
  let how: Lighting | undefined;
  chart.painted = (...next) => (how = next);
  hover(el, chart.xPx(6), chart.yPx(0.55));
  expect(groundAt(chart, chart.xPx(6), chart.yPx(0.3), how)).toBe(GREEN);
  compared(el, chart, { how, edges: true });
});

test.each([1.5, 2])('at a density of %s the ground is that of the device pixel', dpr => {
  atDensity(dpr, () => {
    const bars = drawn([bar({ x: at, y: random(), dodge: 'a', color: RED, colors, gap: 1, fill: SOFT })], {
      ...upright,
      margin: { top: 10, right: 11, bottom: 12, left: 13 },
    });
    compared(bars.el, bars.chart, { edges: true });
    const grid = drawn([heatmap(cells(6, 5, i => i))], {
      x: { domain: 'data', label: '' },
      y: { domain: 'data', label: '' },
    });
    compared(grid.el, grid.chart);
  });
});

test('the fills lie over the surface of the theme, one with no colour over white', () => {
  const marks = [area({ x: [0, 10], y: [1, 1], color: RED, alpha: 0.5 })];
  const { el, chart, made } = drawn(marks, { theme: dark });
  compared(el, chart, { surface: dark.surface });
  made.update({ theme: { ...light, surface: 'transparent' } });
  expect(groundAt(chart, 50, 50)).toBe('#ff8080');
  made.update({ theme: { ...light, surface: 'rgba(0, 0, 0, 0.5)' } });
  expect(groundAt(chart, 50, 50)).toBe('#bf4040');
});

test('colours are read as the canvas takes them, and one it cannot read fills nothing', () => {
  const under = (color: string, el = host()) => {
    el.style.setProperty('--c', '#00ff00');
    const zoned = zone({ y1: 0, y2: 1, color, alpha: 1 });
    return groundAt(drawn([zoned]).chart, 50, 50);
  };
  expect(
    ['red', 'rgb(1 2 3)', 'rgba(255, 0, 0, 0.5)', 'hsl(240 100% 50% / 50%)', 'color(srgb 1 0 0 / 0.5)'].map(
      c => under(c),
    ),
  ).toEqual(['#ff0000', '#010203', '#ff8080', '#8080ff', expect.stringMatching(/^#ff(7f|80){2}$/)]);
  expect(['none', 'transparent', '#ff000000', 'no colour', ''].map(c => under(c))).toEqual(
    Array(5).fill(undefined),
  );
  const over = drawn([
    zone({ y1: 0, y2: 1, color: RED, alpha: 1 }),
    area({ x: [0, 10], y: [1, 1], color: 'none' }),
  ]);
  expect(groundAt(over.chart, 50, 50)).toBe(RED);
  for (const alpha of [0, 0.25, 1, 2, -1, NaN]) {
    const { el, chart } = drawn([zone({ y1: 0, y2: 1, color: RED, alpha })]);
    const got = groundAt(chart, 50, 50);
    expect(got === undefined, String(alpha)).toBe(alpha === 0);
    expect(apart(channels(got ?? light.surface), picture(el).at(50, 50))).toBeLessThan(3);
  }
});

test('an empty chart, one with no rows and one of no axes have no ground', () => {
  const none: Col = [];
  const marks = [
    bar({ x: none, y: none, dodge: 'a', color: RED }),
    area({ x: none, y: none, color: RED }),
    line({ x: none, y: none, color: RED, fill: RED }),
    heatmap({ values: none, columns: 3 }),
    box({ x: none, min: none, q1: none, median: none, q3: none, max: none, color: RED }),
    candlestick({ x: none, open: none, high: none, low: none, close: none, color: RED }),
  ];
  for (const list of [[], ...marks.map(k => [k])])
    expect(groundAt(drawn(list).chart, 100, 100)).toBeUndefined();
  expect(groundAt(drawn([], { frame: 'blank' }).chart, 100, 100)).toBeUndefined();
  const bars = drawn([bar({ x: [5], y: [1], dodge: 'a', color: RED })], { width: 0 });
  expect(groundAt(bars.chart, 0, 0)).toBeUndefined();
  const endless = drawn([bar({ x1: [2, 0], x2: [8, 10], y: [Infinity, 0.5], color: RED })]);
  expect(groundAt(endless.chart, 100, 50)).toBeUndefined();
  expect(groundAt(endless.chart, 100, 150)).toBe(RED);
});

test("a mark of the app's own named as one that fills has no ground, and hides none", () => {
  const own = (type: string): Mark => ({
    type,
    color: RED,
    options: { fill: RED, color: RED, alpha: 1 },
    points: 0,
    channels: { x: [], y: [] },
    prepare: () => ({ paint() {} }),
  });
  const kinds = ['bar', 'box', 'candlestick', 'area', 'line', 'zone', 'heatmap', 'mine'];
  const { chart } = drawn([zone({ y1: 0, y2: 1, color: BLUE, alpha: 1 }), ...kinds.map(own)]);
  expect(groundAt(chart, 50, 50)).toBe(BLUE);
});

test('an easy bar chart and a histogram are read as their marks are drawn', () => {
  const size = { width: 300, height: 200, animate: false, grid: false } as const;
  const rows = at.map(i => ({ c: `c${i % 6}`, k: `k${i >> 3}`, v: 1 + ((i * 5) % 7) }));
  for (const make of [
    (el: HTMLElement) =>
      barChart(el, { data: rows, x: 'c', y: 'v', series: 'k', stack: true, radius: 0, ...size }),
    (el: HTMLElement) => histogramChart(el, { data: rows, x: 'v', radius: 0, ...size } as never),
  ]) {
    const el = host();
    make(el);
    const chart = captures.get(el.firstElementChild!)!() as Internals;
    const { left, top, right, bottom } = chart.margin();
    const p = picture(el);
    let on = 0;
    for (let y = Math.ceil(top) + 1; y < 200 - bottom - 2; y += 3)
      for (let x = Math.ceil(left) + 1; x < 300 - right - 2; x += 3) {
        const got = groundAt(chart, x, y);
        if (got) on++;
        expect(apart(channels(got ?? light.surface), p.at(x, y)), `${x}, ${y}`).toBeLessThan(4);
      }
    expect(on).toBeGreaterThan(500);
  }
});

const days = at.map(i => ({
  x: i,
  y: 5 + ((i * 5) % 7),
  z: 3 + ((i * 3) % 5),
  low: 2 + (i % 3),
  high: 14 + (i % 3),
  close: 4 + ((i * 7) % 9),
}));
const xy = { data: days, x: 'x', y: 'y' } as const;
const dated = days.map(d => ({ ...d, x: new Date(2026, 0, 1 + d.x) }));

test.each([
  ['a line of one series', lineChart, xy],
  ['a line, fill: true', lineChart, { ...xy, y: ['y', 'z'], fill: true }],
  ['a line, straight', lineChart, { ...xy, curve: 'linear', dash: [6, 6], points: true }],
  ['a line in steps', lineChart, { ...xy, curve: 'step' }],
  ['a line of no width', lineChart, { ...xy, lineWidth: 0, fill: true }],
  ['a line of plain data', lineChart, { ...xy, fill: { from: 0.8, to: RED, toward: 'up' } }],
  ['a line of a gradient', lineChart, { ...xy, fill: gradient(GREEN, NAVY, 'right') }],
  ['a sparkline', lineChart, { ...xy, sparkline: true }],
  ['a line and the days before', lineChart, { ...xy, data: dated, compare: { days: 12 }, fill: true }],
  ['an area', areaChart, xy],
  ['areas over each other', areaChart, { ...xy, y: ['y', 'z'] }],
  ['stacked areas', areaChart, { ...xy, y: ['y', 'z'], stack: true }],
  ['a combo', comboChart, { data: days, x: 'x', bars: 'y', lines: 'z', radius: 0 }],
  ['a box plot', boxPlotChart, { data: days.map(d => ({ c: `c${d.x % 3}`, v: d.y })), x: 'c', y: 'v' }],
  [
    'a box plot of a gradient',
    boxPlotChart,
    { data: days.map(d => d.y), fill: { from: 0.8, to: 0.1, toward: 'down' } },
  ],
  [
    'a candlestick',
    candlestickChart,
    { data: days, x: 'x', open: 'y', high: 'high', low: 'low', close: 'close', up: GREEN, down: RED },
  ],
  [
    'a heatmap',
    heatmapChart,
    { data: at.map(i => ({ a: `a${i % 6}`, b: `b${i >> 3}`, v: i })), x: 'a', y: 'b', value: 'v' },
  ],
] as [string, (el: HTMLElement, props: never) => unknown, object][])(
  'the easy chart of %s is read as its marks are drawn',
  (_, make, props) => {
    const el = host();
    make(el, { width: 400, height: 260, animate: false, grid: false, legend: false, ...props } as never);
    const chart = captures.get(el.firstElementChild!)!() as Internals;
    expect(compared(el, chart, { step: 1, edges: true, inside: true }).on).toBeGreaterThan(500);
  },
);

test('the fill of an easy line follows its updates, and one of false has no ground', () => {
  const el = host();
  const made = lineChart(el, { ...xy, width: 300, height: 200, animate: false, grid: false });
  const chart = captures.get(el.firstElementChild!)!() as Internals;
  const low = () => groundAt(chart, 150, chart.yPx(chart.view().y[0]) - 40);
  expect(low()).toBeDefined();
  made.update({ fill: false });
  expect(low()).toBeUndefined();
  made.update({ fill: gradient(RED, RED) });
  expect(low()).toBe(RED);
});

const contrast = (a: string, b: string) => {
  const l = (hex: string) =>
    channels(hex)
      .map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0) + 0.05;
  return Math.max(l(a) / l(b), l(b) / l(a));
};

test('where the ground is an approximation, its ink is still the better of white and the light text on it', () => {
  const judged = (chart: Internals, px: number, py: number) => {
    const ground = groundAt(chart, px, py)!;
    const ink = inkOn(chart.canvas.getContext('2d')!, chart.theme().surface)(ground)!;
    const [own, other] = ['#fff', light.text].sort((a, b) => +(b === ink) - +(a === ink)) as [string, string];
    expect(own).toBe(ink);
    expect(contrast(own, ground)).toBeGreaterThanOrEqual(contrast(other, ground));
    return { ground, best: contrast(own, ground) };
  };
  for (const color of [NAVY, PALE, '#888888']) {
    const round = drawn([bar({ x1: [2], x2: [8], y: [1], radius: 30, color })]);
    expect(picture(round.el).at(42, 2)).toEqual([255, 255, 255]);
    const { ground, best } = judged(round.chart, 42, 2);
    expect(ground).toBe(color);
    if (color === '#888888') expect(best).toBeCloseTo(3.5, 1);
    else expect(best).toBeGreaterThan(4.5);
    // Rows of 0.9 and 0.3 by turns, 50 to a pixel column, whose fill reaches 0.9 in each.
    const n = 10_001;
    const x = Float64Array.from({ length: n }, (_, i) => (i * 10) / (n - 1));
    const dense = drawn([area({ x, y: x.map((_, i) => (i % 2 ? 0.9 : 0.3)), color })]).chart;
    const read = Array.from({ length: 60 }, (_, i) => 60 + i).filter(px => groundAt(dense, px, 80));
    expect(read.length).toBeGreaterThan(0);
    judged(dense, read[0]!, 80);
    judged(dense, 100, 160);
  }
});
