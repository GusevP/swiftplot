import { context, Path } from '../blank.js';
import { extend } from '../color.js';
import { lying } from '../marks/bar.js';
import type { BarOptions } from '../marks/bar.js';
import type { CandlestickOptions } from '../marks/candlestick.js';
import type { Feature, Internals, Mark, Span, View } from '../types.js';
import { keepRoom } from './room.js';
import { unprinted } from './unprinted.js';

const GAP = 8;
/** The side of a thinned dot in CSS pixels. */
const CELL = 2;

export type NavigatorOptions = {
  /** The height of the strip in CSS pixels, a finite number above 0. @default 40 */
  height?: number;
};

const fill = (ctx: CanvasRenderingContext2D, paths: Map<string, Path2D>) => {
  for (const [color, path] of paths) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
};
const pathOf = (paths: Map<string, Path2D>, color: string) =>
  paths.get(color) ?? paths.set(color, new Path()).get(color)!;

/** Per pixel column one rectangle to each side of the bars' feet, as far as the furthest reaches, in its colour. */
function thinBars(k: Mark, { ctx, ox, kx, oy, ky, width: W }: View) {
  const { x1, x2, y1, y2 } = k.inputs!.columns;
  const { colors } = k.options as BarOptions;
  const [far, near] = [new Float64Array(W * 2).fill(NaN), new Float64Array(W * 2)];
  const rows = new Int32Array(W * 2);
  for (let i = 0; i < x2!.length; i++) {
    const [a, b] = [ox + (x1 ? x1[i]! : 0) * kx, ox + x2![i]! * kx];
    const [low, high] = [y1 ? y1[i]! : 0, y2![i]!];
    const [foot, end] = [Math.round(oy - low * ky), Math.round(oy - high * ky)];
    if (!Number.isFinite(a + b + foot + end) || low === high) continue;
    const from = Math.max(0, Math.round(Math.min(a, b)));
    const to = Math.min(W, Math.max(Math.round(Math.max(a, b)), from + 1));
    const side = high > low === ky > 0 ? -1 : 1;
    for (let at = side < 0 ? from : from + W, n = to - from; n > 0; at++, n--) {
      if (Number.isNaN(far[at]!)) [far[at], near[at], rows[at]] = [end, foot, i];
      else {
        if ((end - far[at]!) * side > 0) [far[at], rows[at]] = [end, i];
        if ((foot - near[at]!) * side < 0) near[at] = foot;
      }
    }
  }
  const paths = new Map<string, Path2D>();
  for (let at = 0; at < far.length; at++) {
    if (Number.isNaN(far[at]!)) continue;
    const [top, bottom] = [Math.min(far[at]!, near[at]!), Math.max(far[at]!, near[at]!)];
    pathOf(paths, colors?.[rows[at]!] ?? k.color).rect(at % W, top, 1, Math.max(1, bottom - top));
  }
  fill(ctx, paths);
}

/** Per pixel column one line from the lowest low to the highest high, coloured by its first open and its last close. */
function thinCandles(k: Mark, { ctx, ox, kx, oy, ky, width: W }: View) {
  const { x, open, high, low, value: close } = k.inputs!.columns;
  const { up = k.color, down = k.color } = k.options as CandlestickOptions;
  const [tops, bottoms] = [new Float64Array(W).fill(Infinity), new Float64Array(W).fill(-Infinity)];
  const [first, last] = [new Int32Array(W).fill(-1), new Int32Array(W)];
  for (let i = 0; i < x!.length; i++) {
    const [a, b] = [Math.round(oy - high![i]! * ky), Math.round(oy - low![i]! * ky)];
    const at = Math.min(W - 1, Math.max(0, Math.round(ox + x![i]! * kx)));
    if (!Number.isFinite(at + a + b + open![i]! + close[i]!)) continue;
    tops[at] = Math.min(tops[at]!, a, b);
    bottoms[at] = Math.max(bottoms[at]!, a, b);
    if (first[at]! < 0) first[at] = last[at] = i;
    else if (x![i]! < x![first[at]!]!) first[at] = i;
    else if (x![i]! >= x![last[at]!]!) last[at] = i;
  }
  const paths = new Map<string, Path2D>();
  for (let at = 0; at < W; at++) {
    if (first[at]! < 0) continue;
    const color = close[last[at]!]! < open![first[at]!]! ? down : up;
    pathOf(paths, color).rect(at, tops[at]!, 1, Math.max(1, bottoms[at]! - tops[at]!));
  }
  fill(ctx, paths);
}

/** Every dot of these marks as the cell it falls in, in the colour of the last mark with a dot there. */
function thinDots(marks: readonly Mark[], viewOf: (k: Mark) => View, { ctx, width, height, dpr }: View) {
  const cell = Math.max(1, Math.round(CELL * dpr));
  const [W, H] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const top = new Uint32Array(W * H);
  for (const [m, k] of marks.entries()) {
    const { x, value: y, r } = k.inputs!.columns;
    const { ox, kx, oy, ky } = viewOf(k);
    for (let i = 0; i < x!.length; i++) {
      const [px, py] = [ox + x![i]! * kx, oy - y[i]! * ky];
      if (!(r![i]! > 0 && px >= 0 && px <= width && py >= 0 && py <= height)) continue;
      top[Math.min(H - 1, Math.floor(py / cell)) * W + Math.min(W - 1, Math.floor(px / cell))] = m + 1;
    }
  }
  const paths = new Map<string, Path2D>();
  for (let row = 0; row < H; row++)
    for (let from = 0, to = 0; from < W; from = to) {
      const m = top[row * W + from]!;
      for (to = from + 1; to < W && top[row * W + to] === m;) to++;
      if (m) pathOf(paths, marks[m - 1]!.color).rect(from * cell, row * cell, (to - from) * cell, cell);
    }
  fill(ctx, paths);
}

/** More rows than pixel columns, counting the bars that stand beside each other in a category. */
const crowded = (k: Mark, W: number) =>
  k.points * ((k.options as { slot?: { of: number } }).slot?.of ?? 1) > W;

function paint(chart: Internals, ctx: CanvasRenderingContext2D, W: number, H: number, dpr: number) {
  const { x, y, y2 } = chart.domain();
  const kx = W / (x[1] - x[0]);
  const across = ([lo, hi]: Span) => {
    const ky = H / (hi - lo);
    return { ky, oy: H + lo * ky };
  };
  const base: View = {
    ...across(y),
    kx,
    ox: -x[0] * kx,
    left: 0,
    top: 0,
    width: W,
    height: H,
    dpr,
    ctx,
    theme: chart.theme(),
    locale: chart.locale(),
    font: chart.font(),
    fontFor: k => chart.font(k),
    size: [W, H],
    aside: true,
  };
  const second = y2 && { ...base, ...across(y2) };
  const viewOf = (k: Mark) => (second && chart.yAxis(k) === 'y2' ? second : base);
  const marks = chart.marks().filter(k => k.type !== 'zone' && k.type !== 'rule');
  const dots = marks.filter(k => k.type === 'dots');
  const cells = dots.reduce((n, k) => n + k.points, 0) > W;
  for (const k of [...marks.filter(k => k.backdrop), ...marks.filter(k => !k.backdrop)]) {
    ctx.save();
    try {
      ctx.globalAlpha = (k.options as { alpha?: number }).alpha ?? 1;
      if (cells && k.type === 'dots') {
        ctx.globalAlpha = 1;
        if (k === dots.at(-1)) thinDots(dots, viewOf, base);
      } else if (k.type === 'bar' && !lying(k) && crowded(k, W)) thinBars(k, viewOf(k));
      else if (k.type === 'candlestick' && crowded(k, W)) thinCandles(k, viewOf(k));
      else k.prepare(viewOf(k)).paint(1);
    } finally {
      ctx.restore();
    }
  }
}

/** A strip under the chart that draws the whole data. It is left out where the plot would be under twice as high. */
export function navigator({ height = 40 }: NavigatorOptions = {}): Feature {
  if (!(Number.isFinite(height) && height > 0))
    throw new RangeError(`navigator: height takes a number of pixels above 0, not ${String(height)}`);
  return chart => {
    const canvas = chart.layer('canvas', 'bottom:0;display:none');
    canvas.ariaHidden = 'true';
    unprinted.add(canvas);
    const ctx = context(canvas);
    if (ctx) extend(ctx, css => (typeof css === 'string' ? chart.color(css) : css));
    let fits = false;
    let painted: readonly unknown[] = [];
    // The dots' solver, which comes after, takes at most half of what is left.
    keepRoom(chart, 'bottom', ({ top, bottom }) => {
      fits = chart.frame() === 'axes' && chart.size().height - top - bottom >= 3 * height + GAP;
      return fits ? height + GAP : 0;
    });
    return {
      update() {
        canvas.style.display = fits ? '' : 'none';
        if (!fits) return;
        const { left, right } = chart.margin();
        const wide = chart.size().width - left - right;
        const dpr = chart.win.devicePixelRatio || 1;
        const [W, H] = [Math.max(1, Math.round(wide * dpr)), Math.max(1, Math.round(height * dpr))];
        Object.assign(canvas.style, { left: `${left}px`, width: `${wide}px`, height: `${height}px` });
        if (!ctx) return;
        const marks = chart.marks();
        const next = [
          [W, H, JSON.stringify([chart.domain(), chart.theme()])],
          marks,
          marks.map(k => chart.color(k.color)),
        ].flat();
        if (next.length === painted.length && next.every((v, i) => v === painted[i])) return;
        painted = next;
        [canvas.width, canvas.height] = [W, H];
        paint(chart, ctx, W, H, dpr);
      },
      destroy: () => canvas.remove(),
    };
  };
}
