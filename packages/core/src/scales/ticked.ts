import { ended, fixed, niceStep, scale, spaced, upward, widestIn } from '../scale.js';
import { dateText, type Locale } from '../text.js';
import type { Axis, Mark, NullableCol, Resolved, Room, Span } from '../types.js';
import { calendar } from '../zone.js';
import { resolve as bare } from './bare.js';
import { MONTHS, pad, type TimeAxis } from './time.js';

type Scale = NonNullable<Axis['scale']>;
type Ticked = Axis & { tickList: string; wrapped: Scale };
type Ticking = { readonly step?: number; readonly integer?: boolean; readonly maxTicks?: number };
type Stepped = Axis & {
  tickStep?: number;
  tickWhole?: boolean | 'auto';
  tickMost?: number;
  tickEnd?: number;
};

/** A time axis' dates as its ticks write them: with the time where any of values has one, in the axis' zone. */
export function dates(axis: TimeAxis, values: number[], locale: Locale): (t: number) => string {
  const clock = calendar(axis.timeZone ?? axis.utc);
  const timed = values.some(t => clock.fields(t).slice(3).some(Boolean));
  const seconds = values.some(t => clock.fields(t)[5]);
  if (locale !== undefined)
    return dateText(locale, clock, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(timed && { hour: 'numeric', minute: '2-digit' }),
      ...(seconds && { second: '2-digit' }),
    });
  return t => {
    const [y, mo, d, h, mi, s] = clock.fields(t);
    const time = timed ? ` ${pad(h!)}:${pad(mi!)}${seconds ? `:${pad(s!)}` : ''}` : '';
    return `${MONTHS[mo!]} ${d}, ${y}${time}`;
  };
}

function resolve(
  axis: Axis,
  extent: () => Span,
  room?: Room,
  number?: (v: number) => string,
  locale?: Locale,
): Resolved {
  const { tickList, wrapped } = axis as Ticked;
  const { lo, hi } = wrapped({ ...axis, format: undefined }, extent, room, number, locale);
  const [a, b] = lo <= hi ? [lo, hi] : [hi, lo];
  const drawn = (tickList ? tickList.split(',').map(Number) : [])
    .map(v => [v, axis.to ? axis.to(v, axis) : v] as const)
    .filter(([, at]) => at >= a && at <= b);
  const format =
    axis.format ??
    ('utc' in axis
      ? dates(
          axis as TimeAxis,
          drawn.map(([v]) => v),
          locale,
        )
      : (number ?? String));
  const ticks = drawn.map(([v, at]) => ({ value: at, label: format(v) }));
  return { lo, hi, ticks: ticks.sort((p, q) => (lo <= hi ? p.value - q.value : q.value - p.value)) };
}

export const stepped: Scale = (axis, extent, room, number) =>
  upward(axis, a => climbed(a, extent, room, number));

function climbed(axis: Axis, extent: () => Span, room?: Room, number?: (v: number) => string): Resolved {
  const { tickStep, tickMost, tickEnd } = axis as Stepped;
  let { tickWhole } = axis as Stepped;
  const whole = (v: number) => (tickWhole ? Math.max(1, Math.ceil(v)) : v);
  const most = tickMost && Math.min(tickMost, 1000);
  // The domain check calls this with no room, on a stand-in extent whose ticks are never drawn.
  const format = room ? (axis.format ?? number ?? String) : String;
  const of = fixed(axis.domain) ? axis.domain : extent();
  const lone = tickEnd === -Infinity && axis.domain[1] === tickEnd && of[0] === of[1];
  const domain = lone ? 'nice' : axis.domain;
  let unit = 1;
  let kept = 0;
  const first = (lo: number, hi: number) => {
    // A step too fine for the 1000 ticks scale() counts would leave ticks at the low end only, so it gives way.
    const given = tickStep! > 0 && Number.isFinite(tickStep) ? whole(tickStep!) : 0;
    const taken = given && (hi - lo) / given < 990 ? given : 0;
    unit = taken || 1;
    const auto = tickWhole || most ? whole(niceStep(hi - lo, most ? most + 1 : 10)) : 0;
    const step = taken || (most && auto === 0 ? Number.MIN_VALUE : auto);
    return (kept = Number.isFinite(step) ? step : 0);
  };
  const cut = (fix: (lo: number, hi: number) => number) => {
    const all = scale(domain, of, room, format, fix);
    // Near the largest number the multiple past the end is Infinity.
    return { ...all, ticks: all.ticks.filter(Number.isFinite) };
  };
  let s = cut(first);
  if (tickWhole === 'auto' && s.ticks.length < 2) {
    tickWhole = false;
    s = cut(first);
  }
  // scale() stops at 1000 ticks, which says nothing of one more inside the end.
  const over = (n: number) => {
    const next = (Math.ceil(s.lo / kept - 1e-9) + 1000) * kept;
    return s.ticks.length > n || (Number.isFinite(next) && next <= s.hi + kept * 1e-9);
  };
  const coarser = () => {
    for (let e = Math.floor(Math.log10(kept / unit)); e < 309; e++)
      for (const k of [1, 2, 5]) {
        const step = unit * k * 10 ** e;
        // Near the smallest number 1.01 of a step is the step itself.
        if (step > kept * 1.01) return step;
      }
    return Infinity;
  };
  // Counted once the ends are rounded. Across zero a step that spans both sides still leaves three ticks.
  while (most && kept && over(most) && kept * (1 + 1e-9) < Math.max(Math.abs(s.lo), Math.abs(s.hi))) {
    const next = coarser();
    if (!Number.isFinite(next)) break;
    kept = next;
    s = cut(() => kept);
  }
  let { ticks: shown, lines } = s;
  if (kept && (tickWhole || most)) {
    if (room) shown = ended(s.ticks, kept, s.lo, s.hi, room, format);
    lines = shown.length < s.ticks.length ? s.ticks : undefined;
  } else if (kept)
    shown = spaced(
      s.ticks,
      s.ticks.length ? widestIn(s.ticks.map(format), room) : 0,
      room,
      (v, _, k) => Math.round(v / kept) % k === 0,
    );
  return {
    lo: s.lo,
    hi: s.hi,
    ticks: shown.map(value => ({ value, label: format(value) })),
    lines: lines?.map(value => ({ value })),
  };
}

/** A linear axis that ends at `tickEnd`, or with -Infinity at the data's, its low end rounded; with -Infinity 'nice' where the data is one value. */
export const ending = (axis: Axis, tickEnd: number): Axis =>
  ({ ...axis, domain: ['nice', tickEnd], tickEnd, scale: stepped }) as Axis;

/** Of each column a chart borrows from its data, as last read: whether it is whole, undefined with no finite value. */
export const wholes = new WeakMap<NullableCol, boolean | undefined>();

/** Whether `cols` hold a finite value and no fraction. */
export function isWhole(cols: readonly NullableCol[]): boolean {
  let any = false;
  for (const c of new Set(cols)) {
    const whole = wholes.get(c);
    if (whole === false) return false;
    if (whole) any = true;
    else
      for (let i = 0; i < c.length; i++)
        if (Number.isInteger(c[i])) any = true;
        else if (Number.isFinite(c[i])) return false;
  }
  return any;
}

/**
 * `axis` ticked at whole numbers, but in a window with fewer than two, where it is linear with its ticks left to the
 * chart and the values `marks` have on it are whole.
 */
export function counting(
  axis: Stepped,
  at: 'x' | 'y' | 'y2',
  marks: readonly Pick<Mark, 'places' | 'channels' | 'yAxis'>[],
  memo: <T>(name: string, deps: readonly unknown[], make: () => T) => T,
): Axis {
  const cols = marks.flatMap(({ places, channels, yAxis = 'y' }) =>
    at === 'x' ? (places?.[0] ? places : channels.x) : yAxis === at ? channels.y : [],
  );
  // oxlint-disable-next-line typescript/unbound-method -- compared, not called
  return (axis.scale ?? stepped) === stepped &&
    (axis.tickStep ?? axis.tickWhole) === undefined &&
    memo(at, cols, () => isWhole(cols))
    ? ({ ...axis, scale: stepped, tickWhole: 'auto' } as Axis)
    : axis;
}

export function stepless(who: string, axis: object | undefined): void {
  for (const k of ['step', 'integer', 'maxTicks', 'unit', 'every']) {
    const v = (axis as Record<string, unknown> | undefined)?.[k];
    if (v !== undefined && !(k === 'integer' && v === false))
      throw new Error(`${who} does not apply with ${k}`);
  }
}

const KEYS = ['step', 'integer', 'maxTicks'] as const;
const keyOf = (by: Partial<Record<keyof Ticking, unknown>>) => KEYS.find(k => by[k]) ?? 'step';

/** Throws, starting with `who`, on a `maxTicks` that is not a whole number of 2 or more. */
export function checkMost(who: string, most: unknown): void {
  if (most !== undefined && !(Number.isInteger(most) && (most as number) >= 2))
    throw new Error(`${who} takes a whole number, 2 or more`);
}

function tickable(who: string, axis: Axis): void {
  if ('categories' in axis) throw new Error(`${who} does not apply to categories`);
  stepless(who, axis);
}

/** ticked() with a list, its throws starting with `who`, as an easy chart names its prop. */
export function tickedAs<A extends Axis>(who: string, axis: A, list: readonly number[]): A {
  tickable(who, axis);
  if ('tickStep' in axis) {
    const { tickStep: step, tickWhole: integer, tickMost: maxTicks } = axis as Stepped;
    throw new Error(`${who} does not apply with ${keyOf({ step, integer, maxTicks })}`);
  }
  const finite = (v: unknown) =>
    Number.isFinite(v) && (!axis.to || Number.isFinite(axis.to(v as number, axis)));
  if (!Array.isArray(list) || list.findIndex(v => !finite(v)) !== -1)
    throw new Error(`${who} takes a list of finite values`);
  return {
    ...axis,
    tickList: [...new Set(list)].sort((p, q) => p - q).join(),
    // oxlint-disable-next-line typescript/unbound-method -- a scale is given its axis as an argument and reads no this
    wrapped: axis.scale === resolve ? (axis as unknown as Ticked).wrapped : (axis.scale ?? bare),
    scale: resolve,
  };
}

/** ticked() with a step, integer or maxTicks. */
export function tickedBy<A extends Axis>(axis: A, by: Ticking): A {
  tickable('ticked()', axis);
  // oxlint-disable-next-line typescript/unbound-method -- compared, not called
  if (axis.scale && axis.scale !== bare && axis.scale !== stepped)
    throw new Error(`ticked() with ${keyOf(by)} takes a linear axis`);
  const { step, integer, maxTicks } = by;
  checkMost('ticked(): maxTicks', maxTicks);
  return { ...axis, tickStep: step, tickWhole: integer, tickMost: maxTicks, scale: stepped };
}

/**
 * The axis given, ticked at exactly these values: every one inside its domain is drawn and none is thinned,
 * and the domain is the axis' own. Labels are its `format`, else the chart's text for a number, else on
 * `time()` a date, with the time of day on every label when any tick drawn is off midnight in its zone.
 * Given `{ step }` alone instead, a linear axis is ticked at the multiples of the step, thinned to every k-th when
 * their labels do not fit, and 'nice' rounds to it; a step that would give 990 ticks or more across what is
 * shown gives way to the automatic one. Its `scale()` called without room labels the ticks as plain numbers
 * (`String`); pass room to have `format` or the chart's text for a number.
 * Given `{ integer: true }`, alone or with the others, no step is under 1 and a `step` given is rounded up to a whole
 * number, so a count of up to 3 is ticked at 0, 1, 2 and 3. Given `{ maxTicks: n }`, the axis is ticked at the finest
 * step of 1, 2 or 5 times a power of ten (that many times `step`, where one is given) that gives at most `n` ticks once
 * 'nice' has rounded the ends to it, whatever the chart's size; n + 1 where n is 2 and zero lies between the ends. With
 * either, a short axis labels its ends and keeps its grid lines, as one that is not ticked() does.
 * @param axis A linear axis, or one of `log()` or `time()`; not `band()`, nor an axis with `unit` or `every`.
 * With `{ step }`, `{ integer }` or `{ maxTicks }`, a linear axis only.
 * @param list Finite values in any order, real values on `log()` (above zero) and ms on `time()`; or `{ step, integer, maxTicks }`, any of them.
 */
export function ticked<A extends Axis>(axis: A, list: readonly number[] | Ticking): A {
  // The axis of an easy chart with `rules` keeps its room for them, around the scale that is ticked.
  const { within, ...rest } = axis as A & { within?: Scale };
  if (within) {
    const inner = ticked({ ...rest, scale: within } as unknown as A, list);
    // oxlint-disable-next-line typescript/unbound-method -- a scale is given its axis as an argument and reads no this
    return { ...inner, within: inner.scale, scale: axis.scale };
  }
  if (Array.isArray(list) || !list || typeof list !== 'object' || !KEYS.some(k => k in list))
    return tickedAs('ticked()', axis, list as readonly number[]);
  return tickedBy(axis, list as Ticking);
}
