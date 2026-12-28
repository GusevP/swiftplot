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
function thinBars(k: Mark, view: View) {
  const { ctx, ky, width: W } = view;
  const { columns } = k.inputs!;
  const { y1, y2 } = columns;
  const { fill: paint, colors } = k.options as BarOptions;
  const boxes = k.boxes!(view, columns, k.options)[0] as Float64Array;
  // The columns of the bars that go up the strip, then of those that go down.
  const [tops, bottoms] = [new Float64Array(W * 2).fill(Infinity), new Float64Array(W * 2).fill(-Infinity)];
  const rows = new Int32Array(W * 2);
  for (let i = 0, j = 0; j < boxes.length; i++, j += 4) {
    const [l, t, r, b] = [boxes[j]!, boxes[j + 1]!, boxes[j + 2]!, boxes[j + 3]!];
    if (!(r > l && b > t && Number.isFinite(t + b))) continue;
    const down = y2![i]! > (y1 ? y1[i]! : 0) !== ky > 0;
    const to = Math.min(W, r);
    for (let px = Math.max(0, l); px < to; px++) {
      const at = down ? px + W : px;
      if (down ? b > bottoms[at]! : t < tops[at]!) rows[at] = i;
      if (t < tops[at]!) tops[at] = t;
      if (b > bottoms[at]!) bottoms[at] = b;
    }
  }
  const solid = typeof paint === 'string' ? paint : undefined;
  const paths = new Map<string, Path2D>();
  for (let at = 0; at < tops.length; at++)
    if (bottoms[at]! > tops[at]!)
      pathOf(paths, solid ?? colors?.[rows[at]!] ?? k.color).rect(
        at % W,
        tops[at]!,
        1,
        bottoms[at]! - tops[at]!,
      );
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
    const px = ox + x![i]! * kx;
    if (!(px >= 0 && px <= W && [a, b, open![i], close[i]].every(Number.isFinite))) continue;
    const at = Math.min(W - 1, Math.round(px));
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

/** Every dot of these marks as the cell it falls in, each mark's where no later one has a dot. */
function thinDots(marks: readonly Mark[], viewOf: (k: Mark) => View, { width, height, dpr }: View) {
  const cell = Math.max(1, Math.round(CELL * dpr));
  const [W, H] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const top = new Uint32Array(W * H);
  for (const [m, k] of marks.entries()) {
    if (alphaOf(k) === 0) continue;
    const { x, value: y, r } = dotsOf(k)!;
    const { ox, kx, oy, ky } = viewOf(k);
    for (let i = 0; i < x!.length; i++) {
      const [px, py] = [ox + x![i]! * kx, oy - y[i]! * ky];
      if (!(r![i]! > 0 && px >= 0 && px <= width && py >= 0 && py <= height)) continue;
      top[Math.min(H - 1, Math.floor(py / cell)) * W + Math.min(W - 1, Math.floor(px / cell))] = m + 1;
    }
  }
  const paths = new Map<Mark, Path2D>(marks.map(k => [k, new Path()]));
  for (let row = 0; row < H; row++)
    for (let from = 0, to = 0; from < W; from = to) {
      const m = top[row * W + from]!;
      for (to = from + 1; to < W && top[row * W + to] === m;) to++;
      if (m) paths.get(marks[m - 1]!)!.rect(from * cell, row * cell, (to - from) * cell, cell);
    }
  return paths;
}

const alphaOf = (k: Mark) => (k.options as { alpha?: number }).alpha ?? 1;

/** The columns of dots; those on the points of an easy chart's line are its markers. */
const dotsOf = (k: Mark) => (k.type === 'dots' ? (k.inputs?.columns ?? k.marker) : undefined);

/** How many rows stand in the strip. */
function rowsIn(k: Mark, { ox, kx, width }: View) {
  const { x, x2 } = k.inputs?.columns ?? k.marker!;
  const at = (x ?? x2)!;
  let n = 0;
  for (let i = 0; i < at.length; i++) {
    const px = ox + at[i]! * kx;
    if (px >= 0 && px <= width) n++;
  }
  return n;
}

/** The marks the strip shows the data of. */
const drawnOf = (chart: Internals) => chart.marks().filter(k => k.type !== 'zone' && k.type !== 'rule');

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
  const marks = drawnOf(chart);
  const dots = marks.filter(dotsOf);
  const crowded = (all: readonly Mark[]) => all.reduce((n, k) => n + rowsIn(k, base), 0) > W;
  const cells = crowded(dots) ? thinDots(dots, viewOf, base) : undefined;
  for (const k of [...marks.filter(k => k.backdrop), ...marks.filter(k => !k.backdrop)]) {
    ctx.save();
    try {
      ctx.globalAlpha = alphaOf(k);
      const cell = cells?.get(k);
      if (cell) {
        // As solid as the many dots over one another would be.
        ctx.globalAlpha = 1;
        fill(ctx, new Map([[k.color, cell]]));
      } else if (k.type === 'bar' && !lying(k) && crowded([k])) thinBars(k, viewOf(k));
      else if (k.type === 'candlestick' && crowded([k])) thinCandles(k, viewOf(k));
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
      fits =
        chart.frame() === 'axes' &&
        chart.size().height - top - bottom >= 3 * height + GAP &&
        drawnOf(chart).some(k => k.points > 0);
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
        // The theme is a new object whenever a colour of the chart may have changed.
        const next = [W, H, JSON.stringify(chart.domain()), chart.theme(), ...chart.marks()];
        if (next.length === painted.length && next.every((v, i) => v === painted[i])) return;
        painted = next;
        [canvas.width, canvas.height] = [W, H];
        paint(chart, ctx, W, H, dpr);
      },
      destroy: () => canvas.remove(),
    };
  };
}
