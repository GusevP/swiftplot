import type { Span } from './types.js';

export const NEAREST_PX = 20;

/** A pointer feature's `reach` as given, absent for null; anything but a number from 0 up, Infinity too, throws. */
export const reachIn = (name: string, reach: unknown) => {
  if (reach == null) return undefined;
  if (!(typeof reach === 'number' && reach >= 0)) throw new RangeError(`${name}: reach takes 0 or more`);
  return reach;
};

export const same = (a: object, b: object) => {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      k =>
        Object.hasOwn(b, k) &&
        Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
    )
  );
};

const within = (want: Span | undefined, [lo, hi]: Span, least = (hi - lo) * 1e-6): Span | undefined => {
  if (!want) return undefined;
  let [a, b] = want;
  if (!(a <= b) || !Number.isFinite(a) || !Number.isFinite(b)) return undefined;
  const w = Math.max(b - a, least);
  if (w >= hi - lo) return [lo, hi];
  const narrow = b - a < least;
  if (narrow) a = (a + b) / 2 - w / 2;
  const s: Span = !(a >= lo) ? [lo, lo + w] : a + w > hi ? [hi - w, hi] : narrow ? [a, a + w] : [a, b];
  // Far from zero the floor can be below one float step, so the edges round together.
  const step = Math.max(-lo, hi) * Number.EPSILON * 4;
  return s[0] < s[1] || least >= step ? s : within(want, [lo, hi], step);
};

export const clamp = (want: Span | undefined, [p, q]: Span): Span | undefined => {
  if (p <= q) return within(want, [p, q]);
  const s = within(want && [Math.min(...want), Math.max(...want)], [q, p]);
  return s && [s[1], s[0]];
};
