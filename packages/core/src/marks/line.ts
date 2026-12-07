import type { Col, Mark, Prepared, View } from '../types.js';
import type { Blend } from '../paint.js';
import { base, chains, columns, extent, joined, reach, sampleAt, smooth, span } from './common.js';
import type { Common, Curve, Rows } from './common.js';
import { Path } from '../blank.js';

/** A line through points in ascending x; a y that is not finite leaves a gap unless `join` is set. */
export type LineOptions = Common & {
  /** The x of each point, ascending. */
  x: Col;
  /** The y of each point; one that is not finite leaves a gap. */
  y: Col;
  /** How the line runs from point to point: straight, in steps, or smoothly. @default 'linear' */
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
   * Dashes the line: lengths of dash and gap in CSS pixels, drawn with round caps, which reach half the line's width
   * into each gap, so `[0, 6]` is dots. Throws when not a list, empty, negative or all 0.
   */
  dash?: number[];
  /**
   * Draws the line solid where x is below this value and dashed where it is above, on a reversed axis too, in `dash`
   * or else `[6, 6]`.
   */
  dashFrom?: number;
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

export const DASH = [6, 6];

export function line(o: LineOptions): Mark {
  const { color, curve = 'linear', width = 1.5, alpha = 1, dashFrom } = o;
  if (
    o.dash != null &&
    !(Array.isArray(o.dash) && o.dash.every(d => Number.isFinite(d) && d >= 0) && o.dash.some(d => d > 0))
  )
    throw new RangeError('dash takes lengths of 0 or more, not all 0');
  if (dashFrom !== undefined && !Number.isFinite(dashFrom)) throw new RangeError('dashFrom takes a finite x');
  if ((o.hit as unknown) === true) throw new TypeError('line: hit true is the nearestOnLine import');
  for (const k of ['stroke', 'fill'] as const) {
    const p = o[k];
    if (p && typeof p !== 'string' && !p.paint)
      throw new TypeError(`line: ${k} takes a colour or gradient()`);
  }
  const dash = o.dash ?? (dashFrom === undefined ? undefined : DASH);
  const [[x, y], cuts, keep] = o.join ? joined(o.x, o.y) : [[o.x, o.y]];
  const end = o.join && !Number.isFinite(o.y[o.y.length - 1]!) ? x[x.length - 1]! : Infinity;
  const step = curve === 'step';
  const ys = o.fill ? extent([y]) : undefined;
  return {
    ...base('line', o, [o.x], [o.y], [o.x]),
    oneShape: true,
    overhang: width / 2,
    ...(o.dash && dashFrom === undefined && { swatch: { dash: o.dash } }),
    prepare(view) {
      const { ctx, dpr, ox, kx, oy, ky, left, top, width: wide, height } = view;
      const rows = span(x, ox, kx, left - width * dpr, left + wide + width * dpr, curve === 'smooth' ? 2 : 1);
      const track = o.hit ? o.hit(rows[1] - rows[0]) : undefined;
      const c = columns(x, y, ox, kx, oy, ky, !step || o.join, undefined, rows, cuts, track?.[0]);
      const cx = step ? c.col : c.at;
      const trace = (path: Pen, [a, b, kept]: (typeof c.runs)[number], on = false, from = 0, to = b) => {
        const go = on && a > from ? 'lineTo' : 'moveTo';
        const whole = kept === b - a;
        a = Math.max(a, from);
        b = Math.min(b, to);
        if (curve === 'smooth' && whole) {
          path[go](c.at[a]!, c.first[a]!, a);
          smooth(path, c.at.subarray(a, b), c.first.subarray(a, b), b - a);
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
      const { width: w, height: h } = ctx.canvas;
      const seam = dashFrom === undefined ? 0 : Math.min(w, Math.max(0, Math.round(ox + dashFrom * kx)));
      const clip = (left: boolean) => {
        ctx.beginPath();
        ctx.rect(left ? 0 : seam, 0, left ? seam : w - seam, h);
        ctx.clip();
      };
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
          if (!dash) return ctx.stroke(path);
          if (dashFrom !== undefined) {
            ctx.save();
            clip(kx >= 0);
            ctx.stroke(path);
            ctx.restore();
            clip(kx < 0);
          }
          ctx.lineCap = 'round';
          ctx.setLineDash(dash.map(d => d * dpr));
          ctx.stroke(path);
        },
        ...answers,
      };
    },
    sampleAtX: (v, straight) =>
      // A step holds its last value past the end, which a trailing gap left out by `join` must not.
      v > end
        ? undefined
        : sampleAt(x, y, v, straight && curve === 'smooth' ? 'linear' : curve, undefined, cuts),
  };
}
