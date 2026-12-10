import { fixed, scale, spaced, widestIn } from '../scale.js';
import { dateText, type Locale } from '../text.js';
import type { Axis, Resolved, Room, Span } from '../types.js';
import { calendar } from '../zone.js';
import { resolve as bare } from './bare.js';
import { MONTHS, pad, type TimeAxis } from './time.js';

type Scale = NonNullable<Axis['scale']>;
type Ticked = Axis & { tickList: string; wrapped: Scale };
type Stepped = Axis & { tickStep?: number };

function dates(axis: TimeAxis, values: number[], locale: Locale): (t: number) => string {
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

function stepped(axis: Axis, extent: () => Span, room?: Room, number?: (v: number) => string): Resolved {
  const { tickStep: step } = axis as Stepped;
  // The domain check calls this with no room, on a stand-in extent whose ticks are never drawn.
  const format = room ? (axis.format ?? number ?? String) : String;
  let kept = 0;
  // A step too fine for the 1000 ticks scale() counts would leave ticks at the low end only, so it gives way.
  const { lo, hi, ticks, lines } = scale(
    axis.domain,
    fixed(axis.domain) ? axis.domain : extent(),
    room,
    format,
    (lo, hi) => (kept = Number.isFinite(step) && step! > 0 && (hi - lo) / step! < 990 ? step! : 0),
  );
  const shown = kept
    ? spaced(
        ticks,
        ticks.length ? widestIn(ticks.map(format), room) : 0,
        room,
        (v, _, k) => Math.round(v / kept) % k === 0,
      )
    : ticks;
  return {
    lo,
    hi,
    ticks: shown.map(value => ({ value, label: format(value) })),
    lines: lines?.map(value => ({ value })),
  };
}

export function stepless(who: string, axis: object | undefined): void {
  for (const k of ['step', 'unit', 'every'])
    if ((axis as Record<string, unknown> | undefined)?.[k] !== undefined)
      throw new Error(`${who} does not apply with ${k}`);
}

function tickable(who: string, axis: Axis): void {
  if ('categories' in axis) throw new Error(`${who} does not apply to categories`);
  stepless(who, axis);
}

/** ticked() with a list, its throws starting with `who`, as an easy chart names its prop. */
export function tickedAs<A extends Axis>(who: string, axis: A, list: readonly number[]): A {
  tickable(who, axis);
  if ('tickStep' in axis) throw new Error(`${who} does not apply with step`);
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

/**
 * The axis given, ticked at exactly these values: every one inside its domain is drawn and none is thinned,
 * and the domain is the axis' own. Labels are its `format`, else the chart's text for a number, else on
 * `time()` a date, with the time of day on every label when any tick drawn is off midnight in its zone.
 * Given `{ step }` instead, a linear axis is ticked at the multiples of the step, thinned to every k-th when
 * their labels do not fit, and 'nice' rounds to it; a step that would give 990 ticks or more across what is
 * shown gives way to the automatic one. Its `scale()` called without room labels the ticks as plain numbers
 * (`String`); pass room to have `format` or the chart's text for a number.
 * @param axis A linear axis, or one of `log()` or `time()`; not `band()`, nor an axis with `unit` or `every`.
 * With `{ step }`, a linear axis only.
 * @param list Finite values in any order, real values on `log()` (above zero) and ms on `time()`; or `{ step }`.
 */
export function ticked<A extends Axis>(axis: A, list: readonly number[] | { readonly step: number }): A {
  if (Array.isArray(list) || !list || typeof list !== 'object' || !('step' in list))
    return tickedAs('ticked()', axis, list as readonly number[]);
  tickable('ticked()', axis);
  // oxlint-disable-next-line typescript/unbound-method -- compared, not called
  if (axis.scale && axis.scale !== bare && axis.scale !== stepped)
    throw new Error('ticked() with step takes a linear axis');
  return { ...axis, tickStep: list.step, scale: stepped };
}
