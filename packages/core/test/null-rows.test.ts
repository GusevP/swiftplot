import { expect, expectTypeOf, test, vi } from 'vitest';

import { mount } from '../src/charts/index.js';
import { geometry, geometryOf } from '../src/geometry.js';
import { navigator } from '../src/features/navigator.js';
import { rowXs } from '../src/features/rowXs.js';
import {
  a11y,
  area,
  bands,
  bar,
  bin,
  box,
  candlestick,
  cumulate,
  dots,
  errorBars,
  heatmap,
  lastDot,
  line,
  linked,
  log,
  loupe,
  stack,
  ticks,
  time,
  tooltip,
} from '../src/index.js';
import type {
  Axis,
  Col,
  LineHit,
  Link,
  Mark,
  MarkColumns,
  NullableCol,
  Options,
  Smooth,
  SyncMember,
  TooltipOptions,
} from '../src/index.js';
import { BLUE, RED, drift, windowed } from './core-support.js';
import { host, hover, loupeTexts, stripOf, tipLines } from './helpers.js';
import { groupOf, said } from './keyboard.js';

const SIZE = 100;
/** A column of these values, its nulls standing for the gap, then as many missing rows as put its mark on WebGL. */
type Columns = {
  (...values: number[]): number[];
  (...values: (number | null)[]): (number | null)[];
};
const columnsOf =
  (gap: unknown, rows: number): Columns =>
  (...values) => {
    const c = Array.from<unknown, unknown>({ length: Math.max(rows, values.length) }, () => NaN);
    values.forEach((v, i) => (c[i] = v ?? gap));
    return c as number[];
  };

const X = [2, 4, 6, 8] as const;
const Y = [0.4, 0.6, 0.5, -0.7] as const;
const R = [6, 6, 6, 6] as const;
const [LOW, HIGH] = [[0.2, 0.3, 0.1, -0.8] as const, [0.6, 0.9, 0.7, -0.3] as const];
const [Q1, Q3] = [[0.3, 0.45, 0.3, -0.75] as const, [0.5, 0.7, 0.6, -0.5] as const];
/** These values with one of them missing. */
const cut = (values: readonly number[], at = 1) => values.map((v, i) => (i === at ? null : v));
const a = { color: RED, label: 'a' };
const b = { color: BLUE, label: 'b' };
const text = (_: number, v: number) => String(v);

const MARKS: [name: string, marks: (c: Columns) => Mark[], unseen?: true][] = [
  ['dots, y', c => [dots({ x: c(...X), y: c(...cut(Y)), r: c(...R), ...a })]],
  ['dots, x', c => [dots({ x: c(...cut(X)), y: c(...Y), r: c(...R), ...a })]],
  ['dots, the first of both', c => [dots({ x: c(...cut(X, 0)), y: c(...cut(Y, 0)), r: c(...R), ...a })]],
  ['dots, r', c => [dots({ x: c(...X), y: c(...Y), r: c(...cut(R)) as number[], ...a })], true],
  ['dots of a glyph, y', c => [dots({ x: c(...X), y: c(...cut(Y)), r: c(...R), shape: 'star', ...a })]],
  ['bars, y', c => [bar({ x1: c(...X), x2: c(3, 5, 7, 9), y: c(...cut(Y)), text, ...a })], true],
  [
    'bars, y1',
    c => [bar({ x1: c(...X), x2: c(3, 5, 7, 9), y1: c(...cut(LOW)), y2: c(...HIGH), text, ...a })],
  ],
  [
    'bars, y2',
    c => [bar({ x1: c(...X), x2: c(3, 5, 7, 9), y1: c(...LOW), y2: c(...cut(HIGH)), text, ...a })],
  ],
  ['bars, x1', c => [bar({ x1: c(...cut(X)), x2: c(3, 5, 7, 9), y: c(...Y), text, ...a })]],
  ['bars, x2', c => [bar({ x1: c(...X), x2: c(...cut([3, 5, 7, 9])), y: c(...Y), text, ...a })]],
  ['capped bars, x1', c => [bar({ x1: c(...cut(X)), x2: c(3, 5, 7, 9), y: c(...Y), maxWidth: 4, ...a })]],
  [
    'capped bars, x2',
    c => [bar({ x1: c(...X), x2: c(...cut([3, 5, 7, 9])), y: c(...Y), maxWidth: 4, ...a })],
  ],
  ['rounded bars, x1', c => [bar({ x1: c(...cut(X)), x2: c(3, 5, 7, 9), y: c(...Y), radius: 3, ...a })]],
  [
    'bars from the top, textAt',
    c => [
      bar({
        x1: c(...X),
        x2: c(3, 5, 7, 9),
        y1: c(...HIGH),
        y2: c(...LOW),
        textAt: c(...cut(LOW)),
        text,
        ...a,
      }),
    ],
    true,
  ],
  [
    'lying bars, x',
    c => [bar({ y1: c(-0.8, -0.3, 0.2, 0.6), y2: c(-0.5, 0, 0.5, 0.9), x: c(...cut(X)), text, ...a })],
    true,
  ],
  [
    'lying bars, y1',
    c => [bar({ y1: c(...cut([-0.8, -0.3, 0.2, 0.6])), y2: c(-0.5, 0.1, 0.5, 0.9), x: c(...X), text, ...a })],
  ],
  [
    'a stack, y',
    c => [
      bar({ x: c(...X), y: c(0.3, null, 0.2, -0.3), stack: 's', radius: 3, ...a }),
      bar({ x: c(...X), y: c(0.4, 0.5, null, -0.4), stack: 's', radius: 3, text, ...b }),
    ],
    true,
  ],
  [
    'a stack, x',
    c => [
      bar({ x: c(...cut(X)), y: c(0.3, 0.2, 0.2, -0.3), stack: 's', ...a }),
      bar({ x: c(...cut(X)), y: c(0.4, 0.5, 0.3, -0.4), stack: 's', text, ...b }),
    ],
  ],
  [
    'a dodge, y',
    c => [
      bar({ x: c(...X), y: c(...cut(Y)), dodge: 'd', text, ...a }),
      bar({ x: c(...X), y: c(...cut(Y, 2)), dodge: 'd', text, ...b }),
    ],
    true,
  ],
  [
    'a dodge nearer to 0 than its bars are to each other, x',
    c => [bar({ x: c(null, 1, 4, 8), y: c(...Y), dodge: 'd', text, ...a })],
  ],
  [
    'a capped dodge, x',
    c => [
      bar({ x: c(...cut(X, 0)), y: c(...Y), dodge: 'd', maxWidth: 3, text, ...a }),
      bar({ x: c(...cut(X, 0)), y: c(...Y), dodge: 'd', maxWidth: 3, text, ...b }),
    ],
  ],
  [
    'a lying dodge, y',
    c => [
      bar({ x: c(...X), y: c(-0.8, null, 0.8, 0.4), dodge: 'd', horizontal: true, width: 0.2, text, ...a }),
      bar({
        x: c(...cut(X)),
        y: c(-0.8, 0.4, 0.8, -0.4),
        dodge: 'd',
        horizontal: true,
        width: 0.2,
        text,
        ...b,
      }),
    ],
  ],
  ['error bars, y1', c => [errorBars({ x: c(...X), y1: c(...cut(LOW)), y2: c(...HIGH), ...a })]],
  ['error bars, y2', c => [errorBars({ x: c(...X), y1: c(...LOW), y2: c(...cut(HIGH)), ...a })]],
  ['error bars, x', c => [errorBars({ x: c(...cut(X)), y1: c(...LOW), y2: c(...HIGH), ...a })]],
  ['error bars, both ends', c => [errorBars({ x: c(...X), y1: c(...cut(LOW)), y2: c(...cut(HIGH)), ...a })]],
  [
    'error bars, point',
    c => [errorBars({ x: c(...X), y1: c(...LOW), y2: c(...HIGH), point: c(...cut(Y)), ...a })],
    true,
  ],
  ['level error bars, x1', c => [errorBars({ y: c(...Y), x1: c(...cut(X)), x2: c(3, 5, 7, 9), ...a })]],
  ['level error bars, y', c => [errorBars({ y: c(...cut(Y)), x1: c(...X), x2: c(3, 5, 7, 9), ...a })]],
  [
    'boxes, x',
    c => [
      box({
        x: c(...cut(X)),
        min: c(...LOW),
        q1: c(...Q1),
        median: c(...Y),
        q3: c(...Q3),
        max: c(...HIGH),
        ...a,
      }),
    ],
  ],
  [
    'candles, x',
    c => [
      candlestick({
        x: c(...cut(X)),
        open: c(...Q1),
        high: c(...HIGH),
        low: c(...LOW),
        close: c(...Q3),
        ...a,
      }),
    ],
  ],
];
/** Never on WebGL. */
const TICKS: typeof MARKS = [
  ['ticks, y', c => [ticks({ x: c(...X), y: c(...cut(Y)), size: 8, width: 3, ...a })]],
  ['ticks, x', c => [ticks({ x: c(...cut(X)), y: c(...Y), size: 8, width: 3, ...a })]],
  [
    'ticks, the first of both',
    c => [ticks({ x: c(...cut(X, 0)), y: c(...cut(Y, 0)), size: 8, width: 3, ...a })],
  ],
  ['a heatmap, values', c => [heatmap({ values: c(...cut(Y)), columns: 2, label: 'a' })]],
];

const ink = (canvas: HTMLCanvasElement) => {
  const { width, height } = canvas;
  const copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  copy.drawImage(canvas, 0, 0);
  return copy.getImageData(0, 0, width, height).data;
};

const tips = {
  nearest: { mode: 'nearest', text: (_, x, y) => `${x} ${y}` },
  x: { mode: 'x', title: x => x.toFixed(3), value: v => v.toFixed(3) },
} satisfies Record<string, TooltipOptions>;

const press = (el: HTMLElement, key: string) =>
  groupOf(el).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

/** All a chart shows and answers: its ink on each canvas, and the rest as values to compare. */
function read(marks: Mark[], options: Partial<Options>, webgl: boolean, mode: keyof typeof tips) {
  const tip = tips[mode];
  const { el, chart, internals } = windowed({
    width: SIZE,
    height: SIZE,
    ...options,
    marks,
    use: [geometry(), tooltip(tip), a11y(tip)],
  });
  const layers = [...el.querySelectorAll('canvas')].slice(0, webgl ? 2 : 1);
  expect(layers).toHaveLength(webgl ? 2 : 1);
  const inks = layers.map(ink);
  const plain = ({ mark, ...hit }: { mark: Mark }) => ({ of: mark.label, ...hit });
  const hits: unknown[] = [];
  const shown: unknown[] = [];
  for (let x = 2; x < SIZE; x += 6)
    for (let y = 2; y < SIZE; y += 6) {
      const hit = internals.hit(x, y, 20);
      hits.push(hit && plain(hit));
      if (y % 24 !== 2) continue;
      hover(el, x, y);
      shown.push(tipLines(el));
    }
  const heard = ['Home', 'ArrowRight', 'ArrowRight', 'End', 'ArrowLeft', 'ArrowDown'].map(key => {
    press(el, key);
    return said(el);
  });
  const corner = el.getBoundingClientRect();
  return {
    inks,
    rest: {
      domain: internals.domain(),
      hits,
      shown,
      heard,
      rows: internals.marks().map(k => [0, 1, 2, 3].map(i => internals.row(k, i))),
      items: geometryOf(chart)!
        .items()
        .map(item => ({ ...item, key: undefined })),
      written: [...el.querySelectorAll('div')]
        .filter(d => !d.children.length && d.textContent && !d.closest('[role=group]'))
        .map(d => [d.textContent, d.getBoundingClientRect()] as const)
        .map(([words, box]) => [words, box.x - corner.x, box.y - corner.y]),
    },
  };
}

const fixed: Partial<Options> = {
  x: { domain: [-1, 10], label: '' },
  y: { domain: [-1, 1], label: '' },
};
const VIEWS: [string, Partial<Options>][] = [
  ['fixed axes', fixed],
  ['axes from the data', { x: { domain: 'data', label: '' }, y: { domain: 'nice', label: '' } }],
  [
    'y fitted to a window round 0',
    {
      x: { domain: [-1, 10], label: '' },
      y: { domain: 'data', label: '', fit: 'window' } as Axis,
      view: { x: [-1, 4.9] },
    },
  ],
];

for (const webgl of [false, true])
  test.each(webgl ? MARKS : [...MARKS, ...TICKS])(
    `null reads as NaN ${webgl ? 'on WebGL' : 'on the canvas'}: %s`,
    (_, make, unseen) => {
      const rows = webgl ? 20_000 : 0;
      // The axes and the text come from no renderer, so WebGL is read on one view alone.
      for (const [view, options] of webgl ? VIEWS.slice(0, 1) : VIEWS)
        for (const mode of webgl ? (['nearest'] as const) : (['nearest', 'x'] as const)) {
          const of = (gap: unknown) => read(make(columnsOf(gap, rows)), options, webgl, mode);
          const [missing, none] = [of(null), of(NaN)];
          expect(missing.rest, `${view} ${mode}`).toEqual(none.rest);
          missing.inks.forEach((d, i) => expect(drift(d, none.inks[i]!), `${view} ${i}`).toBe(0));
          expect(missing.inks.some(d => d.some(v => v > 0))).toBe(true);
          if (options === fixed && !unseen)
            expect(drift(missing.inks.at(-1)!, of(0).inks.at(-1)!), view).toBeGreaterThan(100);
        }
    },
  );

const reach: Partial<Options> = { x: { domain: [-1, 10], label: '' }, y: { domain: [-8, 8], label: '' } };
const across: Partial<Options> = { x: reach.y!, y: reach.x! };
const total = (_: number, v: number) => `sum ${v}`;
/** The place and the value of a first row in each of two bars of a stack, and the total written over the two. */
const PILES: [places: (number | null)[], values: number[], sum?: number][] = [
  [[null, 2], [3, 4], 4],
  [[2, null], [4, 3], 4],
  [[null, 2], [-3, -4], -4],
  [[null, 2], [-3, 4], 4],
  [
    [null, null],
    [3, 4],
  ],
];

for (const webgl of [false, true])
  test.each([null, NaN, Infinity])(
    `a row whose place is %s gives nothing to its stack ${webgl ? 'on WebGL' : 'on the canvas'}`,
    gap => {
      const [missing, none] = [gap, NaN].map(g => columnsOf(g, webgl ? 20_000 : 0)) as [Columns, Columns];
      for (const lying of [false, true])
        for (const dodge of webgl ? [undefined] : [undefined, 'd'])
          for (const [places, values, sum] of webgl ? PILES.slice(0, 2) : PILES) {
            const name = `${lying} ${dodge} ${places.join()} ${values.join()}`;
            const shown = (lay: (i: number) => [at: (number | null)[], value: (number | null)[]]) => {
              const marks = [a, b].map((own, i) => {
                const [at, value] = lay(i);
                const columns = lying ? { x: value, y: at, horizontal: true } : { x: at, y: value };
                return bar({ ...columns, stack: 's', dodge, radius: 3, ...(!i && { text: total }), ...own });
              });
              return read(marks, lying ? across : reach, webgl, 'nearest');
            };
            const got = shown(i => [missing(places[i]!, 6), none(values[i]!, 1)]);
            const want = shown(i => [
              none(places[i] ?? 2, 6),
              none(places[i] === null ? null : values[i]!, 1),
            ]);
            // A flat bar in the wanted path changes the antialiasing of a rounded corner by a few levels.
            got.inks.forEach((d, i) => expect(drift(d, want.inks[i]!), name).toBeLessThan(8));
            for (const key of ['hits', 'shown', 'written'] as const)
              expect(got.rest[key], `${name} ${key}`).toEqual(want.rest[key]);
            const sums = got.rest.written.map(([words]) => String(words)).filter(w => w.startsWith('sum'));
            expect(sums.sort(), name).toEqual(sum === undefined ? ['sum 2'] : [`sum ${sum}`, 'sum 2'].sort());
          }
    },
  );

test('a bar on a row whose place is missing in another of its stack starts at 0, and the axis ends at the bars drawn', () => {
  for (const gap of [null, NaN])
    for (const lying of [false, true]) {
      const [low, high] = [
        [gap, 2],
        [1, 2],
      ];
      const value: Axis = { domain: 'data', label: '' };
      const place: Axis = { domain: [0, 3], label: '' };
      const { chart, internals } = windowed({
        x: lying ? value : place,
        y: lying ? place : value,
        marks: [
          [low, [3, 1]],
          [high, [4, 1]],
        ].map(([at, v], i) =>
          bar({
            ...(lying ? { x: v!, y: at!, horizontal: true } : { x: at!, y: v! }),
            stack: 's',
            ...[a, b][i]!,
          }),
        ),
        use: [geometry()],
      });
      expect(internals.domain()[lying ? 'x' : 'y']).toEqual([0, 4]);
      const items = geometryOf(chart)!.items();
      expect(items.map(k => [k.seriesId, k.row, k.value])).toEqual([
        ['a', 1, 1],
        ['b', 0, 4],
        ['b', 1, 1],
      ]);
      const { box } = items[1]!;
      expect(lying ? [box.x1, box.x2] : [box.y1, box.y2]).toEqual([0, SIZE]);
    }
});

test("the loupe's caption writes a date alone beside a place of null, as beside one of NaN, where the epoch has a time", () => {
  const day = (i: number) => new Date(2026, 0, 1 + i).getTime();
  const zones = [{ utc: false }, { timeZone: 'America/New_York' }];
  expect(new Date(0).getHours()).not.toBe(0);
  type Places = (number | null)[];
  const caption = (axis: object, rows: number, at: number, gap: number | null, make: (x: Places) => Mark) => {
    const x: Places = Array.from({ length: rows }, (_, i) => day(i));
    x[at] = gap;
    const { el, internals } = windowed({
      x: time({ label: '', ...axis }),
      marks: [make(x)],
      use: [loupe({ mode: 'nearest', parts: ['caption'] })],
    });
    hover(el, internals.xPx(day(1)), internals.yPx(0.5));
    return loupeTexts(el)[0];
  };
  const ones = (x: Places, v: number) => new Float64Array(x.length).fill(v);
  const makers = [
    (x: Places) => dots({ x, y: ones(x, 0.5), r: ones(x, 4), color: RED }),
    (x: Places) => bar({ x, y: ones(x, 0.8), dodge: 'd', width: 864e5, color: RED }),
  ];
  for (const axis of zones)
    for (const make of makers)
      // Past its 512th row a column is read in pairs three rows apart here: 512 with 513.
      for (const [rows, at] of [
        [3, 2],
        [1025, 512],
        [1025, 513],
      ] as const)
        for (const gap of [NaN, null])
          expect(caption(axis, rows, at, gap, make), `${rows} ${at} ${gap}`).toMatch(/^Jan \d, 2026$/);
});

test('error bars, a box and a candle with a null draw on WebGL what they draw on the canvas', () => {
  type Maker = [string, (c: Columns) => Mark];
  const makers: Maker[] = [
    ['error bars', c => errorBars({ x: c(...X), y1: c(...cut(LOW)), y2: c(...HIGH), color: RED })],
    [
      'a box',
      c =>
        box({
          x: c(2, 6),
          min: c(null, -0.8),
          q1: c(0.2, -0.4),
          median: c(0.4, 0),
          q3: c(0.6, 0.4),
          max: c(0.8, 0.8),
          color: RED,
        }),
    ],
    [
      'a candle',
      c =>
        candlestick({
          x: c(2, 6),
          open: c(0.4, -0.4),
          high: c(null, 0.8),
          low: c(0.2, -0.8),
          close: c(0.6, 0.4),
          color: RED,
        }),
    ],
    ...[0.6, -0.6].map((close): Maker => [
      `a candle, open, its close at ${close}`,
      c =>
        candlestick({
          x: c(2, 6),
          open: c(null, -0.4),
          high: c(0.8, 0.8),
          low: c(-0.8, -0.8),
          close: c(close, 0.4),
          color: RED,
        }),
    ]),
  ];
  for (const [name, make] of makers) {
    const { el } = windowed({ ...fixed, marks: [make(columnsOf(null, 10_000))] });
    const layer = el.querySelectorAll('canvas')[1]!;
    const d = ink(layer);
    const inked = (from: number, to: number) => {
      const at = (x: number) => Math.round(((x + 1) / 11) * layer.width);
      for (let y = 0; y < layer.height; y++)
        for (let x = at(from); x < at(to); x++) if (d[(y * layer.width + x) * 4 + 3]! > 0) return true;
      return false;
    };
    const [gone, there] = name === 'error bars' ? [4, 2] : [2, 6];
    expect([inked(gone - 0.9, gone + 0.9), inked(there - 0.9, there + 0.9)], name).toEqual([false, true]);
  }
});

test('a null written over a column shows as a gap in the next view, and a number over a null as itself', () => {
  const y: (number | null)[] = [0.4, null, 0.5];
  const { el, chart } = windowed({
    ...fixed,
    marks: [dots({ x: [2, 4, 6], y, r: [6, 6, 6], color: RED })],
  });
  const inks = (values: number[]) =>
    ink(
      windowed({
        ...fixed,
        view: { x: [-1, 9] },
        marks: [dots({ x: [2, 4, 6], y: values, r: [6, 6, 6], color: RED })],
      }).el.querySelector('canvas')!,
    );
  [y[0], y[1]] = [null, 0.6];
  chart.update({ view: { x: [-1, 9] } });
  expect(drift(ink(el.querySelector('canvas')!), inks([NaN, 0.6, 0.5]))).toBe(0);
});

test('a dot with a null takes no room beside the plot', () => {
  const margins = (x: number | null, y: number | null) =>
    windowed({
      margin: {},
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [dots({ x: [x, 5], y: [y, 0.5], r: [30, 3], color: RED })],
    }).internals.margin();
  for (const [x, y] of [
    [null, 0.5],
    [5, null],
    [null, 0],
    [0, null],
  ] as const) {
    expect(margins(x, y)).toEqual(margins(x ?? NaN, y ?? NaN));
    expect(margins(x, y)).not.toEqual(margins(x ?? 0, y ?? 0));
  }
});

test('the navigator leaves out a dot with a null among more dots than pixels', () => {
  const strip = (gap: number | null, at: 'x' | 'y') => {
    const n = 2000;
    const c = {
      x: Array.from({ length: n }, (_, i) => (i ? 5 + i / n : 2) as number | null),
      y: Array.from({ length: n }, (_, i) => (i ? 0.5 : -0.9) as number | null),
    };
    c[at][0] = gap;
    const { el } = windowed({
      ...fixed,
      width: 200,
      height: 200,
      marks: [dots({ ...c, r: Array.from({ length: n }, () => 3), color: RED })],
      use: [navigator()],
    });
    return ink(stripOf(el)!);
  };
  for (const at of ['x', 'y'] as const) {
    expect(drift(strip(null, at), strip(NaN, at)), at).toBe(0);
    expect(drift(strip(null, at), strip(0, at)), at).toBeGreaterThan(100);
  }
});

test('the navigator leaves out a candle with a null among more candles than pixels', () => {
  const n = 2000;
  const strip = (gap: number | null, key: 'x' | 'open' | 'high' | 'low' | 'close') => {
    const of = (first: number, rest: (i: number) => number): (number | null)[] =>
      Array.from({ length: n }, (_, i) => (i ? rest(i) : first));
    const c = {
      x: of(2, i => 5 + i / n),
      open: of(-0.6, () => 0.4),
      high: of(-0.4, () => 0.6),
      low: of(-0.9, () => 0.2),
      close: of(-0.5, () => 0.5),
    };
    c[key][0] = gap;
    const { el } = windowed({
      ...fixed,
      width: 200,
      height: 200,
      marks: [candlestick({ ...c, color: RED })],
      use: [navigator()],
    });
    return ink(stripOf(el)!);
  };
  for (const key of ['x', 'open', 'high', 'low', 'close'] as const) {
    expect(drift(strip(null, key), strip(NaN, key)), key).toBe(0);
    expect(drift(strip(null, key), strip(0, key)), key).toBeGreaterThan(100);
  }
});

test('a null place of a box or a candle leaves the axis to the others', () => {
  const makers = [
    (x: (number | null)[]) => {
      const v = x.map(() => 0.5);
      return box({ x, min: v, q1: v, median: v, q3: v, max: v, width: 1, color: RED });
    },
    (x: (number | null)[]) => {
      const v = x.map(() => 0.5);
      return candlestick({ x, open: v, high: v, low: v, close: v, width: 1, color: RED });
    },
  ];
  for (const make of makers)
    for (const [x, domain] of [
      [
        [10, null, 12],
        [9.5, 12.5],
      ],
      [
        [null, -12, -10],
        [-12.5, -9.5],
      ],
      [
        [-Infinity, 10, null, Infinity],
        [9.5, 10.5],
      ],
      [
        [null, null],
        [0, 1],
      ],
    ] as [x: (number | null)[], domain: number[]][])
      expect(
        windowed({ x: { domain: 'data', label: '' }, marks: [make(x)] }).internals.domain().x,
        String(x),
      ).toEqual(domain);
});

test('a chart linked by its rows finds the row of a key beside rows whose place is null', () => {
  for (const [x, by] of [
    [{ domain: [-1, 10], label: '' }, undefined],
    [log({ label: '', domain: [0.1, 1000] }), k => k],
  ] as [Axis, Link['by']][])
    for (const mode of ['x', 'nearest'] as const) {
      let member: SyncMember | undefined;
      const link: Link = { join: m => ((member = m), () => {}), send() {}, show() {}, by };
      const { internals } = windowed({
        x,
        marks: [dots({ x: [null, null, 0, 1], y: [0.4, 0.4, 0.5, 0.6], r: [4, 4, 4, 4], ...a })],
        use: [linked(link, { mode })],
      });
      // On the log x a place of 0 is the value 1.
      member!({ key: by ? 1 : 0 });
      expect(internals.linked!.at(), `${mode} ${!!by}`).toMatchObject(
        mode === 'x' ? { x: 0 } : { row: 2, hit: { x: 0, y: 0.5 } },
      );
    }
});

const PLACED: [string, (x: (number | null)[]) => Mark, modes?: ['x']][] = [
  ['dots', x => dots({ x, y: [0.4, 0.4, 0.5, 0.6], r: [4, 4, 4, 4], ...a })],
  ['ticks', x => ticks({ x, y: [0.4, 0.4, 0.5, 0.6], size: 8, ...a })],
  ['bars', x => bar({ x, y: [0.4, 0.4, 0.5, 0.6], dodge: 'd', width: 0.5, ...a })],
  ['error bars', x => errorBars({ x, y1: [0, 0, 0, 0], y2: [0.4, 0.4, 0.5, 0.6], ...a }), ['x']],
  ['boxes', x => box({ x, min: LOW, q1: Q1, median: Y, q3: Q3, max: HIGH, width: 0.5, ...a })],
  ['candles', x => candlestick({ x, open: Q1, high: HIGH, low: LOW, close: Q3, width: 0.5, ...a })],
];

test.each(PLACED)(
  'a chart linked by its rows keys no row of %s whose place is missing, and shows one that has a place',
  (_, make, modes) => {
    for (const gap of [null, undefined, NaN, Infinity, -Infinity] as (number | null)[])
      for (const mode of modes ?? (['x', 'nearest'] as const))
        for (const grouped of [false, true]) {
          let member: SyncMember | undefined;
          const by = vi.fn((k: number) => (grouped ? 0 : k));
          const link: Link = { join: m => ((member = m), () => {}), send() {}, show() {}, by };
          const { internals } = windowed({
            x: { domain: [-1, 10], label: '' },
            y: { domain: [-1, 1], label: '' },
            marks: [make([gap, 6, gap, 2])],
            use: [linked(link, { mode })],
          });
          const shown = (x?: number) => {
            member!({ key: grouped ? 0 : 2, x });
            const at = internals.linked!.at();
            return at && typeof at === 'object' && ('hit' in at ? at.hit!.x : at.x);
          };
          const name = `${gap} ${mode} ${grouped}`;
          expect(shown(2), name).toBe(2);
          expect(shown(), name).toBe(grouped ? 6 : 2);
          if (grouped) expect(shown(5.5), name).toBe(6);
          for (const [k] of by.mock.calls) expect(k, name).toSatisfy(Number.isFinite);
        }
  },
);

test('a chart linked by its rows shows nothing of a mark with no place at all', () => {
  for (const mode of ['x', 'nearest'] as const) {
    let member: SyncMember | undefined;
    const link: Link = { join: m => ((member = m), () => {}), send() {}, show() {}, by: () => 0 };
    const { internals } = windowed({
      ...fixed,
      marks: [dots({ x: [NaN, null], y: [0.4, 0.5], r: [4, 4], ...a })],
      use: [linked(link, { mode })],
    });
    member!({ key: 0, x: 2 });
    expect(internals.linked!.at(), mode).toBeNull();
  }
});

test('a lying bar with a null edge is in no category', () => {
  const [y1, y2] = [
    [null, 0.6, 1.6],
    [0.4, null, 2.4],
  ];
  expect([...(rowXs(bar({ y1, y2, x: [1, 2, 3], color: RED }), true) as Float64Array)]).toEqual([
    NaN,
    NaN,
    2,
  ]);
});

test("mount() titles a bar's time the same beside a row of null as beside one of NaN", () => {
  const [DAY, noon] = [864e5, Date.UTC(2026, 0, 1, 12)];
  const lines = (gap: number | null) => {
    const el = host();
    const ends = (by: number) => [noon + by, noon + DAY + by, gap];
    mount(el, {
      width: 200,
      height: 100,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      x: time({ label: '', domain: [noon - DAY, noon + 2 * DAY] }),
      y: { domain: [0, 1], label: '' },
      animate: false,
      marks: [bar({ x1: ends(-DAY / 4), x2: ends(DAY / 4), y: [0.5, 0.8, 0.6], ...a })],
    });
    hover(el, 66, 80);
    return tipLines(el);
  };
  expect(lines(NaN).length).toBeGreaterThan(0);
  expect(lines(null)).toEqual(lines(NaN));
});

test('each column a null is missing in takes null and undefined by its type; the x of a line and an area and the radii take numbers', () => {
  const color = RED;
  const x: readonly number[] = [2, 4];
  const holed: readonly (number | null | undefined)[] = [1, undefined];
  const columns: NullableCol[] = [
    new Float32Array([1, 2]),
    new Float64Array([1, 2]),
    [1, 2],
    [1, null] satisfies (number | null)[],
    holed,
  ];
  for (const c of columns)
    for (const mark of [
      line({ x, y: c, color }),
      area({ x, y: c, color }),
      area({ x, y: c, stack: 's', color }),
      area({ x, y1: c, y2: c, color }),
      dots({ x: c, y: c, r: x, color }),
      ticks({ x: c, y: c, size: 4, color }),
      bar({ x1: c, x2: c, y: c, textAt: c, color }),
      bar({ x: c, y1: c, y2: c, color }),
      bar({ x: c, y: c, stack: 's', color }),
      bar({ x: c, y: c, dodge: 'd', color }),
      errorBars({ x: c, y1: c, y2: c, point: c, color }),
      errorBars({ y: c, x1: c, x2: c, color }),
      box({ x: c, min: c, q1: c, median: c, q3: c, max: c, color }),
      candlestick({ x: c, open: c, high: c, low: c, close: c, color }),
    ])
      expect(mark.points, mark.type).toBe(2);
  expect(lastDot({ x, y: holed, color }).channels.y[0]).toEqual([1]);
  // @ts-expect-error a line's x has no gaps
  line({ x: holed, y: x, color });
  // @ts-expect-error an area's x has no gaps
  area({ x: holed, y: x, color });
  // @ts-expect-error a radius is a number
  dots({ x, y: x, r: holed, color });
});

test('the helpers and a log axis take a column with null and undefined, and read both as NaN', () => {
  const holed: NullableCol = [1, null, 100, undefined];
  const gaps = Array.from(holed, v => v ?? NaN);
  const y = log({ label: '' });
  const list: (number | null)[] = [1, null, 100];
  expectTypeOf(y.col(list)).toEqualTypeOf<number[]>();
  expect(y.col(list)).toEqual([0, NaN, 2]);
  expect(y.col(holed)).toEqual([0, NaN, 2, NaN]);
  expect(y.col({ length: 2, 0: 10, 1: null })).toEqual(new Float64Array([1, NaN]));
  expect(line({ x: [1, 2, 3], y: y.col(list), color: RED }).points).toBe(3);
  expect(bin(holed)).toEqual(bin(gaps));
  expect(bin(holed, [0, 10, 100]).y2).toEqual(new Float64Array([1, 1]));
  expect(stack([holed, [1, 1, null, 1]])).toEqual(stack([gaps, [1, 1, NaN, 1]]));
  expect(cumulate(holed)).toEqual(new Float64Array([1, 1, 101, 101]));
  expect(bands(holed)).toEqual(bands(gaps));
  expect(bands(holed)[0][1]).toBeNaN();
});

test('the columns a mark hands out are typed with the null they can hold', () => {
  const y = [0.4, null, 0.5];
  let seen: unknown[] = [];
  const hit: LineHit = (_view, _c, _cx, _trace, _step, _width, _x, own, _keep, src) => {
    expectTypeOf(own).toEqualTypeOf<NullableCol>();
    expectTypeOf(src.y).toEqualTypeOf<NullableCol>();
    seen = [own[1], src.y[1]];
    return {};
  };
  const drawn = line({ x: [2, 4, 6], y, hit, color: RED });
  windowed({ ...fixed, marks: [drawn] });
  expect(seen).toEqual([null, null]);
  windowed({ ...fixed, marks: [line({ x: [2, 4, 6], y, hit, join: true, color: RED })] });
  expect(seen).toEqual([0.5, null]);
  expectTypeOf(drawn.channels).toEqualTypeOf<{ x: NullableCol[]; y: NullableCol[] }>();
  expect(drawn.channels.y[0]![1]).toBeNull();
  const dot = dots({ x: y, y, r: [1, 1, 1], color: RED });
  expectTypeOf(dot.places!).toEqualTypeOf<NullableCol[]>();
  expectTypeOf(dot.inputs!.columns.value).toEqualTypeOf<NullableCol>();
  expect([dot.places![0]![1], dot.inputs!.columns.value[1]]).toEqual([null, null]);
  expectTypeOf<Parameters<Smooth['sample']>[1]>().toEqualTypeOf<NullableCol>();
  // Always worked out, never the app's own.
  expectTypeOf<ReturnType<NonNullable<Mark['drawnX']>>>().toEqualTypeOf<Col[]>();
  expectTypeOf<NonNullable<Mark['rows']>['x']>().toEqualTypeOf<Col>();
});

test('a mark of the app that gives and reads columns of numbers alone still fits the type', () => {
  const x: Col = [2, 4];
  const columns: { value: Col; x: Col } = { value: x, x };
  const own: Mark = {
    type: 'own',
    color: RED,
    options: {},
    points: 2,
    channels: { x: [x], y: [x] },
    places: [x],
    inputs: { kind: 'dot', valueAxis: 'y', columns },
    marker: columns,
    boxes: (_view, { value }: { value: Col }) => [new Float64Array(value.length * 4)],
    prepare: () => ({ paint() {} }),
  };
  expectTypeOf(columns).toExtend<MarkColumns>();
  expect(windowed({ ...fixed, marks: [own] }).internals.marks()).toHaveLength(1);
});

test.each<[string, (y: (number | null)[]) => Mark]>([
  ['a line', y => line({ x: [2, 4, 6], y, ...a })],
  ['an area', y => area({ x: [2, 4, 6], y, ...a })],
  ['a band, its far edge', y => area({ x: [2, 4, 6], y1: [0, 0, 0], y2: y, ...a })],
  ['a band, its near edge', y => area({ x: [2, 4, 6], y1: y, y2: [0, 0, 0], ...a })],
])('%s read at its rows has no line in the tooltip where its value is missing', (_, make) => {
  const lines = (y: (number | null)[], at: number) => {
    const { el } = windowed({
      ...fixed,
      marks: [{ ...make(y), atRows: true }, line({ x: [2, 4, 6], y: [0.1, 0.2, 0.3], ...b })],
      use: [tooltip({ ...tips.x, snap: () => at })],
    });
    hover(el, 50, 50);
    return tipLines(el);
  };
  for (const gap of [null, NaN, Infinity]) {
    expect(lines([0.4, gap, 0.5], 4), String(gap)).toEqual(['4.000', 'b: 0.200']);
    expect(lines([0.4, gap, 0.5], 2)[1], String(gap)).toMatch(/^a: -?0\.400$/);
  }
  expect(lines([0.4, 0, 0.5], 4)[1]).toMatch(/^a: -?0\.000$/);
});

test('a missing value of a stacked area counts as zero, so read at its rows its line is 0', () => {
  for (const gap of [null, NaN]) {
    const { el } = windowed({
      ...fixed,
      marks: [{ ...area({ x: [2, 4, 6], y: [0.4, gap, 0.5], stack: 's', ...a }), atRows: true }],
      use: [tooltip({ ...tips.x, snap: () => 4 })],
    });
    hover(el, 50, 50);
    expect(tipLines(el)).toEqual(['4.000', 'a: 0.000']);
  }
});

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 1);
const minutes = (gap: unknown, gaps: number, by = 0) =>
  Array.from({ length: 20_000 }, (_, i) => (i < gaps ? gap : T0 + i * MINUTE + by)) as number[];
const every = (v: number) => new Float64Array(20_000).fill(v);
const TIMED: [string, (at: (by?: number) => number[]) => Mark, upright?: false][] = [
  ['bars', at => bar({ x1: at(-15_000), x2: at(15_000), y: every(0.5), color: RED })],
  [
    'lying bars',
    at => bar({ y1: at(-15_000), y2: at(15_000), x: every(0.5), horizontal: true, color: RED }),
    false,
  ],
  ['error bars', at => errorBars({ x: at(), y1: every(-0.5), y2: every(0.5), cap: 1, color: RED })],
  [
    'level error bars',
    at => errorBars({ y: at(), x1: every(-0.5), x2: every(0.5), cap: 1, color: RED }),
    false,
  ],
  [
    'boxes',
    at =>
      box({
        x: at(),
        min: every(-0.8),
        q1: every(-0.5),
        median: every(0),
        q3: every(0.5),
        max: every(0.8),
        width: 30_000,
        color: RED,
      }),
  ],
  [
    'candles',
    at =>
      candlestick({
        x: at(),
        open: every(-0.5),
        high: every(0.8),
        low: every(-0.8),
        close: every(0.5),
        width: 30_000,
        color: RED,
      }),
  ],
];

test.each(TIMED)('on WebGL %s stand at their minutes after rows with no place', (_, make, upright) => {
  const time: Axis = { domain: [T0 + 99.5 * MINUTE, T0 + 109.5 * MINUTE], label: '' };
  const value: Axis = { domain: [-1, 1], label: '' };
  const drawn = (gap: unknown, gaps: number) => {
    const { el } = windowed({
      width: 200,
      height: 200,
      ...(upright === false ? { x: value, y: time } : { x: time, y: value }),
      marks: [make(by => minutes(gap, gaps, by))],
    });
    const layers = el.querySelectorAll('canvas');
    expect(layers).toHaveLength(2);
    return ink(layers[1]!);
  };
  const whole = drawn(NaN, 0);
  expect(whole.some(v => v > 0)).toBe(true);
  for (const gap of [null, NaN, Infinity])
    for (const gaps of [1, 50]) expect(drift(drawn(gap, gaps), whole), `${gap} ${gaps}`).toBeLessThan(8);
  expect(drawn(null, 20_000).some(v => v > 0)).toBe(false);
});

test('error bars stand nowhere on a row whose place is null', () => {
  const bars = errorBars({ x: [3, null], y1: [1, 1], y2: [2, 2], color: RED });
  expect([bars.stand!(0), bars.stand!(1)]).toEqual([3, NaN]);
});

test('undefined in a column draws as NaN does', () => {
  for (const [name, make] of [...MARKS, ...TICKS]) {
    const of = (gap: unknown) => read(make(columnsOf(gap, 0)), fixed, false, 'nearest');
    const [missing, none] = [of(undefined), of(NaN)];
    expect(missing.rest, name).toEqual(none.rest);
    expect(drift(missing.inks[0]!, none.inks[0]!), name).toBe(0);
  }
});
