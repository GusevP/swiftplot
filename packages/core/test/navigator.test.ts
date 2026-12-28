import { expect, test, vi } from 'vitest';

import {
  animate,
  area,
  band,
  bar,
  candlestick,
  dark,
  dots,
  gradient,
  legend,
  light,
  line,
  log,
  onLayout,
  plot,
  rule,
  stack,
  time,
  whenSettled,
  zone,
} from '../src/index.js';
import type { Feature, Internals, Mark, Options } from '../src/index.js';
import { captures } from '../src/chart.js';
import { lineChart } from '../src/charts/index.js';
import { settles } from '../src/features/unprinted.js';
import { navigator } from '../src/features/navigator.js';
import { host } from './helpers.js';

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
