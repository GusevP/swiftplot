import { niceStep } from './scale.js';
import type { Col, NullableCol, Span } from './types.js';

/**
 * The bin that counts a value, among ascending edges: it holds its lower edge, and the last bin also its upper one. -1
 * for a value outside them, and for one that is not finite.
 */
export function binOf(edges: Col, v: number) {
  if (!Number.isFinite(v)) return -1;
  const n = edges.length - 1;
  let a = 0;
  let b = n + 1;
  while (a < b) {
    const mid = (a + b) >> 1;
    if (edges[mid]! <= v) a = mid + 1;
    else b = mid;
  }
  const at = v === edges[n] ? n - 1 : a - 1;
  return at < n ? at : -1;
}

/** A quantile of n values, `at` giving the one at a place in their order. */
function quantile(n: number, p: number, at: (i: number) => number) {
  const place = (n - 1) * p;
  const [a, b, t] = [at(Math.floor(place)), at(Math.ceil(place)), place % 1];
  // The difference overflows for huge values of opposite sign; the weighted sum does not.
  return Number.isFinite(b - a) ? a + (b - a) * t : a * (1 - t) + b * t;
}

/** Puts the value that sorting v from `left` to `right` would put at k there, the smaller ones before it. */
function select(v: Float64Array, k: number, left: number, right = v.length - 1) {
  while (left < right) {
    const n = right - left + 1;
    if (n > 600) {
      // Floyd and Rivest: a sample round k, put in order first, makes v[k] a pivot that leaves little over.
      const part = (k - left + 1) / n;
      const s = n ** (2 / 3) / 2;
      const off = Math.sqrt(Math.log(n) * s * (1 - s / n)) * (part < 0.5 ? -0.5 : 0.5);
      const from = Math.floor(k - part * s + off);
      const to = Math.floor(k + (1 - part) * s + off);
      select(v, k, Math.max(left, Math.min(from, k)), Math.min(right, Math.max(to, k)));
    }
    const pivot = v[k]!;
    let i = left;
    let j = right;
    while (i <= j) {
      while (v[i]! < pivot) i++;
      while (v[j]! > pivot) j--;
      if (i > j) break;
      const held = v[i]!;
      v[i++] = v[j]!;
      v[j--] = held;
    }
    if (j < k) left = i;
    if (k < i) right = j;
  }
}

const sturges = (n: number) => Math.ceil(Math.log2(n || 1)) + 1;

const MOST_BINS = 50;

/** Edges at multiples of a step of 1, 2 or 5, by the rule of Freedman and Diaconis; none where no such step fits. */
function roundEdges(values: NullableCol, n: number, lo: number, hi: number) {
  const v = new Float64Array(n);
  let whole = true;
  for (let i = 0, k = 0; i < values.length; i++) {
    const value = values[i]!;
    if (!Number.isFinite(value)) continue;
    v[k++] = value;
    whole &&= Number.isInteger(value);
  }
  let placed = 0;
  const at = (i: number) => {
    if (i >= placed) {
      select(v, i, placed);
      placed = i + 1;
    }
    return v[i]!;
  };
  const q1 = quantile(n, 0.25, at);
  const width = (2 * (quantile(n, 0.75, at) - q1)) / Math.cbrt(n) || (hi - lo) / sturges(n);
  // Less a hair, or a width of 0.2 computed a rounding step too large would take a step of 0.5.
  let step = niceStep(Math.max(width, (hi - lo) / MOST_BINS, whole ? 1 : 0) * (1 - 1e-9), 1);
  for (; step > 0 && step < Infinity; step = niceStep(step * 1.5, 1)) {
    const e = Math.floor(Math.log10(step) + 1e-9);
    const k = Math.round(step / 10 ** e);
    // Read as a decimal, as 3 * 0.1 is not 0.3.
    const edge = (i: number) => +`${i * k}e${e}`;
    let first = Math.round(lo / step);
    let last = Math.round(hi / step);
    if (edge(first) > lo) first--;
    // The last bin holds its upper edge, which would be a second whole number in it.
    if (whole ? edge(last) <= hi : edge(last) < hi) last++;
    if (last - first > MOST_BINS) continue;
    const edges = Float64Array.from({ length: last - first + 1 }, (_, i) => edge(first + i));
    const sound =
      Number.isSafeInteger(first * k) &&
      Number.isSafeInteger(last * k) &&
      edges[0]! <= lo &&
      edges.at(-1)! >= hi &&
      edges.every((x, i) => Number.isFinite(x) && (!i || x > edges[i - 1]!));
    return sound ? edges : undefined;
  }
  return undefined;
}

/**
 * Counts values per bin, as the bounds of one bar per bin. A bin holds its lower edge and the last bin
 * also its upper one; NaN, infinite values and values outside the edges are not counted.
 * @param values The values to count.
 * @param by The bin edges in ascending order, or how many equal bins span the finite values, rounded and at least 1. Left out, at most 50 bins with edges at multiples of 1, 2 or 5 times a power of ten, as wide as the spread and the number of values ask for, and at least 1 wide on whole numbers; values no such edges hold get equal bins.
 */
export function bin(values: NullableCol, by?: number | Col) {
  let edges: Float64Array;
  if (typeof by === 'object') edges = Float64Array.from(by);
  else {
    let lo = Infinity;
    let hi = -Infinity;
    let finite = 0;
    for (let i = 0; i < values.length; i++) {
      const v = values[i]!;
      if (!Number.isFinite(v)) continue;
      finite++;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const round =
      by === undefined && finite && (lo < hi || Number.isInteger(lo))
        ? roundEdges(values, finite, lo, hi)
        : undefined;
    if (!finite) [lo, hi] = [0, 1];
    if (lo === hi) {
      const pad = Math.abs(lo) / 2 || 0.5;
      lo = Math.max(lo - pad, -Number.MAX_VALUE);
      hi = Math.min(hi + pad, Number.MAX_VALUE);
    }
    const wanted = by ?? sturges(finite);
    const count = Number.isFinite(wanted) ? Math.max(1, Math.round(wanted)) : 1;
    edges =
      round ??
      // Weighted, not lo + (hi - lo) * t: that overflows for a huge extent and can miss hi by a rounding step.
      Float64Array.from({ length: count + 1 }, (_, i) => lo * (1 - i / count) + hi * (i / count));
  }
  const n = Math.max(edges.length - 1, 0);
  const y2 = new Float64Array(n);
  for (let i = 0; i < values.length; i++) {
    const at = binOf(edges, values[i]!);
    if (at >= 0) y2[at]!++;
  }
  return { x1: edges.subarray(0, n), x2: edges.subarray(1), y1: new Float64Array(n), y2 };
}

/**
 * Stacks series that share their x column, row by row: each gets the y1 and y2 of its layer.
 * Negative values stack downwards from zero, apart from the positive ones; NaN counts as zero.
 * @param series The y column of each layer, stacked in this order.
 */
export function stack(series: NullableCol[]) {
  const n = series[0]?.length ?? 0;
  const up = new Float64Array(n);
  const down = new Float64Array(n);
  return series.map(s => {
    const y1 = new Float64Array(n);
    const y2 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const v = s[i] || 0;
      const base = v < 0 ? down : up;
      y1[i] = base[i]!;
      y2[i] = base[i]! += v;
    }
    return { y1, y2 };
  });
}

/**
 * The running total of the values in their order, NaN and missing counting as zero, as in `stack()`.
 * @param values The values to add up.
 * @param out Filled and returned, with its rows past the values left as they are, when it holds at least as many.
 */
export function cumulate(values: NullableCol, out?: Float64Array): Float64Array {
  const n = values.length;
  const sums = out && out.length >= n ? out : new Float64Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) sums[i] = total += values[i] || 0;
  return sums;
}

/**
 * The two bounds of one bar per category on a band axis, where category i sits at i.
 * @param at A count for categories 0 to n - 1, or the indices themselves.
 */
export function bands(
  at: number | NullableCol,
  {
    slot = 0,
    of = 1,
    width = 0.8,
  }: {
    /** Which of the `of` slots in each category these bars take, for grouped bars. @default 0 */
    slot?: number;
    /** How many slots each category is split into. @default 1 */
    of?: number;
    /** The share of the category that the bars of all slots take together. @default 0.8 */
    width?: number;
  } = {},
): [Float64Array, Float64Array] {
  const n = typeof at === 'number' ? at : at.length;
  const lo = new Float64Array(n);
  const hi = new Float64Array(n);
  const each = width / of;
  const offset = slot * each - width / 2;
  for (let i = 0; i < n; i++) {
    lo[i] = (typeof at === 'number' ? i : (at[i] ?? NaN)) + offset;
    hi[i] = lo[i]! + each;
  }
  return [lo, hi];
}

/**
 * The five numbers a box plot draws, for each group of values: minimum, quartiles and maximum.
 * Quartiles are interpolated between the two nearest values; null, NaN and infinite values are
 * left out, and a group with nothing left gives NaN, which draws nothing.
 * @param groups The values of each group, one box per group.
 */
export function fiveNumbers(groups: NullableCol[]) {
  const column = () => new Float64Array(groups.length);
  const [min, q1, median, q3, max] = [column(), column(), column(), column(), column()];
  groups.forEach((group, g) => {
    const finite = new Float64Array(group.length);
    let n = 0;
    for (let i = 0; i < group.length; i++) {
      finite[n] = group[i] ?? NaN;
      if (Number.isFinite(finite[n])) n++;
    }
    const v = finite.subarray(0, n).sort();
    const at = (i: number) => v[i] ?? NaN;
    min[g] = v[0] ?? NaN;
    q1[g] = quantile(n, 0.25, at);
    median[g] = quantile(n, 0.5, at);
    q3[g] = quantile(n, 0.75, at);
    max[g] = v.at(-1) ?? NaN;
  });
  return { min, q1, median, q3, max };
}

/** 0.6 of the smallest gap between distinct x, or of fallback where there is none, and that gap. */
export function spacing(x: NullableCol, fallback: number): { width: number; gap: number; lone?: Span } {
  const at = Float64Array.from(x, v => v ?? NaN).sort();
  let gap = Infinity;
  for (let i = 1; i < at.length; i++) {
    const d = at[i]! - at[i - 1]!;
    if (d > 0 && d < gap) gap = d;
  }
  return gap < Infinity
    ? { width: gap * 0.6, gap }
    : {
        width: fallback * 0.6,
        gap: fallback,
        // A candle or bar alone would otherwise fill the axis, whose extent is its width.
        ...(at.length &&
          Number.isFinite(at[0]) && { lone: [at[0]! - fallback / 2, at[0]! + fallback / 2] as Span }),
      };
}
