import { context } from '../blank.js';
import { layers } from '../gl.js';
import { blendBox, type AreaOptions } from '../marks/area.js';
import { ground, runsOf, type BarOptions, type Ground } from '../marks/bar.js';
import type { BoxOptions } from '../marks/box.js';
import type { CandlestickOptions } from '../marks/candlestick.js';
import { extent, num, reach, upTo } from '../marks/common.js';
import type { LineOptions } from '../marks/line.js';
import type { ZoneOptions } from '../marks/rule.js';
import { over, overWhite, paintedAt, readBack, rgbaOf, shadeOf } from '../paint.js';
import type { Col, Internals, Mark, MarkColumns, NullableCol, Span, View } from '../types.js';
import { straightAt } from './describe.js';

type Plot = Pick<View, 'ctx' | 'ox' | 'kx' | 'oy' | 'ky' | 'dpr' | 'left' | 'top' | 'width' | 'height'>;

/** What a mark paints at a device pixel, in the order it paints it. */
type Fills = readonly Ground[];

const extents = new WeakMap<Mark, Span>();
const extentOf = (k: Mark, ys: NullableCol[]) => {
  let of = extents.get(k);
  if (!of) extents.set(k, (of = extent(ys)));
  return of;
};

/** An area, or a line's shade down to the bottom of the plot. */
const curveFills = (chart: Internals, k: Mark, view: Plot, x: number, y: number): Fills => {
  const { ctx, ox, kx, oy, ky, left, top, width, height } = view;
  const o = k.options as AreaOptions | LineOptions;
  const xs = k.channels.x[0] as Col;
  const floor = top + height;
  // A step line holds its last value past its last x, where its fill ends.
  const at = (px: number) => {
    const v = (px - ox) / kx;
    return v <= xs[xs.length - 1]! ? k.sampleAtX!(v, straightAt(chart, k, v)) : undefined;
  };
  const s = at(x);
  // A row alone between two gaps has a value and no width.
  if (s === undefined || (at(x - 0.5) ?? at(x + 0.5)) === undefined) return [];
  const [a, b] = typeof s === 'number' ? [oy - s * ky, floor] : [oy - s.y1 * ky, oy - s.y2 * ky];
  if (!((y - a) * (y - b) < 0)) return [];
  // An easy line keeps its fill as its prop gave it, not the paint made of it.
  const fill = shadeOf(o.fill);
  let box: [number[], number?] = [[]];
  if (typeof fill === 'object') {
    const ys: NullableCol[] = 'y' in o ? [o.y] : [o.y2, o.y1];
    const of = extentOf(k, ys);
    box =
      k.type === 'area'
        ? blendBox(of, ys, view)
        : [[left, Math.min(floor, reach(of, ys, oy, ky)[0]), left + width, floor]];
  }
  return [[paintedAt(ctx, fill, o.color)(box[0], x, y, box[1]), o.alpha ?? 1]];
};

const between = (at: number, a: number, b: number) =>
  at >= Math.round(Math.min(a, b)) && at < Math.round(Math.max(a, b));

/** A zone given both pairs of edges is painted as the rectangle they hold. */
const zoneFills = (o: ZoneOptions, { ox, kx, oy, ky }: Plot, x: number, y: number): Fills =>
  (!('x1' in o) || between(x, ox + o.x1 * kx, ox + o.x2 * kx)) &&
  (!('y1' in o) || between(y, oy - o.y1 * ky, oy - o.y2 * ky))
    ? [[o.color, o.alpha ?? 0.15]]
    : [];

/** The rows of a mark by where each starts across, `top` the furthest end up to it; `rows` where that is not their order. */
type Order = { from: Col; to: Col; top: Col; rows?: number[]; runs: number[] };
const orders = new WeakMap<MarkColumns, Order>();

type RowOptions = BarOptions | BoxOptions | CandlestickOptions;

const orderOf = (columns: MarkColumns, o: RowOptions, flat: boolean): Order => {
  let order = orders.get(columns);
  if (order) return order;
  const { x, at = x, x1, x2, y1, y2, value } = columns;
  // A cap moves a bar of a slot within the whole width its category has.
  const wide = 'slot' in o ? ((o.slot as { width?: number }).width ?? 0.8) : (o.width ?? 0.6);
  const [a, b] = flat ? [y1, y2] : [x1, x2];
  const n = value.length;
  const [from, to] = [new Float64Array(n), new Float64Array(n)];
  let ordered = true;
  for (let i = 0; i < n; i++) {
    const p = at ? num(at, i) - wide / 2 : a ? num(a, i) : 0;
    const q = at ? num(at, i) + wide / 2 : num(b!, i);
    [from[i], to[i]] = p < q ? [p, q] : [q, p];
    ordered &&= Number.isFinite(q - p) && (!i || from[i]! >= from[i - 1]!);
  }
  const rows = ordered
    ? undefined
    : Array.from(from, (_, i) => i)
        .filter(i => Number.isFinite(to[i]! - from[i]!))
        .sort((i, j) => from[i]! - from[j]!);
  let most = -Infinity;
  const top = (v: number) => (most = Math.max(most, v));
  order = {
    from: rows ? Float64Array.from(rows, i => from[i]!) : from,
    to: rows ? Float64Array.from(rows, i => to[i]!) : to,
    top: rows ? Float64Array.from(rows, i => top(to[i]!)) : to.map(top),
    rows,
    runs: runsOf(n, o.color, (o as BarOptions).colors).map(r => r[0]),
  };
  orders.set(columns, order);
  return order;
};

/** Bars, boxes or candles, by the boxes of the rows within 2 device pixels alone, as boxes() makes those of every row it is given. */
const rowFills = (k: Mark, view: Plot, onGl: boolean, x: number, y: number): Fills => {
  const { columns, valueAxis } = k.inputs!;
  const o = k.options as RowOptions;
  const flat = valueAxis === 'x';
  const { from, to, top, rows, runs } = orderOf(columns, o, flat);
  const [zero, by] = flat ? [view.oy, -view.ky] : [view.ox, view.kx];
  const v = ((flat ? y : x) - zero) / by;
  const slack = Math.abs(2 / by);
  const near: number[] = [];
  for (let j = upTo(from, v + slack) - 1; j >= 0 && top[j]! >= v - slack; j--)
    if (to[j]! >= v - slack) near.push(rows ? rows[j]! : j);
  near.sort((i, j) => i - j);
  const few = Object.fromEntries(
    Object.entries(columns).map(([name, c]) => [name, c && Float64Array.from(near, i => num(c, i))]),
  ) as MarkColumns;
  const boxes = k.boxes!(view, few, o)[0] as Float64Array;
  const blended = 'fill' in o && typeof o.fill === 'object';
  const alpha = o.alpha ?? 1;
  const { open, value } = columns;
  const falls = (i: number) => open !== undefined && value[i]! < open[i]!;
  // Rows of one shape paint a pixel once. The canvas fills blended rows one by one; WebGL keeps the first of a shape.
  const shapeOf = (i: number) =>
    blended && !onGl ? i : k.type === 'bar' ? upTo(runs, i) : k.type === 'candlestick' ? +falls(i) : 0;
  const inkOf = (i: number, box: number[]): Ground => {
    if (k.type === 'bar') return ground(o as BarOptions, i, view, box, x, y);
    if (k.type === 'box')
      return [paintedAt(view.ctx, (o as BoxOptions).fill, o.color)(box, x, y), alpha * (blended ? 1 : 0.25)];
    const { up, down } = o as CandlestickOptions;
    return [(falls(i) ? down : up) ?? o.color, alpha];
  };
  // The canvas draws a corner of under a device pixel square, and WebGL every one.
  const radius = (k.type === 'box' && !onGl && (o as BoxOptions).radius) || 0;
  const shapes = new Map<number, Ground>();
  near.forEach((i, j) => {
    const [l, t, r, b] = boxes.subarray(j * 4, j * 4 + 4) as unknown as [number, number, number, number];
    // A box with an end that is not finite is never drawn.
    if (!Number.isFinite(l + t + r + b) || x < l || x >= r || y < t || y >= b) return;
    const corner = Math.min(radius * view.dpr, (r - l) / 2, (b - t) / 2);
    const [dx, dy] = [Math.max(l + corner - x, x - r + corner), Math.max(t + corner - y, y - b + corner)];
    if (corner >= 1 && dx > 0 && dy > 0 && Math.hypot(dx, dy) > corner) return;
    const shape = shapeOf(i);
    if (!shapes.has(shape)) shapes.set(shape, inkOf(i, [l, t, r, b]));
  });
  return [...shapes].sort(([a], [b]) => a - b).map(([, ink]) => ink);
};

/** A mark of the app's own that takes a name of these has not always what they are read from. */
const fillsOf = (chart: Internals, k: Mark, view: Plot, onGl: boolean, x: number, y: number): Fills => {
  if (k.fillAt) {
    const ink = k.fillAt(view.ctx, x, y);
    return ink ? [ink] : [];
  }
  if (k.type === 'zone') return zoneFills(k.options as ZoneOptions, view, x, y);
  if (k.sampleAtX && (k.type === 'area' || (k.type === 'line' && (k.options as LineOptions).fill)))
    return curveFills(chart, k, view, x, y);
  return k.boxes && k.inputs && ['bar', 'box', 'candlestick'].includes(k.type)
    ? rowFills(k, view, onGl, x, y)
    : [];
};

/** rgbaOf(), but a translucent colour is read as the canvas writes it, not from a pixel of a canvas made for it. */
const read = (ctx: CanvasRenderingContext2D, color: string) => {
  const css: unknown = readBack(ctx, color);
  if (css === false) return undefined;
  const parts = typeof css === 'string' && /^rgba?\((.+)\)$/.exec(css)?.[1]!.split(',').map(Number);
  if (!parts || parts.length < 3 || !parts.every(Number.isFinite)) return rgbaOf(ctx, color);
  const [r, g, b, a = 1] = parts as [number, number, number, number?];
  return [r / 255, g / 255, b / 255, a];
};

/**
 * The opaque colour, as #rrggbb, that the fills of a chart's marks give its point (px, py) in CSS pixels over the
 * theme's surface, at rest and with nothing dimmed: areas, shaded lines, bars, boxes, candles, zones and heatmap cells.
 * Undefined where none fills it. Strokes, a zone's hatching and the grid are left out; a bar's rounded corner counts
 * as bar, and where several rows of an area share a pixel column its edge may be off within that column.
 */
export function groundAt(chart: Internals, px: number, py: number): string | undefined {
  const laid = chart.laid();
  const ctx = context(chart.canvas);
  if (!laid || !laid.axes.length || !ctx) return undefined;
  const { density: dpr, axes } = laid;
  const m = chart.margin();
  const { width, height } = chart.size();
  if (!(px >= m.left && px < width - m.right && py >= m.top && py < height - m.bottom)) return undefined;
  const [, , , ox, kx] = axes[0]!;
  const viewOf = (k: Mark): Plot => {
    const [, , , oy, by] = axes.find(a => a[0] === chart.yAxis(k))!;
    return {
      ctx,
      dpr,
      ox,
      kx,
      oy,
      ky: -by,
      left: m.left * dpr,
      top: m.top * dpr,
      width: (width - m.left - m.right) * dpr,
      height: (height - m.top - m.bottom) * dpr,
    };
  };
  // The middle of the device pixel, which is what a canvas colours it by.
  const [x, y] = [Math.floor(px * dpr) + 0.5, Math.floor(py * dpr) + 0.5];
  const on = layers.get(chart.canvas)?.[0];
  // Backdrops first and the WebGL layer last, as the chart paints them.
  const tier = (k: Mark) => (k.backdrop ? 0 : on?.(k) ? 2 : 1);
  let back = overWhite(read(ctx, chart.theme().surface) ?? [1, 1, 1, 1]);
  let filled = false;
  for (const k of [...chart.marks()].sort((a, b) => tier(a) - tier(b)))
    for (const [color, opacity] of fillsOf(chart, k, viewOf(k), tier(k) === 2, x, y)) {
      const own = read(ctx, color);
      // A canvas takes no opacity out of range, and paints at full strength.
      const a = own ? own[3]! * (opacity >= 0 && opacity <= 1 ? opacity : 1) : 0;
      if (!a) continue;
      filled = true;
      back = over(own!, a, back);
    }
  return filled
    ? `#${back
        .map(v =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`
    : undefined;
}
