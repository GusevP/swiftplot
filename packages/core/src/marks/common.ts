import { extent as bounds } from '../scale.js';
import type { Col, DotShape, Edge, Label, Mark, NullableCol, View } from '../types.js';

export type Common = {
  /** Pairs the mark with the one it replaces in update(), to keep or morph its shape; its place in `marks` if left out. */
  key?: string;
  /** The mark's name in a legend, a tooltip and the chart's description. */
  label?: string;
  /** Marks of one group are focused, dimmed and hidden together; the label when left out. */
  group?: string;
  /** A CSS colour. */
  color: string;
  /** The mark's opacity, from 0 to 1. @default 1 */
  alpha?: number;
  /**
   * Draws the mark against the chart's second y axis, `y2`, which then fits it; 'y' when left out.
   * A stack holds the marks of one `yAxis`, also on a chart with no `y2`, where all are drawn on `y`.
   */
  yAxis?: 'y' | 'y2';
};

/** What the text of a mark is placed by: a view with no canvas and no scales. */
export type Placing = Omit<View, 'ctx' | 'kx' | 'ox' | 'ky' | 'oy'>;

export type Built = Mark & {
  places: NullableCol[];
  /**
   * On a mark that writes the name of each row: the names it would place in a view, by row, its other text that could
   * take their room, and whether a row is drawn and has a name to write.
   */
  named?: (view: Placing) => {
    names: Map<number, Label>;
    rest?: Label[];
    counts: (row: number) => boolean;
  };
};

/**
 * The upper hull by u of the edges at us[i] reaching hs[i], of those with hs[i] above 0 and a u that passes keep:
 * no other edge can be the first a margin cuts.
 */
export const hull = (us: ArrayLike<number>, hs: ArrayLike<number>, keep: (u: number) => boolean) => {
  const ids: number[] = [];
  let [a, c, ordered] = [-1, -1, true];
  for (let i = 0; i < us.length; i++) {
    const [u, h] = [us[i]!, hs[i]!];
    if (!(h > 0) || !keep(u)) continue;
    const last = ids.at(-1);
    if (last !== undefined && (u < us[last]! || (u === us[last] && h < hs[last]!))) ordered = false;
    ids.push(i);
    if (a < 0 || u < us[a]! || (u === us[a] && h > hs[a]!)) a = i;
    if (c < 0 || u > us[c]! || (u === us[c] && h > hs[c]!)) c = i;
  }
  const edge = (i: number): Edge => ({ u: us[i]!, half: hs[i]! });
  // How far edge i is above the line from p to q, times its length.
  const above = (p: number, q: number, i: number) =>
    (us[q]! - us[p]!) * (hs[i]! - hs[p]!) - (hs[q]! - hs[p]!) * (us[i]! - us[p]!);
  if (ordered) {
    const h: number[] = [];
    for (const i of ids) {
      while (h.length > 1 && above(h.at(-2)!, i, h.at(-1)!) <= 0) h.pop();
      h.push(i);
    }
    return h.map(edge);
  }
  // Quickhull, in order: the edge furthest above a chord is on the hull, and only those above its two new chords may be.
  const out: Edge[] = [];
  const todo: (number | [number, number, number[]])[] = a === c ? [a] : [c, [a, c, ids], a];
  while (todo.length) {
    const t = todo.pop()!;
    if (typeof t === 'number') {
      out.push(edge(t));
      continue;
    }
    const [p, q, set] = t;
    let [far, most] = [-1, 0];
    for (const i of set) {
      const d = above(p, q, i);
      if (d > most) [far, most] = [i, d];
    }
    if (far >= 0)
      todo.push([far, q, set.filter(i => above(far, q, i) > 0)], far, [
        p,
        far,
        set.filter(i => above(p, far, i) > 0),
      ]);
  }
  return out;
};

export const base = (type: string, o: Common, x: NullableCol[], y: NullableCol[], places: NullableCol[]) =>
  ({
    type,
    key: o.key,
    label: o.label,
    group: o.group ?? o.label,
    color: o.color,
    options: o,
    yAxis: o.yAxis,
    points: x[0]?.length ?? 0,
    channels: { x, y },
    places,
  }) satisfies Partial<Built>;

/** The middle of the device-pixel box l, t, r, b where it is inside the plot, in CSS pixels; null where none of it is. */
export const inside = (
  { dpr, left, top, width, height }: View,
  l: number,
  t: number,
  r: number,
  b: number,
) => {
  const [x0, x1, y0, y1] = [
    Math.max(l, left),
    Math.min(r, left + width),
    Math.max(t, top),
    Math.min(b, top + height),
  ];
  return x1 > x0 && y1 > y0 ? { px: (x0 + x1) / 2 / dpr, py: (y0 + y1) / 2 / dpr } : null;
};

/**
 * How far (q, r) is from the part of the segment at r = c from q = lo to hi that shows inside the plot,
 * which spans qs along it and rs across it; its stroke reaches half past c. Infinity where none shows.
 */
export const toShown = (
  q: number,
  r: number,
  c: number,
  lo: number,
  hi: number,
  [q0, q1]: readonly [number, number],
  [r0, r1]: readonly [number, number],
  half: number,
) => {
  const [a, b] = [Math.max(Math.min(lo, hi), q0), Math.min(Math.max(lo, hi), q1)];
  if (!(a <= b && c >= r0 - half && c <= r1 + half)) return Infinity;
  return Math.hypot(r - c, Math.max(0, a - q, q - b));
};

/** How far (x, y) is from the box l, t, r, b, 0 inside it. */
export const toBox = (x: number, y: number, l: number, t: number, r: number, b: number) =>
  Math.hypot(Math.max(0, l - x, x - r), Math.max(0, t - y, y - b));

// Halved before adding, so two ends near the largest double do not overflow to Infinity.
export const middle = (a: number, b: number) => a / 2 + b / 2;

/** A stack's key: one id on the two y axes is two stacks, as values on two scales do not add up. */
export const stackKey = (type: string, o: { yAxis?: 'y' | 'y2'; stack?: string }) =>
  `${type}:stack:${o.yAxis ?? 'y'}:${o.stack}`;

/** Row i of a column: null reads as NaN, where arithmetic would make it 0. */
export const num = (c: NullableCol, i: number) => c[i] ?? NaN;

/** The first finite value of a column, else 0: what is taken off its values before they are kept as float32. */
export const origin = (c: NullableCol) => {
  for (let i = 0; i < c.length; i++) if (Number.isFinite(c[i])) return c[i]!;
  return 0;
};

/** The least and the greatest finite x, or Infinity and -Infinity when there is none. */
export function ends(x: Col): [number, number] {
  let [first, last] = [Infinity, -Infinity];
  for (let i = 0; i < x.length; i++) {
    const v = num(x, i);
    if (v < first && v !== -Infinity) first = v;
    if (v > last && v !== Infinity) last = v;
  }
  return [first, last];
}

/** How a line or an area runs from point to point: straight, in steps, or as a value such as `monotoneX`. */
export type Curve = 'linear' | 'step' | Smooth;

/** What curves a line or an area through its points: `monotoneX` from 'swiftplot'. */
export type Smooth = {
  /**
   * A curve on from the path's current point through n points, forwards or backwards: one `bezierCurveTo` per
   * pair of neighbouring points, which is how `nearestOnLine` tells the points apart. That looks two pixel columns
   * of points past its reach on each side, so a piece that runs further from its own two points answers only near them.
   */
  trace(
    path: Pick<Path2D, 'bezierCurveTo'>,
    xs: ArrayLike<number>,
    ys: ArrayLike<number>,
    n: number,
    back?: boolean,
  ): void;
  /** y at t of the way from row a - 1 to row a, where `ok` says which rows have a value and a row in `cuts` is joined straight to the next. */
  sample(
    x: Col,
    y: NullableCol,
    a: number,
    t: number,
    ok: (i: number) => boolean,
    cuts?: Set<number>,
  ): number;
};

export function widthOf(name: string, width = 1) {
  if (!(Number.isFinite(width) && width >= 0)) throw new RangeError(`${name} takes 0 or more`);
  return width;
}

export const TURN = 2 * Math.PI;

export const worth = (v: number) => (v > 0 && Number.isFinite(v) ? v : 0);

/** Adds v to sums[i], and to lost[i] what the addition rounds off, so sums[i] + lost[i] is the sum as if exact (Neumaier). */
export function addTo(sums: Float64Array, lost: Float64Array, i: number, v: number) {
  const s = sums[i]!;
  const t = s + v;
  if (Number.isFinite(t)) lost[i]! += Math.abs(s) >= Math.abs(v) ? s - t + v : v - t + s;
  sums[i] = t;
}

/** The centre of a rectangle and half its shorter side: the circle a pie, radial bars and a sunburst fill. */
export const circleIn = (left: number, top: number, width: number, height: number) => ({
  cx: left + width / 2,
  cy: top + height / 2,
  r: Math.max(0, Math.min(width, height) / 2),
});

/**
 * Whether level text w by h, centred at (x, y), lies inside the part of a ring round (cx, cy)
 * between two radii and two shares of the turn: its nearest and furthest points between the
 * radii, and its corners between the two edges.
 */
export function inRing(
  [cx, cy, inner, outer, from, to]: readonly number[],
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const [l, t, r, b] = [x - w / 2 - cx!, y - h / 2 - cy!, x + w / 2 - cx!, y + h / 2 - cy!];
  const near = Math.hypot(Math.max(l, 0, -r), Math.max(t, 0, -b));
  const far = Math.hypot(Math.max(-l, r), Math.max(-t, b));
  if (near < inner! || far > outer!) return false;
  if (to! - from! >= 1) return true;
  return [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ].every(([px, py]) => {
    const share = turnAt(px!, py!);
    return share >= from! && share < to!;
  });
}

/** How far round the clock from twelve the point (dx, dy) from the centre is, from 0 up to 1. */
export const turnAt = (dx: number, dy: number) => ((((Math.atan2(dy, dx) + TURN / 4) / TURN) % 1) + 1) % 1;

/**
 * One min, max and last y per device-pixel column. x must be ascending.
 * `first` (each column's first y) and `at` (its exact x) are kept only with `straight`;
 * without it they alias `lo` and must not be read.
 * A y that is not finite once projected, or a value of `also` at the same row that is not, ends a
 * run: `runs` holds each run's first column, the column after its last and how many values it
 * kept, and a pixel column a run ends in is split. A run also ends after a row in `cuts`, and is
 * marked as following one when nothing else broke it since. `start` holds each column's first row, and the row
 * after the last column's.
 */
export function columns(
  x: Col,
  y: NullableCol,
  ox: number,
  kx: number,
  oy: number,
  ky: number,
  straight = false,
  also?: NullableCol,
  [from, to] = [0, x.length],
  cuts?: Set<number>,
) {
  const n = to - from;
  const col = new Int32Array(n);
  const start = new Int32Array(n + 1);
  const lo = new Float64Array(n);
  const hi = new Float64Array(n);
  const last = new Float64Array(n);
  const first = straight ? new Float64Array(n) : lo;
  const at = straight ? new Float64Array(n) : lo;
  const runs: [number, number, number, boolean][] = [];
  let cut = true;
  let bridged = false;
  let k = -1;
  for (let i = from; i < to; i++) {
    const p = ox + x[i]! * kx;
    const c = Math.round(p);
    const v = oy - ky * (y[i] ?? NaN);
    if (!Number.isFinite(v) || (also && !Number.isFinite(oy - ky * (also[i] ?? NaN)))) {
      cut = true;
      bridged = false;
      continue;
    }
    if (cut) runs.push([k + 1, k + 1, 0, bridged]);
    const run = runs[runs.length - 1]!;
    run[2]++;
    if (cut || c !== col[k]) {
      k++;
      run[1] = k + 1;
      cut = false;
      col[k] = c;
      start[k] = i;
      at[k] = p;
      first[k] = lo[k] = hi[k] = v;
    } else if (v < lo[k]!) lo[k] = v;
    else if (v > hi[k]!) hi[k] = v;
    last[k] = v;
    if (cuts?.has(i)) cut = bridged = true;
  }
  start[k + 1] = to;
  return { n: k + 1, col, start, lo, hi, last, first, at, runs };
}

/** Runs of columns() put together where each follows a cut, for `join` to draw as one. */
export function chains<T extends [number, number, number, boolean]>(runs: T[]) {
  const out: T[][] = [];
  for (const run of runs) {
    if (run[3] && out.length) out[out.length - 1]!.push(run);
    else out.push([run]);
  }
  return out;
}

/**
 * x and ys cut to the rows where every y is finite, the kept rows a gap follows: the curve is
 * drawn straight from each of those to the next; and, where rows were cut, the input row of each kept one.
 */
export function joined<T extends NullableCol[]>(x: Col, ...ys: T): [[Col, ...T], Set<number>, number[]?] {
  const keep: number[] = [];
  for (let i = 0; i < x.length; i++) if (ys.every(y => Number.isFinite(y[i]!))) keep.push(i);
  const cuts = new Set<number>();
  for (let k = 1; k < keep.length; k++) if (keep[k] !== keep[k - 1]! + 1) cuts.add(k - 1);
  if (keep.length === x.length) return [[x, ...ys], cuts];
  const cut = (c: NullableCol) => Float64Array.from(keep, i => c[i]!);
  return [[cut(x), ...ys.map(cut)] as unknown as [Col, ...T], cuts, keep];
}

/** How many rows of an ascending x are at or below v. */
export function upTo(x: Col, v: number) {
  let a = 0;
  let b = x.length;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (x[mid]! <= v) a = mid + 1;
    else b = mid;
  }
  return a;
}

/**
 * Adds the extent of one mark between a and b on x, given its x and y channels; true if it added a finite value.
 * A connected mark's x is ascending, so its rows are found by binary search, and its values at the two edges count too.
 * A row counts only where every value of it is a number, as a mark draws nothing of it otherwise.
 */
export function extentIn(
  k: Mark,
  X: NullableCol[],
  Y: NullableCol[],
  a: number,
  b: number,
  add: (v: number) => void,
) {
  let seen = false;
  const put = (v: number) => {
    if (!Number.isFinite(v)) return;
    seen = true;
    add(v);
  };
  const n = k.points;
  const rows = Y.filter(c => c.length === n);
  // A mark with no y per row, such as a heatmap, is given by its bounds and shows whole where it reaches into the window.
  if (!rows.length) {
    const [p, q] = X.length ? bounds(X) : [a, b];
    if (p <= b && q >= a) for (const c of Y) for (let i = 0; i < c.length; i++) put(c[i]!);
    return seen;
  }
  const [only] = rows;
  const take =
    rows.length === 1
      ? (i: number) => put(only![i]!)
      : (i: number) => {
          for (const c of rows) if (!Number.isFinite(c[i]!)) return;
          for (const c of rows) put(c[i]!);
        };
  if (!X.some(c => c.length === n)) {
    for (let i = 0; i < n; i++) take(i);
  } else if (k.sampleAtX && X.length === 1) {
    const x = X[0] as Col;
    let from = upTo(x, a);
    while (from > 0 && x[from - 1] === a) from--;
    for (let i = from, to = upTo(x, b); i < to; i++) take(i);
    for (const v of [a, b]) {
      if (!(v <= x[n - 1]!)) continue;
      // Which of the two a smooth curve draws depends on the pixel columns, so both count.
      for (const s of [k.sampleAtX(v), k.sampleAtX(v, true)]) {
        if (typeof s === 'number') put(s);
        else if (s) {
          put(s.y1);
          put(s.y2);
        }
      }
    }
  } else {
    const across = X.filter(c => c.length === n || c.length === 1);
    for (let i = 0; i < n; i++) {
      let p = Infinity;
      let q = -Infinity;
      for (const c of across) {
        const v = c[i % c.length] ?? NaN;
        p = Math.min(p, v);
        q = Math.max(q, v);
      }
      if (p <= b && q >= a) take(i);
    }
  }
  // A column shorter than the rows, such as a bar's zero baseline, counts whole once the mark shows.
  if (seen) for (const c of Y) if (c.length !== n) for (let i = 0; i < c.length; i++) put(c[i]!);
  return seen;
}

/** The row whose x is nearest, the last of equal ones; -1 where there is none. x ascends. */
export function nearest(x: Col, v: number): number {
  const after = upTo(x, v);
  const next = x[after];
  if (next === undefined) return after - 1;
  return after && v - x[after - 1]! <= next - v ? after - 1 : upTo(x, next) - 1;
}

/**
 * The rows of an ascending x that a curve drawn between the device pixels lo and hi reads: those
 * between them and `keep` pixel columns of rows beyond each, so no column is cut in two.
 */
export function span(x: Col, ox: number, kx: number, lo: number, hi: number, keep: number): [number, number] {
  const column = (i: number) => Math.round(ox + x[i]! * kx);
  let [a, b] = [upTo(x, (lo - ox) / kx), upTo(x, (hi - ox) / kx)];
  if (a > b) [a, b] = [b, a];
  for (let k = 0; k < keep && a > 0; k++) for (a--; a > 0 && column(a - 1) === column(a);) a--;
  for (let k = 0; k < keep && b < x.length; k++) for (b++; b < x.length && column(b) === column(b - 1);) b++;
  return [a, b];
}

/** The least and greatest f(value) over the rows where f of every column is finite. */
export function extent(ys: NullableCol[], f = (v: number) => v): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  const [col, two] = ys;
  if (!two)
    for (let i = 0; i < col!.length; i++) {
      const v = f(col![i]!);
      if (!Number.isFinite(v)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  else
    rows: for (let i = 0; i < col!.length; i++) {
      for (const y of ys) if (!Number.isFinite(f(y[i]!))) continue rows;
      for (const y of ys) {
        const v = f(y[i]!);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
  return [lo, hi];
}

/**
 * The least and greatest oy - y * ky over the rows of ys, from their extent: when an end of it
 * overflows once projected, the rows are scanned again for the ones that do not.
 */
export function reach(
  [lo, hi]: [number, number],
  ys: NullableCol[],
  oy: number,
  ky: number,
): [number, number] {
  const [a, b] = [oy - lo * ky, oy - hi * ky];
  if (!isFinite(a - b)) return extent(ys, v => oy - ky * (v ?? NaN));
  return a < b ? [a, b] : [b, a];
}

/**
 * y at v as the line or the area draws it: the held sample of a step, else the line, or `bend` where it is given,
 * between samples, and the line from a row in `cuts` to the next. A row where y, or `also` like columns(), is not
 * finite breaks the curve.
 */
export function sampleAt(
  x: Col,
  y: NullableCol,
  v: number,
  step: boolean,
  bend?: Smooth,
  also?: NullableCol,
  cuts?: Set<number>,
) {
  const ok = (i: number) => Number.isFinite(y[i]!) && (!also || Number.isFinite(also[i]!));
  const a = upTo(x, v);
  if (!a) return undefined;
  const x0 = x[a - 1]!;
  const y0 = y[a - 1]!;
  if (!ok(a - 1)) return undefined;
  if (x0 === v) return y0;
  if (a < x.length && !ok(a)) return undefined;
  const straight = cuts?.has(a - 1);
  if (step && !straight) return y0;
  if (a === x.length) return undefined;
  const t = (v - x0) / (x[a]! - x0);
  return bend && !straight ? bend.sample(x, y, a, t, ok, cuts) : y0 + (y[a]! - y0) * t;
}

// [corners, inner corners' radius as a share of r, angle of the first corner]; a polygon's inner corners are its edges' middles.
export const GLYPHS: Record<Exclude<DotShape, 'circle'>, [number, number, number]> = {
  square: [4, Math.SQRT1_2, -Math.PI / 4],
  triangle: [3, 0.5, -Math.PI / 2],
  star: [5, 0.5, -Math.PI / 2],
  star4: [4, 0.4, -Math.PI / 2],
};

/** The corners of a glyph on a circle of radius 1, or none for the circle. */
export function corners(shape: DotShape): [number, number][] | undefined {
  if (shape === 'circle') return undefined;
  const [n, inner, from] = GLYPHS[shape];
  return Array.from({ length: 2 * n }, (_, i) => {
    const [a, s] = [from + (i * Math.PI) / n, i % 2 ? inner : 1];
    return [s * Math.cos(a), s * Math.sin(a)];
  });
}
