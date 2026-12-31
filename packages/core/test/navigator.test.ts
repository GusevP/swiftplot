import { expect, onTestFinished, test, vi } from 'vitest';

import {
  animate,
  area,
  band,
  bar,
  brush,
  candlestick,
  dark,
  dots,
  follow,
  gradient,
  legend,
  light,
  line,
  linked,
  log,
  notes,
  onClick,
  onHover,
  onLayout,
  plot,
  rule,
  stack,
  sync,
  time,
  toBlob,
  tooltip,
  whenSettled,
  zone,
  zoom,
} from '../src/index.js';
import type { Feature, Internals, Mark, NoteOptions, Options } from '../src/index.js';
import { captures } from '../src/chart.js';
import { lineChart } from '../src/charts/index.js';
import { geometry } from '../src/features/geometry.js';
import { settles, unprinted } from '../src/features/unprinted.js';
import { navigator } from '../src/features/navigator.js';
import { decode, host, hover, nextFrame, press as pressRoot, shows, tipBoxOf, twoFrames } from './helpers.js';

const [RED, GREEN, BLUE] = ['#ff0000', '#00ff00', '#0000ff'];
const slope = (label?: string) => line({ x: [0, 10], y: [0, 1], color: RED, width: 4, label });

const made = (options: Partial<Options> = {}, o?: Parameters<typeof navigator>[0]) => {
  const el = host();
  let c!: Internals;
  const strip = navigator(o);
  const chart = plot(el, {
    width: 300,
    height: 300,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [slope()],
    ...options,
    use: [...(options.use ?? [strip]).map(f => f ?? strip), x => ((c = x), { destroy() {} })],
  });
  const canvas = () =>
    [...el.querySelectorAll('canvas')].find(k => k.style.bottom === '0px' && !k.style.top)!;
  const shown = () => canvas().style.display !== 'none';
  const data = () => canvas().getContext('2d')!.getImageData(0, 0, canvas().width, canvas().height).data;
  const at = (fx: number, fy: number) => {
    const { width: w, height: h } = canvas();
    const i = (Math.min(h - 1, Math.floor(fy * h)) * w + Math.min(w - 1, Math.floor(fx * w))) * 4;
    return Array.from(data().slice(i, i + 4));
  };
  // A paint clears the canvas, so a stain that is still there means none has run.
  const stain = () => {
    const ctx = canvas().getContext('2d')!;
    ctx.fillStyle = '#123456';
    ctx.fillRect(0, 0, 1, 1);
  };
  const stained = () => data().slice(0, 3).join() === '18,52,86';
  return { el, c, chart, strip, canvas, shown, data, at, stain, stained };
};
const inked = (d: Uint8ClampedArray) => d.some((v, i) => i % 4 === 3 && v > 0);

test('the strip stands under the axis, as wide as the plot, in room of its own', () => {
  const without = made({ use: [] as Feature[] }).c.margin();
  for (const [options, height] of [
    [undefined, 40],
    [{ height: 56 }, 56],
  ] as const) {
    const { el, c, canvas } = made({}, options);
    expect(c.margin()).toEqual({ ...without, bottom: without.bottom + height + 8 });
    const [box, root] = [canvas().getBoundingClientRect(), el.firstElementChild!.getBoundingClientRect()];
    expect(box.height).toBe(height);
    expect(box.bottom).toBe(root.bottom);
    expect(box.left - root.left).toBeCloseTo(c.margin().left);
    expect(root.right - box.right).toBeCloseTo(c.margin().right);
  }
});

test('with a legend before or after it, each has its room', () => {
  for (const order of [
    [legend(), navigator()],
    [navigator(), legend()],
  ]) {
    const { c, shown } = made({ marks: [slope('named')], use: order });
    expect(c.margin().top).toBe(36);
    expect(shown()).toBe(true);
  }
});

test('height takes a finite number above 0', () => {
  for (const height of [0, -1, NaN, Infinity, '40' as unknown as number])
    expect(() => navigator({ height })).toThrow('navigator: height takes a number of pixels above 0');
});

test('the strip leaves where the plot would be under twice as high, and comes back; the app hears one layout each time', () => {
  const big = dots({ x: [5], y: [0], r: [200], color: RED });
  for (const marks of [[slope()], [big]])
    for (const first of [true, false]) {
      const heard = vi.fn();
      const own = navigator();
      const { c, chart, shown } = made({
        margin: { top: 10, ...(marks[0] !== big && { bottom: 30 }) },
        height: 400,
        marks,
        use: first ? [onLayout(heard), own] : [own, onLayout(heard)],
      });
      const bottom = marks[0] === big ? 26 : 30;
      for (const [free, there] of [
        [127, false],
        [128, true],
        [40, false],
        [300, true],
      ] as const) {
        heard.mockClear();
        chart.update({ height: free + 10 + bottom });
        expect(shown(), `${free}`).toBe(there);
        const m = c.margin();
        if (there) expect(c.size().height - m.top - m.bottom).toBeGreaterThanOrEqual(40);
        expect(heard).toHaveBeenCalledTimes(1);
      }
    }
});

test('it draws the whole data while the chart shows a window, and a move paints nothing', () => {
  const { chart, at, stain, stained, canvas } = made({ margin: { left: 30, right: 10 } });
  const ends = () => [at(0.02, 0.97), at(0.98, 0.03)];
  expect(ends()).toEqual([
    [255, 0, 0, 255],
    [255, 0, 0, 255],
  ]);
  stain();
  chart.update({ view: { x: [4, 5] } });
  chart.update({ view: { x: [6, 9], y: [0.2, 0.4] } });
  expect(stained()).toBe(true);
  expect(ends()[1]).toEqual([255, 0, 0, 255]);
  chart.update({ margin: { left: 60, right: 10 } });
  expect(stained()).toBe(false);
  expect(canvas().style.left).toBe('60px');
  stain();
  chart.update({ x: { domain: [0, 20], label: '' } });
  expect(stained()).toBe(false);
  expect(at(0.98, 0.03)[3]).toBe(0);
});

test('new data, a new size, a new theme and a hidden series each paint it again', () => {
  const marks = [slope('a'), line({ x: [0, 10], y: [1, 0], color: BLUE, label: 'b' })];
  const { chart, stain, stained } = made({ marks, theme: light });
  for (const [name, change] of [
    ['data', { marks: [line({ x: [0, 10], y: [1, 1], color: RED, label: 'a' }), marks[1]!] }],
    ['size', { width: 280 }],
    ['theme', { theme: dark }],
    ['hidden', { hidden: ['b'] }],
  ] as [string, Partial<Options>][]) {
    stain();
    chart.update(change);
    expect(stained(), name).toBe(false);
  }
});

/** What the chart's own marks draw at the strip's size, with no thinning. */
const whole = ({ c, canvas }: ReturnType<typeof made>, marks: readonly Mark[] = c.marks()) => {
  const own = document.createElement('canvas');
  [own.width, own.height] = [canvas().width, canvas().height];
  const ctx = own.getContext('2d')!;
  const { x, y } = c.domain();
  const [kx, ky] = [own.width / (x[1] - x[0]), own.height / (y[1] - y[0])];
  for (const k of marks)
    k.prepare({
      kx,
      ox: -x[0] * kx,
      ky,
      oy: own.height + y[0] * ky,
      left: 0,
      top: 0,
      width: own.width,
      height: own.height,
      dpr: devicePixelRatio,
      ctx,
      theme: light,
      font: c.font(),
      fontFor: r => c.font(r),
      size: [own.width, own.height],
      aside: true,
    }).paint(1);
  return ctx.getImageData(0, 0, own.width, own.height).data;
};
const noise = (n: number, seed = 1) =>
  Float64Array.from({ length: n }, (_, i) => Math.sin(i * 12.9898 * seed));

test('thinned bars are the pixels the bars themselves would draw, above and below zero and stacked', () => {
  for (const stacked of [false, true])
    for (const n of [200, 5000]) {
      const x = Float64Array.from({ length: n }, (_, i) => i);
      const of = (seed: number, color: string) => ({ x, y: noise(n, seed), color });
      const marks = stacked
        ? [bar({ ...of(1, RED), stack: 's' }), bar({ ...of(2, BLUE), stack: 's' })]
        : [bar({ x1: x, x2: Float64Array.from(x, v => v + 0.8), y: noise(n), color: RED })];
      const got = made({ marks, x: { domain: [0, n], label: '' }, y: { domain: [-2, 2], label: '' } });
      expect(inked(got.data())).toBe(true);
      expect(got.data().join() === whole(got).join(), `${n} ${stacked}`).toBe(true);
    }
});

test('a crowded bar column takes the colour of the bar that reaches furthest', () => {
  const n = 4000;
  const x1 = Float64Array.from({ length: n }, (_, i) => i);
  const y = new Float64Array(n).fill(0.5);
  const colors = Array.from({ length: n }, () => RED);
  y[2001] = 1;
  colors[2001] = GREEN;
  const { at } = made({
    marks: [bar({ x1, x2: Float64Array.from(x1, v => v + 1), y, color: RED, colors })],
    x: { domain: [0, n], label: '' },
  });
  const near = [2001 - n / 250, 2001, 2001 + n / 250].map(x => at(x / n, 0.1).join());
  expect(near).toContain('0,255,0,255');
  expect(at(0.2, 0.1)[3]).toBe(0);
  expect(at(0.2, 0.9)).toEqual([255, 0, 0, 255]);
});

test('a crowded candle column reaches from its lowest low to its highest high, green where it closed over its first open', () => {
  const n = 4000;
  const i = Array.from({ length: n }, (_, k) => k);
  // Each candle falls a little, while the price climbs through the first half and drops through the second.
  const price = i.map(k => (k < n / 2 ? k : n - k) / n);
  const { at } = made({
    marks: [
      candlestick({
        x: i,
        open: price,
        close: price.map(p => p - 1e-5),
        high: price.map(p => p + 0.1),
        low: price.map(p => p - 0.1),
        color: BLUE,
        up: GREEN,
        down: RED,
      }),
    ],
    x: { domain: [0, n], label: '' },
  });
  expect(at(0.25, 0.75)).toEqual([0, 255, 0, 255]);
  expect(at(0.75, 0.75)).toEqual([255, 0, 0, 255]);
  expect(at(0.25, 0.5)[3]).toBe(0);
});

test('crowded dots of every series share one grid, the later series on top; few keep their own size', () => {
  const n = 8000;
  const x = Float64Array.from({ length: n }, (_, i) => (i / n) * 10);
  const of = (y: number, color: string, count = n) =>
    dots({
      x: x.slice(0, count),
      y: new Float64Array(count).fill(y),
      r: new Float64Array(count).fill(6),
      color,
    });
  const many = made({ marks: [of(0.5, RED), of(0.5, BLUE), of(0.25, RED)] });
  expect(many.at(0.5, 0.51)).toEqual([0, 0, 255, 255]);
  expect(many.at(0.5, 0.76)).toEqual([255, 0, 0, 255]);
  expect(many.at(0.5, 0.62)[3]).toBe(0);
  const share = made({ marks: [of(0.5, RED, 150), of(0.5, BLUE, 150)] });
  expect(share.canvas().width).toBeLessThan(300);
  expect(share.at(0.01, 0.62)[3]).toBe(0);
  const few = made({ marks: [dots({ x: [5], y: [0.5], r: [6], color: RED })] });
  expect(few.at(0.5, 0.62)).toEqual([255, 0, 0, 255]);
  expect(few.data().join() === whole(few).join()).toBe(true);
});

test('rows with a value missing draw nothing, however many there are', () => {
  const n = 4000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const none = new Float64Array(n).fill(NaN);
  for (const mark of [
    bar({ x1: x, x2: Float64Array.from(x, v => v + 1), y: none, color: RED }),
    candlestick({ x, open: none, high: none, low: none, close: none, color: RED }),
    dots({ x, y: none, r: new Float64Array(n).fill(3), color: RED }),
  ]) {
    const { data, shown } = made({ marks: [mark], x: { domain: [0, n], label: '' } });
    expect(shown(), mark.type).toBe(true);
    expect(inked(data()), mark.type).toBe(false);
  }
});

test('each axis and mark is drawn: y2, a stack, log, time and reversed x, but no rule or zone', () => {
  const y2 = made({
    marks: [line({ x: [0, 10], y: [50, 50], color: RED, width: 4, yAxis: 'y2' })],
    y2: { domain: [0, 100], label: '' },
  });
  expect(y2.at(0.5, 0.5)).toEqual([255, 0, 0, 255]);
  const layers = stack([
    [1, 1],
    [1, 1],
  ]) as { y1: Float64Array; y2: Float64Array }[];
  const stacked = made({
    marks: layers.map((l, i) => area({ x: [0, 10], ...l, color: [RED, BLUE][i]! })),
    y: { domain: [0, 2], label: '' },
  });
  expect([stacked.at(0.5, 0.75)[0], stacked.at(0.5, 0.25)[2]]).toEqual([255, 255]);
  const reversed = made({ x: { domain: [10, 0], label: '' } });
  expect(reversed.at(0.02, 0.03)).toEqual([255, 0, 0, 255]);
  for (const x of [log({ domain: [1, 100], label: '' }), time({ domain: [1, 2], label: '' })])
    expect(inked(made({ x, marks: [line({ x: [1, 2], y: [0, 1], color: RED })] }).data())).toBe(true);
  const named = band({ categories: ['a', 'b', 'c'], label: '' });
  expect(inked(made({ x: named, marks: [line({ x: [0, 1, 2], y: [0, 1, 0], color: RED })] }).data())).toBe(
    true,
  );
  const ruled = made({ marks: [rule({ y: 0.5, color: RED }), zone({ x1: 0, x2: 10, color: RED })] });
  expect(ruled.shown()).toBe(false);
});

test('no room is kept without data, and it comes and goes with it', () => {
  const { c, chart, shown } = made({ marks: [] });
  const bottom = c.margin().bottom;
  for (const [marks, there] of [
    [[slope()], true],
    [[line({ x: [], y: [], color: RED })], false],
    [[slope()], true],
    [[], false],
  ] as const) {
    chart.update({ marks: [...marks] });
    expect(shown()).toBe(there);
    expect(c.margin().bottom).toBe(there ? bottom + 48 : bottom);
  }
});

test('thinned bars keep their cap, their slot and their gap, and one outside the domain or with no width draws nothing', () => {
  const n = 3000;
  const x1 = Float64Array.from({ length: n }, (_, i) => i / 6);
  const x2 = Float64Array.from(x1, v => v + 1 / 6);
  [x1[0], x2[0]] = [500, 1000];
  const y = Float64Array.from(noise(n), v => Math.abs(v) / 2);
  y[0] = 0.9;
  const off = (v: number) => (a: Float64Array) => Float64Array.from(a, (at, i) => (i ? at : v));
  const x = { domain: [0, 1000] as [number, number], label: '' };
  const at = Float64Array.from({ length: n }, (_, i) => i / 3);
  for (const [name, marks] of [
    ['cap', [bar({ x1, x2, y, color: RED, maxWidth: 2 })]],
    ['gap', [bar({ x1, x2, y, color: RED, gap: 1 })]],
    [
      'dodge',
      [bar({ x: at, y, dodge: 'd', color: RED, maxWidth: 2 }), bar({ x: at, y, dodge: 'd', color: BLUE })],
    ],
    ['before', [bar({ x1: off(-20)(x1), x2: off(-10)(x2), y, color: RED })]],
    ['after', [bar({ x1: off(1010)(x1), x2: off(1020)(x2), y, color: RED })]],
    ['endless', [bar({ x1, x2: off(Infinity)(x2), y, color: RED })]],
    ['see-through', [bar({ x1, x2, y, color: RED, alpha: 0.5 })]],
    ['no width', [bar({ x1, x2: x1, y, color: RED })]],
    ['descending', [bar({ x1, x2, y, color: RED })]],
  ] as [string, Mark[]][]) {
    const got = made({
      marks,
      x,
      ...(name === 'descending' && { y: { domain: [1, 0] as [number, number], label: '' } }),
    });
    expect(got.data().join() === whole(got).join(), name).toBe(true);
  }
});

test('a crowded bar with a solid fill keeps it, and few bars in a narrow domain are drawn as they are', () => {
  const n = 4000;
  const x1 = Float64Array.from({ length: n }, (_, i) => i);
  const bars = (more: object) =>
    bar({ x1, x2: Float64Array.from(x1, v => v + 1), y: new Float64Array(n).fill(0.5), color: RED, ...more });
  const solid = made({ marks: [bars({ fill: BLUE })], x: { domain: [0, n], label: '' } });
  expect(solid.at(0.5, 0.9)).toEqual([0, 0, 255, 255]);
  const few = made({ marks: [bars({ gap: 4, radius: 3 })], x: { domain: [100, 110], label: '' } });
  expect(few.data().join() === whole(few).join()).toBe(true);
});

test('the points of an easy chart are thinned as dots are, and one point alone is drawn', () => {
  for (const n of [1, 3000]) {
    const el = host();
    const easy = lineChart(el, {
      data: Array.from({ length: n }, (_, x) => ({ x, y: 1 })),
      x: 'x',
      y: 'y',
      points: true,
      animate: false,
      width: 300,
      height: 300,
    });
    const inner = captures.get(el.firstElementChild as HTMLElement)!(true) as Internals;
    const marks = inner.marks();
    expect(marks.some(k => k.type === 'dots')).toBe(true);
    const { data, at } = made({
      marks: [...marks],
      x: { domain: [-1, n], label: '' },
      y: { domain: [0, 2], label: '' },
    });
    expect(inked(data())).toBe(true);
    // Past the 2 px of a thinned dot and of the line, within a point's own radius.
    if (n > 1) expect(at(0.5, 0.425)[3]).toBe(0);
    easy.destroy();
  }
});

test('candles in any order take the first open and the last close by x, and dots of y2 stand on it', () => {
  const n = 3000;
  const back = Array.from({ length: n }, (_, i) => n - 1 - i);
  const price = back.map(x => x / n);
  const { at } = made({
    marks: [
      candlestick({
        x: back,
        open: price,
        close: price.map(p => p - 1e-5),
        high: price.map(p => p + 0.1),
        low: price.map(p => p - 0.1),
        color: BLUE,
        up: GREEN,
        down: RED,
      }),
    ],
    x: { domain: [0, n], label: '' },
  });
  expect(at(0.5, 0.5)).toEqual([0, 255, 0, 255]);
  const right = made({
    marks: [
      dots({
        x: back,
        y: new Float64Array(n).fill(75),
        r: new Float64Array(n).fill(3),
        color: RED,
        yAxis: 'y2',
      }),
    ],
    x: { domain: [0, n], label: '' },
    y2: { domain: [0, 100], label: '' },
  });
  expect(right.at(0.5, 0.26)).toEqual([255, 0, 0, 255]);
  expect(right.at(0.5, 0.5)[3]).toBe(0);
});

test('bars and candles wholly above or below the y domain draw nothing and bridge no column', () => {
  const n = 3000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const x2 = x.map(v => v + 1);
  /** Rows below and above by turns, with those from `from` to `to` inside. */
  const ends = (from: number, to: number) => {
    const low = Float64Array.from(x, i => (i >= from && i < to ? 0.4 : i % 2 ? 2 : -2));
    return [low, low.map(v => (v === 0.4 ? 0.6 : v + 1))] as const;
  };
  const kinds = {
    bar: (y1: Float64Array, y2: Float64Array) => bar({ x1: x, x2, y1, y2, color: RED }),
    candle: (low: Float64Array, high: Float64Array) =>
      candlestick({ x, low, high, open: low, close: high, color: RED }),
  };
  for (const [name, of] of Object.entries(kinds))
    for (const domain of [
      [0, 1],
      [1, 0],
    ] as [number, number][]) {
      const drawn = (from: number, to: number) =>
        made({ marks: [of(...ends(from, to))], x: { domain: [0, n], label: '' }, y: { domain, label: '' } });
      expect(inked(drawn(0, 0).data()), `${name} ${domain.join()} none`).toBe(false);
      const one = drawn(1500, 1501);
      expect(inked(one.data()), `${name} ${domain.join()} one`).toBe(true);
      expect(one.data().join() === whole(one).join(), `${name} ${domain.join()} one`).toBe(true);
      const many = drawn(0, 2900);
      expect(many.at(0.5, 0.5)).toEqual([255, 0, 0, 255]);
      expect(many.at(0.5, 0.1)[3]).toBe(0);
      expect(many.at(0.985, 0.5)[3], `${name} ${domain.join()} beside`).toBe(0);
    }
});

test('a flat candle under another in its column keeps its pixel', () => {
  const n = 4000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const v = x.map(i => (i % 2 ? 0.75 : 0.25));
  const { data, canvas } = made({
    marks: [candlestick({ x, open: v, close: v, high: v, low: v, color: RED })],
    x: { domain: [0, n], label: '' },
  });
  const { width: w, height: h } = canvas();
  const row = Math.round(h * 0.75);
  const alpha = (y: number) => data()[(y * w + Math.floor(w / 2)) * 4 + 3];
  expect(alpha(row)).toBe(255);
  expect(alpha(row + 1)).toBe(0);
});

test('few candles in a narrow domain are drawn as they are', () => {
  const n = 4000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const flat = (v: number) => new Float64Array(n).fill(v);
  const few = made({
    marks: [
      candlestick({ x, open: flat(0.3), close: flat(0.6), high: flat(0.8), low: flat(0.2), color: RED }),
    ],
    x: { domain: [100, 110], label: '' },
  });
  expect(few.data().join() === whole(few).join()).toBe(true);
});

test('lying bars are never thinned', () => {
  const n = 3000;
  const rows = Float64Array.from({ length: n }, (_, i) => (i % 2 ? 0.8 : -0.9));
  const lying = made({
    marks: [bar({ x: noise(n), y1: rows, y2: rows.map(v => v + 0.1), horizontal: true, color: RED })],
    x: { domain: [-1, 1], label: '' },
    y: { domain: [-1, 1], label: '' },
  });
  expect(lying.at(0.5, 0.5)[3]).toBe(0);
  expect(lying.data().join() === whole(lying).join()).toBe(true);
});

test('a candle off the domain or with a price missing changes no column', () => {
  const n = 3000;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  const flat = (v: number) => new Float64Array(n).fill(v);
  const of = (at: number, field: 'x' | 'open' | 'high', v: number) => {
    const o = { x: x.slice(), open: flat(0.4), close: flat(0.5), high: flat(0.6), low: flat(0.3) };
    [o.high[at], o.low[at]] = [1, 0];
    o[field][at] = v;
    return made({ marks: [candlestick({ ...o, color: RED })], x: { domain: [0, n], label: '' } });
  };
  for (const [at, field, v] of [
    [0, 'x', -500],
    [0, 'x', Infinity],
    [n - 1, 'x', n + 500],
    [n - 1, 'x', NaN],
    [1500, 'open', NaN],
    [1500, 'high', Infinity],
  ] as const) {
    const { data, canvas } = of(at, field, v);
    expect(inked(data().slice(0, canvas().width * 8)), `${field} ${v}`).toBe(false);
  }
});

test('thinned dots keep their place among the marks, and a series that is clear covers none', () => {
  const n = 3000;
  const x = Float64Array.from({ length: n }, (_, i) => (i / n) * 10);
  const of = (y: number, color: string, alpha = 1) =>
    dots({ x, y: new Float64Array(n).fill(y), r: new Float64Array(n).fill(3), color, alpha });
  const block = bar({ x1: [0], x2: [10], y: [0.6], color: BLUE });
  const { at } = made({ marks: [of(0.5, RED), block, of(0.25, GREEN)] });
  expect(at(0.5, 0.51)).toEqual([0, 0, 255, 255]);
  expect(at(0.5, 0.76)).toEqual([0, 255, 0, 255]);
  const clear = made({ marks: [of(0.5, RED), of(0.5, GREEN, 0)] });
  expect(clear.at(0.5, 0.51)).toEqual([255, 0, 0, 255]);
  expect(made({ marks: [of(0.5, RED, 0.2)] }).at(0.5, 0.51)).toEqual([255, 0, 0, 255]);
});

test('dots of both value axes share the grid, each at its own scale', () => {
  const n = 3000;
  const x = Float64Array.from({ length: n }, (_, i) => (i / n) * 10);
  const of = (y: number, color: string, yAxis: 'y' | 'y2') =>
    dots({ x, y: new Float64Array(n).fill(y), r: new Float64Array(n).fill(3), color, yAxis });
  const { at } = made({
    marks: [of(0.25, RED, 'y'), of(75, BLUE, 'y2')],
    y2: { domain: [0, 100], label: '' },
  });
  expect(at(0.5, 0.76)).toEqual([255, 0, 0, 255]);
  expect(at(0.5, 0.26)).toEqual([0, 0, 255, 255]);
});

test('hiding every series empties the strip and leaves its room, so the plot stays where it is', () => {
  const { c, chart, shown, data } = made({ marks: [slope('a')] });
  const { bottom } = c.margin();
  chart.update({ hidden: ['a'] });
  expect(inked(data())).toBe(false);
  expect(shown()).toBe(true);
  expect(c.margin().bottom).toBe(bottom);
});

test('a CSS variable of a row, a candle or a fill that changes with the theme paints the strip again', () => {
  const root = document.documentElement;
  const ink = 'var(--strip-ink)';
  try {
    for (const mark of [
      bar({ x1: [0], x2: [10], y: [1], color: RED, colors: [ink] }),
      candlestick({ x: [5], open: [0], close: [1], high: [1], low: [0], width: 10, color: RED, up: ink }),
      area({ x: [0, 10], y: [1, 1], color: ink, fill: gradient(1, 1) }),
    ]) {
      root.style.setProperty('--strip-ink', GREEN);
      const { chart, at } = made({ marks: [mark], theme: { ...light } });
      expect(at(0.5, 0.5).slice(0, 3), mark.type).toEqual([0, 255, 0]);
      root.style.setProperty('--strip-ink', BLUE);
      chart.update({ theme: { ...light } });
      expect(at(0.5, 0.5).slice(0, 3), mark.type).toEqual([0, 0, 255]);
    }
    root.style.setProperty('--strip-ink', GREEN);
    const { chart, at } = made({
      marks: [bar({ x1: [0], x2: [10], y: [1], color: RED, colors: [ink] })],
      theme: light,
    });
    chart.update({ theme: { ...light } });
    root.style.setProperty('--strip-ink', BLUE);
    chart.update({ theme: light });
    expect(at(0.5, 0.5).slice(0, 3), 'back to the first theme').toEqual([0, 0, 255]);
  } finally {
    root.style.removeProperty('--strip-ink');
  }
});

test('an entrance animation goes on with a strip, which shows the whole data from the first frame', async () => {
  const { c, chart, data } = made({ use: [animate({ duration: 80 }), navigator()] });
  expect(inked(data())).toBe(true);
  expect(settles.get(c)?.()).toBeInstanceOf(Promise);
  await whenSettled(chart);
});

test('only the dots that would show count as a crowd', () => {
  const n = 3000;
  const x = Float64Array.from({ length: n }, (_, i) => (i / n) * 10);
  const many = (y: number, r: number, more: object = {}) =>
    dots({ x, y: new Float64Array(n).fill(y), r: new Float64Array(n).fill(r), color: BLUE, ...more });
  const big = dots({ x: [5], y: [0.5], r: [10], color: RED });
  for (const [name, crowd] of [
    ['off y', many(5, 3)],
    ['no radius', many(0.5, 0)],
    ['an infinite radius', many(0.5, Infinity)],
    ['clear', many(0.5, 3, { alpha: 0 })],
  ] as const) {
    const { at, canvas } = made({ marks: [crowd, big], y: { domain: [0, 1], label: '' } });
    expect(at(0.5 + 6 / canvas().clientWidth, 0.5), name).toEqual([255, 0, 0, 255]);
  }
});

test('a CSS variable is drawn as the chart draws it', () => {
  const el = document.documentElement;
  el.style.setProperty('--strip-test', GREEN);
  try {
    const { at } = made({
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: 'var(--strip-test)', width: 4 })],
    });
    expect(at(0.5, 0.5)).toEqual([0, 255, 0, 255]);
  } finally {
    el.style.removeProperty('--strip-test');
  }
});

test('no strip and no error with no size, a frame without axes, and once destroyed', () => {
  const none = made({ width: 0 });
  none.chart.update({ width: 300 });
  expect(inked(none.data())).toBe(true);
  for (const frame of ['polar', 'blank'] as const) expect(made({ frame }).shown(), frame).toBe(false);
  const { el, chart } = made();
  chart.destroy();
  expect(el.querySelector('canvas')).toBeNull();
});

/** A strip with a window, and what presses it at a value of x. */
const windowed = (options: Partial<Options> = {}) => {
  const onViewChange = vi.fn();
  const got = made({ onViewChange, ...options });
  const { el, c, chart, canvas } = got;
  const box = [...el.querySelectorAll('div')].find(d => d.style.touchAction === 'pan-y')!;
  let r!: DOMRect;
  const send = (type: string, x: number, init: PointerEventInit = {}) => {
    // Once the app has destroyed the chart, the page where the strip stood.
    const target = box.isConnected ? box : document.body;
    r = canvas()?.getBoundingClientRect() ?? r;
    const [d0, d1] = c.domain().x;
    const clientX = r.left + ((x - d0) / (d1 - d0)) * r.width;
    const e = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerType: 'mouse',
      pointerId: 1,
      clientX,
      clientY: r.top + r.height / 2,
      ...init,
    });
    target.dispatchEvent(e);
    return e;
  };
  /** Drags through the values, a frame at each, and lifts at the last. */
  const drag = async (at: number[], init: PointerEventInit = {}) => {
    send('pointerdown', at[0]!, init);
    for (const x of at.slice(1)) {
      send('pointermove', x, init);
      await nextFrame();
    }
    send('pointerup', at.at(-1)!, init);
  };
  const x = () => c.view().x;
  const at = (lo: number, hi: number) => {
    expect(x()[0]).toBeCloseTo(lo, 5);
    expect(x()[1]).toBeCloseTo(hi, 5);
  };
  return { ...got, chart, box, send, drag, x, at, onViewChange, view: { x: [4, 6] as [number, number] } };
};
const VIEW = { view: { x: [4, 6] as [number, number] } };
const TOUCH = { pointerType: 'touch' };

test('each handle resizes the window and its middle moves it, by mouse, pen and touch', async () => {
  for (const pointerType of ['mouse', 'pen', 'touch']) {
    for (const [from, to, lo, hi] of [
      [4, 2, 2, 6],
      [6, 9, 4, 9],
      [5, 7, 6, 8],
      [5, 12, 8, 10],
      [4, -3, 0, 6],
    ] as const) {
      const { drag, at, onViewChange } = windowed(VIEW);
      await drag([from, (from + to) / 2, to], { pointerType });
      at(lo, hi);
      expect(onViewChange).toHaveBeenCalled();
    }
  }
});

test('a press beside the window centres it there and goes on as a drag; a finger only once it moves or lifts', async () => {
  const { send, at } = windowed(VIEW);
  send('pointerdown', 8);
  await nextFrame();
  at(7, 9);
  send('pointermove', 7);
  await nextFrame();
  at(6, 8);
  send('pointerup', 7);
  const finger = windowed(VIEW);
  finger.send('pointerdown', 1, TOUCH);
  await nextFrame();
  finger.at(4, 6);
  finger.send('pointercancel', 1, TOUCH);
  finger.at(4, 6);
  expect(finger.onViewChange).not.toHaveBeenCalled();
  finger.send('pointerdown', 1, TOUCH);
  finger.send('pointerup', 1, TOUCH);
  finger.at(0, 2);
});

test('handles that meet stop, and each still answers on its outer half', async () => {
  const { drag, x, at, canvas } = windowed(VIEW);
  await drag([4, 9]);
  const px = 10 / canvas().clientWidth;
  at(6 - px, 6);
  await drag([6 + 4 * px, 8]);
  expect(x()[0]).toBeCloseTo(6 - px, 5);
  expect(x()[1]).toBeCloseTo(8 - 4 * px, 5);
});

test('one proposal a frame, and none for a press that does not move or a second pointer', async () => {
  const { send, at, onViewChange } = windowed(VIEW);
  send('pointerdown', 5);
  send('pointerup', 5);
  await nextFrame();
  expect(onViewChange).not.toHaveBeenCalled();
  send('pointerdown', 5);
  for (const x of [5.5, 6, 6.5, 7]) send('pointermove', x);
  await nextFrame();
  expect(onViewChange).toHaveBeenCalledTimes(1);
  send('pointerdown', 1, { pointerId: 2 });
  send('pointermove', 2, { pointerId: 2 });
  send('pointerup', 2, { pointerId: 2 });
  await nextFrame();
  at(6, 8);
  send('pointermove', 6);
  await nextFrame();
  at(5, 7);
  send('pointerup', 6);
});

test('Escape and a lost pointer put back the window, or none, before a frame and after it', async () => {
  for (const view of [VIEW.view, undefined])
    for (const how of ['Escape', 'pointercancel'])
      for (const framed of [true, false]) {
        const { c, chart, send, x } = windowed(view && { view });
        const was = x();
        send('pointerdown', view ? 5 : 0);
        send('pointermove', view ? 7 : 3);
        if (framed) {
          await nextFrame();
          expect(x()).not.toEqual(was);
        }
        if (how === 'Escape') {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: how }));
          send('pointermove', 8);
          await nextFrame();
          send('pointerup', 8);
        } else send(how, 7);
        await nextFrame();
        const name = `${how} ${framed} ${!!view}`;
        expect(x(), name).toEqual(was);
        expect(c.windowed('x'), name).toBe(!!view);
        chart.update({ x: { domain: [0, 20], label: '' } });
        expect(x(), name).toEqual(view ? was : [0, 20]);
      }
});

test('an app that throws as a lost pointer puts the window back leaves the strip free for the next press', async () => {
  const { send, at, drag, onViewChange } = windowed(VIEW);
  send('pointerdown', 5);
  send('pointermove', 7);
  await nextFrame();
  onViewChange.mockImplementationOnce(() => {
    throw new Error('app');
  });
  const caught = vi.fn((e: ErrorEvent) => e.preventDefault());
  window.addEventListener('error', caught);
  try {
    send('pointercancel', 7);
  } finally {
    window.removeEventListener('error', caught);
  }
  expect(caught).toHaveBeenCalledTimes(1);
  at(4, 6);
  await drag([5, 6, 7]);
  at(6, 8);
});

test('a drag reads the rows once a frame for a y that fits the window', async () => {
  const x = Array.from({ length: 101 }, (_, i) => i / 10);
  const plain = line({ x, y: x.map(v => v / 10), color: RED });
  const sampleAtX = vi.fn((v: number, straight?: boolean) => plain.sampleAtX!(v, straight));
  const { send, at } = windowed({
    ...VIEW,
    y: { domain: 'data', fit: 'window', label: '' },
    marks: [{ ...plain, sampleAtX }],
  });
  send('pointerdown', 5);
  send('pointermove', 5.5);
  await nextFrame();
  sampleAtX.mockClear();
  send('pointermove', 7);
  await nextFrame();
  at(6, 8);
  // The two edges of the one window shown.
  const read = new Set(sampleAtX.mock.calls.map(([v]) => +v.toFixed(5)));
  expect(read).toEqual(new Set([6, 8]));
  send('pointerup', 7);
});

test('the whole width lets the window go, and so does a double click or a double tap', async () => {
  const wide = windowed({ view: { x: [0, 6] } });
  await wide.drag([6, 11]);
  expect(wide.c.windowed('x')).toBe(false);
  const twice = windowed(VIEW);
  twice.box.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await nextFrame();
  expect(twice.c.windowed('x')).toBe(false);
  const taps = windowed(VIEW);
  for (let i = 0; i < 2; i++) {
    taps.send('pointerdown', 5, TOUCH);
    taps.send('pointerup', 5, TOUCH);
  }
  expect(taps.c.windowed('x')).toBe(false);
});

test('the handles stop at the narrowest and the widest window of zoom(), and a wider one may only narrow', async () => {
  const use = [zoom({ min: 1, max: 4 }), navigator()];
  const { drag, at } = windowed({ ...VIEW, use });
  await drag([6, 9.5]);
  at(4, 8);
  await drag([4, 7.8]);
  at(7, 8);
  const whole = windowed({ use });
  await whole.drag([0, 3]);
  whole.at(3, 10);
  await whole.drag([3, 1]);
  whole.at(3, 10);
  await whole.drag([3, 5]);
  whole.at(5, 10);
});

test('on a log x and a reversed one the handles go to the ends, and a drag keeps the share of the axis', async () => {
  const at = Float64Array.from({ length: 5 }, (_, i) => 10 ** i);
  const marks = [line({ x: at, y: [0, 1, 0, 1, 0], color: RED })];
  const l = windowed({ marks, x: log({ domain: [1, 10_000], label: '' }), view: { x: [10, 100] } });
  await l.drag([1.5, 2.5]);
  l.at(2, 3);
  await l.drag([3, 9]);
  l.at(2, 4);
  await l.drag([2, -5]);
  expect(l.c.windowed('x')).toBe(false);
  const r = windowed({ x: { domain: [10, 0], label: '' }, view: { x: [6, 4] } });
  await r.drag([6, 8]);
  r.at(8, 4);
  await r.drag([6, 1]);
  r.at(4, 0);
});

test('a view the app holds stays, and linked charts move together', async () => {
  const held = windowed({ ...VIEW, onViewChange: () => held.chart.update(VIEW) });
  await held.drag([5, 8]);
  held.at(4, 6);
  const group = sync();
  const [a, b] = [0, 1].map(() => windowed({ use: [linked(group, { view: true }), navigator()] })) as [
    ReturnType<typeof windowed>,
    ReturnType<typeof windowed>,
  ];
  await a.drag([0, 4]);
  await nextFrame();
  b.at(4, 10);
  await b.drag([7, 5]);
  await nextFrame();
  a.at(2, 8);
});

/** Data to n on an x that ends at it. */
const upTo = (n: number) => {
  const x = Array.from({ length: n + 1 }, (_, i) => i);
  return { marks: [line({ x, y: x.map(() => 1), color: RED })], x: { domain: 'data' as const, label: '' } };
};
const menu = () => {
  const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(e);
  return e;
};

test('the chart follows new data once the press ends, only from a window left at its end; a finger keeps its press through a context menu', async () => {
  for (const pointerType of ['mouse', 'touch'])
    for (const [to, after] of [
      [9, [10, 12]],
      [6, [5, 7]],
    ] as [number, [number, number]][]) {
      const { chart, send, at } = windowed({ ...upTo(10), ...VIEW, use: [follow(), navigator()] });
      send('pointerdown', 5, { pointerType });
      send('pointermove', to, { pointerType });
      await twoFrames();
      if (pointerType === 'touch') expect(menu().defaultPrevented).toBe(true);
      chart.update(upTo(12));
      await twoFrames();
      at(to - 1, to + 1);
      // The same place on a strip whose data has grown.
      send('pointerup', (to * 12) / 10, { pointerType });
      await twoFrames();
      at(...after);
    }
});

test('follow() alone lets a press go at a context menu, and a claimed one at a lost focus', async () => {
  const end = { x: [8, 10] as [number, number] };
  const alone = made({ ...upTo(10), view: end, use: [follow()] });
  pressRoot(alone.el, 'pointerdown', 150, 100, TOUCH);
  expect(menu().defaultPrevented).toBe(false);
  alone.chart.update(upTo(12));
  await twoFrames();
  expect(alone.c.view().x).toEqual([10, 12]);
  const lost = windowed({ ...upTo(10), view: end, use: [follow(), navigator()] });
  lost.send('pointerdown', 9, TOUCH);
  window.dispatchEvent(new Event('blur'));
  lost.chart.update(upTo(12));
  await twoFrames();
  lost.at(10, 12);
  // The finger's next press, on the plot, is not claimed.
  lost.send('pointerdown', 11, TOUCH);
  lost.send('pointerup', 11, TOUCH);
  pressRoot(lost.el, 'pointerdown', 150, 100, TOUCH);
  menu();
  lost.chart.update(upTo(14));
  await twoFrames();
  lost.at(12, 14);
});

test('the tooltip, its pin, the wheel and the double click of the chart do not answer on the strip', async () => {
  const clicked = vi.fn();
  const y = [0.2, 0.8] as [number, number];
  const { box, send, at, el, c } = windowed({
    view: { ...VIEW.view, y },
    use: [
      onClick(clicked),
      tooltip({ mode: 'x', title: String, value: String }),
      zoom({ wheel: 'plain', axes: 'xy' }),
      navigator(),
    ],
  });
  send('pointermove', 5);
  send('pointerdown', 5);
  send('pointerup', 5);
  box.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 });
  box.dispatchEvent(e);
  await nextFrame();
  expect(e.defaultPrevented).toBe(false);
  at(4, 6);
  expect(shows(tipBoxOf(el))).toBe(false);
  expect(clicked).not.toHaveBeenCalled();
  box.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await twoFrames();
  at(0, 10);
  expect(c.view().y).toEqual(y);
});

test('a strip that leaves or a chart destroyed under a drag ends it, and the app hears nothing', async () => {
  const { chart, c, send, shown, onViewChange } = windowed(VIEW);
  send('pointerdown', 5);
  send('pointermove', 7);
  chart.update({ height: 100 });
  expect(shown()).toBe(false);
  await nextFrame();
  await new Promise(r => setTimeout(r));
  expect(onViewChange).not.toHaveBeenCalled();
  expect(c.drag.active).toBe(false);
  chart.update({ height: 300 });
  send('pointerdown', 5);
  send('pointermove', 7);
  chart.destroy();
  await nextFrame();
  expect(onViewChange).not.toHaveBeenCalled();
});

const turn = () => new Promise(r => setTimeout(r));

test('the frame, the shades and the handles stand where the window is, and leave the picture out of them', async () => {
  const { box, canvas, chart, drag } = windowed(VIEW);
  const placed = () => {
    const r = canvas().getBoundingClientRect();
    return [...box.children].map(e => {
      const b = e.getBoundingClientRect();
      return [b.left, b.right].map(v => Math.round(((v - r.left) / r.width) * 1000) / 100);
    });
  };
  const half = (4 / canvas().getBoundingClientRect().width) * 10;
  const check = (lo: number, hi: number) =>
    placed().forEach((is, i) => {
      const want = [
        [0, lo],
        [hi, 10],
        [lo - half, lo + half],
        [lo, hi],
        [hi - half, hi + half],
      ][i]!;
      expect(is[0]).toBeCloseTo(want[0]!, 1);
      expect(is[1]).toBeCloseTo(want[1]!, 1);
    });
  check(4, 6);
  await drag([6, 9]);
  check(4, 9);
  chart.update({ view: { x: [1, 2] } });
  check(1, 2);
  expect(unprinted.has(box)).toBe(true);
});

test('a drag from the whole keeps the ends it did not take on the data as it grows', async () => {
  const middle = windowed({ ...upTo(10), use: [follow(), navigator()] });
  middle.send('pointerdown', 5);
  middle.chart.update(upTo(12));
  middle.send('pointermove', 8);
  middle.send('pointerup', 8);
  await twoFrames();
  expect(middle.c.windowed('x')).toBe(false);
  middle.chart.update(upTo(20));
  middle.at(0, 20);
  const { chart, send, at } = windowed(upTo(10));
  send('pointerdown', 0);
  send('pointermove', 3);
  await nextFrame();
  at(3, 10);
  chart.update(upTo(12));
  send('pointermove', 4);
  await nextFrame();
  at(4, 12);
  send('pointerup', 4);
});

test('a window the data has left behind keeps its width under a handle, and a domain turned round ends the drag', async () => {
  const domain = (lo: number, hi: number) => ({ x: { domain: [lo, hi] as [number, number], label: '' } });
  for (const use of [[navigator()], [zoom({ min: 1 }), navigator()]]) {
    const low = windowed({ ...VIEW, use });
    low.send('pointerdown', 4);
    low.chart.update(domain(7, 17));
    low.send('pointermove', 8);
    await nextFrame();
    low.at(8, 9);
    low.send('pointerup', 8);
    const high = windowed({ view: { x: [8, 10] }, use });
    high.send('pointerdown', 10);
    high.chart.update(domain(0, 5));
    high.send('pointermove', 4);
    await nextFrame();
    high.at(3, 4);
    high.send('pointerup', 4);
  }
  const { chart, send, x, onViewChange } = windowed(VIEW);
  send('pointerdown', 5);
  chart.update(domain(10, 0));
  const was = x();
  send('pointermove', 8);
  await nextFrame();
  expect(x()).toEqual(was);
  expect(onViewChange).not.toHaveBeenCalled();
});

test('a lift where the hand was moves nothing, though the data under it has changed', async () => {
  const { chart, send, at } = windowed({ ...upTo(10), ...VIEW });
  const { clientX } = send('pointerdown', 8);
  await nextFrame();
  at(7, 9);
  chart.update(upTo(12));
  send('pointerup', 0, { clientX });
  await nextFrame();
  at(7, 9);
});

test('Escape before the drag has begun drops the press, and a finger held long still centres on its lift', async () => {
  const { send, at, onViewChange } = windowed(VIEW);
  for (const [x, init] of [
    [6, {}],
    [1, TOUCH],
  ] as const) {
    send('pointerdown', x, init);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (x === 6) send('pointermove', 9, init);
    send('pointerup', x === 6 ? 9 : 1, init);
    await nextFrame();
  }
  at(4, 6);
  expect(onViewChange).not.toHaveBeenCalled();
  const now = vi.spyOn(performance, 'now');
  try {
    now.mockReturnValue(1000);
    send('pointerdown', 8, TOUCH);
    now.mockReturnValue(3000);
    send('pointerup', 8, TOUCH);
  } finally {
    now.mockRestore();
  }
  at(7, 9);
});

test('a press ends as the chart loses its size or its x turns round, with a move queued or a lift still to come', async () => {
  const back = { width: 300, height: 300, x: { domain: [0, 10] as [number, number], label: '' } };
  for (const change of [
    { width: 0 },
    { height: 0 },
    { x: { domain: [10, 0] as [number, number], label: '' } },
  ] as Partial<Options>[]) {
    const { chart, c, send, at, onViewChange } = windowed({ ...VIEW, use: [zoom(), navigator()] });
    const idle = async () => {
      await nextFrame();
      await turn();
      expect(onViewChange).not.toHaveBeenCalled();
      expect(c.drag.active).toBe(false);
      at(4, 6);
    };
    for (const later of [false, true]) {
      send('pointerdown', 5);
      send('pointermove', 7);
      chart.update(change);
      if (later) await nextFrame();
      chart.update(back);
      await idle();
      send('pointermove', 8);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      send('pointerup', 8);
      await idle();
    }
    const { clientX } = send('pointerdown', 8, TOUCH);
    chart.update(change);
    send('pointerup', 0, { ...TOUCH, clientX: clientX + 1 });
    chart.update(back);
    await idle();
  }
});

test('an app that turns x back as it hears of the layout finds no drag left, before the strip or after it', async () => {
  const ways = (lo: number, hi: number) => ({ x: { domain: [lo, hi] as [number, number], label: '' } });
  for (const first of [true, false]) {
    let turned = false;
    const heard = onLayout(() => {
      if (!turned) return;
      turned = false;
      got.chart.update(ways(0, 10));
    });
    const got = windowed({ ...VIEW, use: first ? [heard, navigator()] : [navigator(), heard] });
    got.send('pointerdown', 5);
    got.send('pointermove', 7);
    turned = true;
    got.chart.update(ways(10, 0));
    expect(got.c.domain().x).toEqual([0, 10]);
    await nextFrame();
    await turn();
    got.at(4, 6);
    expect(got.onViewChange).not.toHaveBeenCalled();
    expect(got.c.drag.active).toBe(false);
  }
});

test('a feature taken away in the middle of its drag leaves the chart to the others', async () => {
  for (const [kind, by] of [
    [brush(), 'brush'],
    [zoom({ drag: 'pan' }), 'zoom'],
  ] as const) {
    let gone!: () => void;
    const wrapped: Feature = chart => {
      const f = kind(chart);
      let there = true;
      gone = () => ((there = false), f.destroy());
      return { update: () => there && f.update?.(), destroy: () => there && gone() };
    };
    const { c, el, send } = windowed({ ...VIEW, use: [wrapped, navigator()] });
    pressRoot(el, 'pointerdown', 100, 100);
    pressRoot(el, 'pointermove', 150, 100);
    expect(c.drag.active, by).toBe(true);
    send('pointerdown', 5, { pointerId: 2 });
    send('pointermove', 7, { pointerId: 2 });
    gone();
    expect(c.drag.active, by).toBe(true);
    send('pointerup', 7, { pointerId: 2 });
    await turn();
    expect(c.drag.active, by).toBe(false);
  }
});

test("the drag is the chart's until every finger that drags has gone", async () => {
  const { c, el, send } = windowed({ ...VIEW, use: [zoom(), navigator()] });
  const finger = (pointerId: number) => ({ ...TOUCH, pointerId });
  send('pointerdown', 5, finger(1));
  expect(c.drag.active).toBe(false);
  send('pointermove', 7, finger(1));
  expect(c.drag.active).toBe(true);
  pressRoot(el, 'pointerdown', 150, 100, finger(2));
  pressRoot(el, 'pointerup', 150, 100, finger(2));
  await turn();
  expect(c.drag.active).toBe(true);
  pressRoot(el, 'pointerdown', 120, 100, finger(2));
  pressRoot(el, 'pointerdown', 180, 100, finger(3));
  send('pointerup', 7, finger(1));
  await turn();
  expect(c.drag.active).toBe(true);
  pressRoot(el, 'pointerup', 120, 100, finger(2));
  pressRoot(el, 'pointerup', 180, 100, finger(3));
  await turn();
  expect(c.drag.active).toBe(false);
});

test('an app that destroys or empties the chart as it hears of the window breaks nothing, with frames or without', async () => {
  const raf = window.requestAnimationFrame;
  try {
    for (const frames of [true, false])
      for (const react of ['destroy', 'empty'] as const)
        for (const [at, to, init] of [
          [1, 3, TOUCH],
          [1, 1, TOUCH],
          [6, 9, {}],
          [8, 8, {}],
        ] as const) {
          const got = windowed({
            ...VIEW,
            onViewChange: () => (react === 'destroy' ? got.chart.destroy() : got.chart.update({ marks: [] })),
          });
          if (!frames) window.requestAnimationFrame = undefined as never;
          got.send('pointerdown', at, init);
          if (to !== at) got.send('pointermove', (at + to) / 2, init);
          got.send('pointerup', to, init);
          window.requestAnimationFrame = raf;
          await nextFrame();
          await turn();
          expect(got.c.drag.active).toBe(false);
        }
  } finally {
    window.requestAnimationFrame = raf;
  }
});

test('a lost focus and a mouse menu end the drag where it is; the right button starts none', async () => {
  for (const how of ['blur', 'menu']) {
    const { send, at } = windowed(VIEW);
    send('pointerdown', 5);
    send('pointermove', 7);
    if (how === 'blur') window.dispatchEvent(new Event('blur'));
    else expect(menu().defaultPrevented).toBe(false);
    send('pointermove', 3);
    await nextFrame();
    at(6, 8);
  }
  const { drag, at } = windowed(VIEW);
  await drag([5, 8], { button: 2 });
  at(4, 6);
});

test('a handle answers a finger further out than a mouse, and two near each other leave the middle free', async () => {
  const px = (n: number, w: number) => (n / w) * 10;
  for (const [init, off, moved] of [
    [{}, 11, true],
    [{}, 15, false],
    [TOUCH, 20, true],
  ] as const) {
    const { drag, x, canvas } = windowed(VIEW);
    const out = px(off, canvas().clientWidth);
    await drag([6 + out, 8 + out], init);
    expect(Math.abs(x()[0] - 4) < 1e-6, `${off}`).toBe(moved);
    if (moved) expect(x()[1]).toBeCloseTo(8, 5);
  }
  const near = windowed(VIEW);
  const w = px(20, near.canvas().clientWidth);
  near.chart.update({ view: { x: [4, 4 + w] } });
  await near.drag([4 + w / 2, 6 + w / 2], TOUCH);
  near.at(6, 6 + w);
});

test('the limits of zoom() hold the handles on a log x and a reversed one, in real units, from either side', async () => {
  const marks = [line({ x: [1, 10, 100, 1000, 10_000], y: [0, 1, 0, 1, 0], color: RED })];
  const use = [zoom({ min: 50, max: 900 }), navigator()];
  const l = windowed({ marks, x: log({ domain: [1, 10_000], label: '' }), view: { x: [100, 500] }, use });
  const real = () => l.x().map(v => 10 ** v);
  await l.drag([Math.log10(500), 3.9]);
  expect(real()[0]).toBeCloseTo(100, 3);
  expect(real()[1]).toBeCloseTo(1000, 3);
  await l.drag([2, 2.99]);
  expect(real()[0]).toBeCloseTo(950, 3);
  const r = windowed({
    x: { domain: [10, 0], label: '' },
    view: { x: [6, 4] },
    use: [zoom({ min: 1, max: 4 }), navigator()],
  });
  await r.drag([4, 0.5]);
  r.at(6, 2);
  await r.drag([6, 2.2]);
  r.at(3, 2);
});

/** The three sliders of a strip, and a key pressed on one of them. */
const keyed = (options: Partial<Options> = {}) => {
  const got = windowed(options);
  const sliders = [...got.box.querySelectorAll<HTMLElement>('[role=slider]')];
  const press = (i: number, key: string, init: KeyboardEventInit = {}) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...init });
    sliders[i]!.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const said = () =>
    sliders.map(e => ['now', 'min', 'max', 'text'].map(k => e.getAttribute(`aria-value${k}`)).join(' | '));
  return { ...got, sliders, press, said };
};

test('three sliders, in order from the start, say the window as shares of the whole and as the values at its ends', async () => {
  const { box, sliders, said, press, chart } = keyed(VIEW);
  expect(box.closest('[aria-hidden]')).toBeNull();
  expect(sliders.map(e => e.getAttribute('aria-label'))).toEqual([
    'Start of the range shown',
    'Range shown',
    'End of the range shown',
  ]);
  expect(said()).toEqual(['40 | 0 | 59.6 | 4', '40 | 0 | 80 | 4 to 6', '60 | 40.4 | 100 | 6']);
  press(0, 'ArrowRight');
  await nextFrame();
  expect(said()).toEqual(['41 | 0 | 59.6 | 4.1', '41 | 0 | 81 | 4.1 to 6', '60 | 41.4 | 100 | 6']);
  chart.update({ view: undefined });
  expect(said()).toEqual(['0 | 0 | 99.6 | 0', '0 | 0 | 0 | 0 to 10', '100 | 0.4 | 100 | 10']);
});

test('every key moves its slider by a hundredth, a tenth or to the end, and stops at the limits', async () => {
  const px = 10 / made().canvas().clientWidth;
  const steps: [slider: number, key: string, lo: number, hi: number][] = [
    [0, 'ArrowRight', 4.1, 6],
    [0, 'ArrowUp', 4.1, 6],
    [0, 'ArrowLeft', 3.9, 6],
    [0, 'ArrowDown', 3.9, 6],
    [0, 'PageUp', 5, 6],
    [0, 'PageDown', 3, 6],
    [0, 'Home', 0, 6],
    [0, 'End', 6 - px, 6],
    [1, 'ArrowRight', 4.1, 6.1],
    [1, 'ArrowUp', 4.1, 6.1],
    [1, 'ArrowLeft', 3.9, 5.9],
    [1, 'ArrowDown', 3.9, 5.9],
    [1, 'PageUp', 5, 7],
    [1, 'PageDown', 3, 5],
    [1, 'Home', 0, 2],
    [1, 'End', 8, 10],
    [2, 'ArrowRight', 4, 6.1],
    [2, 'ArrowUp', 4, 6.1],
    [2, 'ArrowLeft', 4, 5.9],
    [2, 'ArrowDown', 4, 5.9],
    [2, 'PageUp', 4, 7],
    [2, 'PageDown', 4, 5],
    [2, 'Home', 4, 4 + px],
    [2, 'End', 4, 10],
  ];
  for (const [i, key, lo, hi] of steps) {
    const { press, x, onViewChange } = keyed(VIEW);
    expect(press(i, key), `${i} ${key}`).toBe(true);
    await nextFrame();
    expect(x()[0], `${i} ${key}`).toBeCloseTo(lo, 5);
    expect(x()[1], `${i} ${key}`).toBeCloseTo(hi, 5);
    expect(onViewChange, `${i} ${key}`).toHaveBeenCalledTimes(1);
  }
});

test('keys act at once and add up, reach the whole, and leave alone the ones that are not theirs', async () => {
  const { press, at, c, onViewChange, send } = keyed(VIEW);
  for (const key of ['Tab', 'Enter', ' ', 'a', 'Escape']) expect(press(1, key), key).toBe(false);
  for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }])
    expect(press(1, 'ArrowRight', init)).toBe(false);
  await nextFrame();
  expect(onViewChange).not.toHaveBeenCalled();
  for (let i = 0; i < 3; i++) press(1, 'ArrowRight');
  at(4.3, 6.3);
  expect(onViewChange).toHaveBeenCalledTimes(3);
  send('pointerdown', 5);
  expect(press(1, 'Home')).toBe(false);
  send('pointerup', 5);
  press(0, 'Home');
  press(2, 'End');
  await nextFrame();
  at(0, 10);
  expect(c.windowed('x')).toBe(false);
});

test('the limits a slider tells are where its keys stop, with zoom() and without', async () => {
  const px = 100 / made().canvas().clientWidth;
  const marks = [line({ x: [1, 10, 100, 1000, 10_000], y: [0, 1, 0, 1, 0], color: RED })];
  for (const [options, bounds] of [
    [VIEW, [0, 60 - px, 0, 80, 40 + px, 100]],
    [{ ...VIEW, use: [zoom({ min: 1, max: 4 }), navigator()] }, [20, 50, 0, 80, 50, 80]],
    [{}, [0, 100 - px, 0, 0, px, 100]],
    [
      {
        marks,
        x: log({ domain: [1, 10_000], label: '' }),
        view: { x: [100, 500] as [number, number] },
        use: [zoom({ min: 50, max: 900 }), navigator()],
      },
      undefined,
    ],
  ] as [Partial<Options>, number[] | undefined][]) {
    const { sliders } = keyed(options);
    const told = sliders.flatMap(e => ['min', 'max'].map(k => +e.getAttribute(`aria-value${k}`)!));
    bounds?.forEach((v, i) => expect(told[i], `${i}`).toBeCloseTo(v, 1));
    for (const i of [0, 1, 2])
      for (const [j, key] of ['Home', 'End'].entries()) {
        const { press, sliders } = keyed(options);
        press(i, key);
        expect(+sliders[i]!.getAttribute('aria-valuenow')!, `${i} ${key}`).toBeCloseTo(told[i * 2 + j]!, 1);
      }
  }
});

test('a key leaves alone a drag on the plot, and what the brush has picked so far', async () => {
  for (const [kind, active] of [
    [brush({ onSelect: () => {} }), 'brush'],
    [zoom({ drag: 'pan' }), 'pan'],
  ] as const) {
    const { el, c, press, onViewChange } = keyed({ ...VIEW, use: [kind, navigator()] });
    pressRoot(el, 'pointerdown', 100, 100);
    pressRoot(el, 'pointermove', 150, 100);
    onViewChange.mockClear();
    expect(press(1, 'ArrowRight'), active).toBe(false);
    expect(onViewChange, active).not.toHaveBeenCalled();
    expect(c.drag.active, active).toBe(true);
    pressRoot(el, 'pointerup', 150, 100);
    await turn();
    expect(press(1, 'ArrowRight'), active).toBe(true);
  }
});

test('a key just after new data leaves follow() at the end of it', async () => {
  const { chart, press, x } = keyed({
    ...upTo(100),
    view: { x: [60, 100] },
    use: [follow(), navigator()],
  });
  chart.update(upTo(102));
  press(0, 'ArrowRight');
  await twoFrames();
  expect(x()[1]).toBeCloseTo(102, 5);
  chart.update(upTo(110));
  await twoFrames();
  expect(x()[1]).toBeCloseTo(110, 5);
});

test('the limits of zoom() hold the keys, and on an x turned round the start is still the left end', async () => {
  const use = [zoom({ min: 1, max: 4 }), navigator()];
  const a = keyed({ ...VIEW, use });
  a.press(0, 'End');
  await nextFrame();
  a.at(5, 6);
  a.press(2, 'End');
  await nextFrame();
  a.at(5, 9);
  const r = keyed({ x: { domain: [10, 0], label: '' }, view: { x: [6, 4] } });
  expect(r.said()[0]).toBe('40 | 0 | 59.6 | 6');
  r.press(0, 'ArrowRight');
  await nextFrame();
  r.at(5.9, 4);
});

test('a slider says a date, a number in the locale, a category, and what the format of the axis writes', () => {
  const says = (x: Options['x'], view: [number, number], options: Partial<Options> = {}) =>
    keyed({ x, view: { x: view }, ...options })
      .said()
      .map(s => s.split(' | ')[3]);
  const day = (d: number, h = 0) => Date.UTC(2026, 0, d, h);
  const year = time({ domain: [day(1), day(366)], label: '' });
  expect(says(year, [day(5), day(40)])).toEqual(['2026-01-05', '2026-01-05 to 2026-02-09', '2026-02-09']);
  const week = time({ domain: [day(1), day(8)], label: '' });
  expect(says(week, [day(2, 6), day(3)])[0]).toContain('06:00');
  expect(says(year, [day(5), day(40)], { locale: 'de' })[0]).toContain('Jan. 2026');
  const wide = { domain: [0, 10_000] as [number, number], label: '' };
  expect(says(wide, [1234.4, 5000], { locale: 'de' })[0]).toBe('1.234');
  expect(says({ domain: [0, 1], label: '' }, [0.1 + 0.2, 0.5])[0]).toBe('0.3');
  expect(says({ ...wide, format: v => `${v} km` }, [2000, 5000])[1]).toBe('2000 km to 5000 km');
  const named = band({ categories: ['a', 'b', 'c', 'd'], label: '' });
  expect(
    says(named, [0.5, 2.5], {
      marks: [bar({ x1: [-0.4, 0.6, 1.6, 2.6], x2: [0.4, 1.4, 2.4, 3.4], y: [1, 1, 1, 1], color: RED })],
    })[2],
  ).toBe('c');
  const marks = [line({ x: [1, 10, 10_000], y: [0, 1, 0], color: RED })];
  const tens = log({ domain: [1, 10_000], label: '' });
  expect(says(tens, [1.5, 123.456], { marks })[1]).toBe('1.5 to 123.5');
  const { chart, said } = keyed({ x: wide, view: { x: [1234, 5000] } });
  chart.update({ locale: 'de' });
  expect(said()[0]).toContain('1.234');
  chart.update({ x: { ...wide, format: v => `${v} km` } });
  expect(said()[0]).toContain('1234 km');
});

test('a focused slider shows a ring, keeps the focus as the window moves, and is out of reach with no strip', async () => {
  const { chart, sliders, press } = keyed(VIEW);
  for (const [i, e] of sliders.entries()) {
    e.focus({ focusVisible: true } as FocusOptions);
    expect(document.activeElement).toBe(e);
    expect(getComputedStyle(e).outlineStyle).not.toBe('none');
    press(i, 'ArrowRight');
    await nextFrame();
    expect(document.activeElement).toBe(e);
  }
  expect(sliders[1]!.style.outlineOffset).toBe('');
  chart.update({ view: { x: [4, 4.01] } });
  expect(sliders[1]!.style.outlineOffset).toBe('3px');
  chart.update({ height: 100 });
  sliders[0]!.focus();
  expect(document.activeElement).not.toBe(sliders[0]);
});

test('two ends that differ read apart as far as the step of a key, a repeated hour included, and one that does not is said once', () => {
  const at = (h: number, m = 0, s = 0, ms = 0) => Date.UTC(2026, 10, 1, h, m, s, ms);
  const says = (o: Partial<Parameters<typeof time>[0]>, domain: [number, number], view: [number, number]) =>
    keyed({ x: time({ domain, label: '', ...o } as Parameters<typeof time>[0]), view: { x: view } })
      .said()
      .map(s => s.split(' | ')[3]);
  const minute = [at(0, 0, 59), at(0, 50, 59)] as [number, number];
  expect(says({}, minute, [at(0, 1, 29), at(0, 1, 59)])[1]).toBe(
    '2026-11-01 00:01:29 to 2026-11-01 00:01:59',
  );
  const short = [at(0), at(0, 0, 50)] as [number, number];
  expect(says({}, short, [at(0, 0, 1, 500), at(0, 0, 2)])[0]).toBe('2026-11-01 00:00:01.500');
  const night = [at(0), at(10)] as [number, number];
  expect(says({ timeZone: 'America/New_York' }, night, [at(5, 30), at(6, 30)])[1]).toBe(
    '2026-11-01 01:30 UTC-04:00 to 2026-11-01 01:30 UTC-05:00',
  );
  for (const [a, b, text] of [
    [at(5, 55), at(6, 5), '2026-11-01 01:55 UTC-04:00 to 2026-11-01 01:05 UTC-05:00'],
    [at(5, 5), at(6, 55), '2026-11-01 01:05 to 2026-11-01 01:55'],
    [at(7), at(7, 30), '2026-11-01 02:00 to 2026-11-01 02:30'],
  ] as const)
    expect(says({ timeZone: 'America/New_York' }, night, [a, b])[1]).toBe(text);
  expect(says({ timeZone: 'America/New_York' }, [at(10), at(0)], [at(6, 5), at(5, 55)])[1]).toBe(
    '2026-11-01 01:05 UTC-05:00 to 2026-11-01 01:55 UTC-04:00',
  );
  const hour = [at(5, 35), at(6, 25)] as [number, number];
  expect(says({ timeZone: 'America/New_York' }, hour, [at(5, 59, 45), at(6, 0, 15)])[1]).toBe(
    '2026-11-01 01:59:45 UTC-04:00 to 2026-11-01 01:00:15 UTC-05:00',
  );
  expect(says({ timeZone: 'America/New_York' }, night, [at(5), at(8)])[0]).toBe('2026-11-01 01:00');
  expect(says({ unit: 'day' }, night, [at(5), at(6)])[1]).toBe('2026-11-01');
});

test('a slider says the category at the edge of the window from its inside, and follows a domain that grows', () => {
  const categories = Array.from({ length: 10 }, (_, i) => `c${i}`);
  const marks = [
    bar({
      x1: categories.map((_, i) => i - 0.4),
      x2: categories.map((_, i) => i + 0.4),
      y: categories.map(() => 1),
      color: RED,
    }),
  ];
  const named = keyed({ x: band({ categories, label: '' }), marks });
  expect(named.said()[1]).toContain('c0 to c9');
  named.press(2, 'PageDown');
  expect(named.said()[2]).toContain('c8');
  named.chart.update({ view: { x: [1.5, 2.5] } });
  expect(named.said()[1]!.split(' | ')[3]).toBe('c2');
  const { chart, said } = keyed({
    x: { domain: [-1, 1], label: '' },
    view: { x: [-0.00001, 0.5] },
    locale: 'en',
  });
  expect(said()[0]!.split(' | ')[3]).toBe('0');
  chart.update({ x: { domain: [-0.0001, 0.6], label: '' }, view: { x: [0.12345, 0.5] } });
  expect(said()[0]).toContain('0.1235');
  chart.update({ x: { domain: [0, 1000], label: '' }, view: { x: [0.12345, 500] } });
  expect(said()[0]!.split(' | ')[3]).toBe('0');
});

test('data that grows alone changes how finely a slider says a number', () => {
  const to = (end: number) => ({ marks: [line({ x: [0, end], y: [0, 1], color: RED })] });
  const x = { domain: 'data', label: '' } as const;
  const { chart, said } = keyed({ x, ...to(0.4), view: { x: [0.12345, 0.4] } });
  expect(said()[0]).toContain('0.1235');
  chart.update(to(1000));
  expect(said()[0]!.split(' | ')[3]).toBe('0');
  const t0 = Date.UTC(2026, 0, 1);
  const until = (t: number) => ({ marks: [line({ x: [t0, t], y: [0, 1], color: RED })] });
  const days = keyed({ x: time({ label: '' }), ...until(t0 + 3e4) });
  days.chart.update(until(Date.UTC(2027, 0, 1)));
  expect(days.said()[2]!.split(' | ')[3]).toBe('2027-01-01');
});

test('a key in the frame of a turn of the wheel starts from what the wheel asked for, on its own chart alone', async () => {
  const use = [zoom({ wheel: 'plain' }), navigator()];
  const wheel = (c: Internals) => {
    const r = c.root.getBoundingClientRect();
    const [clientX, clientY] = [r.left + 150, r.top + 100];
    c.root.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX, clientY }),
    );
  };
  const alone = keyed({ ...VIEW, use });
  wheel(alone.c);
  await twoFrames();
  const [lo, hi] = alone.x();
  expect(hi - lo).toBeLessThan(1.9);
  const both = keyed({ ...VIEW, use });
  const other = keyed({ ...VIEW, use });
  wheel(both.c);
  wheel(other.c);
  both.press(1, 'ArrowRight');
  both.at(lo + 0.1, hi + 0.1);
  expect(other.onViewChange).not.toHaveBeenCalled();
  await twoFrames();
  both.at(lo + 0.1, hi + 0.1);
  expect(both.onViewChange).toHaveBeenCalledTimes(2);
  other.at(lo, hi);
  wheel(both.c);
  await twoFrames();
  expect(both.onViewChange).toHaveBeenCalledTimes(3);

  wheel(both.c);
  both.press(1, 'ArrowRight');
  wheel(both.c);
  both.chart.destroy();
  await twoFrames();
  expect(both.onViewChange).toHaveBeenCalledTimes(5);

  const [byX, byY] = [zoom({ wheel: 'plain' }), zoom({ wheel: 'ctrl', axes: 'y' })];
  for (const zooms of [
    [byX, byY],
    [byY, byX],
  ]) {
    const two = keyed({ ...VIEW, use: [...zooms, navigator()] });
    wheel(two.c);
    two.press(1, 'ArrowRight');
    await twoFrames();
    two.at(lo + 0.1, hi + 0.1);
  }

  const live = keyed({ ...upTo(100), view: { x: [10, 20] }, use: [follow(), ...use] });
  wheel(live.c);
  live.press(1, 'End');
  await twoFrames();
  live.chart.update(upTo(101));
  await twoFrames();
  expect(live.x()[1]).toBeCloseTo(101, 5);

  for (const react of [{ width: 0 }, { height: 100 }, undefined]) {
    const onViewChange = vi.fn(() => (react ? got.chart.update(react) : got.chart.destroy()));
    const got: ReturnType<typeof keyed> = keyed({ ...VIEW, use, onViewChange });
    wheel(got.c);
    got.press(1, 'ArrowRight');
    await twoFrames();
    expect(onViewChange, JSON.stringify(react)).toHaveBeenCalledTimes(1);
  }
});

const plotOf = (el: HTMLElement) => {
  const c = el.querySelector('canvas')!;
  return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
};
const pictureOf = async (chart: Parameters<typeof toBlob>[0]) =>
  (await decode(await toBlob(chart, { scale: 1 }))).all;
const alike = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
  a.length === b.length && a.every((v, i) => v === b[i]);
const SHOWN = {
  view: { x: [2, 6] as [number, number] },
  x: { domain: [0, 10] as [number, number], label: 'Day' },
};
const plain = (options: Partial<Options> = {}) => pictureOf(made({ use: [] as Feature[], ...options }).chart);

test('the PNG is that of the chart without a strip, and the chart on the page stays as it was', async () => {
  const marks = [slope('named'), dots({ x: [4], y: [0.5], r: [6], color: BLUE })];
  const { el, c, chart, shown, stain, stained } = made({ ...SHOWN, marks, use: [legend(), navigator()] });
  const axis = () => [...el.querySelectorAll('div')].map(d => d.style.cssText + d.textContent).join('|');
  const hits = () =>
    JSON.stringify(
      Array.from({ length: 60 }, (_, i) => c.hit(150, i * 5, 20)).map(h => h && [h.x, h.y, h.distance]),
    );
  expect(hits()).toMatch(/\d/);
  const was = [JSON.stringify(c.margin()), axis(), hits()];
  const live = plotOf(el);
  stain();
  const picture = await pictureOf(chart);
  expect(alike(picture, await plain({ ...SHOWN, marks, use: [legend()] }))).toBe(true);
  expect([JSON.stringify(c.margin()), axis(), hits()]).toEqual(was);
  expect(alike(plotOf(el), live)).toBe(true);
  expect(shown()).toBe(true);
  expect(stained()).toBe(true);
});

test('a chart too low for its strip gives the picture it shows', async () => {
  const { chart, shown } = made({ height: 120 });
  expect(shown()).toBe(false);
  expect(alike(await pictureOf(chart), await plain({ height: 120 }))).toBe(true);
});

test('the app hears nothing of the PNG, and a tooltip and a selection stay', async () => {
  const heard = vi.fn();
  const { el, c, chart } = made({
    ...SHOWN,
    marks: [slope('named')],
    selected: [{ id: 'named', rows: [1] }],
    onViewChange: heard,
    use: [
      navigator(),
      onLayout(heard),
      onHover(heard),
      onClick(heard),
      brush({ onSelect: heard }),
      geometry(heard),
      tooltip({ mode: 'x', title: String, value: String }),
    ],
  });
  hover(el, 150, 100);
  await twoFrames();
  const tip = tipBoxOf(el)!;
  expect(shows(tip)).toBe(true);
  const [css, live] = [tip.style.cssText, plotOf(el)];
  expect(heard).toHaveBeenCalled();
  heard.mockClear();
  await toBlob(chart);
  await twoFrames();
  expect(heard).not.toHaveBeenCalled();
  expect(tip.style.cssText).toBe(css);
  expect(c.windowed('x')).toBe(true);
  expect(alike(plotOf(el), live)).toBe(true);
});

const bars = (y: number) => [bar({ x1: [1, 6], x2: [4, 9], y1: [0, 0], y2: [y, 1 - y], color: RED })];
test.each<[string, Parameters<typeof animate>[0], ((y: number) => Mark[])?]>([
  ['an entrance that uncovers', {}],
  ['an entrance that fades', { enter: 'fade' }],
  ['a cross-fade', {}, y => [line({ x: [0, 10], y: [y, y], color: RED, width: 4 })]],
  ['a move', {}, bars],
])('%s goes on through the PNG, which prints its end', async (_, how, change) => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const first = change?.(0.2) ?? bars(0.2);
  const last = change?.(0.7) ?? first;
  for (const wait of [0, 100]) {
    const { el, c, chart } = made({ marks: first, use: [animate({ duration: 600, ...how }), navigator()] });
    if (change) {
      vi.advanceTimersByTime(700);
      chart.update({ marks: last });
    }
    vi.advanceTimersByTime(wait);
    const live = plotOf(el);
    const end = await plain({ marks: last });
    for (let i = 0; i < 2; i++) {
      expect(alike(await pictureOf(chart), end), `${wait}`).toBe(true);
      expect(alike(plotOf(el), live), `${wait}`).toBe(true);
    }
    expect(settles.get(c)?.()).toBeInstanceOf(Promise);
    vi.advanceTimersByTime(200);
    const later = plotOf(el);
    expect(alike(later, live)).toBe(false);
    vi.advanceTimersByTime(700);
    expect(settles.get(c)?.()).toBeUndefined();
    const still = plotOf(made({ marks: last }).el);
    expect(alike(later, still)).toBe(false);
    expect(alike(plotOf(el), still)).toBe(true);
  }
});

/** A mark whose nth paint from fail(n) throws, and with fail(n, m) the mth after it too; fail() gives how many throws are left. */
const failingPaint = () => {
  let left: number[] = [];
  const failing: Mark = {
    type: 'failing',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({
      paint: () => {
        if (!left.length || --left[0]!) return;
        left.shift();
        throw new Error('paint failed');
      },
    }),
  };
  const fail = (...at: number[]) => {
    if (at.length) left = at;
    return left.length;
  };
  return { failing, fail };
};

test('a paint that throws, or a picture too large, leaves the chart as it was, also part-way through an entrance', async () => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const { failing, fail } = failingPaint();
  const { el, c, chart, shown } = made({
    marks: [failing, slope()],
    use: [animate({ duration: 600 }), navigator()],
  });
  for (const wait of [100, 700]) {
    vi.advanceTimersByTime(wait);
    const [live, margin] = [plotOf(el), c.margin()];
    const same = () => {
      expect(c.margin()).toEqual(margin);
      expect(shown()).toBe(true);
      expect(alike(plotOf(el), live), `${wait}`).toBe(true);
    };
    fail(1);
    await expect(toBlob(chart)).rejects.toThrow('paint failed');
    expect(fail()).toBe(0);
    same();
    await expect(toBlob(chart, { scale: 1e6 })).rejects.toThrow('the picture would be');
    same();
    fail(3);
    await toBlob(chart);
    expect(fail()).toBe(0);
    same();
  }
});

test('a chart whose axis text leaves no room without the strip gives no picture, and stays as it was', async () => {
  const y = {
    label: '',
    domain: [0, 1],
    scale: (_: unknown, _extent: unknown, room?: { length: number }) => ({
      lo: 0,
      hi: 1,
      ticks: [{ value: 0, label: room && room.length > 240 ? 'W'.repeat(60) : '0' }],
    }),
  };
  const { el, c, chart, shown } = made({ y: y as unknown as Options['y'] });
  const [live, margin] = [plotOf(el), c.margin()];
  await expect(toBlob(chart)).rejects.toThrow('the chart has no room to draw');
  expect(c.margin()).toEqual(margin);
  expect(shown()).toBe(true);
  expect(alike(plotOf(el), live)).toBe(true);
});

test('after a PNG taken during a move the next change moves as if none had been taken', async () => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const both = [false, true].map(taken => {
    const got = made({ marks: bars(0.2), use: [animate({ duration: 600 }), navigator()] });
    return { ...got, taken };
  });
  const change = (y: number) => both.forEach(({ chart }) => chart.update({ marks: bars(y) }));
  vi.advanceTimersByTime(700);
  change(0.7);
  vi.advanceTimersByTime(100);
  for (const { chart, taken } of both) if (taken) await toBlob(chart);
  vi.advanceTimersByTime(700);
  const before = plotOf(both[1]!.el);
  change(0.3);
  vi.advanceTimersByTime(100);
  const [one, other] = both.map(({ el }) => plotOf(el));
  expect(alike(one!, before)).toBe(false);
  expect(alike(one!, plotOf(made({ marks: bars(0.3) }).el))).toBe(false);
  expect(alike(one!, other!)).toBe(true);
});

test('a move whose chart fails to paint as it is put back after a PNG goes on without the layout of the picture', async () => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const { failing, fail } = failingPaint();
  const { el, chart } = made({
    marks: [failing, ...bars(0.2)],
    use: [animate({ duration: 600 }), navigator()],
  });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [failing, ...bars(0.7)] });
  vi.advanceTimersByTime(100);
  fail(3);
  await toBlob(chart);
  expect(fail()).toBe(0);
  const under = () => plotOf(el).slice(-300 * 40 * 4);
  const live = under();
  vi.advanceTimersByTime(200);
  expect(alike(under(), live)).toBe(true);
  vi.advanceTimersByTime(700);
  expect(alike(plotOf(el), plotOf(made({ marks: bars(0.7) }).el))).toBe(true);
});

test('a move whose chart fails to paint twice as it is put back after a PNG shows its end from the next frame', async () => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const { failing, fail } = failingPaint();
  const { el, chart } = made({
    marks: [failing, ...bars(0.2)],
    use: [animate({ duration: 600 }), navigator()],
  });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [failing, ...bars(0.7)] });
  vi.advanceTimersByTime(100);
  fail(3, 2);
  await expect(toBlob(chart)).rejects.toThrow('paint failed');
  expect(fail()).toBe(0);
  const end = plotOf(made({ marks: bars(0.7) }).el);
  for (const wait of [20, 700]) {
    vi.advanceTimersByTime(wait);
    expect(alike(plotOf(el), end), `${wait}`).toBe(true);
  }
});

test('a scale that throws as the chart is put back after a PNG leaves the chart as it was', async () => {
  let armed = false;
  const scale = (_: unknown, _extent: unknown, room?: { length: number }) => {
    if (armed && room && room.length < 240) {
      armed = false;
      throw new Error('scale failed');
    }
    return { lo: 0, hi: 1, ticks: [{ value: 0, label: '0' }] };
  };
  const { el, c, chart, shown } = made({ y: { domain: [0, 1], label: '', scale } });
  const [live, margin] = [plotOf(el), c.margin()];
  armed = true;
  await toBlob(chart);
  expect(armed).toBe(false);
  expect(c.margin()).toEqual(margin);
  expect(shown()).toBe(true);
  expect(alike(plotOf(el), live)).toBe(true);
});

test('a chart that fails to paint twice as it is put back after a PNG reports it, and keeps the room of its strip', async () => {
  const { failing, fail } = failingPaint();
  const { el, c, chart, shown } = made({ marks: [failing, slope()] });
  const [live, margin] = [plotOf(el), c.margin()];
  fail(3, 1);
  await expect(toBlob(chart)).rejects.toThrow('paint failed');
  expect(alike(plotOf(el), live)).toBe(true);
  chart.update({ height: 320 });
  expect(c.margin()).toEqual(margin);
  expect(shown()).toBe(true);
});

/** An axis whose text is wider in the picture's taller plot, which so starts further right too. */
const widening = {
  label: '',
  domain: [0, 1] as [number, number],
  scale: (_: unknown, _extent: unknown, room?: { length: number }) => ({
    lo: 0,
    hi: 1,
    ticks: [{ value: 0, label: room && room.length > 240 ? 'WWWWW' : '0' }],
  }),
};
const annotated = (list: NoteOptions[], options: Partial<Options> = {}) => {
  const n = notes(list);
  const got = made({ y: widening, ...options, use: [n, navigator()] });
  /** The parts of the notes, which the axis text is made again beside. */
  const all = () =>
    [...got.el.querySelectorAll<HTMLElement>('div, button')].filter(
      e =>
        e.style.paintOrder === 'stroke' ||
        e.style.borderRadius === '50%' ||
        e.style.transform.startsWith('rotate') ||
        e.style.zIndex === '100',
    );
  const drawn = () =>
    all()
      .filter(e => e.style.zIndex !== '100')
      .map(e => e.outerHTML);
  const html = () => got.el.innerHTML;
  const said = () =>
    [...got.el.querySelectorAll('div')].filter(e => e.style.paintOrder === 'stroke').map(e => e.textContent);
  return { ...got, n, all, drawn, html, said };
};
const alone = (list: NoteOptions[], options: Partial<Options> = {}, scale = 1) =>
  toBlob(made({ y: widening, ...options, use: [notes(list)] }).chart, { scale })
    .then(decode)
    .then(png => png.all);
const shot = async (chart: Parameters<typeof toBlob>[0], scale = 1) =>
  (await decode(await toBlob(chart, { scale }))).all;
const HIGH = Array.from({ length: 14 }, (_, i) => `line ${i}`).join('\n');

test('the notes of a PNG stand on their points across and down, and those of the screen stay the elements they are', async () => {
  const list: NoteOptions[] = [
    { x: 3, y: 0.6, text: 'Peak', ring: true, leader: true, color: BLUE },
    { x: 5, y: 0.2, text: 'Free\ntext' },
    { x: 4, y: 0.4, text: 'W'.repeat(60), ring: true },
  ];
  for (const theme of [light, dark]) {
    const { el, c, chart, all, html } = annotated(list, { ...SHOWN, theme });
    const button = el.querySelector('button')!;
    button.focus();
    const at = () => [c.xPx(3), c.yPx(0.6)];
    const [was, before, point] = [all(), html(), at()];
    for (const scale of [1, 2.5]) {
      const picture = await shot(chart, scale);
      expect(alike(picture, await alone(list, { ...SHOWN, theme }, scale)), `${scale}`).toBe(true);
      expect(html()).toBe(before);
      expect(at()).toEqual(point);
    }
    const other = made({ ...SHOWN, theme, y: widening, use: [notes(list)] }).c;
    expect(other.xPx(3) - point[0]!).toBeGreaterThan(10);
    expect(other.yPx(0.6) - point[1]!).toBeGreaterThan(10);
    expect(all().map((e, i) => e === was[i])).toEqual(was.map(() => true));
    expect(document.activeElement).toBe(button);
  }
});

test.each([
  ['the picture alone', { x: 5, y: 0.5, text: HIGH, ring: true }, true],
  ['the screen alone', { x: 5, y: 0.5, text: 'W'.repeat(21), leader: true, at: 'top' }, false],
] as const)(
  'a note that fits in %s is written there alone, and is on the screen as it was after it',
  async (_, note, taller) => {
    const { el, chart, said, all, html } = annotated([note]);
    expect(said()).toHaveLength(taller ? 0 : 1);
    const button = el.querySelector('button');
    expect(!!button).toBe(taller);
    button?.focus();
    const [was, before] = [all(), html()];
    const picture = await shot(chart);
    expect(alike(picture, await alone([note]))).toBe(true);
    const other = made({ y: widening, use: [notes([note])] });
    expect(other.el.querySelectorAll('button')).toHaveLength(taller ? 0 : 1);
    expect(html()).toBe(before);
    expect(all().map((e, i) => e === was[i])).toEqual(was.map(() => true));
    if (button) expect(document.activeElement).toBe(button);
    await twoFrames();
    expect(html()).toBe(before);
  },
);

test('a note in a PNG keeps the side it has on the screen, and the screen none that only the PNG had', async () => {
  const low: NoteOptions = { x: 5, y: 0.89, text: 'Peak', ring: true };
  const right = await alone([{ ...low, at: 'right' }]);
  expect(alike(right, await alone([low]))).toBe(false);
  const { chart } = annotated([low]);
  expect(alike(await shot(chart), right)).toBe(true);
  await twoFrames();
  expect(alike(await shot(chart), right)).toBe(true);

  const edge: NoteOptions = { x: 8.5, y: 0.95, text: 'Peak', ring: true };
  const got = annotated([edge]);
  await twoFrames();
  const side = () => {
    const e = [...got.el.querySelectorAll('div')].find(d => d.style.paintOrder === 'stroke')!;
    return parseFloat(e.style.left) > got.c.xPx(8.5) ? 'right' : 'left';
  };
  expect(side()).toBe('right');
  expect(alike(await shot(got.chart), await alone([{ ...edge, at: 'left' }]))).toBe(true);
  await twoFrames();
  got.chart.update({ width: 340 });
  expect(side()).toBe('right');
});

test('a capture that fails leaves the notes, the button of a ring with its focus and its open text as they were', async () => {
  const { failing, fail } = failingPaint();
  const list: NoteOptions[] = [
    { x: 5, y: 0.5, text: HIGH, ring: true },
    { x: 8, y: 0.2, text: 'Peak', ring: true },
  ];
  const { el, chart, all, html } = annotated(list, { marks: [failing, slope()] });
  const button = el.querySelector('button')!;
  button.focus();
  const [was, before] = [all(), html()];
  const box = [...el.querySelectorAll('div')].find(e => e.style.zIndex === '100')!;
  expect([box.style.display, box.textContent]).toEqual(['', HIGH]);
  const same = async () => {
    for (let i = 0; i < 2; i++) {
      expect(html()).toBe(before);
      expect(all().map((e, j) => e === was[j])).toEqual(was.map(() => true));
      expect(document.activeElement).toBe(button);
      await twoFrames();
    }
  };
  for (const at of [[1], [2], [3, 1]]) {
    fail(...at);
    await expect(toBlob(chart)).rejects.toThrow('paint failed');
    expect(fail()).toBe(0);
    await same();
  }
  await expect(toBlob(chart, { scale: 1e6 })).rejects.toThrow('the picture would be');
  await same();
  fail(3);
  await toBlob(chart);
  await same();
  const encoder = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(null));
  onTestFinished(() => encoder.mockRestore());
  await expect(toBlob(chart)).rejects.toThrow('could not encode');
  await same();
});

test('notes set, updated or destroyed once the call has taken its picture are not in it, and stand by the layout of the screen', async () => {
  const list: NoteOptions[] = [{ x: 5, y: 0.5, text: HIGH, ring: true }];
  const next: NoteOptions[] = [{ x: 3, y: 0.3, text: 'Next', ring: true }];
  const want = await alone(list);
  const of = (blob: Promise<Blob>) => blob.then(decode).then(png => png.all);

  const set = annotated(list);
  let taken = of(toBlob(set.chart, { scale: 1 }));
  set.n.set(next);
  expect(alike(await taken, want)).toBe(true);
  expect(set.drawn()).toEqual(annotated(next).drawn());

  const updated = annotated(list);
  updated.el.querySelector('button')!.focus();
  taken = of(toBlob(updated.chart, { scale: 1 }));
  updated.chart.update({ height: 360 });
  expect(alike(await taken, want)).toBe(true);
  expect(updated.said()).toHaveLength(14);
  expect(updated.el.querySelector('button')).toBeNull();

  const gone = annotated(list);
  taken = of(toBlob(gone.chart, { scale: 1 }));
  gone.chart.destroy();
  expect(alike(await taken, want)).toBe(true);
  expect(gone.html()).toBe('');
});

/** A mark that runs `act` in each paint from arm() on, with the number of the paint: 1 and 2 are the picture's. */
const acting = () => {
  let at = 0;
  let act: ((paint: number) => void) | undefined;
  const mark: Mark = {
    ...failingPaint().failing,
    prepare: () => ({ paint: () => act?.(++at) }),
  };
  const arm = (next?: typeof act) => {
    at = 0;
    act = next;
  };
  return { mark, arm };
};
/** The parts of the notes on the screen as they are now, and what they are later, each one that is gone as undefined. */
const kept = ({ all }: ReturnType<typeof annotated>) => {
  const parts = all();
  const now = () => parts.map(e => (e.isConnected ? e.outerHTML : undefined));
  return { was: now(), now };
};
const OPENED: NoteOptions[] = [{ x: 5, y: 0.5, text: HIGH, ring: true }];
const NEXT: NoteOptions[] = [{ x: 3, y: 0.3, text: 'Next', ring: true }];

test.each([
  ['the first', [1]],
  ['the second', [2]],
  ['every', [1, 2, 3]],
])(
  'notes the app sets from %s paint of a PNG are in it, and are on the screen only after it, by its layout',
  async (_, paints) => {
    const { mark, arm } = acting();
    for (const [from, to] of [
      [OPENED, OPENED],
      [OPENED, NEXT],
      [OPENED, []],
      [[], NEXT],
      [[], OPENED],
    ]) {
      const got = annotated(from!, { marks: [mark, slope()] });
      const button = got.el.querySelector('button');
      button?.focus();
      const before = got.html();
      expect(before.includes('z-index: 100')).toBe(from === OPENED);
      const { was, now } = kept(got);
      const seen: ReturnType<typeof now>[] = [];
      for (let i = 0; i < 2; i++) {
        arm(at => {
          if (paints.includes(at)) got.n.set(to!.map(n => ({ ...n })));
          if (i) return;
          seen.push(now());
          // The picture's own notes come after its second paint.
          if (at < 3) expect.soft(got.all()).toHaveLength(was.length);
        });
        expect(alike(await shot(got.chart), await alone(to!))).toBe(true);
        arm();
      }
      expect(seen).toEqual([was, was, was]);
      if (from === to) {
        expect(got.html()).toBe(before);
        expect(document.activeElement).toBe(button);
      } else expect(got.drawn()).toEqual(annotated(to!).drawn());
      got.n.set(NEXT);
      await twoFrames();
      expect(got.drawn()).toEqual(annotated(NEXT).drawn());
    }
  },
);

test('notes set from a paint of a PNG that fails, or that is put back twice, are written once, by the layout of the screen', async () => {
  for (const [bad, error] of [
    [[1], 'paint failed'],
    [[2], 'paint failed'],
    [[3], undefined],
    [[3, 5], 'paint failed'],
  ] as const) {
    const { mark, arm } = acting();
    const got = annotated(OPENED, { marks: [mark, slope()] });
    got.el.querySelector('button')!.focus();
    const { was, now } = kept(got);
    const seen: ReturnType<typeof now>[] = [];
    arm(at => {
      got.n.set(NEXT);
      seen.push(now());
      if ((bad as readonly number[]).includes(at)) throw new Error('paint failed');
    });
    const taken = toBlob(got.chart);
    if (error) await expect(taken).rejects.toThrow(error);
    else await taken;
    arm();
    expect(seen.length).toBeGreaterThan(1);
    expect(seen).toEqual(seen.map(() => was));
    expect(got.drawn()).toEqual(annotated(NEXT).drawn());
    got.n.set(OPENED);
    expect(got.drawn()).toEqual(annotated(OPENED).drawn());
  }
});

test('a scale that throws as the chart is put back after a PNG leaves the notes on the screen as they were', async () => {
  let armed = false;
  const scale: typeof widening.scale = (...given) => {
    if (armed && given[2] && given[2].length < 240) {
      armed = false;
      throw new Error('scale failed');
    }
    return widening.scale(...given);
  };
  const got = annotated(OPENED, { y: { ...widening, scale } });
  const button = got.el.querySelector('button')!;
  button.focus();
  const before = got.html();
  armed = true;
  expect(alike(await shot(got.chart), await alone(OPENED))).toBe(true);
  expect(armed).toBe(false);
  expect(got.html()).toBe(before);
  expect(document.activeElement).toBe(button);
});

test.each([1, 2])('a chart destroyed from paint %i of a PNG leaves nothing of its notes', async paint => {
  const { mark, arm } = acting();
  const got = annotated(OPENED, { marks: [mark, slope()] });
  got.el.querySelector('button')!.focus();
  arm(at => at === paint && got.chart.destroy());
  await toBlob(got.chart).catch((e: Error) => expect(e.message).toContain('is not registered'));
  got.n.set(NEXT);
  expect(got.html()).toBe('');
});
