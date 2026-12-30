import { lies, type Laid } from '../marks/bar.js';
import { middle, nearest, num, worth } from '../marks/common.js';
import type { HeatmapOptions } from '../marks/heatmap.js';
import { totalsOf, type SankeyOptions } from '../marks/sankey.js';
import { totalsUnder, upward, type TreeColumns } from '../marks/tree.js';
import { MISSING, readable, valueOf, xsOf } from '../features/describe.js';
import type { SnapOn } from '../features/pointing.js';
import type { Grouped } from '../features/tooltip.js';
import type { BandAxis } from '../scales/band.js';
import { zoneOfAxis, type TimeAxis } from '../scales/time.js';
import { numberText } from '../text.js';
import type { Axis, Col, Hit, Mark, NullableCol, Options, Span } from '../types.js';
import { zoneKey } from './build.js';
import type { Context } from './controller.js';
import { timeTitle } from '../timeTitle.js';
import { bandTitle, lazy } from './defaults.js';
import { steppedX } from './xy.js';

/**
 * `size` is given for a difference of two values: the larger of them, whatever its sign. `slack` widens the error
 * allowed in its digits, but not the one under which it reads 0.
 */
type Text = (v: number, size?: number, slack?: number) => string;

/**
 * A value as the axis writes it at a tick, and a date on an axis with no format as the easy charts title it. Two rows
 * apart read apart, unless the app's own format or a `unit` of a day or more writes them alike. Only a number with no
 * format loses its rounding error here: the app's format is given the value as it is.
 */
function textOf(a: Axis | undefined, locale: Options['locale']): Text {
  if (a && 'categories' in a) return v => bandTitle((a as BandAxis).categories, v) ?? '';
  if (a?.format) return v => a.format!(v);
  const number = numberText(locale);
  // Off by a few ulps: a sum such as 0.1 + 0.2, and by more a value back from a logarithm.
  const [digits, ulp] = a?.from ? [13, 1e-13] : [15, Number.EPSILON];
  return (v, size = 0, slack = 1) =>
    number(
      !a?.from && (Number.isInteger(v) || Math.abs(v) >= 1e15)
        ? v + 0
        : shortest(v, size * ulp, digits, slack),
    );
}

const isBar = (k: Mark): k is Mark & { options: Laid } => k.type === 'bar';
const down = (k: Mark) => isBar(k) && lies(k.options);

/** The times a title reads: columns of the app's own, and what makes the times of them. */
type Times = [
  make: (...of: (NullableCol | undefined)[]) => NullableCol[],
  ...of: (NullableCol | undefined)[],
];
const given: Times[0] = (...of) => of.filter(c => c !== undefined);
const middles: Times[0] = (from, to, point) => [
  Float64Array.from(to!, (end, i) =>
    Number.isFinite(point?.[i]) ? point![i]! : middle(from ? num(from, i) : 0, end ?? NaN),
  ),
];
const centres: Times[0] = (ends, counts) => {
  const [[from, to], [n, of]] = [ends, counts] as [Span, Span];
  return [Float64Array.from({ length: n }, (_, i) => from + ((i + 0.5) / of) * (to - from))];
};

/**
 * Every time the mark's hits report along an axis, and those alone, not made yet: a column worked out here would be new
 * at each build, and one read in part can title two rows alike.
 */
const standing = (k: Mark, on: 'x' | 'y'): Times => {
  if (k.backdrop) return [given];
  const { type } = k;
  const o = k.options as Record<string, Col | undefined>;
  const [at, from, to] = [o[on], o[`${on}1`], o[`${on}2`]];
  if (type === 'heatmap') {
    const whole = Math.floor((k.options as HeatmapOptions).columns);
    const columns = Number.isFinite(whole) ? Math.max(1, whole) : 1;
    const of = on === 'x' ? columns : Math.ceil(k.points / columns);
    return [centres, k.channels[on].map(c => c[0]!), [Math.min(of, k.points), of]];
  }
  if (isBar(k) || type === 'errorBars')
    return (isBar(k) ? k.arrange || (on === 'y') !== down(k) : at)
      ? [given, at ?? to]
      : [middles, from, at ?? to, o.point];
  if (on === 'y' && (type === 'area' || type === 'box' || type === 'candlestick'))
    return [given, at ?? from ?? o.median ?? o.close, to];
  return [given, ...(on === 'x' ? (k.places ?? k.channels.x) : k.channels.y)];
};

/** Apart from a build, which a title kept from one to the next would otherwise hold. */
const titled = (
  times: readonly Times[],
  zone: string | false,
  locale: Options['locale'],
  unit: TimeAxis['unit'],
): Text =>
  lazy(() =>
    timeTitle(
      times.flatMap(([make, ...of]) => make(...of)),
      zone,
      true,
      locale,
      unit,
    ),
  );

/** A tree's or a sankey's mark, or its type and options before it is made. */
type Totalled = Pick<Mark, 'type' | 'options'>;
const totals = new WeakMap<Totalled, Float64Array>();
/** A row's total, from all of the mark's, added up on the first read of it: a mark's rows never change. */
const totalOf = (k: Totalled, row: number) => {
  let made = totals.get(k);
  if (!made) {
    const sum = k.type === 'sankey' ? totalsOf : totalsUnder;
    totals.set(k, (made = sum(k.options as SankeyOptions & TreeColumns)));
  }
  return made[row]!;
};

export type Decimal = `${number}`;
/** v as an integer of units of 10^-decimals, as its text writes it. */
const unitsOf = (v: number) => {
  const [digits, power = 0] = String(v).split('e');
  const [whole, part = ''] = digits!.split('.');
  return [BigInt(whole! + part), part.length - +power] as const;
};
const exact = new WeakMap<object, [sums: bigint[], scale: number]>();
/**
 * Each row's total as the exact sum of the texts of the values it adds up, in units of 10^-scale: bottom-up for a tree,
 * the larger side for a sankey node. Made once per `key`, which must stand for inputs that cannot change under it: a
 * mark, whose options a caller may reassign before making the next mark, or an easy chart's options, made anew per data.
 */
const exactOf = (k: Totalled, key: object) => {
  let made = exact.get(key);
  if (made) return made;
  const o = k.options as SankeyOptions & TreeColumns;
  const rows = k.type === 'sankey' ? o.source.length : o.nodes.length;
  const read = Array.from({ length: rows }, (_, i) =>
    worth(o.value[i]!) ? unitsOf(o.value[i]!) : ([0n, 0] as const),
  );
  const scale = read.reduce((most, [, decimals]) => Math.max(most, decimals), 0);
  const units = read.map(([n, decimals]) => n * 10n ** BigInt(scale - decimals));
  const sums = o.nodes.map(() => 0n);
  if (k.type === 'sankey') {
    const into = [...sums];
    units.forEach((u, i) => {
      sums[o.source[i]!]! += u;
      into[o.target[i]!]! += u;
    });
    into.forEach((u, i) => u > sums[i]! && (sums[i] = u));
  } else
    upward(
      o.parent,
      o.nodes.length,
      i => (sums[i] = units[i]!),
      (i, above) => (sums[above]! += sums[i]!),
    );
  exact.set(key, (made = [sums, scale]));
  return made;
};
/**
 * A row's total: from 1e13 to 1e15, where 15 digits cut the cents, the exact sum (exactOf) half up in the 21 significant
 * digits Intl writes, the range told by that sum; below it the double in 15 digits, without the error of adding in
 * binary; from 1e15 the double. Only a double near the range reads the exact sums. `v` is the double, where it is at hand.
 * `cents` takes the whole exact sum below 1e15 as well, for a text Intl rounds to cents: 15 digits would round it twice.
 */
export const summed = (k: Totalled, row: number, v = totalOf(k, row), cents = false): number | Decimal => {
  if (v >= 1.000000001e15 || (!cents && v < 9.99999999e12)) return v < 1e13 ? +v.toPrecision(15) : v;
  const [sums, given] = exactOf(k, cents ? k.options : k);
  let [sum, scale] = [sums[row]!, given];
  const unit = 10n ** BigInt(scale);
  if (!cents && sum < 10n ** 13n * unit) return +v.toPrecision(15);
  if (sum >= 10n ** 15n * unit) return v;
  const cut = cents ? 0 : Math.min(scale, String(sum).length - 21);
  if (cut > 0) {
    const step = 10n ** BigInt(cut);
    sum = sum / step + (2n * (sum % step) >= step ? 1n : 0n);
    scale -= cut;
  }
  const text = String(sum).padStart(scale + 1, '0');
  const [whole, part] = [
    text.slice(0, text.length - scale),
    text.slice(text.length - scale).replace(/0+$/, ''),
  ];
  return (part ? `${whole}.${part}` : whole) as Decimal;
};

/** The shortest number within `error` times `slack` of v, such as 0.2 for 100.3 - 100.1, else v in `digits` digits; 0 within `error`. */
const shortest = (v: number, error: number, digits: number, slack: number) => {
  if (Math.abs(v) <= error) return 0;
  for (let d = 1; d < digits; d++) {
    const short = +v.toPrecision(d);
    if (Math.abs(short - v) <= error * slack) return short;
  }
  return +v.toPrecision(digits);
};

const parentsOf = new WeakMap<Mark, Set<number>>();
/** The name and the value of a row of a mark drawn without axes, where its options hold them. */
function partOf(k: Mark, row: number): [name?: string, value?: number | Decimal, summed?: boolean] {
  const { type, options } = k;
  if (type === 'sankey') {
    const o = options as SankeyOptions;
    const link = row - o.nodes.length;
    const name = (ends: Col) => o.nodes[ends[link]!]!;
    return link < 0
      ? [o.nodes[row], summed(k, row), true]
      : [`${name(o.source)} → ${name(o.target)}`, worth(o.value[link]!)];
  }
  if (type === 'treemap' || type === 'sunburst') {
    const o = options as TreeColumns;
    let parents = parentsOf.get(k);
    if (!parents) parentsOf.set(k, (parents = new Set(Array.from(o.parent))));
    if (!parents.has(row)) return [o.nodes[row], worth(o.value[row]!)];
    return [o.nodes[row], summed(k, row), true];
  }
  return [undefined, (options as { values?: Col }).values?.[row]];
}

/**
 * The tooltip's text where the app gives none: the axes' own words for what the pointer is over. Its mode is a function
 * of the marks and `kept` alone. A time axis's title is one of the times its own marks stand at, the zone, the locale and
 * the unit: it is made once for the same ones, and holds no others.
 */
export function defaultTip(
  o: Pick<Options, 'marks' | 'x' | 'y' | 'y2' | 'frame' | 'locale'>,
  /** The marks shown now, as the chart draws them. */
  shown: () => readonly Mark[],
  { memo, zoneMoves, local }: Pick<Context, 'memo' | 'zoneMoves' | 'local'>,
  /** Mode 'x' is the chart's now, which it keeps while a line or an area is left: another mode makes the chart again. */
  kept = false,
): Grouped & { rowKey?: SnapOn<number | undefined> } {
  const { marks } = o;
  const on = (k: 'x' | 'y' | 'y2') => {
    const a = o[k];
    const zone = a?.format || (a && 'categories' in a) ? undefined : zoneOfAxis(a);
    if (zone === undefined) {
      memo(`title ${k}`, [], () => undefined);
      return lazy(() => textOf(a, o.locale));
    }
    if (zone === false) local?.();
    const { unit } = a as TimeAxis;
    const times = marks
      .filter(m => k === 'x' || (m.yAxis === 'y2' && o.y2 ? 'y2' : 'y') === k)
      .map(m => standing(m, k === 'x' ? 'x' : 'y'));
    // A short column, such as one made up here, is compared by value.
    const key = times.flatMap<unknown>(([make, ...of]) => [
      make,
      ...of.flatMap<unknown>(c => (c && c.length <= 3 ? Array.from(c) : [c])),
    ]);
    return memo(`title ${k}`, [zoneKey(zone, zoneMoves), String(o.locale), unit, ...key], () =>
      titled(times, zone, o.locale, unit),
    );
  };
  const [x, y, y2] = [on('x'), on('y'), on('y2')];
  const lined = (m: Mark) => m.type === 'line' || m.type === 'area';
  const listed = (m: Mark) => !!m.sampleAtX && m.label !== undefined && readable(m);
  /** The x of the row nearest v among the shown marks the tooltip reads. */
  const rowNear = (v: number) => {
    let at: number | undefined;
    let gap = Infinity;
    for (const m of shown()) {
      if (!listed(m)) continue;
      const xs = xsOf(m);
      const near = xs[nearest(xs, v)];
      if (near !== undefined && Math.abs(near - v) < gap) [at, gap] = [near, Math.abs(near - v)];
    }
    return at;
  };
  if (marks.some(lined) && (kept || marks.every(m => lined(m) || m.backdrop || m.type === 'errorBars'))) {
    // Marks at a row's own x leave a step its reading, as the easy charts' points do; one as wide as its category does not.
    const stepped = marks.every(m =>
      lined(m)
        ? (m.options as { curve?: unknown }).curve === 'step'
        : m.backdrop || m.type === 'errorBars' || m.type === 'dots' || m.type === 'ticks',
    );
    // Hidden ones too, as on the easy charts.
    const steps = stepped && marks.filter(listed).map(m => ({ x: xsOf(m) }));
    const rowKey: SnapOn<number | undefined> = steps
      ? (v, px, chart) => steppedX(steps, v, px, chart)
      : rowNear;
    return {
      mode: 'x',
      title: v => x(v),
      value: (v, axis, _label, _group, _row, _paired, size, slack) =>
        (axis === 'y2' ? y2 : y)(v, size, slack),
      snapOn: (v, px, chart) => rowKey(v, px, chart) ?? v,
      rowKey,
    };
  }
  const number = lazy(() => textOf(undefined, o.locale));
  let writer: ReturnType<typeof numberText> | undefined;
  const written = (v: number | Decimal) => (writer ??= numberText(o.locale))(v);
  const real = (k: 'x' | 'y' | 'y2', v: number) => o[k]?.from?.(v, o[k]) ?? v;
  const write = (v: number, axis?: 'x' | 'y' | 'y2') => (axis === 'x' ? x : axis === 'y2' ? y2 : y)(v);
  /** A dodged bar's category, off which its own slot stands, in the marks' space. */
  const slotOf = (mark: Mark, row: number | undefined) =>
    isBar(mark) ? (mark.options.slot?.at[row!] as number | undefined) : undefined;
  /** Where a hit whose value is on x stands on its y axis, written: a dodged bar's own place, else its y. */
  const placeOn = (hit: Hit & { mark: Mark }, axis: 'y' | 'y2') =>
    (axis === 'y2' ? y2 : y)(real(axis, slotOf(hit.mark, hit.row) ?? hit.y));
  return {
    mode: 'nearest',
    xTitle: (v, _row, hit) => {
      const axis = hit?.mark.yAxis === 'y2' && o.y2 ? 'y2' : 'y';
      if (hit && valueOf(hit, axis)?.[1] === 'x') return placeOn(hit, axis);
      const place = hit && slotOf(hit.mark, hit.row);
      return x(place === undefined ? v : real('x', place));
    },
    valueText: write,
    lying: () => {
      const bars = shown().filter(isBar);
      return bars.length > 0 && bars.every(down);
    },
    text: (label, atX, atY, row, _group, axis, hit) => {
      const { mark, value } = hit!;
      const [part, own, added] = row === undefined ? [] : partOf(mark, row);
      const held = value ?? own;
      const of = (name: string, v: string) => (name && v ? `${name}: ${v}` : name || v);
      // Without axes a hit is a place in the frame, which says nothing.
      if ((o.frame ?? 'axes') !== 'axes')
        return (
          of(
            part ?? label,
            held === undefined ? '' : added && value === undefined ? written(held) : number(held as number),
          ) || MISSING
        );
      const along = valueOf(hit!, axis ?? 'y');
      if (along?.[1] === 'x') return `${placeOn(hit!, axis ?? 'y')} · ${of(label, x(real('x', along[0])))}`;
      const place = slotOf(mark, row);
      const at = x(place === undefined ? atX : real('x', place));
      const said = write(atY, axis);
      return mark.type === 'heatmap' && held !== undefined
        ? `${at} · ${said} · ${of(label, number(held as number))}`
        : `${at} · ${of(label, said)}`;
    },
  };
}
