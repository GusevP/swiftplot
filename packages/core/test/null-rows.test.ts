import { expect, test } from 'vitest';

import { mount } from '../src/charts/index.js';
import { geometry, geometryOf } from '../src/geometry.js';
import { navigator } from '../src/features/navigator.js';
import { a11y, bar, box, candlestick, dots, errorBars, time, tooltip } from '../src/index.js';
import type { Axis, Mark, Options, TooltipOptions } from '../src/index.js';
import { BLUE, RED, drift, windowed } from './core-support.js';
import { host, hover, stripOf, tipLines } from './helpers.js';
import { groupOf, said } from './keyboard.js';

const SIZE = 100;
/** A column of these values, its nulls standing for the gap, then as many missing rows as put its mark on WebGL. */
type Columns = (...values: (number | null)[]) => number[];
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
/** These values with one of them missing. */
const cut = (values: readonly number[], at = 1) => values.map((v, i) => (i === at ? null : v));
const a = { color: RED, label: 'a' };
const b = { color: BLUE, label: 'b' };
const text = (_: number, v: number) => String(v);

const MARKS: [name: string, marks: (c: Columns) => Mark[], unseen?: true][] = [
  ['dots, y', c => [dots({ x: c(...X), y: c(...cut(Y)), r: c(...R), ...a })]],
  ['dots, x', c => [dots({ x: c(...cut(X)), y: c(...Y), r: c(...R), ...a })]],
  ['dots, the first of both', c => [dots({ x: c(...cut(X, 0)), y: c(...cut(Y, 0)), r: c(...R), ...a })]],
  ['dots, r', c => [dots({ x: c(...X), y: c(...Y), r: c(...cut(R)), ...a })], true],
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
  test.each(MARKS)(`null reads as NaN ${webgl ? 'on WebGL' : 'on the canvas'}: %s`, (_, make, unseen) => {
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
  });

test('error bars, a box and a candle with a null draw on WebGL what they draw on the canvas', () => {
  const makers: [string, (c: Columns) => Mark][] = [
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
    marks: [dots({ x: [2, 4, 6], y: y as number[], r: [6, 6, 6], color: RED })],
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
  const margins = (x: unknown, y: unknown) =>
    windowed({
      margin: {},
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [dots({ x: [x, 5] as number[], y: [y, 0.5] as number[], r: [30, 3], color: RED })],
    }).internals.margin();
  for (const [x, y] of [
    [null, 0.5],
    [5, null],
    [null, 0],
    [0, null],
  ]) {
    expect(margins(x, y)).toEqual(margins(x ?? NaN, y ?? NaN));
    expect(margins(x, y)).not.toEqual(margins(x ?? 0, y ?? 0));
  }
});

test('the navigator leaves out a dot with a null among more dots than pixels', () => {
  const strip = (gap: unknown, at: 'x' | 'y') => {
    const n = 2000;
    const c = {
      x: Array.from({ length: n }, (_, i) => (i ? 5 + i / n : 2) as unknown),
      y: Array.from({ length: n }, (_, i) => (i ? 0.5 : -0.9) as unknown),
    };
    c[at][0] = gap;
    const { el } = windowed({
      ...fixed,
      width: 200,
      height: 200,
      marks: [
        dots({ ...(c as { x: number[]; y: number[] }), r: Array.from({ length: n }, () => 3), color: RED }),
      ],
      use: [navigator()],
    });
    return ink(stripOf(el)!);
  };
  for (const at of ['x', 'y'] as const) {
    expect(drift(strip(null, at), strip(NaN, at)), at).toBe(0);
    expect(drift(strip(null, at), strip(0, at)), at).toBeGreaterThan(100);
  }
});

test("mount() titles a bar's time the same beside a row of null as beside one of NaN", () => {
  const [DAY, noon] = [864e5, Date.UTC(2026, 0, 1, 12)];
  const lines = (gap: unknown) => {
    const el = host();
    const ends = (by: number) => [noon + by, noon + DAY + by, gap] as number[];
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
