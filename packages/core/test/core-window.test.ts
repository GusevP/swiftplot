import { afterEach, expect, test, vi } from 'vitest';
import {
  animate,
  arcs,
  area,
  band,
  bare,
  brand,
  brush,
  dark,
  gradient,
  bar,
  box,
  candlestick,
  dots,
  errorBars,
  follow,
  funnel,
  heatmap,
  hoverFocus,
  legend,
  light,
  line,
  log,
  monotoneX,
  onLayout as onLayoutOf,
  paletteDark,
  plot,
  radar,
  radialBars,
  sankey,
  sequential,
  sunburst,
  time,
  toBlob,
  tooltip,
  treemap,
  whenSettled,
  zoom,
} from '../src/index.js';
import type {
  Axis,
  BarOptions,
  Blend,
  Feature,
  Gradient,
  Internals,
  Layout,
  Mark,
  Options,
} from '../src/index.js';
import type { Hold, Margin, Reach, Span } from '../src/types.js';
import { extent, span, type Curve } from '../src/marks/common.js';
import { solve } from '../src/marks/reach.js';
import { lineChart } from '../src/charts/index.js';
import {
  host,
  pixel,
  hover,
  at,
  wheel,
  press,
  release,
  drag,
  click,
  doubleClick,
  pinch,
  tap,
  nextFrame,
  tipOf,
  decode,
  twoFrames,
  swatchOf,
  tipRow,
  tipRowsOf,
  tipLines,
  tipBoxOf,
  lineOfRow,
} from './helpers.js';
import {
  BLUE,
  BLUE_PIXEL,
  GREEN,
  GREEN_PIXEL,
  RED,
  RED_PIXEL,
  blank,
  brushed,
  channels,
  clear,
  cornered,
  curved,
  drift,
  fakeClock,
  fitted,
  flat,
  frame,
  grab,
  isRed,
  labelsOf,
  near,
  outerEdges,
  padded,
  pie,
  pile,
  pixels,
  rgb,
  shadeOf,
  texts,
  tickValues,
  windowed,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('a side of margin that is given is kept exact while dots fit the others', () => {
  const { el, c } = fitted({ margin: { left: 5 }, marks: [cornered(32)] });
  expect(c.margin().left).toBe(5);
  const outer = outerEdges(c, 30).filter((_, i) => i % 4 !== 0);
  for (const [x, y] of outer) expect(isRed(pixel(el, x!, y!)), `${x}, ${y}`).toBe(true);
});

test('dots wider than the chart take at most half the plot the other margins leave, on each axis', () => {
  const at = (r: number) => fitted({ width: 100, height: 100, marks: [cornered(r)] });
  const plain = at(3).c.margin();
  for (const r of [500, 1e300]) {
    const { c, shown } = at(r);
    const m = c.margin();
    expect(shown(), String(r)).toBe(true);
    expect(100 - m.left - m.right, String(r)).toBeCloseTo((100 - plain.left - plain.right) / 2);
    expect(100 - m.top - m.bottom, String(r)).toBeCloseTo((100 - plain.top - plain.bottom) / 2);
  }
  expect(at(Infinity).c.margin()).toEqual(plain);
});

test('dots as wide as a number can be at both ends of a given domain keep finite margins and a plot', () => {
  const M = Number.MAX_VALUE;
  for (const size of [100, 300])
    for (const [x, y] of [
      [
        [0, 10],
        [0.5, 0.5],
      ],
      [
        [5, 5],
        [0, 1],
      ],
      [
        [0, 10, 0, 10],
        [0, 0, 1, 1],
      ],
    ] as [number[], number[]][]) {
      const { c, shown } = fitted({
        width: size,
        height: size,
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 1], label: '' },
        marks: [dots({ x, y, r: x.map(() => M), color: RED })],
      });
      const m = c.margin();
      const what = `${size} ${x.join(' ')}`;
      expect(shown(), what).toBe(true);
      for (const v of Object.values(m)) expect(Number.isFinite(v), what).toBe(true);
      expect(size - m.left - m.right, what).toBeGreaterThan(0);
      expect(size - m.top - m.bottom, what).toBeGreaterThan(0);
    }
});

test('two dots off the middle wider than the chart only grow its margins and keep a plot, on each axis', () => {
  for (const size of [100, 150])
    for (const [lo, hi] of [
      [0.4, 0.6],
      [0.45, 0.55],
    ] as const) {
      const at = (r: number) =>
        fitted({
          width: size,
          height: size,
          marks: [dots({ x: [10 * lo, 10 * hi], y: [lo, hi], r: [r, r], color: RED })],
        });
      const plain = at(1).c.margin();
      for (const r of [90, 165, 500]) {
        const { c, shown } = at(r);
        const m = c.margin();
        const what = `${size} ${lo} ${r}`;
        expect(shown(), what).toBe(true);
        for (const side of ['left', 'right', 'top', 'bottom'] as const)
          expect(m[side], `${what} ${side}`).toBeGreaterThanOrEqual(plain[side] - 1e-9);
        for (const [plot, rest] of [
          [size - m.left - m.right, size - plain.left - plain.right],
          [size - m.top - m.bottom, size - plain.top - plain.bottom],
        ]) {
          expect(plot, what).toBeGreaterThanOrEqual(rest! / 2 - 1e-6);
          expect(plot, what).toBeLessThan(rest!);
        }
      }
    }
});

test('dots in a frame without axes leave its margins as they are', () => {
  for (const frame of ['blank', 'polar'] as const)
    expect(fitted({ frame, marks: [cornered(32)] }).c.margin(), frame).toEqual({
      top: 8,
      right: 8,
      bottom: 8,
      left: 8,
    });
});

test('a large dot beside a given margin that leaves a sliver keeps the chart drawn, at mount and after a resize', () => {
  for (const [margin, mark, size] of [
    [{ left: 80 }, dots({ x: [10], y: [0.5], r: [40], color: RED }), 'width'],
    [{ top: 60 }, dots({ x: [5], y: [0], r: [40], color: RED }), 'height'],
  ] as const) {
    const { chart, c, shown } = fitted({ width: 100, height: 100, margin, marks: [mark] });
    for (const length of [100, 101]) {
      chart.update({ [size]: length });
      const m = c.margin();
      expect(shown(), `${size} ${length}`).toBe(true);
      expect(Math.min(c.size().width - m.left - m.right, c.size().height - m.top - m.bottom)).toBeGreaterThan(
        0,
      );
    }
  }
});

test('a dot outside a fixed domain moves no margin', () => {
  const at = (r: number) =>
    fitted({
      marks: [dots({ x: [-1, 11, 5, 5], y: [0.5, 0.5, -0.1, 1.1], r: [r, r, r, r], color: RED })],
    }).c.margin();
  expect(at(40)).toEqual(at(3));
});

test('dots at 0.20, 0.70 and 0.97 of a 200 px plot with hidden axes are all uncut', () => {
  const { c } = fitted({
    width: 200,
    height: 200,
    x: { domain: [0, 1], label: '', hidden: true },
    y: { domain: [0, 1], label: '', hidden: true },
    marks: [dots({ x: [0.2, 0.7, 0.97], y: [0.5, 0.5, 0.5], r: [65, 75, 41], color: RED })],
  });
  for (const [u, r] of [
    [0.2, 65],
    [0.7, 75],
    [0.97, 41],
  ] as const) {
    expect(c.xPx(u) - r, String(u)).toBeGreaterThanOrEqual(-1e-6);
    expect(c.xPx(u) + r, String(u)).toBeLessThanOrEqual(200 + 1e-6);
    expect(c.yPx(0.5) - r).toBeGreaterThanOrEqual(-1e-6);
    expect(c.yPx(0.5) + r).toBeLessThanOrEqual(200 + 1e-6);
  }
});

test("a dot at the domain's minimum beside a given left margin of 0 is cut on the left only", () => {
  const big = fitted({ margin: { left: 0 }, marks: [dots({ x: [0], y: [0.5], r: [32], color: RED })] });
  const small = fitted({ margin: { left: 0 }, marks: [dots({ x: [0], y: [0.5], r: [3], color: RED })] });
  expect(big.c.margin()).toEqual(small.c.margin());
  expect(isRed(pixel(big.el, big.c.xPx(0) + 30, big.c.yPx(0.5)))).toBe(true);
  expect(isRed(pixel(big.el, big.c.xPx(0) + 1, big.c.yPx(0.5) - 30))).toBe(true);
});

test('200,000 dots are read once per data change, and a pan scans them for no new edges and hands the solver only a few', () => {
  const n = 200_000;
  const x = Float64Array.from({ length: n }, (_, i) => (10 * i) / (n - 1));
  const y = Float64Array.from({ length: n }, (_, i) => (i / (n - 1)) ** 3);
  // Sizes that grow toward the right edge put every dot on the hull.
  const sizes = {
    even: new Float64Array(n).fill(2),
    growing: Float64Array.from({ length: n }, (_, i) => 0.2 + 4 * Math.sqrt(i / (n - 1))),
  };
  for (const [name, r] of Object.entries(sizes)) {
    const counted = { reads: 0, handed: 0 };
    // A scan of the dots gives new arrays, and the solver builds a hull for each.
    const scans = new Set<unknown>();
    const mark = (sized = r) => {
      const k = dots({ x, y, r: sized, color: RED });
      const reach = k.reach!.bind(k);
      const seen = new Set<Reach>();
      k.reach = (wx, wy) => {
        const got = reach(wx, wy);
        if (!seen.has(got)) counted.reads++;
        seen.add(got);
        return {
          ...got,
          edges(axis, near) {
            const sides = got.edges(axis, near);
            counted.handed += sides[0][0].length + sides[1][0].length;
            scans.add(sides[0]).add(sides[1]);
            return sides;
          },
        };
      };
      return k;
    };
    const { chart, c } = fitted({
      y: { domain: 'nice', label: '', fit: 'window' },
      marks: [mark()],
    });
    expect(counted.reads, name).toBe(1);
    const lefts = new Set([c.margin().left]);
    const scanned = scans.size;
    counted.handed = 0;
    for (const view of [
      [0, 1],
      [4, 6],
      [8, 10],
    ] as const) {
      chart.update({ view: { x: [...view] } });
      lefts.add(c.margin().left);
    }
    expect(counted.reads, name).toBe(1);
    expect(lefts.size, name).toBeGreaterThan(1);
    expect(scans.size, name).toBe(scanned);
    expect(counted.handed, name).toBeLessThan(100);
    chart.update({ marks: [mark(r.map(v => v + 1))] });
    expect(counted.reads, name).toBe(2);
  }
});

test("the dots' reach reads no dot until edges() asks, and then reads each dot's place on that axis once", () => {
  const n = 10_000;
  const reads = { x: 0, y: 0, r: 0 };
  const counted = (name: keyof typeof reads, a: Float64Array) =>
    new Proxy(a, {
      get(t, k) {
        if (typeof k === 'string' && /^\d+$/.test(k)) reads[name]++;
        return Reflect.get(t, k);
      },
    });
  const x = counted(
    'x',
    Float64Array.from({ length: n }, (_, i) => ((i * 7919) % n) / n),
  );
  const y = counted(
    'y',
    Float64Array.from({ length: n }, (_, i) => ((i * 104_729) % n) / n),
  );
  const r = counted('r', new Float64Array(n).fill(4));
  const k = dots({ x, y, r, color: RED });
  Object.assign(reads, { x: 0, y: 0, r: 0 });
  const whole = { lo: 0, hi: 1, ticks: [] };
  const reach = k.reach!(whole, whole);
  expect(reads).toEqual({ x: 0, y: 0, r: 0 });
  const sides = reach.edges(0, [
    [0, 400],
    [400, 0],
  ]);
  expect(sides[0][0].length).toBeGreaterThan(0);
  expect(sides[1][0].length).toBeGreaterThan(0);
  expect(reads.x).toBe(n);
  expect(reads.r).toBeLessThan(n / 10);
  expect(reads.y).toBeLessThan(n / 10);
});

test.each([
  ['not a number', NaN],
  ['infinite', Infinity],
  ['missing', undefined],
])(
  'one radius %s among 100,000 dots in 800 by 400 leaves the reach reading few radii and the edges as they were',
  (_, odd) => {
    const n = 100_000;
    let reads = 0;
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const x = Float64Array.from({ length: n }, random);
    const y = Float64Array.from({ length: n }, random);
    const radii = (last: number | undefined) => {
      const r = new Float64Array(n).fill(2);
      const sized = last === undefined ? r.subarray(0, n - 1) : (r.fill(last, n - 1), r);
      return new Proxy(sized, {
        get(t, k) {
          if (typeof k === 'string' && /^\d+$/.test(k)) reads++;
          return Reflect.get(t, k);
        },
      });
    };
    const whole = { lo: 0, hi: 1, ticks: [] };
    // The lines plot() asks of each axis at 800 by 400.
    const near: Span[][] = [
      [
        [35, 409.5],
        [390.5, 16],
      ],
      [
        [26, 207],
        [193, 12],
      ],
    ];
    const reach = dots({ x, y, r: radii(odd), color: RED }).reach!(whole, whole);
    reads = 0;
    const got = ([0, 1] as const).map(axis => reach.edges(axis, near[axis]!));
    expect(reads).toBeLessThan(n / 10);
    const plain = dots({ x, y, r: radii(0), color: RED }).reach!(whole, whole);
    expect(got).toEqual(([0, 1] as const).map(axis => plain.edges(axis, near[axis]!)));
  },
);

test.each([
  ['spread', 200, (i: number) => 1 + (i % 5), 0, [0, 1], [0, 1]],
  ['a ring', 200, () => 2, 3, [0, 1], [0, 1]],
  ['no dots', 0, () => 2, 0, [0, 1], [0, 1]],
  ['every r 0', 50, () => 0, 0, [0, 1], [0, 1]],
  ['r not a number or infinite', 60, (i: number) => [NaN, Infinity, 3][i % 3]!, 0, [0, 1], [0, 1]],
  ['dots past the domain', 100, () => 3, 0, [0.25, 0.75], [0.25, 0.75]],
  ['a domain whose ends are equal', 40, () => 3, 0, [0.5, 0.5], [0, 1]],
  ['every r negative', 50, () => -2, 0, [0, 1], [0, 1]],
  ['every r 0 and a ring', 50, () => 0, 4, [0, 1], [0, 1]],
] as const)(
  "the dots' edges with %s are those past half the line asked, in order",
  (_, n, rOf, ring, dx, dy) => {
    const x = Float64Array.from({ length: n }, (_, i) => ((i * 37) % n) / n);
    const y = Float64Array.from({ length: n }, (_, i) => ((i * 53) % n) / n);
    const r = Float64Array.from({ length: n }, (_, i) => rOf(i));
    const [wx, wy] = [dx, dy].map(([lo, hi]) => ({ lo, hi, ticks: [] }));
    const at = (v: number, w: { lo: number; hi: number }) => (v - w.lo) / (w.hi - w.lo || 1);
    for (const near of [
      [
        [4, 300],
        [300, 4],
      ],
      [
        [2, 3],
        [3, 2],
      ],
      [
        [0, 0],
        [0, 0],
      ],
      // Past every dot, then halves of 3 on the near ends: equal to the largest radius of some rows, under others.
      [
        [20, 300],
        [300, 20],
      ],
      [
        [10, 6],
        [6, 10],
      ],
    ] as Span[][])
      for (const axis of [0, 1] as const) {
        const expected = near.map(s => {
          const [a, b] = s.map(v => Math.min(v, v / 2)) as Span;
          const side: [number[], number[]] = [[], []];
          for (let i = 0; i < n; i++) {
            const [u, v, half] = [at(x[i]!, wx!), at(y[i]!, wy!), r[i]! + ring / 2];
            const p = axis ? v : u;
            if (
              r[i]! > 0 &&
              half < Infinity &&
              u >= 0 &&
              u <= 1 &&
              v >= 0 &&
              v <= 1 &&
              half > a + p * (b - a)
            ) {
              side[0].push(p);
              side[1].push(half);
            }
          }
          return side;
        });
        expect(dots({ x, y, r, ring, color: RED }).reach!(wx!, wy!).edges(axis, near)).toEqual(expected);
      }
  },
);

test("the dots' reach reads no dot when every line asked lies past the largest radius, and gives no edge", () => {
  const n = 10_000;
  let reads = 0;
  const counted = (a: Float64Array) =>
    new Proxy(a, {
      get(t, k) {
        if (typeof k === 'string' && /^\d+$/.test(k)) reads++;
        return Reflect.get(t, k);
      },
    });
  const column = (f: (i: number) => number) => counted(Float64Array.from({ length: n }, (_, i) => f(i)));
  const x = column(i => ((i * 7919) % n) / n);
  const y = column(i => ((i * 104_729) % n) / n);
  const whole = { lo: 0, hi: 1, ticks: [] };
  const none: ReturnType<Reach['edges']> = [
    [[], []],
    [[], []],
  ];
  for (const r of [
    column(() => 2),
    column(i => [NaN, Infinity, -1, 0, 2][i % 5]!),
    2 as unknown as Float64Array,
  ]) {
    const reach = dots({ x, y, r, color: RED }).reach!(whole, whole);
    reads = 0;
    expect(
      reach.edges(0, [
        [35, 409.5],
        [390.5, 16],
      ]),
    ).toEqual(none);
    expect(
      reach.edges(1, [
        [26, 207],
        [193, 12],
      ]),
    ).toEqual(none);
    expect(reads).toBe(0);
  }
});

test('the solver asks for no more edges than the ticks give when no mark gives one', () => {
  const empty: Reach = {
    solve,
    edges: () => [
      [[], []],
      [[], []],
    ],
  };
  const one: Reach = {
    solve,
    edges: () => [
      [[0.5], [40]],
      [[], []],
    ],
  };
  const asked: boolean[] = [];
  const hold: Hold = (_w, g, _free, _low, _high, more) => (asked.push(more !== undefined), g);
  expect(solve(hold, [empty, empty], 0, 400, [10, 12], [true, true])).toEqual([10, 12]);
  expect(asked).toEqual([false]);
  asked.length = 0;
  solve(hold, [empty, one], 0, 400, [10, 12], [true, true]);
  expect(asked).toEqual([true]);
});

const onBare = (options: Partial<Options>) =>
  fitted({ x: bare([0, 10]), y: bare([0, 1]), ...options }).c.margin();
const sortedDots = () => {
  const x = Array.from({ length: 41 }, (_, i) => i / 4);
  return { x, y: x.map(v => (v * 7) % 1), r: x.map((_, i) => 2 + ((i * 13) % 37)) };
};
const pinCases = (): [string, () => Margin][] => [
  ['corner', () => onBare({ marks: [dots({ x: [0], y: [0], r: [40], color: RED })] })],
  [
    'ends',
    () =>
      onBare({
        width: 200,
        height: 150,
        marks: [dots({ x: [0, 10], y: [0, 1], r: [130, 130], color: RED })],
      }),
  ],
  ['sorted', () => onBare({ marks: [dots({ ...sortedDots(), color: RED })] })],
  [
    'unsorted',
    () => {
      const { x, y, r } = sortedDots();
      const order = x.map((_, i) => (i * 17) % x.length);
      return onBare({
        marks: [
          dots({ x: order.map(i => x[i]!), y: order.map(i => y[i]!), r: order.map(i => r[i]!), color: RED }),
        ],
      });
    },
  ],
  [
    'y2',
    () =>
      onBare({
        y2: bare([0, 100]),
        marks: [
          dots({ x: [2], y: [0], r: [30], color: RED }),
          dots({ x: [8, 9], y: [100, 0], r: [45, 20], color: RED, yAxis: 'y2' }),
        ],
      }),
  ],
  [
    'opposite',
    () =>
      onBare({
        marks: [
          dots({ x: [0.5], y: [0.1], r: [50], color: RED }),
          dots({ x: [9.8], y: [0.95], r: [35], color: BLUE }),
        ],
      }),
  ],
  [
    'given after resize',
    () => {
      const { chart, c } = fitted({
        x: bare([0, 10]),
        y: bare([0, 1]),
        margin: { left: 5 },
        marks: [dots({ x: [0, 10, 5], y: [0.5, 0.5, 1], r: [60, 40, 25], color: RED })],
      });
      chart.update({ width: 240 });
      return c.margin();
    },
  ],
];
// Margins 0.12.0 gave for each case, measured on it; the axes write no text, so they hold on every platform.
const PINNED: Record<string, Margin> = {
  corner: { top: 12, right: 16, bottom: 40, left: 40 },
  ends: {
    top: 41.765765765765764,
    right: 58.130434782608695,
    bottom: 52.234234234234236,
    left: 56.869565217391305,
  },
  sorted: { top: 12, right: 21.405405405405418, bottom: 33, left: 14.810810810810812 },
  unsorted: { top: 12, right: 21.405405405405418, bottom: 33, left: 14.810810810810812 },
  y2: { top: 45, right: 14, bottom: 30, left: 14 },
  opposite: { top: 22.42105263157896, right: 30.376344086021525, bottom: 26, left: 38.44086021505377 },
  'given after resize': { top: 25, right: 40, bottom: 26, left: 5 },
};
const closeTo = (m: Margin, want: Margin, what: string) => {
  for (const side of ['top', 'right', 'bottom', 'left'] as const)
    expect(m[side], `${what} ${side}`).toBeCloseTo(want[side], 9);
};
// The same dots handing the solver every edge, as 0.12.0 did, and a count of what a reach hands it.
const unfiltered = (k: Mark): Mark => ({
  ...k,
  reach(x, y) {
    const got = k.reach!(x, y);
    return {
      ...got,
      edges: axis =>
        got.edges(axis, [
          [0, 0],
          [0, 0],
        ]),
    };
  },
});
const counting = (k: Mark) => {
  const handed: number[] = [];
  const mark: Mark = {
    ...k,
    reach(x, y) {
      const got = k.reach!(x, y);
      return {
        ...got,
        edges(axis, near) {
          const sides = got.edges(axis, near);
          handed.push(sides[0][0].length + sides[1][0].length);
          return sides;
        },
      };
    },
  };
  return { mark, handed };
};

test('the margins dots take are those of 0.12.0, in a corner, past the cap, sorted or not, on y2, from two marks and given on one side', () => {
  for (const [name, margins] of pinCases()) closeTo(margins(), PINNED[name]!, name);
});

test('dots against a turned x label take the margins every edge gives', () => {
  const x = {
    domain: [0, 10],
    label: 'x',
    rotate: -40,
    format: (v: number) => `a long tick ${v}`,
  } satisfies Axis;
  const mark = dots({ x: [0.3, 1, 9.7], y: [0.2, 0.5, 0.9], r: [90, 70, 30], color: RED });
  const margins = (k: Mark) => fitted({ x, marks: [k] }).c.margin();
  const all = margins(unfiltered(mark));
  expect(all.left).toBeGreaterThan(fitted({ x, marks: [] }).c.margin().left);
  expect(margins(mark)).toEqual(all);
});

test.each([
  ['under tick labels', {}],
  [
    'under turned long labels',
    { x: { domain: [0, 10], label: 'x', rotate: -40, format: (v: number) => `a long tick ${v}` } },
  ],
  [
    'on a chart the labels alone fill past the cap',
    { width: 70, height: 50, x: { domain: [0, 10], label: 'x', format: (v: number) => `a long tick ${v}` } },
  ],
] as [string, Partial<Options>][])('small dots %s take the margins every edge gives', (_, options) => {
  const mark = dots({ x: [0, 5, 10], y: [0, 0.5, 1], r: [2, 3, 2], color: RED });
  const margins = (k: Mark) => fitted({ ...options, marks: [k] }).c.margin();
  expect(margins(mark)).toEqual(margins(unfiltered(mark)));
});

test('100,000 dots at random hand the solver fewer than 5,000 edges and take the margins every edge gives', () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const n = 100_000;
  const column = (f: () => number) => Float64Array.from({ length: n }, f);
  const mark = dots({
    x: column(() => 10 * random()),
    y: column(random),
    r: column(() => 1 + 9 * random()),
    color: RED,
  });
  const options = { width: 1060, height: 640, x: bare([0, 10]), y: bare([0, 1]) };
  const { mark: counted, handed } = counting(mark);
  const { c } = fitted({ ...options, marks: [counted] });
  expect(1060 - c.margin().left - c.margin().right).toBeGreaterThan(1000);
  expect(handed.length).toBeGreaterThan(0);
  for (const h of handed) expect(h).toBeLessThan(5000);
  expect(c.margin()).toEqual(fitted({ ...options, marks: [unfiltered(mark)] }).c.margin());
});

test('100,000 dots on one corner point are all handed to the solver and take the margins one dot takes', () => {
  const n = 100_000;
  const mark = dots({
    x: new Float64Array(n),
    y: new Float64Array(n),
    r: new Float64Array(n).fill(40),
    color: RED,
  });
  const { mark: counted, handed } = counting(mark);
  closeTo(onBare({ marks: [counted] }), PINNED.corner!, 'corner');
  expect(handed).toContain(n);
});

test('dots outside an explicit domain are never handed to the solver', () => {
  const n = 1000;
  const mark = dots({
    x: [...Array<number>(n).fill(-100), 0, ...Array<number>(n).fill(5)],
    y: [...Array<number>(n).fill(0.5), 0, ...Array<number>(n).fill(-100)],
    r: Array<number>(2 * n + 1).fill(5),
    color: RED,
  });
  const { mark: counted, handed } = counting(mark);
  onBare({ margin: { top: 0, right: 0, bottom: 0, left: 0 }, marks: [counted] });
  expect(handed.length).toBeGreaterThan(0);
  expect(Math.max(...handed)).toBe(1);
});

test.each([
  ['small dots', [0, 5, 10], [0, 0.5, 1], [3, 3, 3]],
  ['large dots', [0, 5, 10], [0, 0.5, 1], [40, 60, 30]],
  ['dots with one larger than the plot', [0, 5], [0, 0.5], [3, 400]],
  ['dots all on one edge', [0, 0, 0, 0], [0, 0.3, 0.6, 1], [10, 20, 30, 15]],
  ['no dots', [], [], []],
  ['dots with a radius not a number', [0, 5, 10], [0, 0.5, 1], [40, NaN, 30]],
  ['dots with an infinite radius', [0, 5, 10], [0, 0.5, 1], [40, Infinity, 30]],
])('%s take the margins every edge gives', (_, x, y, r) => {
  const mark = dots({ x, y, r, color: RED });
  expect(onBare({ marks: [mark] })).toEqual(onBare({ marks: [unfiltered(mark)] }));
});

test('dots on WebGL take the margins they take on the canvas', () => {
  const n = 20_004;
  const [x, y, r] = [new Float64Array(n).fill(5), new Float64Array(n).fill(0.5), new Float64Array(n).fill(1)];
  x.set([0, 10, 0.4, 9.9]);
  y.set([0, 1, 0.95, 0.03]);
  r.set([32, 20, 45, 38]);
  const mark = dots({ x, y, r, color: RED });
  const { el, c } = fitted({ x: bare([0, 10]), y: bare([0, 1]), marks: [mark] });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  const canvas = fitted({ x: bare([0, 10]), y: bare([0, 1]), marks: [{ ...mark, gl: undefined }] });
  expect(canvas.el.querySelectorAll('canvas')).toHaveLength(1);
  expect(c.margin()).toEqual(canvas.c.margin());
});

test('dots solve their margins again for new data, a resize and a hidden series, as every edge gives them', () => {
  const a = dots({ x: [0, 10], y: [0, 1], r: [30, 20], color: RED, label: 'a' });
  const b = dots({ x: [0.2, 9], y: [0.9, 0.1], r: [50, 60], color: BLUE, label: 'b' });
  const both = (shown: Mark[]) => fitted({ x: bare([0, 10]), y: bare([0, 1]), marks: shown });
  const { chart, c } = both([a]);
  const steps: [Partial<Options>, () => Margin][] = [
    [{ marks: [a, b] }, () => both([unfiltered(a), unfiltered(b)]).c.margin()],
    [{ hidden: ['b'] }, () => both([unfiltered(a)]).c.margin()],
    [
      { hidden: [], width: 180 },
      () => {
        const wide = both([unfiltered(a), unfiltered(b)]);
        wide.chart.update({ width: 180 });
        return wide.c.margin();
      },
    ],
  ];
  for (const [update, want] of steps) {
    const before = c.margin();
    chart.update(update);
    expect(c.margin(), JSON.stringify(update)).not.toEqual(before);
    expect(c.margin(), JSON.stringify(update)).toEqual(want());
  }
});

test('a reach handing the same arrays to both sides, or to another side later, takes the margins fresh arrays give', () => {
  const pairs: [number[], number[]][] = [
    [[1], [40]],
    [[0], [40]],
    [
      [0, 0.5, 1],
      [40, 10, 30],
    ],
  ];
  const giving = (
    sides: (s: [number[], number[]]) => ReturnType<Reach['edges']>,
    s: [number[], number[]],
  ): Mark => {
    const k = dots({ x: [5], y: [0.5], r: [0], color: RED });
    return { ...k, reach: (x, y) => ({ ...k.reach!(x, y), edges: () => sides(s) }) };
  };
  const copy = (s: [number[], number[]]) => [[...s[0]], [...s[1]]] as [number[], number[]];
  const none: [number[], number[]] = [[], []];
  const layouts: ((s: [number[], number[]]) => ReturnType<Reach['edges']>)[] = [
    s => [s, s],
    s => [s, none],
    s => [none, s],
  ];
  const bare = fitted({ marks: [] }).c.margin();
  for (const [i, s] of pairs.entries())
    for (const [j, sides] of layouts.entries()) {
      const fresh = fitted({
        marks: [giving(t => sides(t).map(copy) as ReturnType<Reach['edges']>, s)],
      }).c.margin();
      expect(fitted({ marks: [giving(sides, s)] }).c.margin(), `${i} ${j}`).toEqual(fresh);
    }
  const right = fitted({ marks: [giving(s => [s, s], pairs[0]!)] }).c.margin();
  expect(right.right).toBeGreaterThan(bare.right);
  expect(right.left).toBe(bare.left);
});

test('a mark whose reach gives the hulls of 0.12 throws naming the new contract, at mount, in update() and once shown', () => {
  const old = {
    ...dots({ x: [0], y: [0], r: [5], color: RED, label: 'old' }),
    reach: () => [[], [], [], []],
  } as unknown as Mark;
  const message = 'Mark.reach gives { edges, solve }';
  expect(() => fitted({ marks: [old] })).toThrow(message);
  const { chart } = fitted({ marks: [] });
  expect(() => chart.update({ marks: [old] })).toThrow(message);
  const hidden = fitted({ hidden: ['old'], marks: [old] });
  expect(() => hidden.chart.update({ hidden: [] })).toThrow(message);
});

test('the nearest tooltip takes the colour of the node it names', () => {
  const el = host();
  plot(el, {
    ...blank,
    marks: [treemap({ nodes: ['a', 'b'], parent: [-1, -1], value: [1, 1], colors: [RED, BLUE] })],
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  const tipColor = (x: number) => (hover(el, x, x), swatchOf(tipRow(el, 'tip'))!.style.backgroundColor);
  const painted = (x: number) => `rgb(${pixel(el, x, x).slice(0, 3).join(', ')})`;
  expect(tipColor(25)).toBe(painted(25));
  expect(tipColor(75)).toBe(painted(75));
  expect(tipColor(25)).not.toBe(tipColor(75));
});

test('a mark with more shapes than pixels fills a bounded number and still names the row pointed at', () => {
  const many = 10_000;
  const ones = new Float64Array(many).fill(1);
  const twigs = Array.from({ length: many * 2 }, (_, i) => `t${i}`);
  const cases: [
    name: string,
    options: Partial<Options>,
    x: number,
    y: number,
    rows: number[],
    far?: [number, number],
  ][] = [
    ['pie', { ...pie, marks: [arcs({ values: ones, colors: [RED, BLUE] })] }, 75, 50, [2499, 2500]],
    [
      'funnel',
      { ...blank, marks: [funnel({ values: ones.map((_, i) => many - i), colors: [RED, BLUE] })] },
      50,
      50,
      [5000],
      [50, 10],
    ],
    [
      'radial bars',
      { ...pie, marks: [radialBars({ values: ones, max: 1, colors: [RED, BLUE] })] },
      82,
      50,
      [5142, 5143],
    ],
    [
      'sunburst',
      {
        ...pie,
        marks: [
          sunburst({
            nodes: twigs.slice(0, many),
            parent: ones.map(() => -1),
            value: ones,
            colors: [RED, BLUE],
          }),
        ],
      },
      90,
      50,
      [2499, 2500],
    ],
    [
      'treemap',
      {
        ...blank,
        marks: [
          treemap({
            nodes: ['a', 'b', ...twigs],
            parent: [-1, -1, ...twigs.map((_, i) => i % 2)],
            value: [0, 0, ...twigs.map(() => 1)],
            colors: [RED, BLUE],
          }),
        ],
      },
      25,
      25,
      [0, 1],
    ],
  ];
  for (const [name, options, x, y, rows, [fx, fy] = [100 - x, 100 - y]] of cases) {
    const fills = vi.spyOn(CanvasRenderingContext2D.prototype, 'fill');
    const el = host();
    plot(el, {
      ...options,
      width: 100,
      height: 100,
      dim: 0.2,
      use: [
        hoverFocus({ mode: 'nearest' }),
        tooltip({ mode: 'nearest', text: (_, _x, _y, row) => `row ${row}` }),
      ],
    } as Options);
    expect(fills.mock.calls.length, name).toBeLessThan(1000);
    const before = pixel(el, fx, fy)[3]!;
    expect(
      rows.map(row => `row ${row}`),
      name,
    ).toContain(hover(el, x, y).innerText.trim());
    expect(pixel(el, x, y)[3], name).toBeGreaterThan(pixel(el, fx, fy)[3]!);
    expect(pixel(el, fx, fy)[3], name).toBeLessThan(before);
    fills.mockRestore();
  }
});

test('a sankey of thousands of links is drawn by WebGL as it is on the canvas, and dims off the path', () => {
  const el = host();
  const spare = Array.from({ length: 2000 }, () => 0);
  plot(el, {
    ...blank,
    dim: 0.2,
    marks: [
      sankey({
        nodes: ['a', 'b', 'c'],
        source: [0, 0, ...spare],
        target: [1, 2, ...spare.map(() => 1)],
        value: [1, 1, ...spare],
        colors: [RED, BLUE],
      }),
    ],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (_, _x, _y, row) => `row ${row}` }),
    ],
  });
  expect(pixel(el, 50, 25)).toEqual([0, 0, 0, 0]);
  const [red, green, blue, strength] = pixel(el, 50, 75, 1);
  expect([red, green, blue]).toEqual([255, 0, 0]);
  expect(strength).toBeGreaterThan(105);
  expect(strength).toBeLessThan(125);
  expect(pixel(el, 5, 50, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 95, 25, 1)).toEqual([0, 0, 255, 255]);
  expect(labelsOf(el).map(label => label.textContent)).toContain('b');
  expect(hover(el, 50, 25).innerText).toContain('row 3');
  expect(pixel(el, 50, 25, 1)[3]).toBeGreaterThan(105);
  expect(pixel(el, 50, 75, 1)[3]).toBeLessThan(35);
});

test('bars are drawn by WebGL from 10,000 of them, dim round the one pointed at, and stay under a line', () => {
  const el = host();
  const bars = bar({ x1: padded(2, 6), x2: padded(4, 8), y: padded(0.5, 1), color: BLUE });
  const chart = plot(el, {
    ...frame,
    dim: 0.2,
    marks: [bars],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (_, _x, _y, row) => `row ${row}` }),
    ],
  });
  expect(pixel(el, 30, 75)).toEqual([0, 0, 0, 0]);
  expect(pixel(el, 30, 75, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 30, 25, 1)).toEqual([0, 0, 0, 0]);
  expect(pixel(el, 70, 25, 1)).toEqual([0, 0, 255, 255]);
  expect(hover(el, 30, 75).innerText).toContain('row 0');
  expect(pixel(el, 30, 75, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 70, 25, 1)[3]).toBe(51);

  chart.update({ marks: [bars, flat(0.5)] });
  expect(pixel(el, 30, 75)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 90, 50)).toEqual(RED_PIXEL);
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('none');
});

test('error bars and a box are drawn by WebGL as on the canvas, under points on the same layer', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      errorBars({ x: padded(5), y1: padded(0.2), y2: padded(0.8), color: BLUE, width: 2 }),
      pile(10_000),
    ],
  });
  expect(pixel(el, 50, 50, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 30, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 47, 80, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 47, 70, 1)).toEqual([0, 0, 0, 0]);

  const boxed = host();
  plot(boxed, {
    ...frame,
    marks: [
      box({
        x: padded(5),
        min: padded(0.1),
        q1: padded(0.3),
        median: padded(0.5),
        q3: padded(0.7),
        max: padded(0.9),
        color: RED,
        width: 4,
      }),
    ],
  });
  expect(pixel(boxed, 40, 40, 1)).toEqual([255, 0, 0, 64]);
  expect(pixel(boxed, 40, 50, 1)).toEqual(RED_PIXEL);
  expect(pixel(boxed, 50, 20, 1)).toEqual(RED_PIXEL);
  expect(pixel(boxed, 20, 50, 1)).toEqual([0, 0, 0, 0]);
});

test("errorBars() takes a cap from 0 up and a width above 0, else throws, and its colour's alpha multiplies its own on canvas and WebGL", () => {
  const at = { x: [5], y1: [0.2], y2: [0.8], color: RED };
  for (const cap of [NaN, -1, Infinity, '4', '50%', null, true])
    expect(() => errorBars({ ...at, cap } as never), String(cap)).toThrow(
      /^errorBars: cap takes a number of pixels from 0 up$/,
    );
  for (const width of [NaN, -1, 0, Infinity, '1', null])
    expect(() => errorBars({ ...at, width } as never), String(width)).toThrow(
      /^errorBars: width takes a number of pixels above 0$/,
    );
  for (const cap of [0, 4.5]) expect(() => errorBars({ ...at, cap, width: 0.5 })).not.toThrow();
  for (const [column, nth] of [
    [(v: number) => [v], 0],
    [padded, 1],
  ] as const) {
    const el = host();
    plot(el, {
      ...frame,
      marks: [
        errorBars({
          x: column(5),
          y1: column(0.2),
          y2: column(0.8),
          color: 'rgba(0, 0, 255, 0.6)',
          alpha: 0.5,
          width: 4,
        }),
      ],
    });
    const [red, , blue, alpha] = pixel(el, 50, 35, nth);
    expect([red, blue], `on canvas ${nth}`).toEqual([0, 255]);
    expect(Math.abs(alpha! - 0.3 * 255), `on canvas ${nth}`).toBeLessThanOrEqual(2);
  }
});

test('bars too many for the pixels dim as one shape on WebGL, and are cut at the plot area beside error bars', () => {
  const n = 20_000;
  const el = host();
  const column = (at: (i: number) => number) => Float64Array.from({ length: n }, (_, i) => at(i));
  plot(el, {
    ...frame,
    dim: 0.2,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    marks: [
      bar({
        x1: column(i => (i / n) * 10),
        x2: column(i => ((i + 1) / n) * 10),
        y: column(() => 2),
        color: BLUE,
      }),
      errorBars({ y: padded(0.5), x1: padded(2), x2: padded(8), color: RED, width: 2 }),
    ],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  expect(pixel(el, 50, 30, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 50, 50, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 26, 47, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 8, 1)).toEqual([0, 0, 0, 0]);
  hover(el, 30, 80);
  expect(pixel(el, 70, 30, 1)[3]).toBe(51);
});

test('a sankey of links too thin to show one by one still shows them together, and a radar of too many spokes its shape', () => {
  const many = 100_000;
  const el = host();
  plot(el, {
    ...blank,
    marks: [
      sankey({
        nodes: ['a', 'b'],
        source: new Float64Array(many),
        target: new Float64Array(many).fill(1),
        value: new Float64Array(many).fill(1),
        colors: [RED],
        text: false,
      }),
    ],
  });
  // Each link is a thousandth of a pixel; together they are one band as strong as a single link would be.
  const [, , , strength] = pixel(el, 50, 50, 1);
  expect(strength).toBeGreaterThan(60);
  expect(strength).toBeLessThan(130);

  const round = host();
  const fills = vi.spyOn(CanvasRenderingContext2D.prototype, 'arc');
  plot(round, {
    ...pie,
    marks: radar({
      axes: Array.from({ length: many }, () => ''),
      series: [{ values: new Float64Array(many).fill(1), color: RED }],
      max: 1,
      fill: 1,
    }),
  });
  expect(pixel(round, 50, 30)).toEqual(RED_PIXEL);
  expect(fills.mock.calls.length).toBeLessThan(1000);
});

test('a smooth line curves through its points, and a line drawn with the brand blend runs from cyan to violet', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: bare([0, 10]),
    y: bare([0, 1]),
    marks: [line({ x: [0, 5, 10], y: [0, 1, 0], curve: monotoneX, color: RED, width: 4 })],
  });
  // Straight, the line is half-way up a quarter of the way along; curved, it is already higher.
  expect(pixel(el, 25, 50)).toEqual([0, 0, 0, 0]);
  expect(pixel(el, 25, 38)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 1)[3]).toBeGreaterThan(0);

  const blended = host();
  plot(blended, {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, stroke: brand, width: 6 })],
  });
  const [left, right] = [pixel(blended, 3, 50), pixel(blended, 97, 50)];
  expect(left[1]).toBeGreaterThan(160);
  expect(right[0]).toBeGreaterThan(120);
  expect(right[1]).toBeLessThan(110);
});

test('a gradient() and brand on the stroke and fill of a line, and colours, paint as on 0.12.0, on the canvas and through toBlob', async () => {
  const el = host();
  const chart = plot(el, {
    ...clear,
    marks: [
      line({ x: [0, 10], y: [0.6, 0.6], color: RED, width: 6, stroke: brand, fill: gradient(BLUE, 0.2) }),
    ],
  });
  const at = [
    [5, 40],
    [50, 40],
    [95, 40],
    [50, 50],
    [50, 75],
    [5, 98],
  ] as const;
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const near = (got: number[][], want: number[][]) =>
    got.forEach((p, i) =>
      p.forEach((c, k) =>
        expect(Math.abs(c - want[i]![k]!), JSON.stringify([at[i], p])).toBeLessThanOrEqual(2),
      ),
    );
  near(
    at.map(([x, y]) => pixel(el, x, y)),
    [
      [14, 177, 214, 255],
      [73, 136, 229, 255],
      [134, 97, 245, 255],
      [44, 0, 210, 219],
      [152, 0, 105, 134],
      [250, 0, 9, 56],
    ],
  );
  near(
    at.map(([x, y]) => png.at(x, y)),
    [
      [14, 177, 214, 255],
      [73, 136, 229, 255],
      [134, 97, 245, 255],
      [74, 36, 216, 255],
      [201, 121, 176, 255],
      [254, 199, 201, 255],
    ],
  );

  const plain = host();
  plot(plain, {
    ...clear,
    marks: [line({ x: [0, 10], y: [0.6, 0.6], color: RED, width: 6, stroke: BLUE, fill: GREEN })],
  });
  expect([pixel(plain, 50, 40), pixel(plain, 50, 80)]).toEqual([BLUE_PIXEL, GREEN_PIXEL]);
});

test('an area fades towards its baseline on both sides of it, and a bare axis shows nothing', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: bare([0, 10]),
    y: bare([-1, 1]),
    marks: [area({ x: [0, 5, 5, 10], y: [1, 1, -1, -1], color: RED, fill: gradient(1, 0) })],
  });
  expect(pixel(el, 25, 2)[3]).toBeGreaterThan(235);
  expect(pixel(el, 25, 47)[3]).toBeLessThan(25);
  expect(pixel(el, 75, 97)[3]).toBeGreaterThan(235);
  expect(pixel(el, 75, 53)[3]).toBeLessThan(25);
  expect(el.innerText.trim()).toBe('');
});

test('bars are rounded at their value end and blended alike on the canvas and on WebGL; ringed points are hollow', () => {
  const fill = gradient(RED, BLUE);
  const small = host();
  plot(small, {
    ...frame,
    marks: [bar({ x1: [2], x2: [8], y: [1], color: RED, radius: 10, fill })],
  });
  expect(pixel(small, 21, 1)).toEqual([0, 0, 0, 0]);
  expect(pixel(small, 50, 1)[0]).toBeGreaterThan(240);
  expect(pixel(small, 21, 98)[2]).toBeGreaterThan(240);

  const large = host();
  plot(large, { ...frame, marks: [bar({ x1: padded(2), x2: padded(8), y: padded(1), color: RED, fill })] });
  for (const y of [10, 50, 90]) {
    const [onCanvas, onLayer] = [pixel(small, 50, y), pixel(large, 50, y, 1)];
    onCanvas.forEach((channel, at) => expect(Math.abs(channel - onLayer[at]!)).toBeLessThan(8));
  }

  const ringed = host();
  plot(ringed, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [10], color: RED, ring: 4 })],
  });
  expect(pixel(ringed, 50, 50)).toEqual([255, 255, 255, 255]);
  expect(pixel(ringed, 60, 50)).toEqual(RED_PIXEL);
});

test("a blended area's fade reads only its finite values, as its outline does", () => {
  const draw = (y: number[]) => {
    const el = host();
    plot(el, {
      ...frame,
      x: bare([0, 10]),
      y: bare([-1, 1]),
      marks: [area({ x: [0, 2, 4, 6, 8, 10], y, color: RED, fill: gradient(1, 0) })],
    });
    return [10, 50, 90].flatMap(px => [5, 25, 45, 55].map(py => pixel(el, px, py)));
  };
  const gapped = draw([0.5, 0.5, NaN, NaN, -0.5, -0.5]);
  expect(gapped.some(p => p[3]! > 0)).toBe(true);
  expect(draw([0.5, 0.5, Infinity, -Infinity, -0.5, -0.5])).toEqual(gapped);
  expect(draw([0.5, 0.5, null as never, undefined as never, -0.5, -0.5])).toEqual(gapped);
  expect(draw([NaN, NaN, NaN, NaN, NaN, NaN]).every(p => p[3] === 0)).toBe(true);
  expect(draw([])).toEqual(draw([NaN, NaN, NaN, NaN, NaN, NaN]));
  const above = draw([0.25, 0.25, NaN, NaN, 0.75, 0.75]);
  expect(draw([0.25, 0.25, null as never, undefined as never, 0.75, 0.75])).toEqual(above);
  expect(draw([0.25, 0.25, Infinity, -Infinity, 0.75, 0.75])).toEqual(above);
});

test("a tinted line's fade reads only its finite values, so a missing one never lifts it to zero", () => {
  const draw = (y: number[]) => {
    const el = host();
    plot(el, {
      ...frame,
      x: bare([0, 10]),
      y: bare([-1, 1]),
      marks: [line({ x: [0, 2, 4, 6, 8, 10], y, color: RED, fill: gradient(1, 0) })],
    });
    return [10, 50, 90].flatMap(px => [5, 25, 45, 55, 75, 95].map(py => pixel(el, px, py)));
  };
  const below = draw([-0.25, -0.25, NaN, NaN, -0.75, -0.75]);
  expect(below.some(p => p[3]! > 0)).toBe(true);
  expect(draw([-0.25, -0.25, null as never, undefined as never, -0.75, -0.75])).toEqual(below);
  expect(draw([-0.25, -0.25, Infinity, -Infinity, -0.75, -0.75])).toEqual(below);
});

test('extent is the least and greatest f(value) over the rows where f of every column is finite', () => {
  expect(extent([[3, NaN, -2, Infinity, -Infinity, null as never, undefined as never, 7]])).toEqual([-2, 7]);
  expect(extent([[NaN, null as never, Infinity]])).toEqual([Infinity, -Infinity]);
  expect(extent([[]])).toEqual([Infinity, -Infinity]);
  expect(extent([[5, 5]])).toEqual([5, 5]);
  expect(
    extent([
      [1, 9, 4],
      [2, NaN, 3],
    ]),
  ).toEqual([1, 4]);
  expect(
    extent([
      [1, 2],
      [3, null as never],
    ]),
  ).toEqual([1, 3]);
  expect(extent([[1, 1e308, 2]], v => v * 10)).toEqual([10, 20]);
});

test('below the baseline or on a reversed axis a fade and a blend still run from the value end to the baseline', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: bare([0, 10]),
    y: bare([-1, 0]),
    marks: [area({ x: [0, 10], y: [-1, -1], color: RED, fill: gradient(1, 0) })],
  });
  expect(pixel(el, 50, 3)[3]).toBeLessThan(25);
  expect(pixel(el, 50, 97)[3]).toBeGreaterThan(235);

  const fill = gradient(RED, BLUE);
  for (const [domain, v, end] of [
    [[-1, 0], -1, 97],
    [[0, -1], -1, 3],
    [[1, 0], 1, 97],
  ] as const) {
    const [small, large] = [host(), host()];
    const axes = { ...frame, x: bare([0, 10]), y: bare([...domain]) };
    plot(small, { ...axes, marks: [bar({ x1: [2], x2: [8], y: [v], color: RED, fill })] });
    plot(large, { ...axes, marks: [bar({ x1: padded(2), x2: padded(8), y: padded(v), color: RED, fill })] });
    for (const [painted, nth] of [
      [small, 0],
      [large, 1],
    ] as const) {
      expect([domain, nth, pixel(painted, 50, end, nth)[0]! > 235]).toEqual([domain, nth, true]);
      expect([domain, nth, pixel(painted, 50, 100 - end, nth)[2]! > 235]).toEqual([domain, nth, true]);
    }
  }
});

test('a line shades what is under it only when asked, fading towards the bottom of the plot area', () => {
  const under = (fill?: Blend) => {
    const el = host();
    plot(el, {
      ...frame,
      x: bare([0, 10]),
      y: bare([0, 1]),
      marks: [line({ x: [0, 10], y: [0.8, 0.8], color: RED, width: 2, fill })],
    });
    return [pixel(el, 50, 25)[3]!, pixel(el, 50, 95)[3]!];
  };
  expect(under()).toEqual([0, 0]);
  const [near, far] = under(gradient(0.18, 0));
  expect(near).toBeGreaterThan(30);
  expect(near).toBeLessThan(50);
  expect(far).toBeLessThan(6);
});

test('a gap sets touching bars apart alike on both painters, and bars that start at zero are rounded at the top only', () => {
  const [small, large] = [host(), host()];
  const axes = { ...frame, x: bare([0, 10]), y: bare([0, 1]) };
  plot(small, {
    ...axes,
    marks: [bar({ x1: [0, 5], x2: [5, 10], y1: [0, 0], y2: [1, 1], color: RED, gap: 4, radius: 10 })],
  });
  plot(large, {
    ...axes,
    marks: [
      bar({ x1: padded(0, 5), x2: padded(5, 10), y1: padded(0, 0), y2: padded(1, 1), color: RED, gap: 4 }),
    ],
  });
  for (const [painted, nth] of [
    [small, 0],
    [large, 1],
  ] as const) {
    expect(pixel(painted, 44, 50, nth)).toEqual(RED_PIXEL);
    expect(pixel(painted, 47, 50, nth)).toEqual([0, 0, 0, 0]);
    expect(pixel(painted, 51, 50, nth)).toEqual(RED_PIXEL);
  }
  expect(pixel(small, 1, 1)).toEqual([0, 0, 0, 0]);
  expect(pixel(small, 1, 98)).toEqual(RED_PIXEL);
});

test('a bar given a single x is rounded at its x end, whatever its y bounds', () => {
  for (const [x, domain, rounded, square] of [
    [10, [0, 10], 98, 1],
    [-10, [-10, 0], 1, 98],
  ] satisfies [number, [number, number], number, number][]) {
    for (const ys of [
      { y1: [0], y2: [1] },
      { y1: [0.2], y2: [1] },
    ]) {
      const el = host();
      plot(el, { ...frame, x: bare(domain), marks: [bar({ x: [x], ...ys, color: RED, radius: 10 })] });
      expect(pixel(el, rounded, 1)).toEqual([0, 0, 0, 0]);
      expect(pixel(el, square, 1)).toEqual(RED_PIXEL);
    }
  }
});

/** Whether each CSS pixel [x, y] is painted. */
const painted = (el: HTMLElement, at: [number, number][]) => at.map(([x, y]) => pixel(el, x, y)[3]! > 0);

test('a stack is rounded at its outer end on each side of zero only, past a zero or missing segment, upright and lying', () => {
  // Upright, from 10 to 90 across: +0.4 and +0.4 to 10 px, a zero and a missing one, -0.4 and -0.4 to 90 px.
  const ys = [[0.4], [0.4], [0], [NaN], [-0.4], [-0.4]];
  // The outer corners, the joints next to them and the two at zero.
  const at: [number, number][] = [
    [11, 11],
    [11, 29],
    [11, 31],
    [11, 49],
    [11, 51],
    [11, 69],
    [11, 71],
    [11, 88],
  ];
  for (const lying of [false, true]) {
    const el = host();
    plot(el, {
      ...frame,
      grid: false,
      ...(lying ? { x: bare([-1, 1]), y: bare([0, 10]) } : { x: bare([0, 10]), y: bare([-1, 1]) }),
      marks: ys.map(v =>
        lying
          ? bar({ x: v, y: [5], width: 8, horizontal: true, stack: 's', color: RED, radius: 10 })
          : bar({ x: [5], y: v, width: 8, stack: 's', color: RED, radius: 10 }),
      ),
    });
    const seen = painted(el, lying ? at.map(([x, y]) => [99 - y, x]) : at);
    expect([lying, seen]).toEqual([lying, [false, true, true, true, true, true, true, false]]);
  }
});

test("a stack's outer end follows the series shown, and in a dodge each stack rounds its own", () => {
  let internals!: Internals;
  const el = host();
  const member = (y: number, label: string) =>
    bar({ x: [5], y: [y], width: 8, stack: 's', color: RED, radius: 10, label });
  plot(el, {
    ...frame,
    grid: false,
    marks: [member(0.4, 'a'), member(0.4, 'b')],
    use: [grab(c => (internals = c))],
  });
  // The top of b at 20 px, its joint with a at 60 px.
  const at: [number, number][] = [
    [11, 21],
    [11, 59],
    [11, 61],
    [11, 98],
  ];
  expect(painted(el, at)).toEqual([false, true, true, true]);
  internals.hide(['b']);
  expect(
    painted(el, [
      [11, 21],
      [11, 61],
    ]),
  ).toEqual([false, false]);
  internals.hide([]);
  expect(painted(el, at)).toEqual([false, true, true, true]);

  const dodged = host();
  plot(dodged, {
    ...frame,
    grid: false,
    marks: ['s1', 's2'].flatMap(stack =>
      [0.4, 0.4].map(y => bar({ x: [5], y: [y], width: 8, stack, dodge: 'd', color: RED, radius: 10 })),
    ),
  });
  // Stacks from 10 to 50 and from 50 to 90 px across.
  expect(
    painted(dodged, [
      [11, 21],
      [48, 21],
      [11, 59],
      [11, 61],
      [52, 21],
      [88, 21],
      [52, 59],
      [52, 61],
    ]),
  ).toEqual([false, false, true, true, false, false, true, true]);
});

test("a stack's short outer segment clamps its corners to half its length, and one of a pixel stays square", () => {
  // On 10 px the corner is 5 px, not 10; on 1 px it is square, and so is the top of the segment under it.
  for (const [top, at, seen] of [
    [
      0.1,
      [
        [10, 40],
        [11, 42],
        [10, 51],
      ],
      [false, true, true],
    ],
    [
      0.01,
      [
        [10, 49],
        [10, 50],
      ],
      [true, true],
    ],
  ] as [number, [number, number][], boolean[]][]) {
    const el = host();
    plot(el, {
      ...frame,
      grid: false,
      marks: [0.5, top].map(y => bar({ x: [5], y: [y], width: 8, stack: 's', color: RED, radius: 10 })),
    });
    expect([top, painted(el, at)]).toEqual([top, seen]);
  }
});

test('a bar not from zero keeps its four corners, and an end the plot edge cuts is square at either end', () => {
  const corners = (axes: Partial<Options>, options: Partial<BarOptions>, at: [number, number][]) => {
    const el = host();
    plot(el, {
      ...frame,
      grid: false,
      ...axes,
      marks: [bar({ color: RED, radius: 10, ...options } as BarOptions)],
    });
    return painted(el, at);
  };
  const across = { x1: [2], x2: [8] };
  expect(
    corners({}, { ...across, y1: [0.2], y2: [0.8] }, [
      [20, 20],
      [20, 79],
    ]),
  ).toEqual([false, false]);
  // 2 px past the top, the bottom, and the right edge: a rounded end there would leave its corner pixel empty.
  expect(
    corners({}, { ...across, y1: [0.2], y2: [1.02] }, [
      [20, 0],
      [20, 79],
    ]),
  ).toEqual([true, false]);
  expect(
    corners({}, { ...across, y: [1.02] }, [
      [20, 0],
      [79, 0],
    ]),
  ).toEqual([true, true]);
  expect(
    corners({ y: bare([1, 0]) }, { ...across, y: [1.02] }, [
      [20, 99],
      [79, 99],
    ]),
  ).toEqual([true, true]);
  expect(
    corners({ y: bare([-1, 0]) }, { ...across, y: [-1.02] }, [
      [20, 99],
      [79, 99],
    ]),
  ).toEqual([true, true]);
  expect(
    corners({}, { x: [10.2], y1: [0.2], y2: [0.8] }, [
      [99, 20],
      [99, 79],
    ]),
  ).toEqual([true, true]);
  expect(
    corners({ x: bare([-1, 9]) }, { x: [-1.2], y1: [0.2], y2: [0.8] }, [
      [0, 20],
      [0, 79],
    ]),
  ).toEqual([true, true]);
  // An end on the domain's end is not cut, on a plot whose edges fall between pixels.
  const inset = { margin: { top: 10.5, right: 0, bottom: 0, left: 0 } };
  expect(
    corners(inset, { ...across, y: [1] }, [
      [20, 11],
      [79, 11],
    ]),
  ).toEqual([false, false]);
  expect(
    corners(inset, { ...across, y: [1.02] }, [
      [20, 11],
      [79, 11],
    ]),
  ).toEqual([true, true]);
});

test('a sankey ribbon blends from its source to its target on both painters; a funnel and a donut take a blend', () => {
  const spare = Array.from({ length: 2000 }, () => 0);
  for (const [extra, nth] of [
    [[], 0],
    [spare, 1],
  ] as const) {
    const el = host();
    plot(el, {
      ...blank,
      marks: [
        sankey({
          nodes: ['a', 'b'],
          source: [0, ...extra],
          target: [1, ...extra.map(() => 1)],
          value: [1, ...extra],
          colors: [RED, BLUE],
          blend: true,
          text: false,
        }),
      ],
    });
    const [left, right] = [pixel(el, 18, 50, nth), pixel(el, 82, 50, nth)];
    expect(left[0]! - left[2]!).toBeGreaterThan(150);
    expect(right[2]! - right[0]!).toBeGreaterThan(150);
  }

  const narrowing = host();
  plot(narrowing, {
    ...blank,
    marks: [funnel({ values: [1, 1, 1, 1], colors: [GREEN], fill: gradient(RED, BLUE) })],
  });
  expect(pixel(narrowing, 50, 4)[0]).toBeGreaterThan(230);
  expect(pixel(narrowing, 50, 96)[2]).toBeGreaterThan(230);

  const ring = host();
  plot(ring, { ...pie, marks: [arcs({ values: [1], colors: [RED], inner: 0.5, sweep: 0.2 })] });
  // Just past twelve the single slice is faint; just before it, where it ends, it is full.
  expect(pixel(ring, 58, 14)[3]).toBeLessThan(80);
  expect(pixel(ring, 42, 14)[3]).toBeGreaterThan(230);
});

test('a shaded treemap is lighter at the top of a branch, and a swept radial bar at its start', () => {
  const map = host();
  plot(map, {
    ...blank,
    marks: [
      treemap({
        nodes: ['a', 'top', 'bottom'],
        parent: [-1, 0, 0],
        value: [0, 1, 1],
        colors: [RED],
        shade: 0.2,
        text: false,
      }),
    ],
  });
  const [high, low] = [pixel(map, 30, 6)[3]!, pixel(map, 70, 94)[3]!];
  expect(high).toBeLessThan(90);
  expect(low).toBeGreaterThan(230);

  const bars = host();
  plot(bars, { ...pie, marks: [radialBars({ values: [1], max: 1, colors: [RED], sweep: 0.2, inner: 0.5 })] });
  // The one bar runs three quarters of a turn from twelve: faint just after it, full near nine.
  expect(pixel(bars, 58, 12)[3]).toBeLessThan(90);
  expect(pixel(bars, 12, 58)[3]).toBeGreaterThan(215);
});

test('a shaded sunburst runs from its full colour at the centre to a fainter rim', () => {
  const el = host();
  plot(el, {
    ...pie,
    marks: [
      sunburst({
        nodes: ['a', 'b'],
        parent: [-1, -1],
        value: [1, 1],
        colors: [RED, BLUE],
        shade: 0.2,
        text: false,
      }),
    ],
  });
  expect(pixel(el, 56, 50)[3]).toBeGreaterThan(215);
  expect(pixel(el, 95, 50)[3]).toBeLessThan(95);
});

test('a box takes a blend, a heavier median and fainter whiskers alike on both painters, and round corners on the canvas', () => {
  const style = { color: RED, width: 4, fill: gradient(0.8, 0.2), medianWidth: 6, whiskers: 0.5 };
  const [small, large] = [host(), host()];
  const axes = { ...frame, x: bare([0, 10]), y: bare([0, 1]) };
  plot(small, {
    ...axes,
    marks: [
      box({ x: [5], min: [0.1], q1: [0.3], median: [0.5], q3: [0.7], max: [0.9], radius: 8, ...style }),
    ],
  });
  plot(large, {
    ...axes,
    marks: [
      box({
        x: padded(5),
        min: padded(0.1),
        q1: padded(0.3),
        median: padded(0.5),
        q3: padded(0.7),
        max: padded(0.9),
        ...style,
      }),
    ],
  });
  for (const [painted, nth] of [
    [small, 0],
    [large, 1],
  ] as const) {
    // Stronger under the top of the box than above its bottom, a median three pixels either side, a faint whisker.
    expect(pixel(painted, 40, 34, nth)[3]! - pixel(painted, 40, 66, nth)[3]!).toBeGreaterThan(90);
    expect(pixel(painted, 40, 52, nth)).toEqual(RED_PIXEL);
    expect(pixel(painted, 40, 48, nth)).toEqual(RED_PIXEL);
    const whisker = pixel(painted, 50, 20, nth)[3]!;
    expect(whisker).toBeGreaterThan(85);
    expect(whisker).toBeLessThan(145);
  }
  expect(pixel(small, 31, 31)[3]).toBeLessThan(60);
  expect(pixel(large, 31, 31, 1)[3]).toBeGreaterThan(150);
});
const themed = (theme?: Options['theme']) => {
  const el = host();
  let chart!: Internals;
  const views: Parameters<Mark['prepare']>[0][] = [];
  const spy: Mark = {
    type: 'spy',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: view => (views.push(view), { paint() {} }),
  };
  const one = (value: number, label: string): Axis => ({
    domain: [0, value * 2],
    label: '',
    scale: () => ({ lo: 0, hi: value * 2, ticks: [{ value, label }] }),
  });
  const drawn = plot(el, {
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 20, left: 20 },
    x: one(5, 'five'),
    y: one(0.5, 'half'),
    theme,
    marks: [line({ x: [0, 10], y: [0.2, 0.2], curve: 'step', color: RED, width: 4, label: 'a' }), spy],
    use: [
      legend(),
      tooltip({ mode: 'x', title: () => 'tip', value: String }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  const root = el.firstElementChild as HTMLElement;
  const read = () => {
    const [x, y] = [Math.round(chart.xPx(5)), Math.round(chart.yPx(0.5))];
    const text = (s: string) => [...root.querySelectorAll('div')].find(d => d.textContent === s)!;
    const tip = tipBoxOf(root)!;
    const style = getComputedStyle(tip);
    return {
      grid: pixel(el, x + 20, y),
      tick: pixel(el, x, chart.size().height - chart.margin().bottom + 2),
      line: pixel(el, 30, Math.round(chart.yPx(0.2))),
      axis: getComputedStyle(text('half')).color,
      legend: getComputedStyle(root.querySelector('span')!.parentElement!).color,
      tip: [tipOf(root)(), style.backgroundColor, style.borderTopColor],
    };
  };
  hover(el, 60, 60);
  return { drawn, read, views };
};

test('grid: false leaves out the grid lines and keeps the tick marks and labels; an update brings them back', () => {
  const el = host();
  let chart!: Internals;
  const drawn = plot(el, {
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 20, left: 20 },
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [line({ x: [0, 10], y: [0.2, 0.2], color: RED })],
    grid: false,
    use: [c => ((chart = c), { destroy() {} })],
  });
  const read = () => ({
    grid: pixel(el, 60, Math.round(chart.yPx(0.5))),
    tick: pixel(el, Math.round(chart.xPx(5)), 102),
    labels: [...el.querySelectorAll('div')].map(d => d.textContent).filter(t => t === '5' || t === '0.5'),
  });
  const ticked = { tick: [...channels(light.muted), 255], labels: ['5', '0.5'] };
  expect(read()).toEqual({ grid: [0, 0, 0, 0], ...ticked });
  drawn.update({ grid: undefined });
  expect(read()).toEqual({ grid: [...channels(light.grid), 255], ...ticked });
  drawn.update({ grid: false });
  expect(read().grid).toEqual([0, 0, 0, 0]);
});

test("plot() draws grid: 'x', 'y' and 'both' by the screen's axes, true by valueAxis, and none for a hidden axis", () => {
  const el = host();
  let chart!: Internals;
  const onLayout = vi.fn<(layout: Layout) => void>();
  const axes = (hidden?: 'x' | 'y') => ({
    x: { domain: [0, 10] as Span, label: '', hidden: hidden === 'x' },
    y: { domain: [0, 1] as Span, label: '', hidden: hidden === 'y' },
  });
  const drawn = plot(el, {
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 20, left: 20 },
    ...axes(),
    marks: [line({ x: [0, 10], y: [0.05, 0.05], color: RED })],
    grid: 'x',
    use: [onLayoutOf(onLayout), c => ((chart = c), { destroy() {} })],
  });
  const { x, y } = onLayout.mock.lastCall![0];
  const [a, b] = [x!.ticks[1]!.value, x!.ticks[2]!.value].map(v => chart.xPx(v));
  const [c, d] = [y!.ticks[1]!.value, y!.ticks[2]!.value].map(v => chart.yPx(v));
  const ink = String([...channels(light.grid), 255]);
  const at = (px: number, py: number) => String(pixel(el, Math.round(px), Math.round(py))) === ink;
  const read = () => ({ x: at(a!, (c! + d!) / 2), y: at((a! + b!) / 2, c!) });
  expect(read()).toEqual({ x: true, y: false });
  drawn.update({ grid: 'y' });
  expect(read()).toEqual({ x: false, y: true });
  drawn.update({ grid: 'both' });
  expect(read()).toEqual({ x: true, y: true });
  drawn.update({ grid: true });
  expect(read()).toEqual({ x: false, y: true });
  drawn.update({ grid: undefined, valueAxis: 'x' });
  expect(read()).toEqual({ x: true, y: false });
  drawn.update({ grid: 'y' });
  expect(read()).toEqual({ x: false, y: true });
  drawn.update({ grid: 'both', valueAxis: undefined, ...axes('x') });
  expect(read()).toEqual({ x: false, y: true });
  drawn.update(axes('y'));
  expect(read()).toEqual({ x: true, y: false });
  drawn.update({ grid: false, ...axes() });
  expect(read()).toEqual({ x: false, y: false });
  drawn.update({ grid: 'x' });
  for (const wrong of ['', 'X', 'Y', 'both ']) {
    expect(() => drawn.update({ grid: wrong as never })).toThrow(
      "grid takes true, false, 'x', 'y' or 'both'",
    );
    expect(read()).toEqual({ x: true, y: false });
  }
  expect(() => plot(host(), { marks: [], grid: 'z' as never })).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
});

test('an axis given hidden draws no ticks, tick text or grid lines and keeps the bounds it has shown', () => {
  const el = host();
  let chart!: Internals;
  const onLayout = vi.fn<(layout: Layout) => void>();
  const axes = (hidden?: boolean) => ({
    x: { domain: 'nice' as const, label: '', hidden },
    y: { domain: 'nice' as const, label: '', hidden },
  });
  const drawn = plot(el, {
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 20, left: 20 },
    ...axes(),
    marks: [line({ x: [0, 9.3], y: [0.2, 0.93], color: RED })],
    use: [onLayoutOf(onLayout), c => ((chart = c), { destroy() {} })],
  });
  const { x, y } = onLayout.mock.lastCall![0];
  const [across, up] = [x!.ticks[1]!.value, y!.ticks[1]!.value];
  const read = () => ({
    grid: pixel(el, 100, Math.round(chart.yPx(up))),
    tick: pixel(el, Math.round(chart.xPx(across)), 102),
    text: [...el.querySelectorAll('div')].filter(d => d.textContent && !d.children.length).length,
    domains: [onLayout.mock.lastCall![0].x!.domain, onLayout.mock.lastCall![0].y!.domain],
  });
  const shown = read();
  expect(shown).toMatchObject({
    grid: [...channels(light.grid), 255],
    tick: [...channels(light.muted), 255],
  });
  expect(shown.text).toBeGreaterThan(4);
  expect(shown.domains).toEqual([
    [0, 10],
    [0.2, 1],
  ]);
  drawn.update(axes(true));
  expect(read()).toEqual({ grid: [0, 0, 0, 0], tick: [0, 0, 0, 0], text: 0, domains: shown.domains });
  expect(onLayout.mock.lastCall![0].y!.ticks).toEqual([]);
});

test('a theme colours the grid, the tick marks, the axis and legend text and the tooltip', () => {
  const { read } = themed(dark);
  expect(read()).toEqual({
    grid: [...channels(dark.grid), 255],
    tick: [...channels(dark.muted), 255],
    line: RED_PIXEL,
    axis: rgb(dark.text),
    legend: rgb(dark.text),
    tip: [true, rgb(dark.surface), rgb(dark.border)],
  });
  expect(themed().read()).toMatchObject({
    grid: [...channels(light.grid), 255],
    tick: [...channels(light.muted), 255],
    axis: rgb(light.text),
    tip: [true, rgb(light.surface), rgb(light.border)],
  });
});

test("a tooltip's rows are in the theme's text after a swatch of their mark's colour outlined in its border, on either theme and after an update", () => {
  const pale = '#fde68a';
  const read = (el: HTMLElement) => {
    const row = tipRow(el, 'A')!;
    const swatch = getComputedStyle(swatchOf(row)!);
    return [getComputedStyle(row).color, swatch.backgroundColor, swatch.outlineColor];
  };
  for (const [theme, other] of [
    [light, dark],
    [dark, light],
  ] as const) {
    const el = host();
    const chart = plot(el, {
      ...frame,
      theme,
      marks: [dots({ x: [5], y: [0.5], r: [3], color: pale, label: 'A' })],
      use: [tooltip({ mode: 'nearest', text: label => label })],
    });
    hover(el, 50, 50);
    expect(read(el)).toEqual([rgb(theme.text), rgb(pale), rgb(theme.border)]);
    chart.update({ theme: other });
    expect(read(el)).toEqual([rgb(other.text), rgb(pale), rgb(other.border)]);
  }
});

test("the x tooltip's title has no swatch and each line has its series' colour, in the theme's text", () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      line({ x: [0, 10], y: [0, 1], color: RED, label: 'A' }),
      line({ x: [0, 10], y: [1, 0], color: BLUE, label: 'B' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 'at', value: y => y.toFixed(1) })],
  });
  hover(el, 50, 50);
  const rows = tipRowsOf(el);
  expect(rows.map(r => [lineOfRow(r), swatchOf(r)?.style.backgroundColor])).toEqual([
    ['at', undefined],
    ['A: 0.5', 'rgb(255, 0, 0)'],
    ['B: 0.5', 'rgb(0, 0, 255)'],
  ]);
  expect(rows.map(r => getComputedStyle(r).color)).toEqual(Array(3).fill(rgb(light.text)));
});

test("the x tooltip's title is bold across both columns, and each row is a label cell and a right-aligned value cell in tabular figures", () => {
  const el = host();
  plot(el, {
    ...frame,
    width: 200,
    marks: [
      line({ x: [0, 10], y: [0, 1], color: RED, label: 'A' }),
      line({ x: [0, 10], y: [1, 0], color: BLUE, label: 'Longer B' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 'title', value: y => (y < 0.4 ? '0.25' : '100.75') })],
  });
  hover(el, 150, 50);
  const [title, ...rows] = tipRowsOf(el);
  const box = title!.parentElement!.getBoundingClientRect();
  const span = title!.getBoundingClientRect();
  expect([getComputedStyle(title!).fontWeight, span.left - box.left, box.right - span.right]).toEqual([
    '700',
    // The box's border and padding.
    12,
    12,
  ]);
  expect(rows.map(r => [...r.children].map(c => c.textContent))).toEqual([
    ['A', '100.75'],
    ['Longer B', '0.25'],
  ]);
  const value = getComputedStyle(rows[0]!.children[1]!);
  expect([
    value.textAlign,
    value.fontVariantNumeric,
    getComputedStyle(rows[0]!.children[0]!).fontWeight,
  ]).toEqual(['right', 'tabular-nums', '400']);
  const [a, b] = rows.map(r => [...r.children].map(c => c.getBoundingClientRect()));
  expect([a![0]!.left, a![1]!.right]).toEqual([b![0]!.left, b![1]!.right]);
  expect(a![1]!.left).toBeGreaterThan(b![0]!.right);
});

test.each([
  ['an empty label', '', '0.5', [': 0.5'], ['', '0.5']],
  ['an empty value', 'A', '', ['A: '], ['A', '']],
  ['no labelled mark', undefined, '0.5', [], undefined],
])('the x tooltip with %s draws its title and the cells it has', (_, label, value, lines, cells) => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label })],
    use: [tooltip({ mode: 'x', title: () => 'at', value: () => value })],
  });
  hover(el, 50, 50);
  expect(tipLines(el)).toEqual(['at', ...lines]);
  const row = tipRowsOf(el)[1];
  expect(row && [...row.children].map(c => c.textContent)).toEqual(cells);
  if (row) expect(swatchOf(row)!.style.backgroundColor).toBe('rgb(255, 0, 0)');
});

test('a long label in the x tooltip wraps inside its cell and leaves its value whole on one line', () => {
  const el = host();
  const label = 'a label far longer than this narrow chart is wide';
  plot(el, {
    ...frame,
    width: 200,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label })],
    use: [tooltip({ mode: 'x', title: () => 'at', value: () => '1,234.5' })],
  });
  const root = hover(el, 100, 50).getBoundingClientRect();
  const row = tipRow(el, `${label}: 1,234.5`)!;
  const [name, value] = [...row.children].map(c => c.getBoundingClientRect());
  const tip = row.parentElement!.getBoundingClientRect();
  expect(name!.height).toBeGreaterThan(value!.height * 1.5);
  expect(value!.right).toBeLessThanOrEqual(tip.right);
  expect(name!.right).toBeLessThanOrEqual(value!.left);
  expect([tip.left >= root.left, tip.right <= root.right]).toEqual([true, true]);
  expect(row.children[1]!.scrollWidth).toBeLessThanOrEqual(row.children[1]!.clientWidth);
});

test.each([
  ['a long label', 'a label far longer than this narrow chart is wide', '1,234.5'],
  ['a short label', 'A', '1'.repeat(40)],
])(
  'the x tooltip with %s and a value wider than the box shows the whole value inside it',
  (_, label, text) => {
    const el = host();
    plot(el, {
      ...frame,
      width: 200,
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label })],
      use: [tooltip({ mode: 'x', title: () => 'at', value: () => text })],
    });
    const root = hover(el, 100, 50).getBoundingClientRect();
    const row = tipRow(el, `${label}: ${text}`)!;
    const [name, value] = [...row.children].map(c => c.getBoundingClientRect());
    const tip = row.parentElement!.getBoundingClientRect();
    expect([tip.left >= root.left, tip.right <= root.right]).toEqual([true, true]);
    expect(value!.right).toBeLessThanOrEqual(tip.right - 9);
    expect(name!.width).toBeGreaterThan(0);
    expect(name!.right).toBeLessThanOrEqual(value!.left);
    expect(row.children[1]!.scrollWidth).toBeLessThanOrEqual(row.children[1]!.clientWidth);
  },
);

test.each([
  ['words', 'Treated '.repeat(24) + 'Control!'],
  ['one word', 'w'.repeat(200)],
])(
  'a tooltip row of 200 characters of %s keeps its swatch, hidden, empty and unadjusted, beside its first line',
  (_, text) => {
    const el = host();
    plot(el, {
      ...frame,
      width: 200,
      marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
      use: [tooltip({ mode: 'nearest', text: () => text })],
    });
    hover(el, 100, 50);
    const row = tipRow(el, text)!;
    const swatch = swatchOf(row)!;
    expect([
      swatch.getAttribute('aria-hidden'),
      swatch.textContent,
      getComputedStyle(swatch).forcedColorAdjust,
    ]).toEqual(['true', '', 'none']);
    const first = document.createRange();
    first.setStart(row.lastChild!, 0);
    first.setEnd(row.lastChild!, 1);
    const letter = first.getBoundingClientRect();
    const box = swatch.getBoundingClientRect();
    expect(row.getBoundingClientRect().height).toBeGreaterThan(letter.height * 2);
    expect(box.width).toBeGreaterThan(0);
    expect(box.top).toBeGreaterThanOrEqual(letter.top);
    expect(box.bottom).toBeLessThanOrEqual(letter.bottom);
    expect(box.right).toBeLessThanOrEqual(letter.left);
  },
);

test.each([
  ['light', light],
  ['dark', dark],
] as const)(
  "a tooltip swatch on the %s theme is the mark's colour as the browser resolves it; a url() paints nothing",
  (scheme, theme) => {
    const swatchFor = (color: string) => {
      const el = host();
      el.style.colorScheme = scheme;
      el.style.setProperty('--c', '#00ff00');
      plot(el, {
        ...frame,
        theme,
        marks: [dots({ x: [5], y: [0.5], r: [3], color, label: 'A' })],
        use: [tooltip({ mode: 'nearest', text: label => label })],
      });
      hover(el, 50, 50);
      const probe = el.appendChild(document.createElement('i'));
      probe.style.color = color;
      return { swatch: getComputedStyle(swatchOf(tipRow(el, 'A'))!), probe: getComputedStyle(probe).color };
    };
    const want = {
      '#fde68a': 'rgb(253, 230, 138)',
      'oklch(0.7 0.15 200)': 'oklch(0.7 0.15 200)',
      'var(--c)': 'rgb(0, 255, 0)',
      'light-dark(#ff0000, #0000ff)': scheme === 'light' ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 255)',
    };
    for (const [color, seen] of Object.entries(want)) {
      const { swatch, probe } = swatchFor(color);
      expect([swatch.backgroundColor, probe], color).toEqual([seen, seen]);
    }
    const { swatch } = swatchFor(
      'url(data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7)',
    );
    expect([swatch.backgroundImage, swatch.backgroundColor]).toEqual(['none', 'rgba(0, 0, 0, 0)']);
  },
);

test('an update to another theme prepares the marks again and restyles the chart; the same theme prepares nothing', () => {
  const { drawn, read, views } = themed();
  const before = views.length;
  drawn.update({ theme: dark });
  expect(views.length).toBe(before + 1);
  expect(views.at(-1)!.theme).toBe(dark);
  expect(read()).toEqual({
    grid: [...channels(dark.grid), 255],
    tick: [...channels(dark.muted), 255],
    line: RED_PIXEL,
    axis: rgb(dark.text),
    legend: rgb(dark.text),
    tip: [true, rgb(dark.surface), rgb(dark.border)],
  });
  drawn.update({ theme: dark });
  expect(views.length).toBe(before + 1);
  drawn.update({ theme: undefined });
  expect(views.length).toBe(before + 2);
  expect(read().grid).toEqual([...channels(light.grid), 255]);
});

test('a theme changed together with the marks or the dimming is painted as a resize', () => {
  const whys: string[] = [];
  const marks = (color: string) => [line({ x: [0, 10], y: [0.5, 0.5], color, width: 4 })];
  const chart = plot(host(), {
    ...frame,
    marks: marks(RED),
    use: [c => (c.onPaint((draw, why) => (whys.push(why), draw(1))), { destroy() {} })],
  });
  chart.update({ theme: dark, marks: marks('#0000ff') });
  chart.update({ theme: light, dim: 0.5 });
  expect(whys.slice(-2)).toEqual(['size', 'size']);
});

test("a radar's rings and scale labels, a radial bar's track and a ringed point's fill follow the theme", () => {
  const draw = (theme: Options['theme']) => {
    const [web, bars, ringed] = [host(), host(), host()];
    plot(web, { ...pie, theme, marks: radar({ axes: ['A', 'B', 'C', 'D'], max: 1, series: [] }) });
    plot(bars, { ...pie, theme, marks: [radialBars({ values: [0.5], max: 1, colors: [RED] })] });
    plot(ringed, { ...frame, theme, marks: [dots({ x: [5], y: [0.5], r: [10], color: RED, ring: 4 })] });
    // The spoke up from the centre straddles two pixel columns.
    const spoke = [pixel(web, 49, 40), pixel(web, 50, 40)].sort((a, b) => b[3]! - a[3]!)[0]!;
    const scaleLabel = labelsOf(web).find(d => d.textContent === '1')!;
    return { spoke, label: scaleLabel.style.color, track: pixel(bars, 10, 50), fill: pixel(ringed, 50, 50) };
  };
  const [day, night] = [draw(undefined), draw(dark)];
  expect(day.spoke[0]).toBeGreaterThan(200);
  expect(night.spoke[0]).toBeLessThan(80);
  expect(night.spoke[3]).toBeGreaterThan(100);
  expect([day.label, night.label]).toEqual([rgb(light.muted), rgb(dark.muted)]);
  expect(day.track[0]).toBeLessThan(120);
  expect(night.track[0]).toBeGreaterThan(160);
  expect(night.track[3]).toBe(day.track[3]);
  expect(night.track[3]).toBeGreaterThan(0);
  expect([day.fill, night.fill]).toEqual([
    [255, 255, 255, 255],
    [...channels(dark.surface), 255],
  ]);
});

test('the themes and the dark palette keep their contrast on their surface', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = channels(hex).map(c => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  expect(paletteDark).toHaveLength(8);
  for (const c of paletteDark) expect(contrast(c, dark.surface)).toBeGreaterThanOrEqual(3);
  expect(contrast(dark.text, dark.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(dark.muted, dark.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(light.text, light.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(light.muted, light.surface)).toBeGreaterThanOrEqual(3.54);
});

test('a zoom window shows its part of the domain, with ticks inside it and nothing past its edge', () => {
  const { el } = windowed({
    margin: { top: 0, right: 20, bottom: 20, left: 0 },
    y: bare([0, 1]),
    view: { x: [2, 4] },
    marks: [dots({ x: [3, 4.2], y: [0.5, 0.5], r: [3, 6], color: RED })],
  });
  expect(pixel(el, 40, 40)).toEqual(RED_PIXEL);
  expect(pixel(el, 88, 40)[3]).toBe(0);
  const ticks = tickValues(el);
  expect(ticks.length).toBeGreaterThan(1);
  for (const t of ticks) expect(t >= 2 && t <= 4).toBe(true);
});

test('a zoom window is moved inside the domain, cut to it, widened to a least span, or ignored', () => {
  const cases: [[number, number], [number, number]][] = [
    [
      [-5, 3],
      [0, 8],
    ],
    [
      [-50, 50],
      [0, 10],
    ],
    [
      [4, 2],
      [0, 10],
    ],
    [
      [NaN, 4],
      [0, 10],
    ],
    [
      [0, Infinity],
      [0, 10],
    ],
  ];
  for (const [want, shown] of cases)
    expect(windowed({ view: { x: want } }).internals.view().x).toEqual(shown);
  const [lo, hi] = windowed({ view: { x: [3, 3 + 1e-9] } }).internals.view().x;
  expect(hi - lo).toBeCloseTo(1e-5, 12);
  expect((lo + hi) / 2).toBeCloseTo(3, 8);
  const [farLo, farHi] = windowed({ view: { x: [1e12, 1e12] } }).internals.view().x;
  expect(farHi).toBe(10);
  expect(farHi - farLo).toBeCloseTo(1e-5, 12);
  const big = 1e15;
  const [bigLo, bigHi] = windowed({
    x: { domain: [big, big + 10], label: '' },
    view: { x: [big + 3, big + 3] },
  }).internals.view().x;
  expect(bigHi).toBeGreaterThan(bigLo);
  expect(bigLo).toBeGreaterThanOrEqual(big);
  expect(
    windowed({
      x: { domain: [big, big + 10], label: '' },
      view: { x: [big + 3, big + 3.25] },
    }).internals.view().x,
  ).toEqual([big + 3, big + 3.25]);
});

test('the window is kept across updates, and only a proposal reports it', () => {
  const calls: unknown[] = [];
  const { chart, internals, whys } = windowed({
    view: { x: [2, 4] },
    onViewChange: v => calls.push(v),
    marks: [flat(0.5)],
  });
  chart.update({ dim: 0.5 });
  expect(internals.view().x).toEqual([2, 4]);
  chart.update({ view: undefined });
  expect(internals.view().x).toEqual([0, 10]);
  chart.update({ view: { x: [1, 3] } });
  expect(internals.view().x).toEqual([1, 3]);
  expect(calls).toEqual([]);

  const paints = whys.length;
  expect(internals.propose({ x: [5, 7] })).toBe(true);
  expect(calls).toEqual([{ x: [5, 7], y: [0, 1] }]);
  expect(whys.slice(paints)).toEqual(['size']);
  expect(internals.propose({ x: [5, 7] })).toBe(false);
  expect(calls).toHaveLength(1);
  expect(whys).toHaveLength(paints + 1);
  expect(internals.propose(null)).toBe(true);
  expect(internals.view().x).toEqual([0, 10]);
});

test('a proposal past the edge is stored clamped, so the next one starts from what is shown', () => {
  const calls: { x: number[] }[] = [];
  const { internals } = windowed({ onViewChange: v => calls.push(v) });
  internals.propose({ x: [8, 14] });
  const [lo, hi] = calls[0]!.x;
  internals.propose({ x: [lo! - 1, hi! - 1] });
  expect(calls.map(c => c.x)).toEqual([
    [4, 10],
    [3, 9],
  ]);
});

test('a window the domain shrinks under is shown clamped and comes back when the domain grows', () => {
  const onViewChange = vi.fn();
  const reach = (x: number) => [line({ x: [0, x], y: [0.5, 0.5], color: RED })];
  const { chart, internals } = windowed({
    x: { domain: 'nice', label: '' },
    view: { x: [6, 9] },
    onViewChange,
    marks: reach(10),
  });
  chart.update({ marks: reach(5) });
  expect(internals.view().x).toEqual([2, 5]);
  chart.update({ marks: reach(10) });
  expect(internals.view().x).toEqual([6, 9]);
  expect(onViewChange).not.toHaveBeenCalled();
});

test('a window works on a time, a bare and a y axis, and a polar or blank frame ignores it', () => {
  const day = (d: number, h = 0) => Date.UTC(2026, 0, d, h);
  const timed = windowed({
    width: 300,
    x: time({ label: '' }),
    y: bare([0, 1]),
    view: { x: [day(10, 12), day(13, 12)] },
    marks: [line({ x: [day(1), day(32)], y: [0.5, 0.5], color: RED })],
  });
  const labels = [...timed.el.querySelectorAll('div')].filter(
    d => !d.children.length && (d.textContent ?? '').startsWith('Jan'),
  );
  expect(labels.map(d => d.textContent)).toEqual(['Jan 11', 'Jan 12', 'Jan 13']);
  expect(labels[1]!.style.left).toBe(`${timed.internals.xPx(day(12))}px`);

  const plain = windowed({
    x: bare([0, 10]),
    y: bare([0, 1]),
    view: { x: [2, 4] },
    marks: [dots({ x: [3], y: [0.5], r: [5], color: RED })],
  });
  expect(pixel(plain.el, 50, 50)).toEqual(RED_PIXEL);
  expect(tickValues(plain.el)).toEqual([]);

  const upright = windowed({ x: bare([0, 10]), view: { y: [0.25, 0.75] }, marks: [flat(0.6)] });
  expect(pixel(upright.el, 50, 30)).toEqual(RED_PIXEL);
  const ticks = tickValues(upright.el);
  expect(ticks.length).toBeGreaterThan(1);
  for (const t of ticks) expect(t >= 0.25 && t <= 0.75).toBe(true);

  for (const shape of ['polar', 'blank'] as const) {
    const { internals } = windowed({ frame: shape, view: { x: [0.2, 0.4], y: [0.5, 0.6] } });
    expect(internals.view()).toEqual({ x: [0, 1], y: [0, 1] });
    expect(internals.propose({ x: [0.2, 0.4] })).toBe(false);
  }
});

test('under animate() a new window is painted at once, also when the marks change with it', () => {
  fakeClock();
  const point = (r: number) => [dots({ x: [3], y: [0.5], r: [r], color: RED })];
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    marks: point(5),
    use: [animate({ duration: 600 }), c => ((internals = c), { destroy() {} })],
  });
  vi.advanceTimersByTime(1000);
  internals.propose({ x: [2.5, 4.5] });
  expect(pixel(el, 25, 50)).toEqual(RED_PIXEL);
  chart.update({ view: { x: [1, 5] }, marks: point(6) });
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
});

test('a new window that shows what is already shown paints nothing', () => {
  for (const [options, next] of [
    [{}, { x: [-60, 60] }],
    [{ frame: 'polar' }, { x: [0.2, 0.4] }],
    [{ frame: 'blank' }, { x: [0.2, 0.4] }],
  ] as const) {
    const { chart, whys } = windowed({ ...options, view: { x: [-50, 50] }, marks: [flat(0.5)] });
    const paints = whys.length;
    chart.update({ view: { x: [...next.x] } });
    expect(whys).toHaveLength(paints);
  }
});

test('under a window a bar is hit on its visible part only, and a point outside it not at all', () => {
  const tip = tooltip({ mode: 'nearest', text: label => label });
  const margin = { top: 0, right: 0, bottom: 0, left: 20 };
  const barred = windowed({
    margin,
    view: { x: [2, 4] },
    marks: [bar({ x1: [1], x2: [3], y1: [0], y2: [1], color: RED, label: 'bar' })],
    use: [tip],
  });
  expect(hover(barred.el, 40, 50).innerText).toContain('bar');
  expect(hover(barred.el, 10, 50).innerText).not.toContain('bar');
  const dotted = windowed({
    margin,
    view: { x: [2, 4] },
    marks: [dots({ x: [1.8], y: [0.5], r: [3], color: RED, label: 'dot' })],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(dotted.el, 12, 50).innerText).not.toContain('dot');
});

test('an update with an axis equal to the current one prepares and paints nothing', () => {
  let prepares = 0;
  const mark: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint() {} }),
  };
  const { chart, whys } = windowed({ x: { domain: [0, 10], label: 'X' }, marks: [mark] });
  const paints = whys.length;
  chart.update({ x: { domain: [0, 10], label: 'X' } });
  expect(prepares).toBe(1);
  expect(whys).toHaveLength(paints);
});

test('under a time window panned across the domain the margins hold still and no tick label leaves the chart', () => {
  const day = (d: number) => Date.UTC(2026, 0, d);
  const { el, chart, internals } = windowed({
    width: 400,
    margin: undefined,
    x: time({ label: '' }),
    marks: [line({ x: [day(1), day(366)], y: [0.5, 0.5], color: RED })],
  });
  const margins = new Set<string>();
  for (let i = 0; i < 20; i++) {
    chart.update({ view: { x: [day(1 + i * 17.5), day(13 + i * 17.5)] } });
    const { left, right } = internals.margin();
    margins.add(JSON.stringify({ left, right }));
    const outer = el.firstElementChild!.getBoundingClientRect();
    for (const { text, box } of texts(el)) {
      expect(box.left, text).toBeGreaterThanOrEqual(outer.left);
      expect(box.right, text).toBeLessThanOrEqual(outer.right);
    }
  }
  expect(margins.size).toBe(1);
});

test("a y window with longer tick labels than the whole domain's keeps them inside the chart", () => {
  const { el } = windowed({
    height: 400,
    margin: undefined,
    y: { domain: [0, 10], label: '' },
    view: { y: [2.25, 2.75] },
    marks: [flat(2.5)],
  });
  const outer = el.firstElementChild!.getBoundingClientRect();
  const labels = texts(el).filter(t => t.text.includes('.'));
  expect(labels.length).toBeGreaterThan(1);
  for (const { text, box } of labels) expect(box.left, text).toBeGreaterThanOrEqual(outer.left);
});

test("a y window with shorter tick labels than the whole domain's keeps the whole domain's left margin", () => {
  const left = (view?: { y: [number, number] }) => {
    const { el, internals } = windowed({
      height: 400,
      margin: undefined,
      y: { domain: [0, 10000], label: '' },
      view,
      marks: [flat(2.5)],
    });
    const outer = el.firstElementChild!.getBoundingClientRect();
    for (const { text, box } of texts(el)) expect(box.left, text).toBeGreaterThanOrEqual(outer.left);
    return internals.margin().left;
  };
  expect(left({ y: [2, 3] })).toBe(left());
});

test('a band window labels every category it shows where the whole axis labels every fourth', () => {
  const categories = Array.from({ length: 40 }, (_, i) => 'c' + String(i).padStart(2, '0'));
  const labelled = (view?: { x: [number, number] }) =>
    texts(windowed({ width: 400, x: band({ label: '', categories }), y: bare([0, 1]), view }).el).map(
      t => t.text,
    );
  expect(labelled()).toEqual(['c00', 'c04', 'c08', 'c12', 'c16', 'c20', 'c24', 'c28', 'c32', 'c36']);
  expect(labelled({ x: [9.5, 14.5] })).toEqual(['c10', 'c11', 'c12', 'c13', 'c14']);
});

test('a band window allows for the widths of the categories it shows, not of those outside it', () => {
  const categories = Array.from({ length: 40 }, (_, i) =>
    i ? 'c' + String(i).padStart(2, '0') : 'x'.repeat(60),
  );
  const { el } = windowed({
    width: 400,
    x: band({ label: '', categories }),
    y: bare([0, 1]),
    view: { x: [9.5, 14.5] },
  });
  expect(texts(el).map(t => t.text)).toEqual(['c10', 'c11', 'c12', 'c13', 'c14']);
});

test('a band scale given a reversed domain labels nothing', () => {
  const axis = band({ label: '', categories: ['a', 'b', 'c'] });
  for (const room of [undefined, { length: 400, horizontal: true }])
    expect(axis.scale!({ ...axis, domain: [2, 0] }, () => [0, 1], room).ticks).toEqual([]);
});

test('a window drops an edge label whose rendered width reaches past the chart', () => {
  const wide = 'W'.repeat(10);
  const { el } = windowed({
    width: 400,
    margin: { top: 0, right: 0, bottom: 20, left: 0 },
    x: band({ label: '', categories: Array.from({ length: 20 }, () => wide) }),
    y: bare([0, 1]),
    view: { x: [9.4, 14.4] },
  });
  const outer = el.firstElementChild!.getBoundingClientRect();
  const labels = texts(el);
  expect(labels.length).toBeGreaterThan(0);
  for (const { box } of labels) {
    expect(box.left).toBeGreaterThanOrEqual(outer.left);
    expect(box.right).toBeLessThanOrEqual(outer.right);
  }
});

test('a window equal to the whole domain it replaces still drops the edge labels that reach past the chart', () => {
  const { el, chart } = windowed({
    width: 200,
    margin: { top: 0, right: 0, bottom: 20, left: 0 },
    y: bare([0, 1]),
  });
  const outer = el.firstElementChild!.getBoundingClientRect();
  expect(texts(el).some(t => t.box.left < outer.left)).toBe(true);
  chart.update({ x: { domain: [0, 20], label: '' }, view: { x: [0, 10] } });
  for (const { text, box } of texts(el)) expect(box.left, text).toBeGreaterThanOrEqual(outer.left);
});
const inkedColumn = (el: HTMLElement, x: number) =>
  Array.from({ length: 100 }, (_, y) => pixel(el, x, y)[3]!).some(a => a > 0);
const wavy = [0.5, 0.2, 0.8, 0.3, 0.9, 0.1, 0.6, 0.4, 0.7, 0.5, 0.3];
/** The mark as it draws without cutting its rows to the window: no row lies outside a plot this wide. */
const everyRow = (m: Mark): Mark => ({
  ...m,
  prepare: (v, p) => m.prepare({ ...v, left: -1e9, width: 2e9 }, p),
});

test.each([
  ['line', 'linear', 1, 45, 40],
  ['line', 'step', 1, 20, 70],
  ['line', 'smooth', 2, 45, 40],
  ['area', 'linear', 1, 47, 42],
  ['area', 'step', 1, 22, 72],
  ['area', 'smooth', 2, 47, 42],
] as const)(
  'a zoomed %s (%s) draws as the points in its window and %i beyond each edge do',
  (kind, curve, keep, edge, middle) => {
    for (const [lo, hi, inked] of [
      [2.5, 6.5, [0, edge]],
      [3.2, 3.8, [50, middle]],
    ] as const) {
      const draw = (from: number, to: number, all = false) => {
        const el = host();
        const x = Float64Array.from({ length: 11 }, (_, i) => i).slice(from, to);
        const y = Float64Array.from(wavy).slice(from, to);
        const mark =
          kind === 'line'
            ? line({ x, y, curve: curved(curve), color: RED })
            : area({ x, y, curve: curved(curve), color: RED });
        plot(el, { ...frame, y: bare([0, 1]), view: { x: [lo, hi] }, marks: [all ? everyRow(mark) : mark] });
        return el;
      };
      const whole = draw(0, 11);
      expect(
        drift(pixels(whole), pixels(draw(Math.floor(lo) - keep + 1, Math.ceil(hi) + keep, true))),
      ).toBeLessThanOrEqual(8);
      expect(pixel(whole, inked[0], inked[1])[3]).toBeGreaterThan(0);
    }
  },
);

test('a zoomed curve reads the rows in its window, so many columns of rows beyond each edge, and whole columns', () => {
  const x = Float64Array.from({ length: 11 }, (_, i) => i);
  expect(span(x, 0, 10, 25, 65, 1)).toEqual([2, 8]);
  expect(span(x, 0, 10, 25, 65, 2)).toEqual([1, 9]);
  expect(span(x, 0, 10, 32, 38, 1)).toEqual([3, 5]);
  expect(span(x, 0, 10, -5, 200, 2)).toEqual([0, 11]);
  // Four rows to a pixel column: rows 250 to 253 make the column at the left edge, 650 to 653 the one at the right.
  const dense = Float64Array.from({ length: 1001 }, (_, i) => i / 100);
  expect(span(dense, 0, 25, 62.5, 162.5, 1)).toEqual([250, 654]);
  expect(span(dense, 0, 25, 62.5, 162.5, 2)).toEqual([246, 658]);
  expect(span(x, 100, -10, 35, 75, 1)).toEqual([2, 8]);
});

test.each(['line', 'area'] as const)('a %s on a reversed x axis draws as it does reading every row', kind => {
  const draw = (all: boolean) => {
    const el = host();
    const x = Float64Array.from({ length: 11 }, (_, i) => i);
    const mark = kind === 'line' ? line({ x, y: wavy, color: RED }) : area({ x, y: wavy, color: RED });
    plot(el, { ...frame, x: bare([10, 0]), y: bare([0, 1]), marks: [all ? everyRow(mark) : mark] });
    return el;
  };
  const reversed = draw(false);
  expect(drift(pixels(reversed), pixels(draw(true)))).toBeLessThanOrEqual(8);
  expect(inkedColumn(reversed, 50)).toBe(true);
});

test('a line takes a colour or gradient() as its stroke and fill: true, a number and a gradient written by hand throw naming gradient()', () => {
  const plain = JSON.parse(JSON.stringify(gradient(0.4, 0))) as Blend;
  const made = (o: object) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, ...o });
  for (const [k, v] of [
    ['fill', true],
    ['fill', 0.4],
    ['fill', plain],
    ['stroke', true],
    ['stroke', plain],
    ['stroke', { from: RED, to: BLUE, toward: 'right' }],
  ] as const)
    expect(() => made({ [k]: v }), `${k} ${JSON.stringify(v)}`).toThrow(
      `line: ${k} takes a colour or gradient()`,
    );
  const el = host();
  const c = plot(el, { ...clear, marks: [made({})] });
  for (const o of [
    {},
    { fill: false },
    { fill: '' },
    { stroke: '' },
    { stroke: 'transparent' },
    { fill: BLUE },
  ])
    expect(() => c.update({ marks: [made(o)] }), JSON.stringify(o)).not.toThrow();
  expect(() => c.update({ marks: [made({ fill: true })] })).toThrow(
    'line: fill takes a colour or gradient()',
  );
  for (const fill of [false, '', undefined] as const) {
    const none = host();
    plot(none, { ...clear, marks: [made({ fill, width: 2 })] });
    expect(pixel(none, 50, 80)[3], String(fill)).toBe(0);
  }
});

test('area, bar, box and funnel given a gradient as plain data paint as they do given gradient()', () => {
  const stops = [gradient(0.9, 0.1), gradient(RED, BLUE, 'right')];
  const marks = (fill: Gradient) => [
    area({ x: [0, 10], y: [1, 1], color: RED, fill }),
    bar({ x1: [2], x2: [8], y: [1], color: RED, fill }),
    box({ x: [5], min: [0.1], q1: [0.3], median: [0.5], q3: [0.7], max: [0.9], color: RED, fill }),
    funnel({ values: [1, 1, 1, 1], colors: [GREEN], fill }),
  ];
  for (const g of stops)
    for (const [i, mark] of marks(g).entries()) {
      const [given, written] = [host(), host()];
      plot(given, { ...clear, marks: [mark] });
      plot(written, { ...clear, marks: [marks(JSON.parse(JSON.stringify(g)) as Gradient)[i]!] });
      expect(pixels(written), `${i} ${JSON.stringify(g)}`).toEqual(pixels(given));
    }
});

test.each(['line', 'area'] as const)(
  'a %s filled with a blend spans the rows it draws, though a value beyond them overflows once projected',
  kind => {
    const el = host();
    const [x, y] = [
      [0, 5, 10],
      [0.5, 0.5, Number.MAX_VALUE],
    ];
    const fill = gradient(0.4, 0);
    const mark = kind === 'line' ? line({ x, y, fill, color: RED }) : area({ x, y, fill, color: RED });
    plot(el, { ...frame, y: bare([0, 1]), marks: [mark] });
    expect(pixel(el, 2, 75)[3]).toBeGreaterThan(0);
  },
);

test.each(['line', 'area'] as const)(
  'a zoomed %s with several points to a pixel column draws as the points round its window do',
  kind => {
    const draw = (from: number, to: number, all = false) => {
      const el = host();
      const x = Float64Array.from({ length: 1001 }, (_, i) => i / 100).slice(from, to);
      const y = Float64Array.from({ length: 1001 }, (_, i) => 0.5 + 0.3 * Math.sin(i / 7)).slice(from, to);
      const mark = kind === 'line' ? line({ x, y, color: RED }) : area({ x, y, color: RED });
      plot(el, { ...frame, y: bare([0, 1]), view: { x: [2.5, 6.5] }, marks: [all ? everyRow(mark) : mark] });
      return el;
    };
    const whole = draw(0, 1001);
    expect(drift(pixels(whole), pixels(draw(230, 671, true)))).toBeLessThanOrEqual(8);
    expect(inkedColumn(whole, 0)).toBe(true);
    expect(inkedColumn(whole, 99)).toBe(true);
  },
);

test.each(['line', 'area'] as const)(
  'a zoomed smooth %s curves through the points in its window though rows outside it share a pixel column',
  kind => {
    const draw = (from: number, curve: Curve = monotoneX, all = false) => {
      const el = host();
      const x = Float64Array.from([
        ...Array.from({ length: 100 }, (_, i) => i / 100),
        ...Array.from({ length: 10 }, (_, i) => i + 1),
      ]).slice(from);
      const y = Float64Array.from([...Array.from({ length: 100 }, () => 0.5), ...wavy.slice(1)]).slice(from);
      const mark = kind === 'line' ? line({ x, y, curve, color: RED }) : area({ x, y, curve, color: RED });
      plot(el, { ...frame, y: bare([0, 1]), view: { x: [3.5, 7.5] }, marks: [all ? everyRow(mark) : mark] });
      return el;
    };
    const whole = draw(0);
    expect(drift(pixels(whole), pixels(draw(100, monotoneX, true)))).toBeLessThanOrEqual(8);
    expect(drift(pixels(whole), pixels(draw(0, 'linear')))).toBeGreaterThan(8);
  },
);

test('zoomed points on the canvas draw as the points whose circles reach the plot do', () => {
  const draw = (rows: [number, number][], view: [number, number] = [2.5, 6.5]) => {
    const el = host();
    const x = Float64Array.from(rows, r => r[0]);
    const y = Float64Array.from(rows, r => r[1]);
    plot(el, {
      ...frame,
      y: bare([0, 1]),
      view: { x: view },
      marks: [dots({ x, y, r: new Float64Array(rows.length).fill(4), color: RED })],
    });
    return el;
  };
  const reaching: [number, number][] = [
    [2.4, 0.5],
    [3, 0.5],
    [4, 1.03],
    [5, 0.5],
    [6.6, 0.5],
  ];
  const whole = draw([[1, 0.5], [2, 0.5], ...reaching, [4, 1.2], [9, 0.5]]);
  expect(drift(pixels(whole), pixels(draw(reaching)))).toBeLessThanOrEqual(8);
  expect(pixel(whole, 0, 50)[3]).toBeGreaterThan(0);
  expect(pixel(whole, 37, 0)[3]).toBeGreaterThan(0);
  // No point inside [3.2, 3.8]; the circles at 3.18 and 3.82 reach in across its edges.
  const edges: [number, number][] = [
    [3.18, 0.5],
    [3.82, 0.5],
  ];
  const empty = draw([[2, 0.5], ...edges, [5, 0.5]], [3.2, 3.8]);
  expect(drift(pixels(empty), pixels(draw(edges, [3.2, 3.8])))).toBeLessThanOrEqual(8);
  expect(pixel(empty, 0, 50)[3]).toBeGreaterThan(0);
  expect(pixel(empty, 99, 50)[3]).toBeGreaterThan(0);
});

test('ctrl + wheel over the plot zooms about the pointer, is prevented and reports the window', async () => {
  const onViewChange = vi.fn();
  const { el, internals } = windowed({ use: [zoom()], onViewChange });
  const under = internals.xValue(30);
  expect(wheel(el, 30, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(true);
  await nextFrame();
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeLessThan(10);
  expect(Math.abs(internals.xPx(under) - 30)).toBeLessThan(1);
  expect(onViewChange).toHaveBeenCalledWith({ x: [lo, hi], y: [0, 1] });
});

test("a plain wheel is the page's unless wheel is 'plain', and then only while the window can move", async () => {
  const ctrl = windowed({ use: [zoom()] });
  expect(wheel(ctrl.el, 50, 50, -100).defaultPrevented).toBe(false);
  await nextFrame();
  expect(ctrl.internals.view().x).toEqual([0, 10]);
  for (let i = 0; i < 2; i++) {
    expect(wheel(ctrl.el, 50, 50, 100, { ctrlKey: true }).defaultPrevented).toBe(true);
    await nextFrame();
  }

  const { el, internals } = windowed({ use: [zoom({ wheel: 'plain' })] });
  expect(wheel(el, 50, 50, 100).defaultPrevented).toBe(false);
  expect(wheel(el, 50, 50, -100).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x[1]! - internals.view().x[0]!).toBeLessThan(10);
  expect(wheel(el, 50, 50, 10000).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x).toEqual([0, 10]);
  expect(wheel(el, 50, 50, 100).defaultPrevented).toBe(false);
  expect(wheel(el, 50, 50, -100000).defaultPrevented).toBe(true);
  await nextFrame();
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeCloseTo(1e-5, 12);
  expect(wheel(el, 50, 50, -100).defaultPrevented).toBe(false);
  expect(wheel(el, 50, 50, 100).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x[1]! - internals.view().x[0]!).toBeGreaterThan(1e-5);
});

test("a plain wheel in is the page's at the least width after a pan, and on a chart created there", async () => {
  const { el, internals } = windowed({ use: [zoom({ wheel: 'plain' })] });
  wheel(el, 50, 50, -100000);
  await nextFrame();
  const [lo] = internals.view().x;
  drag(el, [50, 50], [30, 50]);
  await nextFrame();
  expect(internals.view().x[0]).not.toBe(lo);
  expect(wheel(el, 50, 50, -100).defaultPrevented).toBe(false);

  const made = windowed({ view: { x: [5, 5 + 1e-5] }, use: [zoom({ wheel: 'plain' })] });
  expect(wheel(made.el, 50, 50, -100).defaultPrevented).toBe(false);
});

test("a plain wheel out keeps zooming while a window against the domain's edge is narrower than the domain", async () => {
  const { el, internals } = windowed({ view: { x: [0, 5] }, use: [zoom({ wheel: 'plain' })] });
  const widths = [5];
  for (let i = 0; i < 2; i++) {
    expect(wheel(el, 50, 50, 100).defaultPrevented).toBe(true);
    await nextFrame();
    const [lo, hi] = internals.view().x;
    expect(lo).toBe(0);
    expect(hi! - lo!).toBeGreaterThan(widths.at(-1)!);
    widths.push(hi! - lo!);
  }
});

test('a wheel before the frame of a double click zooms from the whole domain', async () => {
  for (const axes of ['x', 'xy'] as const) {
    const { el, internals } = windowed({ view: { x: [2, 4], y: [0.25, 0.75] }, use: [zoom({ axes })] });
    doubleClick(el, 50, 50);
    expect(wheel(el, 50, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(true);
    await nextFrame();
    const { x, y } = internals.view();
    expect(x[1]! - x[0]!).toBeCloseTo(10 * Math.exp(-0.2), 9);
    expect(y[1]! - y[0]!).toBeCloseTo(axes === 'x' ? 0.5 : Math.exp(-0.2), 9);
  }
});

test('a plain wheel in and back out within one frame leaves the whole domain', async () => {
  const { el, internals, whys } = windowed({ use: [zoom({ wheel: 'plain' })] });
  const before = whys.length;
  expect(wheel(el, 30, 50, -100).defaultPrevented).toBe(true);
  expect(wheel(el, 30, 50, 100).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x).toEqual([0, 10]);
  expect(whys).toHaveLength(before);
});

test('a wheel in reaches the least width about the pointer and then neither pans nor reports', async () => {
  const onViewChange = vi.fn();
  const { el, internals } = windowed({ view: { x: [2, 6] }, onViewChange, use: [zoom()] });
  const under = internals.xValue(20);
  wheel(el, 20, 50, -100000, { ctrlKey: true });
  await nextFrame();
  const shown = internals.view().x;
  expect(shown[1]! - shown[0]!).toBeCloseTo(1e-5, 12);
  expect(Math.abs(internals.xPx(under) - 20)).toBeLessThan(1);
  onViewChange.mockClear();
  expect(wheel(el, 20, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x).toEqual(shown);
  expect(onViewChange).not.toHaveBeenCalled();
});

test("on a reversed x axis a wheel in reaches the least width about an off-centre pointer, then a plain wheel is the page's", async () => {
  const { el, internals } = windowed({ x: { domain: [10, 0], label: '' }, use: [zoom({ wheel: 'plain' })] });
  const under = internals.xValue(25);
  wheel(el, 25, 50, -100000);
  await nextFrame();
  const shown = internals.view().x;
  expect(shown[0]! - shown[1]!).toBeCloseTo(1e-5, 12);
  expect(Math.abs(internals.xPx(under) - 25)).toBeLessThan(1);
  expect(wheel(el, 25, 50, -100).defaultPrevented).toBe(false);
  await nextFrame();
  expect(internals.view().x).toEqual(shown);
});

test('a plain wheel zooms in far from zero down to the least window the chart shows', async () => {
  const { el, internals } = windowed({
    x: { domain: [1e15, 1e15 + 10], label: '' },
    view: { x: [1e15 + 4, 1e15 + 5] },
    use: [zoom({ wheel: 'plain' })],
  });
  expect(wheel(el, 50, 50, -100).defaultPrevented).toBe(true);
  await nextFrame();
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeLessThan(1);
});

test('a press that can pan keeps the browser from starting a text selection', () => {
  const { el } = windowed({ use: [zoom()] });
  const select = () => {
    const e = new Event('selectstart', { bubbles: true, cancelable: true });
    el.firstElementChild!.dispatchEvent(e);
    return e.defaultPrevented;
  };
  press(el, 'pointerdown', 50, 50);
  expect(select()).toBe(true);
  release(el, 50, 50);
  expect(select()).toBe(false);
});

test('a wheel over the margin or the legend does nothing and is not prevented', async () => {
  const { el, internals } = windowed({
    margin: { top: 0, right: 0, bottom: 0, left: 30 },
    marks: [flat(0.5), line({ x: [0, 10], y: [0.2, 0.2], color: RED, label: 'named' })],
    use: [legend(), zoom()],
  });
  expect(wheel(el, 10, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(false);
  const entry = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const box = entry.getBoundingClientRect();
  const over = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    ctrlKey: true,
    deltaY: -100,
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
  });
  entry.dispatchEvent(over);
  expect(over.defaultPrevented).toBe(false);
  await nextFrame();
  expect(internals.view().x).toEqual([0, 10]);
});

test("a mouse drag pans by the distance dragged and stops at the domain's edge with its width kept", async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [2, 4], y: [0.25, 0.75] }, use: [zoom()] });
  drag(el, [150, 20], [50, 80]);
  await nextFrame();
  near(internals.view().x, [3, 5]);
  expect(internals.view().y).toEqual([0.25, 0.75]);
  drag(el, [50, 50], [53, 50]);
  await nextFrame();
  near(internals.view().x, [3, 5]);
  drag(el, [190, 50], [-1000, 50]);
  await nextFrame();
  near(internals.view().x, [8, 10]);
  expect(internals.view().y).toEqual([0.25, 0.75]);
});

test("a drag back from past the edge moves the window by that drag's own distance", async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [6, 8] }, use: [zoom()] });
  drag(el, [190, 50], [-310, 50]);
  await nextFrame();
  expect(internals.view().x).toEqual([8, 10]);
  drag(el, [50, 50], [100, 50]);
  await nextFrame();
  near(internals.view().x, [7.5, 9.5]);

  const quick = windowed({ width: 200, view: { x: [6, 8] }, use: [zoom()] });
  drag(quick.el, [190, 50], [-310, 50]);
  drag(quick.el, [50, 50], [100, 50]);
  await nextFrame();
  near(quick.internals.view().x, [7.5, 9.5]);
});

test('a double click shows the whole domain and reports it', async () => {
  const onViewChange = vi.fn();
  const { el, internals } = windowed({ view: { x: [2, 4] }, onViewChange, use: [zoom()] });
  doubleClick(el, 50, 50);
  await nextFrame();
  expect(internals.view().x).toEqual([0, 10]);
  expect(onViewChange).toHaveBeenCalledWith({ x: [0, 10], y: [0, 1] });
});

test('a drag hides the tooltip from the move that passes 4 px until a move after the release', async () => {
  const { el } = windowed({
    width: 200,
    view: { x: [2, 4] },
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'named' })],
    use: [tooltip({ mode: 'x', title: String, value: String }), zoom()],
  });
  const showing = tipOf(el);
  press(el, 'pointermove', 100, 50);
  expect(showing()).toBe(true);
  press(el, 'pointerdown', 100, 50);
  press(el, 'pointermove', 102, 50);
  expect(showing()).toBe(true);
  press(el, 'pointermove', 110, 50);
  expect(showing()).toBe(false);
  press(el, 'pointermove', 120, 50);
  expect(showing()).toBe(false);
  await nextFrame();
  expect(showing()).toBe(false);
  release(el, 120, 50);
  press(el, 'pointermove', 121, 50);
  expect(showing()).toBe(false);
  await new Promise(r => setTimeout(r, 0));
  press(el, 'pointermove', 122, 50);
  expect(showing()).toBe(true);
});

const fading = (use: Feature[] = [animate({ duration: 600 })]) => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a' })],
    use: [tooltip({ mode: 'x', title: String, value: String }), ...use],
  });
  const root = el.firstElementChild as HTMLElement;
  const leave = () => root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  return { el, chart, tip: tipBoxOf(el)!, shown: tipOf(el), leave };
};
const opacityOf = (e: HTMLElement) => getComputedStyle(e).opacity;

test('under animate() the tooltip fades in over the ease, and out after the wait, then is gone', async () => {
  const { el, tip, shown, leave } = fading();
  hover(el, 50, 50);
  expect([shown(), tip.style.opacity]).toEqual([true, '0']);
  await twoFrames();
  expect(tip.style.opacity).toBe('1');
  expect(tip.style.transition).toContain('150ms');
  await expect.poll(() => opacityOf(tip)).toBe('1');
  hover(el, 60, 50);
  expect([tip.style.opacity, tip.style.visibility]).toEqual(['1', '']);
  leave();
  expect([shown(), tip.style.display, getComputedStyle(tip).visibility]).toEqual([false, 'grid', 'visible']);
  await expect.poll(() => tip.style.display).toBe('none');
  expect([shown(), tip.style.opacity, tip.style.visibility]).toEqual([false, '', '']);
});

test('a pointer back within the wait keeps the tooltip, and a leave before its first frame hides it at once', async () => {
  const { el, tip, shown, leave } = fading();
  hover(el, 50, 50);
  leave();
  expect([shown(), tip.style.display]).toEqual([false, 'none']);
  hover(el, 50, 50);
  await twoFrames();
  await expect.poll(() => opacityOf(tip)).toBe('1');
  leave();
  leave();
  hover(el, 55, 50);
  expect(shown()).toBe(true);
  await new Promise(r => setTimeout(r, 300));
  expect([shown(), tip.style.display, opacityOf(tip)]).toEqual([true, 'grid', '1']);
});

test.each([
  ['without animate', () => fading([])],
  ['with a duration of 0', () => fading([animate({ duration: 0 })])],
  [
    'under reduced motion',
    () => {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        q => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }) as never,
      );
      return fading();
    },
  ],
  [
    'in an easy chart with animate: false',
    () => {
      const el = host();
      lineChart(el, {
        data: [
          { x: 0, y: 1 },
          { x: 10, y: 2 },
        ],
        x: 'x',
        y: 'y',
        animate: false,
      });
      const root = el.firstElementChild as HTMLElement;
      const leave = () => root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
      return { el, tip: tipBoxOf(el)!, shown: tipOf(el), leave };
    },
  ],
] as const)('the tooltip shows and hides at once %s', (_, make) => {
  const { el, tip, shown, leave } = make();
  hover(el, 50, 50);
  expect([shown(), tip.style.opacity, tip.style.transition]).toEqual([true, '', '']);
  leave();
  expect([shown(), tip.style.display]).toEqual([false, 'none']);
});

test("whenSettled of another chart in the window leaves the tooltip's fade-in to its own frames", async () => {
  const { el, tip } = fading();
  const other = plot(host(), { ...frame, marks: [line({ x: [0, 10], y: [0, 1], color: RED })] });
  hover(el, 50, 50);
  await whenSettled(other);
  expect(tip.style.opacity).toBe('0');
  await twoFrames();
  expect(tip.style.opacity).toBe('1');
});

test('destroying a chart while its tooltip fades leaves no timer', async () => {
  const { el, chart, leave } = fading();
  hover(el, 50, 50);
  await twoFrames();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  leave();
  expect(vi.getTimerCount()).toBe(1);
  chart.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

test('wheel events within one frame repaint once', async () => {
  const { el, whys } = windowed({ use: [zoom()] });
  const before = whys.length;
  for (let i = 0; i < 3; i++) wheel(el, 50, 50, -50, { ctrlKey: true });
  expect(whys).toHaveLength(before);
  await nextFrame();
  expect(whys).toHaveLength(before + 1);
});

test('zoom() leaves a polar frame alone, and destroy() removes its listeners', async () => {
  const polar = windowed({ frame: 'polar', use: [zoom()] });
  expect(wheel(polar.el, 50, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(false);
  await nextFrame();
  expect(polar.internals.view()).toEqual({ x: [0, 1], y: [0, 1] });

  const { el, chart } = windowed({ use: [zoom()] });
  const root = el.firstElementChild!;
  const fields = at(el, 50, 50);
  chart.destroy();
  const e = new WheelEvent('wheel', { ...fields, ctrlKey: true, deltaY: -100 });
  root.dispatchEvent(e);
  expect(e.defaultPrevented).toBe(false);
});

test('two fingers zoom about their midpoint and pan when they move together; one finger changes nothing', async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [2, 6] }, use: [zoom()] });
  const mid = internals.xValue(100);
  pinch(el, [80, 50], [120, 50], [60, 50], [140, 50]);
  await nextFrame();
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeCloseTo(2, 9);
  expect(Math.abs(internals.xPx(mid) - 100)).toBeLessThan(1);
  expect(internals.view().y).toEqual([0, 1]);

  const under = internals.xValue(100);
  pinch(el, [60, 50], [140, 50], [40, 50], [120, 50]);
  await nextFrame();
  const [lo2, hi2] = internals.view().x;
  expect(hi2! - lo2!).toBeCloseTo(2, 9);
  expect(Math.abs(internals.xPx(under) - 80)).toBeLessThan(1);

  const shown = internals.view().x;
  const finger = { pointerType: 'touch', pointerId: 3 };
  press(el, 'pointerdown', 100, 50, finger);
  press(el, 'pointermove', 60, 50, finger);
  press(el, 'pointermove', 20, 50, finger);
  press(el, 'pointerup', 20, 50, finger);
  await nextFrame();
  expect(internals.view().x).toEqual(shown);
});

test('zoom({ min }) stops the wheel at that span about the pointer, zoom({ max }) stops it zooming out, and a pan keeps the width', async () => {
  const { el, internals } = windowed({ use: [zoom({ min: 2 })] });
  const under = internals.xValue(30);
  for (let i = 0; i < 3; i++) {
    wheel(el, 30, 50, -1000, { ctrlKey: true });
    await nextFrame();
  }
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeCloseTo(2, 9);
  expect(Math.abs(internals.xPx(under) - 30)).toBeLessThan(1);
  const held = internals.view().x;
  expect(wheel(el, 30, 50, -100, { ctrlKey: true }).defaultPrevented).toBe(true);
  await nextFrame();
  expect(internals.view().x).toEqual(held);
  drag(el, [50, 50], [30, 50]);
  await nextFrame();
  const [plo, phi] = internals.view().x;
  expect(plo).toBeGreaterThan(lo!);
  expect(phi! - plo!).toBeCloseTo(2, 9);

  const wide = windowed({ view: { x: [4, 6] }, use: [zoom({ max: 5 })] });
  for (let i = 0; i < 2; i++) {
    wheel(wide.el, 50, 50, 1000, { ctrlKey: true });
    await nextFrame();
  }
  const [wlo, whi] = wide.internals.view().x;
  expect(whi! - wlo!).toBeCloseTo(5, 9);
});

test('a pinch keeps to zoom({ min, max }) about the fingers', async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [2, 6] }, use: [zoom({ min: 3, max: 6 })] });
  const mid = internals.xValue(100);
  pinch(el, [90, 50], [110, 50], [60, 50], [140, 50]);
  await nextFrame();
  const [lo, hi] = internals.view().x;
  expect(hi! - lo!).toBeCloseTo(3, 9);
  expect(Math.abs(internals.xPx(mid) - 100)).toBeLessThan(1);
  pinch(el, [40, 50], [160, 50], [95, 50], [105, 50]);
  await nextFrame();
  const [lo2, hi2] = internals.view().x;
  expect(hi2! - lo2!).toBeCloseTo(6, 9);
});

test('zoom limits on a time axis are milliseconds, a max wider than the domain is the domain, and min above max throws', async () => {
  const day = Date.UTC(2026, 0, 1);
  const hour = 3_600_000;
  const timed = windowed({
    x: time({ label: '', domain: [day, day + 24 * hour] }),
    use: [zoom({ min: hour })],
  });
  for (let i = 0; i < 4; i++) {
    wheel(timed.el, 50, 50, -1000, { ctrlKey: true });
    await nextFrame();
  }
  const [tlo, thi] = timed.internals.view().x;
  expect((thi! - tlo!) / hour).toBeCloseTo(1, 6);

  const roomy = windowed({ view: { x: [4, 6] }, use: [zoom({ max: 1000 })] });
  for (let i = 0; i < 3; i++) {
    wheel(roomy.el, 50, 50, 1000, { ctrlKey: true });
    await nextFrame();
  }
  expect(roomy.internals.view().x).toEqual([0, 10]);

  expect(() => zoom({ min: 5, max: 1 })).toThrow('zoom() min 5 is above max 1');
});

test('from a view past a zoom limit a gesture away from it does nothing and one towards it moves as usual', async () => {
  const outside = async (options: Partial<Options>, z: { min?: number; max?: number }, back: number) => {
    const { el, internals } = windowed({ x: { domain: [0, 100], label: '' }, ...options, use: [zoom(z)] });
    const was = internals.view().x;
    wheel(el, 50, 50, -back, { ctrlKey: true });
    await nextFrame();
    expect(internals.view().x).toEqual(was);
    wheel(el, 50, 50, back, { ctrlKey: true });
    await nextFrame();
    const [lo, hi] = internals.view().x;
    expect((hi! - lo!) / (was[1]! - was[0]!)).toBeCloseTo(Math.exp(back * 0.002), 6);
    return { el, internals, was };
  };
  const mounted = await outside({}, { max: 20 }, -100);
  expect(mounted.was).toEqual([0, 100]);
  expect(mounted.internals.view().x).not.toEqual([0, 100]);
  doubleClick(mounted.el, 50, 50);
  await nextFrame();
  expect(mounted.internals.view().x).toEqual([0, 100]);
  wheel(mounted.el, 50, 50, -100, { ctrlKey: true });
  await nextFrame();
  const [rlo, rhi] = mounted.internals.view().x;
  expect(rhi! - rlo!).toBeCloseTo(100 * Math.exp(-0.2), 6);
  await outside({ view: { x: [10, 90] } }, { max: 20 }, -100);
  await outside({ view: { x: [40, 45] } }, { min: 20 }, 100);
});

test('zoom({ min, max }) on a log x axis hold the span in axis values', async () => {
  const narrow = windowed({ x: log({ label: '', domain: [1, 1000] }), use: [zoom({ min: 100 })] });
  for (let i = 0; i < 4; i++) {
    wheel(narrow.el, 50, 50, -1000, { ctrlKey: true });
    await nextFrame();
  }
  const [lo, hi] = narrow.internals.view().x.map(v => narrow.internals.real('x', v));
  expect(hi! - lo!).toBeCloseTo(100, 6);

  const wide = windowed({
    x: log({ label: '', domain: [1, 1e6] }),
    view: { x: [10, 20] },
    use: [zoom({ max: 100 })],
  });
  for (let i = 0; i < 3; i++) {
    wheel(wide.el, 50, 50, 1000, { ctrlKey: true });
    await nextFrame();
  }
  const [wlo, whi] = wide.internals.view().x.map(v => wide.internals.real('x', v));
  expect(whi! - wlo!).toBeCloseTo(100, 6);

  const real = (c: { internals: Internals }) => c.internals.view().x.map(v => c.internals.real('x', v));
  const edge = windowed({
    x: log({ label: '', domain: [1, 1000] }),
    view: { x: [1, 10] },
    use: [zoom({ max: 20 })],
  });
  wheel(edge.el, 100, 50, 350, { ctrlKey: true });
  await nextFrame();
  const [elo, ehi] = real(edge);
  expect(elo).toBeCloseTo(1, 9);
  expect(ehi! - elo!).toBeCloseTo(20, 6);

  const paged = windowed({
    height: 800,
    x: log({ label: '', domain: [1, 1000] }),
    view: { x: [1, 10] },
    use: [zoom({ max: 20 })],
  });
  wheel(paged.el, 100, 50, 40, { ctrlKey: true, deltaMode: 2 });
  await nextFrame();
  const [glo, ghi] = real(paged);
  expect(glo).toBeCloseTo(1, 9);
  expect(ghi! - glo!).toBeCloseTo(20, 6);

  const pinched = windowed({
    x: log({ label: '', domain: [1, 1000] }),
    view: { x: [1, 10] },
    use: [zoom({ max: 20 })],
  });
  pinch(pinched.el, [60, 50], [100, 50], [90, 50], [100, 50]);
  await nextFrame();
  const [plo, phi] = real(pinched);
  expect(plo).toBeCloseTo(1, 9);
  expect(phi! - plo!).toBeCloseTo(20, 6);
});

test('a pinch that moves along a log x axis keeps to zoom({ min, max }) at where it moves to', async () => {
  const real = (c: { internals: Internals }) => c.internals.view().x.map(v => c.internals.real('x', v));
  const x = log({ label: '', domain: [1, 10000] });
  const out = windowed({ x, view: { x: [10, 100] }, use: [zoom({ max: 100 })] });
  const under = out.internals.xValue(75);
  pinch(out.el, [50, 50], [100, 50], [12.5, 50], [37.5, 50]);
  await nextFrame();
  const [olo, ohi] = real(out);
  expect(ohi! - olo!).toBeCloseTo(100, 6);
  expect(Math.abs(out.internals.xPx(under) - 25)).toBeLessThan(1);

  const into = windowed({ x, view: { x: [100, 1000] }, use: [zoom({ min: 500 })] });
  const held = into.internals.xValue(12.5);
  pinch(into.el, [0, 50], [25, 50], [50, 50], [100, 50]);
  await nextFrame();
  const [ilo, ihi] = real(into);
  expect(ihi! - ilo!).toBeCloseTo(500, 6);
  expect(Math.abs(into.internals.xPx(held) - 75)).toBeLessThan(1);
});

test('a brush narrower than zoom({ min }) shows min about its centre, and a reset shows the whole domain past max', async () => {
  const { el, internals } = brushed({ use: [zoom({ min: 4 })] }, 'x', true);
  drag(el, [30, 50], [50, 50]);
  near(internals.view().x, [1, 5]);

  const back = brushed({ use: [zoom({ min: 4 })] }, 'x', true);
  press(back.el, 'pointerdown', 30, 50);
  press(back.el, 'pointermove', 50, 50);
  release(back.el, 30, 50);
  near(back.internals.view().x, [0, 4]);

  const top = brushed({ x: log({ label: '', domain: [1, 1000] }), use: [zoom({ min: 500 })] }, 'x', true);
  drag(top.el, [104, 50], [110, 50]);
  const [tlo, thi] = top.internals.view().x.map(v => top.internals.real('x', v));
  expect(thi).toBeCloseTo(1000, 9);
  expect(thi! - tlo!).toBeCloseTo(500, 6);

  const sideways = brushed({ use: [zoom({ axes: 'y', min: 4 })] }, 'x', true);
  drag(sideways.el, [30, 50], [50, 50]);
  near(sideways.internals.view().x, [2, 4]);

  const limited = windowed({
    x: { domain: [0, 100], label: '' },
    view: { x: [40, 50] },
    use: [zoom({ max: 20 })],
  });
  doubleClick(limited.el, 50, 50);
  await nextFrame();
  expect(limited.internals.view().x).toEqual([0, 100]);
  wheel(limited.el, 50, 50, -500, { ctrlKey: true });
  await nextFrame();
  expect(limited.internals.view().x).not.toEqual([0, 100]);
  tap(limited.el, 50, 50);
  tap(limited.el, 50, 50);
  await nextFrame();
  expect(limited.internals.view().x).toEqual([0, 100]);
});

const tipped = (options: Partial<Options> = {}) =>
  windowed({
    width: 200,
    view: { x: [2, 4] },
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'named' })],
    use: [tooltip({ mode: 'x', title: String, value: String }), zoom()],
    ...options,
  });

test('a second finger hides the tooltip the first showed, and a cancel ends the gesture', async () => {
  for (const cancelled of [1, 2]) {
    const { el } = tipped();
    const showing = tipOf(el);
    press(el, 'pointerdown', 100, 50, { pointerType: 'touch', pointerId: 1 });
    expect(showing()).toBe(true);
    press(el, 'pointerdown', 120, 50, { pointerType: 'touch', pointerId: 2 });
    expect(showing()).toBe(false);
    press(el, 'pointercancel', 100, 50, { pointerType: 'touch', pointerId: cancelled });
    await new Promise(r => setTimeout(r, 0));
    tap(el, 100, 50);
    expect(showing()).toBe(true);
  }
});

test('two taps close in time and place show the whole domain and no tooltip; others do not', async () => {
  const now = vi.spyOn(performance, 'now');
  const twice = async (ms: number, dx: number) => {
    const { el, internals } = tipped();
    const showing = tipOf(el);
    now.mockReturnValue(1000);
    tap(el, 100, 50);
    now.mockReturnValue(1000 + ms);
    tap(el, 100 + dx, 50);
    await nextFrame();
    return { x: internals.view().x, showing: showing() };
  };
  expect(await twice(200, 10)).toEqual({ x: [0, 10], showing: false });
  expect(await twice(400, 0)).toEqual({ x: [2, 4], showing: true });
  expect(await twice(200, 30)).toEqual({ x: [2, 4], showing: true });
});

test('a long press neither arms a double tap nor completes one', async () => {
  const now = vi.spyOn(performance, 'now');
  const finger = { pointerType: 'touch', pointerId: 1 };
  const twice = async (first: number, second: number) => {
    const { el, internals } = tipped();
    let t = 1000;
    for (const held of [first, second]) {
      now.mockReturnValue(t);
      press(el, 'pointerdown', 100, 50, finger);
      now.mockReturnValue((t += held));
      press(el, 'pointerup', 100, 50, finger);
      t += 100;
    }
    await nextFrame();
    return internals.view().x;
  };
  expect(await twice(50, 50)).toEqual([0, 10]);
  expect(await twice(50, 2000)).toEqual([2, 4]);
  expect(await twice(2000, 50)).toEqual([2, 4]);
  now.mockRestore();
});

test('a second touch that moves, is cancelled or gains a finger does not reset the view', async () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
  const finger = (pointerId: number) => ({ pointerType: 'touch', pointerId });
  const after = async (second: (el: HTMLElement) => void) => {
    const { el, internals } = tipped();
    tap(el, 100, 50);
    second(el);
    await nextFrame();
    return internals.view().x;
  };
  expect(
    await after(el => {
      press(el, 'pointerdown', 100, 50, finger(1));
      press(el, 'pointermove', 110, 50, finger(1));
      press(el, 'pointerup', 110, 50, finger(1));
    }),
  ).toEqual([2, 4]);
  expect(
    await after(el => {
      press(el, 'pointerdown', 100, 50, finger(1));
      press(el, 'pointercancel', 100, 50, finger(1));
    }),
  ).toEqual([2, 4]);
  expect(
    await after(el => {
      press(el, 'pointerdown', 100, 50, finger(1));
      press(el, 'pointerdown', 140, 50, finger(2));
      press(el, 'pointerup', 100, 50, finger(1));
      press(el, 'pointerup', 140, 50, finger(2));
    }),
  ).toEqual([2, 4]);
  now.mockRestore();
});

test('a pinch at the narrowest window keeps the value under a midpoint at a quarter of the plot', async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [4, 4 + 1e-5] }, use: [zoom()] });
  const [lo, hi] = internals.view().x as [number, number];
  const under = lo + (hi - lo) / 4;
  const mid = internals.xPx(under);
  pinch(el, [mid - 10, 50], [mid + 10, 50], [mid - 30, 50], [mid + 30, 50]);
  await nextFrame();
  const [lo2, hi2] = internals.view().x as [number, number];
  expect(hi2 - lo2).toBeCloseTo(hi - lo, 12);
  expect(Math.abs(internals.xPx(under) - mid)).toBeLessThan(1);
});

test('after one finger of a pinch lifts, a new finger pinches with the one still down', async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [2, 6] }, use: [zoom()] });
  const finger = (pointerId: number) => ({ pointerType: 'touch', pointerId });
  press(el, 'pointerdown', 80, 50, finger(1));
  press(el, 'pointerdown', 120, 50, finger(2));
  press(el, 'pointerup', 120, 50, finger(2));
  press(el, 'pointermove', 90, 50, finger(1));
  await nextFrame();
  expect(internals.view().x).toEqual([2, 6]);
  press(el, 'pointerdown', 130, 50, finger(3));
  press(el, 'pointermove', 50, 50, finger(1));
  press(el, 'pointermove', 170, 50, finger(3));
  press(el, 'pointerup', 50, 50, finger(1));
  press(el, 'pointerup', 170, 50, finger(3));
  await nextFrame();
  const [lo, hi] = internals.view().x as [number, number];
  expect(hi - lo).toBeCloseTo(4 / 3, 9);
});

test("zoom() sets touch-action: pan-x pan-y on the chart's root and gives it back on destroy()", () => {
  const { el, chart } = windowed({ use: [zoom()] });
  const root = el.firstElementChild as HTMLElement;
  expect(root.style.touchAction).toBe('pan-x pan-y');
  chart.destroy();
  expect(root.style.touchAction).toBe('');
  const bare = windowed({});
  expect((bare.el.firstElementChild as HTMLElement).style.touchAction).toBe('');
});
const spanOf = (onSelect: ReturnType<typeof vi.fn>) => {
  const { x, y } = onSelect.mock.calls.at(-1)![0] as { x: number[]; y: number[] };
  return { x, y };
};

/** A line through x = 0 to end, step 1, on an x fitted exactly to it, with zoom() and follow(). */
const upTo = (end: number, at = (i: number) => i) =>
  line({
    key: 'l',
    x: Array.from({ length: end + 1 }, (_, i) => at(i)),
    y: Array(end + 1).fill(0.5),
    color: RED,
  });
function following(options: Partial<Options> = {}) {
  const onViewChange = vi.fn();
  const w = windowed({
    x: { domain: 'data', label: '' },
    marks: [upTo(10)],
    onViewChange,
    ...options,
    use: [zoom(), follow()],
  });
  const to = (end: number, at?: (i: number) => number) => w.chart.update({ marks: [upTo(end, at)] });
  const moves = () => onViewChange.mock.calls.map(([v]) => v.x);
  return { ...w, onViewChange, to, moves };
}

test('follow() moves a window held at the newest x to the new end at its width, and leaves an automatic x growing', async () => {
  const held = following({ view: { x: [0, 10] } });
  const auto = following();
  held.to(12);
  auto.to(12);
  await nextFrame();
  expect(held.internals.view().x).toEqual([2, 12]);
  expect(held.moves()).toEqual([[2, 12]]);
  expect(auto.internals.view().x).toEqual([0, 12]);
  expect(auto.onViewChange).not.toHaveBeenCalled();
});

test('follow() moves nothing while a pointer is pressed, and the release catches up unless the window was panned away', async () => {
  const still = following({ view: { x: [5, 10] } });
  press(still.el, 'pointerdown', 50, 50);
  still.to(11);
  await nextFrame();
  still.to(12);
  await nextFrame();
  expect(still.internals.view().x).toEqual([5, 10]);
  expect(still.onViewChange).not.toHaveBeenCalled();
  release(still.el, 50, 50);
  await nextFrame();
  expect(still.internals.view().x).toEqual([7, 12]);
  expect(still.moves()).toEqual([[7, 12]]);

  const cancelled = following({ view: { x: [5, 10] } });
  const finger = { pointerType: 'touch', pointerId: 2 };
  press(cancelled.el, 'pointerdown', 50, 50, finger);
  cancelled.to(12);
  await nextFrame();
  expect(cancelled.onViewChange).not.toHaveBeenCalled();
  press(cancelled.el, 'pointercancel', 50, 50, finger);
  await nextFrame();
  expect(cancelled.moves()).toEqual([[7, 12]]);

  const panned = following({ view: { x: [5, 10] } });
  press(panned.el, 'pointerdown', 50, 50);
  panned.to(11);
  press(panned.el, 'pointermove', 60, 50);
  press(panned.el, 'pointermove', 70, 50);
  panned.to(12);
  release(panned.el, 70, 50);
  await nextFrame();
  await nextFrame();
  near(panned.internals.view().x, [4, 9]);
  expect(panned.moves()).toHaveLength(1);
  near(panned.moves()[0]!, [4, 9]);
});

test('follow() takes no right or middle mouse press as a hold, and a context menu or a lost focus ends a hold whose release never came', async () => {
  for (const button of [1, 2]) {
    const c = following({ view: { x: [5, 10] } });
    press(c.el, 'pointerdown', 50, 50, { button });
    c.to(12);
    await nextFrame();
    expect(c.moves()).toEqual([[7, 12]]);
  }
  const pen = following({ view: { x: [5, 10] } });
  press(pen.el, 'pointerdown', 50, 50, { pointerType: 'pen', button: 2 });
  pen.to(12);
  await nextFrame();
  expect(pen.onViewChange).not.toHaveBeenCalled();

  for (const end of [
    (el: HTMLElement) =>
      el.firstElementChild!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
    () => window.dispatchEvent(new Event('blur')),
  ]) {
    const c = following({ view: { x: [5, 10] } });
    press(c.el, 'pointerdown', 50, 50);
    c.to(12);
    await nextFrame();
    expect(c.onViewChange).not.toHaveBeenCalled();
    end(c.el);
    await nextFrame();
    expect(c.moves()).toEqual([[7, 12]]);
    c.to(14);
    await nextFrame();
    expect(c.moves()).toEqual([
      [7, 12],
      [9, 14],
    ]);
  }
});

test('follow() leaves a window panned back, follows again once panned to the end, and never moves backward', async () => {
  const back = following({ view: { x: [3, 8] } });
  back.to(12);
  await nextFrame();
  expect(back.internals.view().x).toEqual([3, 8]);
  drag(back.el, [10, 50], [-1000, 50]);
  await nextFrame();
  near(back.internals.view().x, [7, 12]);
  back.onViewChange.mockClear();
  back.to(14);
  await nextFrame();
  near(back.internals.view().x, [9, 14]);
  expect(back.onViewChange).toHaveBeenCalledTimes(1);

  const past = following({ x: { domain: [0, 20], label: '' }, view: { x: [8, 16] } });
  past.to(12);
  await nextFrame();
  expect(past.internals.view().x).toEqual([8, 16]);
  past.to(18);
  await nextFrame();
  expect(past.internals.view().x).toEqual([10, 18]);
  past.to(15);
  await nextFrame();
  expect(past.internals.view().x).toEqual([10, 18]);
  expect(past.moves()).toEqual([[10, 18]]);
});

test("follow() goes to the newest x on a 'nice' axis, keeps its width over sparse data, and follows time and a reversed x", async () => {
  const nice = following({ x: { domain: 'nice', label: '' }, view: { x: [5, 10] } });
  nice.to(12, i => (i === 12 ? 12.5 : i));
  await nextFrame();
  expect(nice.internals.domain().x[1]).toBeGreaterThan(12.5);
  expect(nice.internals.view().x).toEqual([7.5, 12.5]);

  const sparse = following({ view: { x: [5, 10] } });
  sparse.to(11, i => (i === 11 ? 100 : i));
  await nextFrame();
  expect(sparse.internals.view().x).toEqual([95, 100]);

  const day = 86_400_000;
  const dated = following({
    x: time({ label: '' }),
    view: { x: [5 * day, 10 * day] },
    marks: [upTo(10, i => i * day)],
  });
  dated.to(12, i => i * day);
  await nextFrame();
  expect(dated.internals.view().x).toEqual([7 * day, 12 * day]);

  const reversed = following({ x: { domain: [20, 0], label: '' }, view: { x: [10, 5] } });
  reversed.to(12);
  await nextFrame();
  expect(reversed.internals.view().x).toEqual([12, 7]);
});

test('follow() takes the newest x from the shown series only, so a hidden one ahead does not hold the window', async () => {
  const ahead = (end: number) => line({ key: 'b', label: 'B', x: [0, end], y: [0.5, 0.5], color: RED });
  const c = following({ view: { x: [5, 10] }, marks: [upTo(10), ahead(13)], hidden: ['B'] });
  c.chart.update({ marks: [upTo(12), ahead(15)] });
  await nextFrame();
  expect(c.internals.hidden()).toEqual(['B']);
  expect(c.moves()).toEqual([[7, 12]]);
  // With every series hidden the x is fitted to all of them, and so is the newest x.
  const all = following({ view: { x: [5, 10] }, hidden: ['l'] });
  all.to(12);
  await nextFrame();
  expect(all.internals.hidden()).toEqual(['l']);
  expect(all.moves()).toEqual([[7, 12]]);
});

test('follow() takes a window within half a pixel of the newest x as at its end, also on a plot of no width', async () => {
  // 100 pixels across a width of 5: half a pixel is 0.025.
  const within = following({ view: { x: [4.98, 9.98] } });
  const short = following({ view: { x: [4.97, 9.97] } });
  const flat = following({ view: { x: [5, 10] } });
  const flatBack = following({ view: { x: [3, 8] } });
  for (const c of [within, short, flat, flatBack]) c.to(12);
  for (const c of [flat, flatBack]) c.chart.update({ width: 0 });
  await nextFrame();
  near(within.internals.view().x, [7, 12]);
  expect(short.internals.view().x).toEqual([4.97, 9.97]);
  expect(short.onViewChange).not.toHaveBeenCalled();
  expect(flat.moves()).toEqual([[7, 12]]);
  expect(flatBack.onViewChange).not.toHaveBeenCalled();
});

test('follow() measures half a pixel on the width the chart has now, also while it has no size', async () => {
  // 0.02 short of the end: within half a pixel of a plot 100 wide (0.025), not of one 200 wide (0.0125) or of none.
  const held = (size: Partial<Options>) => {
    const c = following({ view: { x: [4.98, 9.98] } });
    c.to(12);
    c.chart.update(size);
    return c;
  };
  const gone = held({ width: 0 });
  const both = held({ width: 0, height: 0 });
  const wider = held({ width: 200, height: 0 });
  const flat = held({ height: 0 });
  await nextFrame();
  for (const c of [gone, both, wider]) {
    expect(c.onViewChange).not.toHaveBeenCalled();
    expect(c.internals.view().x).toEqual([4.98, 9.98]);
  }
  near(flat.internals.view().x, [7, 12]);
  // Back to a size, the window stays where it was held.
  gone.chart.update({ width: 100 });
  both.chart.update({ width: 100, height: 100 });
  await nextFrame();
  for (const c of [gone, both]) {
    expect(c.onViewChange).not.toHaveBeenCalled();
    expect(c.internals.view().x).toEqual([4.98, 9.98]);
  }
});

const m = (side: number) => ({ left: side, right: side, top: 0, bottom: 0 });
test.each([
  // From a plot 100 wide; half a pixel is |window width / (width - left - right)| / 2, and none when that is 0.
  { change: { height: 0 }, short: 0.02, moves: true },
  { change: { height: 0, margin: m(25) }, short: 0.04, moves: true },
  { change: { height: 0, margin: m(25) }, short: 0.06, moves: false },
  { change: { height: 0, width: 150, margin: m(25) }, short: 0.02, moves: true },
  { change: { height: 0, width: 150, margin: m(25) }, short: 0.03, moves: false },
  { change: { width: 0, margin: m(10) }, short: 0.1, moves: true },
  { change: { width: 0, margin: m(10) }, short: 0.2, moves: false },
  { change: { width: 0, height: 0, margin: m(10) }, short: 0.1, moves: true },
  { change: { width: 20, margin: m(10) }, short: 0.1, moves: false },
  { change: { width: 15, margin: m(10) }, short: 0.4, moves: true },
  { change: { width: 15, margin: m(10) }, short: 0.6, moves: false },
  { change: { margin: m(60) }, short: 0.1, moves: true },
  { change: { margin: m(60) }, short: 0.2, moves: false },
])(
  'follow() measures half a pixel on the room a layout would give now: $short short of the end, then $change before its frame',
  async ({ change, short, moves }) => {
    const c = following({ view: { x: [5 - short, 10 - short] } });
    c.to(12);
    c.chart.update(change);
    await nextFrame();
    if (moves) near(c.internals.view().x, [7, 12]);
    else expect(c.onViewChange).not.toHaveBeenCalled();
  },
);

test('follow() on a chart of no width waits until it has room, and then catches up', async () => {
  const hidden = following({ width: 0, view: { x: [5, 10] } });
  hidden.to(12);
  await nextFrame();
  expect(hidden.onViewChange).not.toHaveBeenCalled();
  hidden.chart.update({ width: 100 });
  await nextFrame();
  expect(hidden.moves()).toEqual([[7, 12]]);
});

test.each([{ width: 0 }, { height: 0 }, { width: 0, height: 0 }])(
  'follow() synced with new data while a chart that had a size has none (%o) moves to the new end, and stays there once the size returns',
  async size => {
    const c = following({ view: { x: [5, 10] } });
    c.chart.update(size);
    c.to(12);
    // As the easy charts' controller does after an update.
    c.internals.sync();
    await nextFrame();
    expect(c.moves()).toEqual([[7, 12]]);
    c.chart.update({ width: 100, height: 100 });
    await nextFrame();
    expect(c.internals.view().x).toEqual([7, 12]);
    expect(c.moves()).toEqual([[7, 12]]);
  },
);

test('follow() takes no step for the first data of an empty chart, only for the next, and none once destroyed', async () => {
  const empty = following({ view: { x: [5, 10] }, x: { domain: [0, 20], label: '' }, marks: [] });
  empty.to(10);
  await nextFrame();
  expect(empty.internals.view().x).toEqual([5, 10]);
  expect(empty.onViewChange).not.toHaveBeenCalled();
  empty.to(12);
  await nextFrame();
  expect(empty.moves()).toEqual([[7, 12]]);

  const gone = following({ view: { x: [5, 10] } });
  gone.to(12);
  gone.chart.destroy();
  await nextFrame();
  expect(gone.onViewChange).not.toHaveBeenCalled();
});

const missingKinds = [
  ['line', (x: number[]) => line({ key: 'm', x, y: x.map(() => 0.5), color: RED })],
  ['area', (x: number[]) => area({ key: 'm', x, y: x.map(() => 0.5), color: RED })],
  ['dots', (x: number[]) => dots({ key: 'm', x, y: x.map(() => 0.5), r: x.map(() => 2), color: RED })],
  [
    'candlestick',
    (x: number[]) => {
      const at = x.map(() => 0.5);
      return candlestick({ key: 'm', x, open: at, high: at, low: at, close: at, color: RED });
    },
  ],
] as const;

test.each(missingKinds)(
  'follow() takes an x of %s with only missing values as no data, as it takes an empty chart',
  async (_, mark) => {
    const c = following({
      view: { x: [5, 10] },
      x: { domain: [0, 20], label: '' },
      marks: [mark([Number.NaN, Infinity, -Infinity])],
    });
    const to = (end: number) =>
      c.chart.update({ marks: [mark(Array.from({ length: end + 1 }, (_, i) => i))] });
    to(12);
    await nextFrame();
    expect(c.internals.view().x).toEqual([5, 10]);
    expect(c.onViewChange).not.toHaveBeenCalled();
    c.internals.propose({ x: [7, 12] });
    c.onViewChange.mockClear();
    to(14);
    await nextFrame();
    const [moved] = c.moves() as [number, number][];
    expect(c.moves()).toHaveLength(1);
    near(moved!, [9, 14]);
  },
);

const widened = [
  [
    'candlestick',
    0.6,
    (x: number[], width: number) => {
      const at = x.map(() => 0.5);
      return candlestick({ key: 'm', x, open: at, high: at, low: at, close: at, width, color: RED });
    },
  ],
  [
    'candlestick',
    2,
    (x: number[], width: number) => {
      const at = x.map(() => 0.5);
      return candlestick({ key: 'm', x, open: at, high: at, low: at, close: at, width, color: RED });
    },
  ],
  [
    'box',
    0.6,
    (x: number[], width: number) => {
      const at = x.map(() => 0.5);
      return box({ key: 'm', x, min: at, q1: at, median: at, q3: at, max: at, width, color: RED });
    },
  ],
  [
    'box',
    2,
    (x: number[], width: number) => {
      const at = x.map(() => 0.5);
      return box({ key: 'm', x, min: at, q1: at, median: at, q3: at, max: at, width, color: RED });
    },
  ],
  [
    'dodged bar',
    0.8,
    (x: number[], width: number) => bar({ key: 'm', x, y: x.map(() => 0.5), dodge: 'd', width, color: RED }),
  ],
  [
    'dodged bar',
    2,
    (x: number[], width: number) => bar({ key: 'm', x, y: x.map(() => 0.5), dodge: 'd', width, color: RED }),
  ],
  [
    'stacked bar',
    2,
    (x: number[], width: number) => bar({ key: 'm', x, y: x.map(() => 0.5), stack: 's', width, color: RED }),
  ],
  [
    'heatmap',
    1,
    (x: number[]) =>
      heatmap({
        key: 'm',
        values: x.map(() => 0.5),
        columns: x.length,
        color: sequential({ stops: ['#ff0000', '#0000ff'] }),
      }),
  ],
] as const;

test.each(widened)(
  'follow() takes the x a %s of width %s stands at as the newest, not its edge',
  async (_, width, mark) => {
    const c = following({
      view: { x: [5, 10] },
      x: { domain: [-5, 20], label: '' },
      marks: [
        mark(
          Array.from({ length: 11 }, (_, i) => i),
          width,
        ),
      ],
    });
    c.chart.update({
      marks: [
        mark(
          Array.from({ length: 12 }, (_, i) => i),
          width,
        ),
      ],
    });
    await nextFrame();
    expect(c.moves()).toHaveLength(1);
    near(c.moves()[0] as [number, number], [6, 11]);
  },
);

test('follow() takes the x an upright error bar stands at, and no x from the ends of a level one', async () => {
  const xs = (end: number) => Array.from({ length: end + 1 }, (_, i) => i);
  const upright = (end: number) => {
    const x = xs(end);
    return errorBars({ key: 'm', x, y1: x.map(() => 0.2), y2: x.map(() => 0.8), color: RED });
  };
  const level = (end: number) => {
    const x = xs(end);
    return errorBars({
      key: 'e',
      y: x.map(() => 0.5),
      x1: x.map(v => v - 1),
      x2: x.map(v => v + 1),
      color: RED,
    });
  };
  const beside = (end: number) => [
    level(end),
    dots({ key: 'd', x: xs(end), y: xs(end).map(() => 0.5), r: xs(end).map(() => 3), color: RED }),
  ];
  for (const marks of [(end: number) => [upright(end)], beside]) {
    const c = following({ view: { x: [5, 10] }, x: { domain: [-5, 20], label: '' }, marks: marks(10) });
    c.chart.update({ marks: marks(12) });
    await nextFrame();
    expect(c.moves()).toHaveLength(1);
    near(c.moves()[0] as [number, number], [7, 12]);
  }
  const alone = following({ view: { x: [5, 10] }, x: { domain: [-5, 20], label: '' }, marks: [level(10)] });
  alone.chart.update({ marks: [level(12)] });
  await nextFrame();
  expect(alone.onViewChange).not.toHaveBeenCalled();
});

test('follow() reads the x of a custom mark that gives no places, which still compiles as a Mark', async () => {
  const custom = (end: number): Mark => {
    const x = Array.from({ length: end + 1 }, (_, i) => i);
    return {
      type: 'custom',
      key: 'c',
      color: RED,
      options: { end },
      points: x.length,
      channels: { x: [x], y: [x.map(() => 0.5)] },
      prepare: () => ({ paint() {} }),
    };
  };
  const c = following({ view: { x: [5, 10] }, marks: [custom(10)] });
  c.chart.update({ marks: [custom(12)] });
  await nextFrame();
  expect(c.moves()).toEqual([[7, 12]]);
});

test("an x brush spans the plot's height and reports the span dragged once, on release, cut to the plot", () => {
  const { el, onSelect, shade } = brushed({}, 'x');
  press(el, 'pointerdown', 30, 40);
  press(el, 'pointermove', 50, 60);
  press(el, 'pointermove', 70, 80);
  expect(shade()).toEqual([30, 10, 40, 100]);
  expect(onSelect).not.toHaveBeenCalled();
  release(el, 70, 80);
  expect(onSelect).toHaveBeenCalledTimes(1);
  const { x, y } = spanOf(onSelect);
  expect(Math.abs(x[0]! - 2) + Math.abs(x[1]! - 6)).toBeLessThan(0.1);
  expect(y).toEqual([0, 1]);
  expect(shade()).toEqual([30, 10, 40, 100]);

  drag(el, [70, 50], [30, 50]);
  expect(onSelect).toHaveBeenCalledTimes(3);
  expect(onSelect.mock.calls[1]).toEqual([null]);
  near(spanOf(onSelect).x, x);
  drag(el, [50, 50], [500, 50]);
  near(spanOf(onSelect).x, [4, 10]);
  expect(shade()).toEqual([50, 10, 60, 100]);
  drag(el, [50, 50], [-500, 50]);
  near(spanOf(onSelect).x, [0, 4]);
});

test('a release away from the last move ends the brush where it lets go', () => {
  const { el, onSelect, shade } = brushed({}, 'x');
  press(el, 'pointerdown', 30, 50);
  press(el, 'pointermove', 50, 50);
  release(el, 70, 50);
  near(spanOf(onSelect).x, [2, 6]);
  expect(shade()).toEqual([30, 10, 40, 100]);
});

test('a brush whose onSelect(null) destroys the chart on a press leaves no gesture to report', () => {
  const { el, chart, onSelect } = brushed({}, 'x');
  drag(el, [30, 50], [70, 50]);
  onSelect.mockReset().mockImplementation(range => range === null && chart.destroy());
  const to = at(el, 90, 50);
  press(el, 'pointerdown', 50, 50);
  for (const type of ['pointermove', 'pointerup'])
    document.dispatchEvent(new PointerEvent(type, { ...to, pointerType: 'mouse', pointerId: 1 }));
  expect(onSelect.mock.calls).toEqual([[null]]);
});

test('a y brush spans the width and an xy brush both ways, in ascending values', () => {
  const y = brushed({}, 'y');
  drag(y.el, [30, 30], [70, 90]);
  expect(y.shade()).toEqual([10, 30, 100, 60]);
  const got = spanOf(y.onSelect);
  expect(got.x).toEqual([0, 10]);
  near(got.y, [0.2, 0.8]);
  const xy = brushed({}, 'xy');
  drag(xy.el, [70, 90], [30, 30]);
  expect(xy.shade()).toEqual([30, 30, 40, 60]);
  near(spanOf(xy.onSelect).x, [2, 6]);
  near(spanOf(xy.onSelect).y, [0.2, 0.8]);
});

test('a press without a drag clears a shown brush with one null, and Escape abandons a drag without a call', async () => {
  const { el, onSelect, shade } = brushed();
  click(el, 50, 50);
  expect(onSelect).not.toHaveBeenCalled();
  drag(el, [30, 50], [70, 50]);
  onSelect.mockClear();
  click(el, 50, 50);
  expect(onSelect.mock.calls).toEqual([[null]]);
  expect(shade()).toBe(null);
  click(el, 50, 50);
  expect(onSelect).toHaveBeenCalledTimes(1);

  onSelect.mockClear();
  press(el, 'pointerdown', 30, 50);
  press(el, 'pointermove', 60, 50);
  expect(shade()).not.toBe(null);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(shade()).toBe(null);
  press(el, 'pointermove', 80, 50);
  release(el, 80, 50);
  expect(shade()).toBe(null);
  expect(onSelect).not.toHaveBeenCalled();
});

test('a drag across an x brush with no width along x is a press', () => {
  const { el, onSelect, shade } = brushed({}, 'x');
  drag(el, [50, 20], [50, 90]);
  expect(shade()).toBe(null);
  expect(onSelect).not.toHaveBeenCalled();
});

test.each([
  ['brush first', true],
  ['zoom first', false],
])('with zoom() (%s) a plain drag brushes and shift + drag pans', async (_, first) => {
  const onSelect = vi.fn();
  const features = [brush({ onSelect }), zoom()];
  const { el, internals } = windowed({
    width: 200,
    view: { x: [2, 4] },
    use: first ? features : features.reverse(),
  });
  drag(el, [150, 50], [50, 50]);
  await nextFrame();
  expect(internals.view().x).toEqual([2, 4]);
  expect(onSelect).toHaveBeenCalledTimes(1);
  onSelect.mockClear();
  drag(el, [150, 50], [50, 50], { shiftKey: true });
  await nextFrame();
  near(internals.view().x, [3, 5]);
  expect(onSelect.mock.calls).toEqual([[null]]);
  expect(shadeOf(el)()).toBe(null);
});

test("beside zoom({ drag: 'pan' }) a brush takes no drag", async () => {
  const onSelect = vi.fn();
  const { el, internals } = windowed({
    width: 200,
    view: { x: [2, 4] },
    use: [brush({ onSelect }), zoom({ drag: 'pan' })],
  });
  drag(el, [150, 50], [50, 50]);
  await nextFrame();
  near(internals.view().x, [3, 5]);
  expect(onSelect).not.toHaveBeenCalled();
  expect(shadeOf(el)()).toBe(null);
});

test("zoom({ drag: 'pan' }) alone pans with a plain drag", async () => {
  const { el, internals } = windowed({ width: 200, view: { x: [2, 4] }, use: [zoom({ drag: 'pan' })] });
  drag(el, [150, 50], [50, 50]);
  await nextFrame();
  near(internals.view().x, [3, 5]);
});

test('a shown brush is cleared with one null by an update, a resize or a zoom step', async () => {
  for (const change of [
    (c: { chart: { update(o: Partial<Options>): void } }) => c.chart.update({}),
    (c: { chart: { update(o: Partial<Options>): void } }) => c.chart.update({ height: 140 }),
    (c: { el: HTMLElement }) => void wheel(c.el, 50, 50, -100, { ctrlKey: true }),
    (c: { el: HTMLElement }) => void wheel(c.el, 50, 50, -100, { metaKey: true }),
  ]) {
    const made = brushed({ use: [zoom()] });
    drag(made.el, [30, 50], [70, 50]);
    made.onSelect.mockClear();
    change(made as never);
    await nextFrame();
    expect(made.onSelect.mock.calls).toEqual([[null]]);
    expect(made.shade()).toBe(null);
  }
});

test('a brush that zooms to its selection leaves no rectangle', () => {
  let chart!: { update(o: Partial<Options>): void };
  const onSelect = vi.fn(
    (r: { x: [number, number]; y: [number, number] } | null) => r && chart.update({ view: r }),
  );
  const made = windowed({
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    use: [brush({ onSelect })],
  });
  chart = made.chart;
  drag(made.el, [30, 50], [70, 50]);
  near(made.internals.view().x, (onSelect.mock.calls[0]![0] as { x: number[] }).x);
  expect(Math.abs(made.internals.view().x[0]! - 2)).toBeLessThan(0.1);
  expect(onSelect.mock.calls.at(-1)).toEqual([null]);
  expect(onSelect).toHaveBeenCalledTimes(2);
  expect(shadeOf(made.el)()).toBe(null);
});

test('brush({ zoom: true }) reports the range once, then shows it on x alone and leaves no rectangle', () => {
  const { el, onSelect, shade, internals } = brushed({ view: { y: [0.2, 0.8] } }, 'x', true);
  const shown: number[][] = [];
  onSelect.mockImplementation(() => shown.push(internals.view().x));
  drag(el, [30, 50], [70, 50]);
  expect(onSelect).toHaveBeenCalledTimes(1);
  const { x, y } = spanOf(onSelect);
  expect(Math.abs(x[0]! - 2) + Math.abs(x[1]! - 6)).toBeLessThan(0.1);
  expect(y).toEqual([0.2, 0.8]);
  expect(shown).toEqual([[0, 10]]);
  near(internals.view().x, x);
  expect(internals.view().y).toEqual([0.2, 0.8]);
  expect(shade()).toBe(null);
  click(el, 50, 50);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test('brush({ zoom: true }) on a reversed x axis reports ascending values and shows the window reversed', () => {
  const { el, onSelect, internals } = brushed({ x: { domain: [10, 0], label: '' } }, 'x', true);
  drag(el, [50, 50], [90, 50]);
  const { x } = spanOf(onSelect);
  expect(Math.abs(x[0]! - 2) + Math.abs(x[1]! - 6)).toBeLessThan(0.1);
  near(internals.view().x, [x[1]!, x[0]!]);
});

test('brush({ zoom: true }) on xy sets both windows, a press sets none, and zoom() still resets on a double click', async () => {
  const xy = brushed({ use: [zoom({ axes: 'xy' })] }, 'xy', true);
  click(xy.el, 50, 50);
  expect(xy.internals.view()).toEqual({ x: [0, 10], y: [0, 1] });
  drag(xy.el, [70, 90], [30, 30]);
  near(xy.internals.view().x, [2, 6]);
  near(xy.internals.view().y, [0.2, 0.8]);
  click(xy.el, 50, 50);
  near(xy.internals.view().x, [2, 6]);
  doubleClick(xy.el, 50, 50);
  await nextFrame();
  expect(xy.internals.view()).toEqual({ x: [0, 10], y: [0, 1] });
  expect(xy.onSelect).toHaveBeenCalledTimes(1);

  const quiet = windowed({ use: [brush({ zoom: true })] });
  drag(quiet.el, [30, 50], [70, 50]);
  near(quiet.internals.view().x, [3, 7]);

  const onViewChange = vi.fn();
  const gone = brushed({ onViewChange }, 'x', true);
  gone.onSelect.mockImplementation(() => gone.chart.destroy());
  press(gone.el, 'pointerdown', 30, 50);
  press(gone.el, 'pointermove', 70, 50);
  press(gone.el, 'pointerup', 70, 50);
  expect(gone.onSelect).toHaveBeenCalledTimes(1);
  expect(onViewChange).not.toHaveBeenCalled();

  const plain = brushed({}, 'xy');
  drag(plain.el, [70, 90], [30, 30]);
  expect(plain.internals.view()).toEqual({ x: [0, 10], y: [0, 1] });
});

test('brushing hides the tooltip; a touch drag does not brush; a polar frame ignores it', async () => {
  const onSelect = vi.fn();
  const { el } = windowed({
    width: 200,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'named' })],
    use: [tooltip({ mode: 'x', title: String, value: String }), brush({ onSelect })],
  });
  const showing = tipOf(el);
  press(el, 'pointermove', 100, 50);
  expect(showing()).toBe(true);
  press(el, 'pointerdown', 100, 50);
  press(el, 'pointermove', 110, 50);
  expect(showing()).toBe(false);
  release(el, 110, 50);
  await new Promise(r => setTimeout(r, 0));
  press(el, 'pointermove', 120, 50);
  expect(showing()).toBe(true);

  onSelect.mockClear();
  const finger = { pointerType: 'touch', pointerId: 2 };
  press(el, 'pointerdown', 50, 50, finger);
  press(el, 'pointermove', 90, 50, finger);
  press(el, 'pointerup', 90, 50, finger);
  expect(onSelect).not.toHaveBeenCalled();

  const polar = brushed({ frame: 'polar' });
  drag(polar.el, [30, 50], [70, 50]);
  expect(polar.onSelect).not.toHaveBeenCalled();
  expect(polar.shade()).toBe(null);
});
