import { expect, test, vi } from 'vitest';

import {
  area,
  bar,
  candlestick,
  dark,
  dots,
  legend,
  light,
  line,
  log,
  onLayout,
  plot,
  rule,
  stack,
  time,
  zone,
} from '../src/index.js';
import type { Feature, Internals, Mark, Options } from '../src/index.js';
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
  const ruled = made({ marks: [rule({ y: 0.5, color: RED }), zone({ x1: 0, x2: 10, color: RED })] });
  expect(ruled.shown()).toBe(true);
  expect(inked(ruled.data())).toBe(false);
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

test('no strip and no error with no data, no size, a frame without axes, and once destroyed', () => {
  expect(inked(made({ marks: [] }).data())).toBe(false);
  const none = made({ width: 0 });
  none.chart.update({ width: 300 });
  expect(inked(none.data())).toBe(true);
  for (const frame of ['polar', 'blank'] as const) expect(made({ frame }).shown(), frame).toBe(false);
  const { el, chart } = made();
  chart.destroy();
  expect(el.querySelector('canvas')).toBeNull();
});
