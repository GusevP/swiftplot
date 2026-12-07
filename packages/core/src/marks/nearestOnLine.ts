import { upTo, type Rows } from './common.js';
import type { LineHit, Pen } from './line.js';

/**
 * Lets a line answer the pointer within reach of the line as drawn, after every other kind of mark: a step with the row
 * whose level it holds there, else with the nearer end of the segment. Given to `line()` as `hit`.
 */
export const nearestOnLine: LineHit = n => {
  const rows = [0, 0, 0, 0].map(() => new Int32Array(n)) as Rows;
  return [
    rows,
    ({ dpr, ox, kx, oy, ky, left, top, width: wide, height }, c, cx, trace, step, width, x, y, keep, src) => {
      const shown = (px: number, py: number) =>
        px >= left && px <= left + wide && py >= top && py <= top + height;
      const s = Math.sign(kx);
      const key = cx.subarray(0, c.n).map(v => s * v);
      const ends = c.runs.map(r => r[1]);
      return {
        hit(px, py, max) {
          const [X, Y] = [px * dpr, py * dpr];
          if (!shown(X, Y)) return null;
          let best = (max + width / 2) * dpr;
          let end: number[] | undefined;
          let x0: number, y0: number, k0: number;
          // The line as the painter draws it, weighed piece by piece: a cubic as 16 straight parts. Where the pointer is
          // nearest, a step answers with the row whose level starts there and other curves with the nearer end.
          const to = (x1: number, y1: number, b = 0, d = 0, n = 1) => {
            let [ax, ay] = [x0, y0];
            for (let s = 1; s <= n && (x0 !== x1 || y0 !== y1); s++) {
              // A cubic from monotoneX has its control points at thirds of the way across, so x moves evenly with t.
              const [t, u] = [s / n, 1 - s / n];
              const [dx, dy] = [
                x0 + t * (x1 - x0) - ax,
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
                  !step && Math.hypot(X - x1, Y - y1) < Math.hypot(X - x0, Y - y0)
                    ? [x1, y1, col]
                    : [x0, y0, k0],
                ];
              [ax, ay] = [ax + dx, ay + dy];
            }
            [x0, y0, k0] = [x1, y1, col];
          };
          let col: number;
          const pen: Pen = {
            moveTo: (x, y, k) => ([x0, y0, k0] = [x, y, (col = k)]),
            lineTo: (x, y, k) => ((col = k), to(x, y)),
            bezierCurveTo: (_, b, __, d, x, y) => (col++, to(x, y, b, d, 16)),
          };
          // The columns within reach and two more each side: a cubic's ends lean on their neighbours.
          const l = upTo(key, s * X - best) - 2;
          const r = upTo(key, s * X + best) + 2;
          for (let i = upTo(ends, l), run; (run = c.runs[i++]) && run[0] < r;) trace(pen, run, run[3], l, r);
          if (!end) return null;
          const [, ey, k] = end as [number, number, number];
          // A point is the earliest of the column's rows drawn there.
          const j = [c.first, c.lo, c.hi].findIndex(v => v[k] === ey);
          const at = rows[step || j < 0 ? 3 : j]![k]!;
          return {
            x: x[at]!,
            y: y[at]!,
            distance: Math.max(0, best / dpr - width / 2),
            row: keep?.[at] ?? at,
          };
        },
        row(i) {
          const [vx, vy] = [src.x[i]!, src.y[i]!];
          const [qx, qy] = [ox + vx * kx, oy - vy * ky];
          return shown(qx, qy) ? { x: vx, y: vy, distance: 0, row: i, px: qx / dpr, py: qy / dpr } : null;
        },
      };
    },
  ];
};
