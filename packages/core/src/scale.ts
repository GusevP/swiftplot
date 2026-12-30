import { widest as widestOf, widthIn } from './text.js';
import type { Axis, NullableCol, Resolved, Room, Span } from './types.js';

/** The 1, 2 or 5 times a power of ten that cuts the span into at most `max` steps. */
export function niceStep(span: number, max = 10) {
  const mag = 10 ** Math.floor(Math.log10(span / max));
  return mag * ([1, 2, 5].find(k => span / (mag * k) <= max) ?? 10);
}

export function extent(cols: NullableCol[], none: [number, number] = [0, 1]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of cols) {
    for (let i = 0; i < c.length; i++) {
      const v = c[i] ?? NaN;
      if (!isFinite(v)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  return lo > hi ? none : [lo, hi];
}

/** The pixels a tick label takes along the axis. */
export const slot = (widest: number, room: Room) =>
  room.horizontal ? Math.min(widest + 16, room.slot ?? 1 / 0) : (22 * (room.font?.size ?? 12)) / 12;

/** Whether this many labels, the widest so many CSS pixels wide, fit side by side (x) or stacked (y) along the axis. */
export const fits = (count: number, widest: number, room: Room) =>
  count * slot(widest, room) <= Math.max(room.length, 1);

/** At most the ticks whose labels fit: when even two collide, only the first is kept. */
export const thin = <T>(ticks: T[], widest: number, room?: Room) =>
  room && ticks.length > 1 && !fits(ticks.length, widest, room) ? ticks.slice(0, 1) : ticks;

/** The ticks `keep` picks for the least k whose labels fit, every k-th by default; the first when it picks none. */
export const spaced = <T>(
  ticks: T[],
  widest: number,
  room?: Room,
  keep: (t: T, i: number, k: number) => boolean = (_, i, k) => i % k === 0,
) => {
  let k = 1;
  while (room && k < ticks.length && !fits(Math.ceil(ticks.length / k), widest, room)) k++;
  const kept = ticks.filter((t, i) => keep(t, i, k));
  return kept.length ? kept : ticks.slice(0, 1);
};

/**
 * The ticks to label, as many as fit, of an axis ticked at every multiple of the step from `lo` to `hi`. Ticks at both
 * ends are both labelled, in even steps where a step divides the axis. With zero inside, or an end off a tick, even steps
 * from zero are labelled and an end may not be.
 */
export const ended = (
  ticks: number[],
  step: number,
  lo: number,
  hi: number,
  room: Room,
  format: (v: number) => string,
) => {
  const ends = (ts: number[]) => +(ts[0]! - lo < step * 1e-9) + +(hi - ts.at(-1)! < step * 1e-9);
  const free = (ticks[0]! < 0 && ticks.at(-1)! > 0) || ends(ticks) < 2;
  const from = free ? 0 : ticks[0]!;
  let shown = ticks.slice(0, 1);
  let best = 0;
  for (let k = 1; k <= ticks.length; k++) {
    const kept = ticks.filter(t => Math.round((t - from) / step) % k === 0);
    const count = kept.length;
    const score = count * 3 + (free ? ends(kept) : count > 2 && ends(kept) > 1 ? ticks.length * 3 : 0);
    if (!free && count > 1) kept[count - 1] = ticks.at(-1)!;
    if (score > best && (count < 2 || fits(count, widestIn(kept.map(format), room), room))) {
      best = score;
      shown = kept;
    }
  }
  return shown;
};

export const fixed = (domain: Axis['domain']): domain is Span =>
  typeof domain !== 'string' && typeof domain[0] === 'number' && typeof domain[1] === 'number';

export function closed(
  domain: Axis['domain'] | undefined,
  who: string,
  what: string,
): asserts domain is Span | 'nice' | 'data' | undefined {
  if (Array.isArray(domain) && !fixed(domain))
    throw new Error(`${who} with one open end does not apply to ${what}`);
}

/** `resolve` over the ascending ends of a domain that runs from high to low, its ticks turned back into the axis' order. */
export function upward<A extends Axis>(axis: A, resolve: (axis: A) => Resolved): Resolved {
  const { domain } = axis;
  if (!fixed(domain) || !(domain[0] > domain[1]) || !domain.every(Number.isFinite)) return resolve(axis);
  const r = resolve({ ...axis, domain: [domain[1], domain[0]] });
  return { ...r, lo: r.hi, hi: r.lo, ticks: [...r.ticks].reverse() };
}

/** The widest of these tick labels in CSS pixels along the axis, 0 on a vertical one. */
export const widestIn = (labels: string[], room?: Room) =>
  widestOf(labels, room?.horizontal ? widthIn(room) : () => 0);

/**
 * `of` is the extent of the data, used for each end of the domain that is 'nice' or 'data'. A `fix` that gives a step
 * for the span takes the place of the automatic one, and its ticks come back every one, not thinned.
 */
export function scale(
  domain: Axis['domain'],
  of: [number, number],
  room?: Room,
  format: (v: number) => string = String,
  fix?: (lo: number, hi: number) => number,
) {
  const [first, last] = typeof domain === 'string' ? [domain, domain] : domain;
  const held = (v: number) => Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, v));
  let lo = typeof first === 'number' ? first : of[0];
  let hi = typeof last === 'number' ? last : of[1];
  if (typeof first !== typeof last) {
    if (!isFinite(lo)) lo = of[0];
    if (!isFinite(hi)) hi = of[1];
  } else if (typeof first === 'number') {
    // An end that is not finite, as Math.max() of no values gives, takes the other end.
    if (!isFinite(lo)) lo = isFinite(hi) ? hi : 0;
    if (!isFinite(hi)) hi = lo;
    if (lo === hi) hi = lo + 1;
  } else if (lo === hi) {
    const pad = Math.abs(lo) / 2 || 0.5;
    lo -= pad;
    hi += pad;
  }
  if (lo === hi || (typeof first !== typeof last && lo >= hi)) {
    // Data at or past the fixed end, or a value too large to move by one: an end moves away, so the axis does not invert.
    if (typeof first === 'number') hi = held(lo + (Math.abs(lo) / 2 || 0.5));
    else lo = held(hi - (Math.abs(hi) / 2 || 0.5));
    // A fixed end at ±MAX_VALUE has no room past it, so it moves inward by half instead.
    if (lo === hi) [lo, hi] = typeof first === 'number' ? [lo / 2, hi] : [lo, hi / 2];
  }
  const down = lo > hi;
  if (down) [lo, hi] = [hi, lo];
  // The bounds are rounded to this step whatever the room, so they hold still when the chart is resized.
  // A span too small to divide is its own step, and a bound rounded past the largest number stays on it.
  const fixed = fix?.(lo, hi);
  const step = fixed || niceStep(hi - lo) || hi - lo;
  // Cleaning to 15 digits is undone where it moves a value by more than float error, so it never merges multiples.
  const clean = (v: number) => {
    const c = +v.toPrecision(15);
    return Math.abs(c - v) <= step * 1e-9 ? c : v;
  };
  // The nearest multiple, or the next one outward when it falls inside v: the quotient's own rounding can
  // land either side, so only the cleaned bound is tested. Where no multiple is representable, v is kept.
  const multiple = (v: number, out: 1 | -1) => {
    const n = Math.round(v / step);
    for (const k of [n, n + out]) {
      const b = clean(held(k * step));
      if ((b - v) * out >= 0) return b;
    }
    return v;
  };
  if (first === 'nice') lo = multiple(lo, -1);
  if (last === 'nice') hi = multiple(hi, 1);
  const digits = Math.max(0, -Math.floor(Math.log10(step)));
  const from = Math.ceil(lo / step - 1e-9);
  const ticks: number[] = [];
  // Counted, not run until past hi: beyond 2^53 a step no longer changes the value, and a loop
  // on the value would never end. Equal neighbours are what such a step leaves behind.
  for (let k = 0; k < 1000 && (from + k) * step <= hi + step * 1e-9; k++) {
    // toFixed takes at most 100 decimals; a smaller step is cleaned to 15 significant digits.
    const v = fixed || digits > 100 ? clean((from + k) * step) : +((from + k) * step).toFixed(digits);
    if (v !== ticks.at(-1)) ticks.push(v);
  }
  const shown = fixed || !room ? ticks : ended(ticks, step, lo, hi, room, format);
  if (down) {
    [lo, hi] = [hi, lo];
    shown.reverse();
  }
  return { lo, hi, ticks: shown, lines: shown.length < ticks.length ? ticks : undefined };
}
