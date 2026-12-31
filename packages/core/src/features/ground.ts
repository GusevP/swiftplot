import { context } from '../blank.js';
import { layers } from '../gl.js';
import { blendBox, type AreaOptions } from '../marks/area.js';
import { ground, hoveredRow, runsOf, type BarOptions, type Ground } from '../marks/bar.js';
import type { BoxOptions } from '../marks/box.js';
import type { CandlestickOptions } from '../marks/candlestick.js';
import { extent, num, reach, upTo } from '../marks/common.js';
import type { LineOptions } from '../marks/line.js';
import { over, overWhite, paintedAt, readBack, rgbaOf, shadeOf } from '../paint.js';
import type { Col, Internals, Lighting, Mark, MarkColumns, NullableCol, Span, View } from '../types.js';
import { straightAt } from './describe.js';

type Plot = Pick<View, 'ctx' | 'ox' | 'kx' | 'oy' | 'ky' | 'dpr' | 'left' | 'top' | 'width' | 'height'>;

/** Every mark at full strength. */
export const PLAIN: Lighting = [1, 1, undefined, () => false, undefined];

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

/** The rows of a mark by where each starts across, `top` the furthest end up to it; `rows` where that is not their order. */
type Order = { from: Col; to: Col; top: Col; rows?: number[]; runs: number[] };
const orders = new WeakMap<MarkColumns, Order>();

const picked = (c: NullableCol, rows: number[]) => {
  const own = new Float64Array(rows.length);
  for (let i = 0; i < own.length; i++) own[i] = num(c, rows[i]!);
  return own;
};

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
    from: rows ? picked(from, rows) : from,
    to: rows ? picked(to, rows) : to,
    top: rows ? Float64Array.from(rows, i => top(to[i]!)) : to.map(top),
    rows,
    runs: runsOf(n, o.color, (o as BarOptions).colors).map(r => r[0]),
  };
  orders.set(columns, order);
  return order;
};

/** What Prepared.paint() takes after its alpha. */
type Lit = [row?: number, rest?: number];

/** Bars, boxes or candles, by the boxes of the rows within 2 device pixels alone, as boxes() makes those of every row it is given. */
const rowFills = (
  k: Mark,
  view: Plot,
  onGl: boolean,
  x: number,
  y: number,
  ...[row = Infinity, rest = 1]: Lit
): Fills => {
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
  if (rows) near.sort((i, j) => i - j);
  else near.reverse();
  const few = Object.fromEntries(
    Object.entries(columns).map(([name, c]) => [name, c && picked(c, near)]),
  ) as MarkColumns;
  const boxes = k.boxes!(view, few, o)[0] as Float64Array;
  const blended = 'fill' in o && typeof o.fill === 'object';
  const alpha = o.alpha ?? 1;
  const { open, value } = columns;
  const falls = (i: number) => open !== undefined && value[i]! < open[i]!;
  const one = row < value.length;
  // The row that is drawn apart from the others: the focused one, or the bar in its `hoverColor`.
  const hovered = k.type === 'bar' ? hoveredRow(o as BarOptions, view, value.length, row) : undefined;
  const apart = hovered ?? row;
  // A bar drawn apart is cut out of the others, but where the canvas fills them one by one.
  const alone = k.type === 'bar' && !(blended && !onGl);
  // Rows of one shape paint a pixel once. The canvas fills blended rows one by one, and a box or a candle apart over the
  // others; WebGL keeps the first of a shape, which is the row apart.
  const shapeOf = (i: number) =>
    i === apart && k.type !== 'bar' && !onGl
      ? Infinity
      : blended && !onGl
        ? i
        : k.type === 'bar'
          ? upTo(runs, i)
          : k.type === 'candlestick'
            ? +falls(i)
            : 0;
  const inkOf = (i: number, box: number[]): Ground => {
    if (i === hovered) return [(o as BarOptions).hoverColor!, alpha];
    if (k.type === 'bar') return ground(o as BarOptions, i, view, box, x, y);
    if (k.type === 'box')
      return [paintedAt(view.ctx, (o as BoxOptions).fill, o.color)(box, x, y), alpha * (blended ? 1 : 0.25)];
    const { up, down } = o as CandlestickOptions;
    return [(falls(i) ? down : up) ?? o.color, alpha];
  };
  // The canvas draws a corner of under a device pixel square, and WebGL every one.
  const radius = (k.type === 'box' && !onGl && (o as BoxOptions).radius) || 0;
  const shapes = new Map<number, Ground>();
  let only: Ground | undefined;
  near.forEach((i, at) => {
    const j = at * 4;
    const [l, t, r, b] = [boxes[j]!, boxes[j + 1]!, boxes[j + 2]!, boxes[j + 3]!];
    // A box with an end that is not finite is never drawn.
    if (!Number.isFinite(l + t + r + b) || x < l || x >= r || y < t || y >= b) return;
    const corner = Math.min(radius * view.dpr, (r - l) / 2, (b - t) / 2);
    const [dx, dy] = [Math.max(l + corner - x, x - r + corner), Math.max(t + corner - y, y - b + corner)];
    if (corner >= 1 && dx > 0 && dy > 0 && Math.hypot(dx, dy) > corner) return;
    const shape = shapeOf(i);
    if (i !== apart && shapes.has(shape)) return;
    const [ink, opacity] = inkOf(i, [l, t, r, b]);
    const lit: Ground = [ink, opacity * (one && i !== row ? rest : 1)];
    shapes.set(shape, lit);
    if (i === apart && alone) only = lit;
  });
  return only ? [only] : [...shapes].sort(([a], [b]) => a - b).map(([, ink]) => ink);
};

/** A mark of the app's own that takes a name of these has not always what they are read from. */
const fillsOf = (
  chart: Internals,
  k: Mark,
  view: Plot,
  onGl: boolean,
  x: number,
  y: number,
  ...lit: Lit
): Fills => {
  if (k.fillAt) {
    const ink = k.fillAt(view, x, y, ...lit);
    return ink ? [ink] : [];
  }
  if (k.sampleAtX && (k.type === 'area' || (k.type === 'line' && (k.options as LineOptions).fill)))
    return curveFills(chart, k, view, x, y);
  return k.boxes && k.inputs && ['bar', 'box', 'candlestick'].includes(k.type)
    ? rowFills(k, view, onGl, x, y, ...lit)
    : [];
};

/** rgbaOf(), but a translucent colour is read as the canvas writes it, not from a pixel of a canvas made for it. */
export const readColor = (ctx: CanvasRenderingContext2D, color: string) => {
  const css: unknown = readBack(ctx, color);
  if (css === false) return undefined;
  const parts = typeof css === 'string' && /^rgba?\((.+)\)$/.exec(css)?.[1]!.split(',').map(Number);
  if (!parts || parts.length < 3 || !parts.every(Number.isFinite)) return rgbaOf(ctx, color);
  const [r, g, b, a = 1] = parts as [number, number, number, number?];
  return [r / 255, g / 255, b / 255, a];
};

/**
 * The opaque colour, as #rrggbb, that the fills of a chart's marks give its point (px, py) in CSS pixels over the
 * theme's surface, at rest: areas, shaded lines, bars, boxes, candles, zones and heatmap cells, lit and dimmed as `how`
 * says the chart last painted them, at full strength without it. Undefined where none fills it. Strokes, a zone's
 * hatching and the grid are left out; a bar's rounded corner counts as bar, and where several rows of an area share a
 * pixel column its edge may be off within that column.
 */
export function groundAt(
  chart: Internals,
  px: number,
  py: number,
  [others, dim, only, isLit, picked]: Lighting = PLAIN,
): string | undefined {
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
  let back = overWhite(readColor(ctx, chart.theme().surface) ?? [1, 1, 1, 1]);
  let filled = false;
  const paint = (k: Mark, strength = 1, ...lit: Lit) => {
    for (const [color, opacity] of fillsOf(chart, k, viewOf(k), !!on?.(k), x, y, ...lit)) {
      const own = readColor(ctx, color);
      const at = opacity * strength;
      // A canvas takes no opacity out of range, and paints at full strength.
      const a = own ? own[3]! * (at >= 0 && at <= 1 ? at : 1) : 0;
      if (!a) continue;
      filled = true;
      back = over(own!, a, back);
    }
  };
  const marks = chart.marks();
  for (const k of marks) if (k.backdrop) paint(k);
  // The WebGL layer last, as the chart paints them.
  for (const onGl of [false, true]) {
    const list = marks.filter(k => !k.backdrop && !!on?.(k) === onGl);
    const under = back;
    const was: boolean = filled;
    for (const k of list) {
      if (k === only?.mark) {
        if (!onGl) paint(k, 1, only.row, dim);
      } else if (!isLit(k)) paint(k, onGl ? 1 : others);
    }
    // The layer is faded as one, and what is lit is drawn on it after.
    if (onGl && others !== 1) {
      const left = Math.min(Math.max(dim, 0), 1);
      back = over(back, left, under);
      filled &&= was || left > 0;
    }
    for (const k of list) {
      if (k === only?.mark) {
        if (onGl) paint(k, 1, only.row, dim);
      } else if (isLit(k)) paint(k);
    }
    for (const k of list) {
      const rows = picked?.get(k);
      if (rows && !k.oneShape) for (const row of rows) paint(k, 1, row, 0);
      else if (rows && !isLit(k)) paint(k);
    }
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
