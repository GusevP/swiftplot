import { upTo } from './common.js';
import type { LineHit, Pen } from './line.js';

/**
 * Lets a line answer the pointer within reach of the line as drawn, within 20 px ahead of a shape the pointer is inside
 * and past that where it is the nearest mark: a step with the row whose level it holds there, else with the nearer end
 * of the segment. Given to `line()` as `hit`.
 */
export const nearestOnLine: LineHit = (
  { dpr, ox, kx, oy, ky, left, top, width: wide, height },
  c,
  cx,
  trace,
  step,
  width,
  x,
  y,
  keep,
  src,
) => {
  // The first of column k's rows whose value is drawn at ey, or its last row.
  const rowOf = (k: number, ey?: number) => {
    let at = c.start[k]!;
    for (let i = at; i < c.start[k + 1]!; i++) {
      const v = oy - (y[i] ?? NaN) * ky;
      if (!Number.isFinite(v)) break;
      if (v === ey) return i;
      if (ey === undefined) at = i;
    }
    return at;
  };
  const shown = (px: number, py: number) =>
    px >= left && px <= left + wide && py >= top && py <= top + height;
  const s = Math.sign(kx);
  let key: Float64Array | Int32Array | undefined;
  let ends: number[] | undefined;
  return {
    hit(px, py, max) {
      const [X, Y] = [px * dpr, py * dpr];
      if (!shown(X, Y)) return null;
      let best = (max + width / 2) * dpr;
      let end: number[] | undefined;
      let x0: number, y0: number, k0: number;
      // The line as the painter draws it, weighed piece by piece: a cubic as 16 straight parts. Where the pointer is
      // nearest, a step answers with the row whose level starts there and other curves with the nearer end.
      const to = (x1: number, y1: number, a = x0, b = y0, c = x1, d = y1, n = 1) => {
        let [ax, ay] = [x0, y0];
        // Nothing is drawn of a piece that stays where it starts; one with equal ends may loop between them, though
        // line() asks for none: it curves only a run whose points are each in a pixel column of their own.
        const still = x0 === x1 && y0 === y1 && a === x0 && b === y0 && c === x1 && d === y1;
        for (let s = 1; s <= n && !still; s++) {
          const [t, u] = [s / n, 1 - s / n];
          const [dx, dy] = [
            u * u * u * x0 + 3 * u * t * (u * a + t * c) + t * t * t * x1 - ax,
            u * u * u * y0 + 3 * u * t * (u * b + t * d) + t * t * t * y1 - ay,
          ];
          let t0 = 0;
          let t1 = 1;
          for (const [p, q] of [
            [-dx, ax - left],
            [dx, left + wide - ax],
            [-dy, ay - top],
            [dy, top + height - ay],
          ] as const)
            if (p < 0) t0 = Math.max(t0, q / p);
            else if (p > 0) t1 = Math.min(t1, q / p);
            else if (q < 0) t1 = -1;
          const along = Math.max(
            t0,
            Math.min(t1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy) || 0),
          );
          const [qx, qy] = [ax + along * dx, ay + along * dy];
          const e = Math.hypot(X - qx, Y - qy);
          if (e <= best && t0 <= t1)
            [best, end] = [
              e,
              !step && Math.hypot(X - x1, Y - y1) < Math.hypot(X - x0, Y - y0) ? [x1, y1, col] : [x0, y0, k0],
            ];
          [ax, ay] = [ax + dx, ay + dy];
        }
        [x0, y0, k0] = [x1, y1, col];
      };
      let col: number;
      const pen: Pen = {
        moveTo: (x, y, k) => ([x0, y0, k0] = [x, y, (col = k)]),
        lineTo: (x, y, k) => ((col = k), to(x, y)),
        bezierCurveTo: (a, b, c, d, x, y) => (col++, to(x, y, a, b, c, d, 16)),
      };
      key ??= cx.subarray(0, c.n).map(v => s * v);
      ends ??= c.runs.map(r => r[1]);
      // The columns within reach, those on its edge too, and two more each side: a cubic's ends lean on their neighbours.
      const l = upTo(key, s * X - best - 1e-6) - 2;
      const r = upTo(key, s * X + best) + 2;
      for (let i = upTo(ends, l), run; (run = c.runs[i++]) && run[0] < r;) trace(pen, run, run[3], l, r);
      if (!end) return null;
      const [, ey, k] = end as [number, number, number];
      // A point is the earliest of the column's rows drawn there.
      const at = rowOf(k, step || ![c.first, c.lo, c.hi].some(v => v[k] === ey) ? undefined : ey);
      return {
        x: x[at]!,
        y: y[at]!,
        distance: Math.max(0, best / dpr - width / 2),
        row: keep?.[at] ?? at,
      };
    },
    row(i) {
      const [vx, vy] = [src.x[i]!, src.y[i] ?? NaN];
      const [qx, qy] = [ox + vx * kx, oy - vy * ky];
      return shown(qx, qy) ? { x: vx, y: vy, distance: 0, row: i, px: qx / dpr, py: qy / dpr } : null;
    },
  };
};
