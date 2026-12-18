import type { Swatch, View } from '../types.js';

/** What `dashed()` returns, which `line()` takes as its `dash`. */
export type Dash = {
  dash: number[];
  fromX?: number;
  swatch?: Swatch;
  /** Given the view and the line's path when the line is prepared, what strokes the path dashed when it paints. */
  stroke(view: View, path: Path2D): () => void;
};

export const DASH = [6, 6];

/** Strokes `path` in `this.dash` on the view's context, solid before `fromX` where it has one. */
export function stroke(this: Dash, { ctx, dpr, ox, kx }: View, path: Path2D) {
  const { dash, fromX } = this;
  const { width: w, height: h } = ctx.canvas;
  const seam = fromX === undefined ? 0 : Math.min(w, Math.max(0, Math.round(ox + fromX * kx)));
  const clip = (left: boolean) => {
    ctx.beginPath();
    ctx.rect(left ? 0 : seam, 0, left ? seam : w - seam, h);
    ctx.clip();
  };
  return () => {
    if (fromX !== undefined) {
      ctx.save();
      clip(kx >= 0);
      ctx.stroke(path);
      ctx.restore();
      clip(kx < 0);
    }
    ctx.lineCap = 'round';
    ctx.setLineDash(dash.map(d => d * dpr));
    ctx.stroke(path);
  };
}

/**
 * Dashes a line, given to `line()` as `dash`: lengths of dash and gap in CSS pixels, `[6, 6]` when left out, drawn
 * with round caps, which reach half the line's width into each gap, so `[0, 6]` is dots. With `fromX`, the line is
 * solid where x is below it and dashed where it is above, on a reversed axis too. Throws when the list is not a list,
 * empty, negative or all 0, or `fromX` is not finite.
 */
export function dashed(list: number[] = DASH, { fromX }: { fromX?: number } = {}): Dash {
  if (!(Array.isArray(list) && list.every(d => Number.isFinite(d) && d >= 0) && list.some(d => d > 0)))
    throw new RangeError('dash takes lengths of 0 or more, not all 0');
  if (fromX !== undefined && !Number.isFinite(fromX)) throw new RangeError('dashFrom takes a finite x');
  const dash = [...list];
  return { dash, fromX, ...(fromX === undefined && { swatch: { dash } }), stroke };
}
