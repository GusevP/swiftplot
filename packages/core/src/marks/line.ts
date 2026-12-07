import type { Col, Mark, Prepared, View } from '../types.js';
import type { Blend } from '../paint.js';
import type { Dash } from './dashed.js';
import { base, chains, columns, extent, joined, reach, sampleAt, span } from './common.js';
import type { Common, Curve, Rows } from './common.js';
import { Path } from '../blank.js';

/** A line through points in ascending x; a y that is not finite leaves a gap unless `join` is set. */
export type LineOptions = Common & {
  /** The x of each point, ascending. */
  x: Col;
  /** The y of each point; one that is not finite leaves a gap. */
  y: Col;
  /**
   * How the line runs from point to point: straight, in steps, or smoothly with `monotoneX` from 'swiftplot'. Throws
   * when `'smooth'`. @default 'linear'
   */
  curve?: Curve;
  /** The line's width in CSS pixels. @default 1.5 */
  width?: number;
  /** Draws the line with something other than its colour: a `gradient()` across the plot area, say. */
  stroke?: string | Blend;
  /**
   * Shades down to the bottom of the plot in a colour or a `gradient()`: `gradient(0.18, 0)` is a faint fade of the
   * line's colour. Throws when `true` or a gradient written by hand.
   */
  fill?: string | Blend | false;
  /** Draws the line straight across a value that is not finite, where it would leave a gap. */
  join?: boolean;
  /**
   * Dashes the line, or draws it solid up to an x and dashed past it: `dashed([6, 6], { fromX })` from 'swiftplot'.
   * Throws when a list, or any other value with no `stroke` as `dashed()` makes.
   */
  dash?: Dash;
  /**
   * Answers the pointer within reach of the line as drawn, after every other kind of mark: `nearestOnLine` from
   * 'swiftplot'. Throws when `true`.
   */
  hit?: LineHit | false;
};

type Columns = ReturnType<typeof columns>;

/** What trace() draws a line into: a path, or a pen told the column each point comes from. */
export type Pen = Pick<Path2D, 'bezierCurveTo'> & {
  moveTo(x: number, y: number, col: number): void;
  lineTo(x: number, y: number, col: number): void;
};

/**
 * What lets a line answer the pointer: `nearestOnLine` from 'swiftplot'. Given how many rows the line reads, it gives
 * the arrays columns() writes each column's rows to, and what makes the line's `hit` and `row` from them.
 */
export type LineHit = (
  n: number,
) => [
  rows: Rows,
  answer: (
    view: View,
    c: Columns,
    cx: Float64Array | Int32Array,
    trace: (pen: Pen, run: Columns['runs'][number], on: boolean, from: number, to: number) => void,
    step: boolean,
    width: number,
    x: Col,
    y: Col,
    keep: number[] | undefined,
    src: { x: Col; y: Col },
  ) => Pick<Prepared, 'hit' | 'row'>,
];

export function line(o: LineOptions): Mark {
  const { color, curve = 'linear', width = 1.5, alpha = 1 } = o;
  if (o.dash != null && !o.dash.stroke) throw new TypeError('line: dash takes dashed()');
  if ((o as { dashFrom?: unknown }).dashFrom !== undefined)
    throw new TypeError('line: dashFrom is dashed(list, { fromX })');
  if ((curve as unknown) === 'smooth') throw new TypeError("line: curve 'smooth' is the monotoneX import");
  if ((o.hit as unknown) === true) throw new TypeError('line: hit true is the nearestOnLine import');
  for (const k of ['stroke', 'fill'] as const) {
    const p = o[k];
    if (p && typeof p !== 'string' && !p.paint)
      throw new TypeError(`line: ${k} takes a colour or gradient()`);
  }
  const [[x, y], cuts, keep] = o.join ? joined(o.x, o.y) : [[o.x, o.y]];
  const end = o.join && !Number.isFinite(o.y[o.y.length - 1]!) ? x[x.length - 1]! : Infinity;
  const step = curve === 'step';
  const bend = typeof curve === 'object' ? curve || undefined : undefined;
  const ys = o.fill ? extent([y]) : undefined;
  return {
    ...base('line', o, [o.x], [o.y], [o.x]),
    oneShape: true,
    overhang: width / 2,
    swatch: o.dash?.swatch,
    prepare(view) {
      const { ctx, dpr, ox, kx, oy, ky, left, top, width: wide, height } = view;
      const rows = span(x, ox, kx, left - width * dpr, left + wide + width * dpr, bend ? 2 : 1);
      const track = o.hit ? o.hit(rows[1] - rows[0]) : undefined;
      const c = columns(x, y, ox, kx, oy, ky, !step || o.join, undefined, rows, cuts, track?.[0]);
      const cx = step ? c.col : c.at;
      const trace = (path: Pen, [a, b, kept]: (typeof c.runs)[number], on = false, from = 0, to = b) => {
        const go = on && a > from ? 'lineTo' : 'moveTo';
        const whole = kept === b - a;
        a = Math.max(a, from);
        b = Math.min(b, to);
        if (bend && whole) {
          path[go](c.at[a]!, c.first[a]!, a);
          bend.trace(path, c.at.subarray(a, b), c.first.subarray(a, b), b - a);
          return;
        }
        for (let col = a; col < b; col++) {
          const px = cx[col]!;
          if (col === a) path[go](px, step && !on ? c.last[col]! : c.first[col]!, col);
          else path.lineTo(px, step ? c.last[col - 1]! : c.first[col]!, col);
          if (c.lo[col] !== c.hi[col]) {
            path.lineTo(px, c.lo[col]!, col);
            path.lineTo(px, c.hi[col]!, col);
          }
          path.lineTo(px, c.last[col]!, col);
        }
      };
      const path = new Path();
      const groups = chains(c.runs);
      for (const runs of groups) runs.forEach((run, i) => trace(path, run, i > 0));
      const painted = (p: string | Blend | undefined, box: number[]) =>
        typeof p === 'object' ? p.paint(ctx, color)(box) : (p ?? color);
      const ink = painted(o.stroke, [left, top, left + wide, top + height]);
      let under: Path2D | undefined;
      let shade: string | CanvasGradient = color;
      if (o.fill && c.n) {
        const floor = top + height;
        under = new Path();
        for (const runs of groups) {
          runs.forEach((run, i) => trace(under!, run, i > 0));
          under.lineTo(cx[runs[runs.length - 1]![1] - 1]!, floor);
          under.lineTo(cx[runs[0]![0]]!, floor);
          under.closePath();
        }
        const high = Math.min(floor, reach(ys!, [y], oy, ky)[0]);
        shade = painted(o.fill, [left, high, left + wide, floor]);
      }
      const dashes = o.dash?.stroke(view, path);
      const answers = track?.[1](view, c, cx, trace, step, width, x, y, keep, o);
      return {
        paint(a) {
          ctx.globalAlpha = alpha * a;
          if (under) {
            ctx.fillStyle = shade;
            ctx.fill(under);
          }
          ctx.lineWidth = width * dpr;
          ctx.strokeStyle = ink;
          if (dashes) dashes();
          else ctx.stroke(path);
        },
        ...answers,
      };
    },
    sampleAtX: (v, straight) =>
      // A step holds its last value past the end, which a trailing gap left out by `join` must not.
      v > end ? undefined : sampleAt(x, y, v, step, straight ? undefined : bend, undefined, cuts),
  };
}
