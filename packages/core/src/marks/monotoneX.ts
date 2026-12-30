import type { Col, NullableCol } from '../types.js';
import type { Smooth } from './common.js';

/**
 * Curves a line or an area smoothly through its points, never above or below the two it joins, and straight where
 * they are less than a pixel apart: given to `line()` or `area()` as `curve`. Its lean at each point is the
 * harmonic mean of the leans either side of it, and level where they turn.
 */
export const monotoneX: Smooth = Object.freeze({
  trace(
    path: Pick<Path2D, 'bezierCurveTo'>,
    xs: ArrayLike<number>,
    ys: ArrayLike<number>,
    n: number,
    back = false,
  ) {
    const at = (k: number) => (back ? n - 1 - k : k);
    const rise = (k: number) => (ys[at(k + 1)]! - ys[at(k)]!) / (xs[at(k + 1)]! - xs[at(k)]! || 1);
    const lean = (k: number) => {
      if (k === 0 || k === n - 1) return rise(Math.min(k, n - 2));
      const [a, b] = [rise(k - 1), rise(k)];
      return a * b > 0 ? (2 * a * b) / (a + b) : 0;
    };
    for (let k = 1; k < n; k++) {
      const [x0, y0, x1, y1] = [xs[at(k - 1)]!, ys[at(k - 1)]!, xs[at(k)]!, ys[at(k)]!];
      const third = (x1 - x0) / 3;
      path.bezierCurveTo(x0 + third, y0 + lean(k - 1) * third, x1 - third, y1 - lean(k) * third, x1, y1);
    }
  },
  sample(x: Col, y: NullableCol, a: number, t: number, ok: (i: number) => boolean, cuts?: Set<number>) {
    const [x0, y0, x1, y1] = [x[a - 1]!, y[a - 1]!, x[a]!, y[a]!];
    const rise = (i: number) =>
      i >= 0 && i + 1 < x.length && ok(i) && ok(i + 1) && !cuts?.has(i)
        ? (y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]! || 1)
        : undefined;
    const lean = (i: number) => {
      const [p, q] = [rise(i - 1), rise(i)];
      if (p === undefined || q === undefined) return (p ?? q)!;
      return p * q > 0 ? (2 * p * q) / (p + q) : 0;
    };
    const [m0, m1] = [lean(a - 1) * (x1 - x0), lean(a) * (x1 - x0)];
    const s = 1 - t;
    return s * s * (1 + 2 * t) * y0 + s * s * t * m0 + t * t * (3 - 2 * t) * y1 - t * t * s * m1;
  },
});
