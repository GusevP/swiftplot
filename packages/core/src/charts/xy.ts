import { arranger } from '../arrange.js';
import { brush } from '../features/brush.js';
import { readDots } from '../features/readDots.js';
import {
  bracketed,
  categoryAt,
  gapOf,
  INTERVAL,
  withEnds,
  type Cell,
  type Interval,
  type Words,
} from '../features/describe.js';
import type { Grouped } from '../features/tooltip.js';
import { area } from '../marks/area.js';
import { bar, byX, labelling, laidBars } from '../marks/bar.js';
import { middle, nearest, stackKey, upTo, widthOf } from '../marks/common.js';
import { checkShape, dots } from '../marks/dots.js';
import { errorBars, PERCENT, standing, strokes } from '../marks/errorBars.js';
import { hoverColorOf } from '../marks/hovered.js';
import { DASH, dashed } from '../marks/dashed.js';
import { lastAt } from '../marks/lastDot.js';
import { line } from '../marks/line.js';
import { monotoneX } from '../marks/monotoneX.js';
import { nearestOnLine } from '../marks/nearestOnLine.js';
import { noHit, quiet } from '../marks/noHit.js';
import { slid } from '../marks/rects.js';
import { rule, zone } from '../marks/rule.js';
import { ticks } from '../marks/ticks.js';
import { blended, gradient } from '../paint.js';
import { closed } from '../scale.js';
import { band } from '../scales/band.js';
import { log, type LogAxis } from '../scales/log.js';
import { sharedZero } from '../scales/sharedZero.js';
import { bands, cumulate, spacing, stack } from '../transforms.js';
import { percent } from '../text.js';
import type { Theme } from '../theme.js';
import { calendar } from '../zone.js';
import type { Axis, Col, DotShape, Mark, View } from '../types.js';
import {
  BY_X,
  dates,
  defined,
  easyChart,
  featuresOf,
  install,
  linear,
  on,
  sizeOf,
  inZone,
  titleFrom,
  dateIn,
  zoneKey,
  zoneOfX,
  type Shown,
} from './build.js';
import type { Build } from './controller.js';
import {
  asChart,
  bandTitle,
  bySeries,
  colorsFor,
  DAY,
  formatter,
  madeFromOptions,
  namesOf,
  numberOptions,
  numbersIn,
  perSeries,
  lazy,
  timeTitle,
  topDown,
  valueText,
} from './defaults.js';
import { assign, keysOf, list, type Assigned, type Field, type FieldProps, type Series } from './fields.js';
import type {
  Axes,
  Base,
  Following,
  LineProps,
  Overlays,
  ScaledAxes,
  BarProps,
  BarText,
  BarErrorBars,
  ErrorBarsOn,
  NearestTooltipProps,
  ScatterProps,
  SecondAxis,
  TooltipInterval,
  XTooltipProps,
  XValue,
} from './types.js';

type XyProps = Axes &
  Following &
  SecondAxis &
  ScaledAxes &
  Overlays &
  Omit<Base, 'tooltip'> &
  Omit<FieldProps<never>, 'group'> & {
    tooltip?: boolean | ((XTooltipProps | NearestTooltipProps) & { interval?: TooltipInterval });
    data?: unknown;
    curve?: LineProps<undefined>['curve'];
    join?: boolean;
    dash?: LineProps<undefined>['dash'];
    dashes?: LineProps<undefined>['dashes'];
    dashFrom?: LineProps<undefined>['dashFrom'];
    hit?: boolean;
    sparkline?: LineProps<undefined>['sparkline'];
    compare?: LineProps<undefined>['compare'];
    fill?: LineProps<undefined>['fill'];
    points?: LineProps<undefined>['points'];
    stack?: boolean;
    group?: string | Readonly<Record<string, string>>;
    cumulative?: boolean;
    errorBars?: Omit<ErrorBarsOn<Field<never>>, 'cap'> & { cap?: BarErrorBars<never>['cap'] };
    alpha?: number;
    ring?: number;
    shape?: ScatterProps<undefined>['shape'];
    shapes?: ScatterProps<undefined>['shapes'];
    tickWidth?: number;
    lineWidth?: number;
    maxBarWidth?: number;
    radius?: number;
    hoverColor?: string;
    yAxis?: ScatterProps<undefined>['yAxis'];
    text?: BarProps<undefined>['text'];
    horizontal?: boolean;
    loupe?: LineProps<undefined>['loupe'];
    /** On a combo, which fields of y and then of y2 are bars. */
    barred?: readonly boolean[];
  };
type Text = {
  /** Bars lie down: a value is the row's own, and keys step categories up and down. */
  lying: boolean;
  x: (x: number) => string;
  /** The title of the axis the rows are placed along (y on lying bars), which heads that column in a row's cells. */
  xLabel: string;
  title: (x: number) => string;
  /** The table's title: with no locale it writes a date as YYYY-MM-DD, where the tooltip writes it in words. */
  listTitle: (x: number) => string;
  snap: (x: number) => number;
  /** The x of the row nearest x, undefined with none: the key linked() sends. */
  rowKey: (x: number) => number | undefined;
  value: (y: number, axis: 'y' | 'y2', observed: () => number[]) => string;
  around: (x: number, axis: 'y' | 'y2') => number[];
  at: (id: string, row?: number) => number[];
  /** Whether a series' row has a value of its own, which a running total or a stack lays as zero, that its axis can plot. */
  valued: (id: string, row: number) => boolean;
  added?: (
    id: string,
    row: number,
    paired?: (group: string) => number | undefined,
    title?: (x: number) => string,
  ) => string;
  row: (id: string, x: number) => number;
  axis: (id: string) => 'y' | 'y2';
  /** The series' label: error bars carry none. */
  name: (id: string) => string;
  /** A row's error bar where both its ends are finite, written in the format of the axis it runs along. */
  span: (id: string, row?: number) => Interval | undefined;
  /** Whether the series have error bars, each of which the nearest table gives a low and a high cell. */
  spread: boolean;
  /** A scatter's error bars lie along x, so each of its rows is a table row of its own, with its interval's cells after x. */
  alongX: boolean;
  /** The words round an error bar's ends and the headers of their cells. */
  interval: Words;
  /** The value of a row with no value of its own. */
  gap: string;
  /** The series as the legend lists them, where that is not in their order: lying bars turned over stand bottom-up. */
  order?: string[];
  onBrush: Overlays['onBrush'];
};

const ascending = (x: Col) => {
  for (let i = 1; i < x.length; i++) if (x[i]! < x[i - 1]!) return false;
  return true;
};

const columns = (s: Series, cut: (c: Col) => Col) => ({
  y: cut(s.y),
  ...(s.low && { low: cut(s.low) }),
  ...(s.high && { high: cut(s.high) }),
});

type Placed = Series & { order?: number[] };

/** Line and area need ascending x; equal x keep their order. With keep, each moved series keeps its rows' order. */
function sorted(ys: Series[], keep: boolean): Placed[] {
  const orders = new Map<Col, number[] | undefined>();
  const order = (x: Col) => {
    if (!orders.has(x))
      orders.set(
        x,
        ascending(x) ? undefined : Array.from(x, (_, i) => i).sort((a, b) => x[a]! - x[b]! || a - b),
      );
    return orders.get(x);
  };
  const xs = new Map<Col, Col>();
  return ys.map(s => {
    const o = order(s.x);
    if (!o) return s;
    if (!xs.has(s.x))
      xs.set(
        s.x,
        Float64Array.from(o, i => s.x[i]!),
      );
    return {
      ...s,
      x: xs.get(s.x)!,
      rows: Array.from(o, i => s.rows[i]!),
      ...columns(s, c => Float64Array.from(o, i => c[i]!)),
      ...(keep && { order: o }),
    };
  });
}

const PREVIOUS = 'previous';

/**
 * The rows of the newest `days` and those of the `days` before them moved forward by `days` onto them, sorted again
 * by where they land, with their own dates in `from`. A day is a fixed 24 hours where every row is whole days from
 * the first, else a calendar day in the zone. No earlier series where no row lands in the window.
 */
function compared(s: Series, days: number, zone: string | false): { ys: Series[]; from?: Float64Array } {
  const { x } = s;
  const first = x[0]!;
  const daily = Array.prototype.every.call(x, (v: number) => (v - first) % DAY === 0);
  const clock = calendar(zone);
  const shift = (v: number) => {
    if (daily) return v + days * DAY;
    const f = clock.fields(v);
    f[2]! += days;
    return clock.instant(f);
  };
  const newest = x[x.length - 1]!;
  // Both periods go by wall time: a bound taken as an instant moves with a skipped or repeated hour.
  const wall = (v: number) => (daily ? v : v + clock.offset(v));
  const end = wall(newest) - days * DAY;
  const now: number[] = [];
  const kept: number[] = [];
  const at: number[] = [];
  for (let i = upTo(x, newest - 2 * days * DAY - 2 * DAY); i < x.length; i++) {
    const w = wall(x[i]!);
    if (w > end) now.push(i);
    else if (w > end - days * DAY) {
      const v = shift(x[i]!);
      // The spring gap can move a shifted time past the newest row, out of the current window.
      if (v <= newest) {
        kept.push(i);
        at.push(v);
      }
    }
  }
  if (now.length === x.length) return { ys: [s] };
  const order = kept.map((_, j) => j).sort((a, b) => at[a]! - at[b]! || a - b);
  const pick = (c: Col) => Float64Array.from(order, j => c[kept[j]!]!);
  const nowOf = (c: Col) => Float64Array.from(now, i => c[i]!);
  const current: Series = { ...s, x: nowOf(x), rows: nowOf(s.rows), ...columns(s, nowOf) };
  if (!kept.length) return { ys: [current] };
  return {
    ys: [
      current,
      { name: PREVIOUS, x: Float64Array.from(order, j => at[j]!), rows: pick(s.rows), ...columns(s, pick) },
    ],
    from: pick(x),
  };
}

/** Each series' values at the slot of its x in order, NaN where it has no row, the last row winning. */
function laid(ys: Series[], order: ArrayLike<number>, x: Col): Series[] {
  const at = new Map(Array.from(order, (v, i) => [v, i]));
  return ys.map(s => {
    const from = new Int32Array(order.length).fill(-1);
    for (let i = 0; i < s.x.length; i++) from[at.get(s.x[i]!)!] = i;
    const lay = (c: Col) => Float64Array.from(from, i => (i < 0 ? Number.NaN : c[i]!));
    const { colors } = s;
    return {
      ...s,
      x,
      rows: lay(s.rows),
      ...columns(s, lay),
      ...(colors && { colors: Array.from(from, i => colors[i]) }),
    };
  });
}

/** The core stacks row by row, so long series are laid over the sorted union of their x. */
function aligned(ys: Series[]): Series[] {
  const x = Float64Array.from(new Set(ys.flatMap(s => Array.from(s.x)))).sort();
  return laid(ys, x, x);
}

/** Wide data is one category per row; long data one per distinct x in order of first appearance, the last row winning. */
function categorical(
  { x: ax, ys, order: seen }: Assigned,
  zone: string | false,
  long: boolean,
  locale: Base['locale'],
): { categories: string[]; ys: Series[]; slots: ArrayLike<number> } {
  const name = namesOf(
    ax.kind,
    ax.categories,
    ys.map(s => s.x),
    zone,
    locale,
  );
  if (!long) {
    const xs = ys[0]?.x ?? [];
    const index = Float64Array.from(xs, (_, i) => i);
    return { categories: Array.from(xs, name), ys: ys.map(s => ({ ...s, x: index })), slots: xs };
  }
  const order = seen ?? [];
  return {
    slots: order,
    categories: order.map(name),
    ys: laid(
      ys,
      order,
      Float64Array.from(order, (_, i) => i),
    ),
  };
}

/** A series with the rows left out put back as missing, so that its rows are those of the data again. */
function whole(s: { x: Col; y: Col }, rows: number[] | undefined, length: number): { x: Col; y: Col } {
  if (!rows) return s;
  // A row without a y draws nothing; its x stays finite, as bars on WebGL measure from the first one.
  const x = new Float64Array(length).fill(s.x[0] ?? Number.NaN);
  const y = new Float64Array(length).fill(Number.NaN);
  rows.forEach((row, i) => {
    x[row] = s.x[i]!;
    y[row] = s.y[i]!;
  });
  return { x, y };
}

/** A sorted series' y put back in the order of its rows. */
function inRows(raw: Series, r: Placed): { x: Col; y: Col } {
  const { order } = r;
  if (!order) return { x: raw.x, y: r.y };
  const y = new Float64Array(order.length);
  order.forEach((row, i) => (y[row] = r.y[i]!));
  return { x: raw.x, y };
}

const anX = (v: unknown): v is XValue => typeof v === 'number' || typeof v === 'string' || v instanceof Date;

function overlays(
  p: Overlays,
  name: string,
  theme: Theme,
  y: Axis,
  y2: Axis | undefined,
  xAt: (v: XValue) => number,
  onBand: boolean,
  lying: boolean,
): { under: Mark[]; over: Mark[] } {
  const neither = (what: string): never => {
    throw new Error(`${name}: ${what} takes x, y or y2`);
  };
  const second = (what: string): Axis => {
    if (lying) return flat(what);
    if (!y2) throw new Error(`${name}: ${what} takes y2 on a chart with a second y axis`);
    return y2;
  };
  const flat = (what: string): never => {
    throw new Error(`${name}: ${what} takes only x, in numbers, on a horizontal chart`);
  };
  const at = (vs: readonly XValue[], what: string) => {
    // Upright, null and undefined are let through as 0.17 did: they place nothing.
    for (const v of vs)
      if (v != null && !anX(v)) throw new Error(`${name}: ${what}.x takes a number, a string or a Date`);
    return vs.map(v => (lying ? (typeof v === 'number' ? v : flat(what)) : xAt(v)));
  };
  const yAt = (v: number, a = y) => (a.to ? a.to(v, a) : v);
  const edge = (v: number, a = y) => (a.to && v <= 0 ? -Infinity : yAt(v, a));
  // The mark's own message, named by the chart and the rule's or zone's place.
  const named = (what: string, make: () => Mark) => {
    try {
      return make();
    } catch (e) {
      const m = (e as Error).message;
      const tail = /^(rule|zone) /.test(m) ? m.slice(4) : '.' + m.replace(/^(rule|zone): /, '');
      throw new Error(`${name}: ${what}${tail}`, { cause: e });
    }
  };
  return {
    under: (p.zones ?? []).map((z, i) => {
      const what = `zones[${i}]`;
      const o = { key: `zone:${i}`, text: z.text, hatch: z.hatch, color: z.color ?? theme.muted };
      let on;
      const pair = (k: 'x' | 'y' | 'y2') => {
        if (lying && k !== 'x') flat(what);
        if (!Array.isArray(z[k]) || z[k].length !== 2)
          throw new Error(`${name}: ${what}.${k} takes a pair [from, to]`);
      };
      if (z.x != null) {
        pair('x');
        const [a, b] = at([z.x[0], z.x[1]], what) as [number, number];
        const half = onBand ? 0.5 : 0;
        on = { x1: Math.min(a, b) - half, x2: Math.max(a, b) + half };
      } else if (z.y != null) {
        pair('y');
        on = { y1: edge(z.y[0]), y2: edge(z.y[1]) };
      } else if (z.y2 != null) {
        const a = second(what);
        pair('y2');
        on = { y1: edge(z.y2[0], a), y2: edge(z.y2[1], a), yAxis: 'y2' as const };
      } else return neither(what);
      return named(what, () => zone(defined({ ...o, ...on })));
    }),
    over: (p.rules ?? []).map((r, i) => {
      const what = `rules[${i}]`;
      const { x, y, y2, color, text, dash, width, dashed } = r as typeof r & { dashed?: unknown };
      const on =
        x !== undefined
          ? { x: at([x], what)[0]! }
          : y !== undefined
            ? lying
              ? flat(what)
              : { y: yAt(y) }
            : y2 !== undefined
              ? { y: yAt(y2, second(what)), yAxis: 'y2' as const }
              : neither(what);
      return named(what, () =>
        rule(defined({ key: `rule:${i}`, text, dash, width, dashed, color: color ?? theme.text, ...on })),
      );
    }),
  };
}

type Spread = {
  key: string;
  group: string;
  color: string;
  maxWidth?: number;
  point?: Col;
  hitColor?: string | readonly string[];
  /** A cap as this share of its bar's width, on bars `band` of their category wide. */
  share?: number;
  band?: number;
} & ({ x: Col; y1: Col; y2: Col } | { y: Col; x1: Col; x2: Col });

/** Error bars on the bars `bar()` lays at `at` in this slot, each cap its share of its bar where `o` gives one. */
const onBars = (o: Spread, at: Col, slot: number, of: number, place?: Parameters<typeof standing>[1]) => {
  const lying = 'y' in o;
  return standing(
    o,
    place,
    o.share === undefined
      ? undefined
      : laidBars(
          { color: o.color, horizontal: lying, maxWidth: o.maxWidth },
          { at, slot, of, width: o.band },
        ),
  );
};

/** The colour more than half of the drawn bars show, null where none does. */
function majority(y: Col, colors: readonly string[]): string | null {
  const counts = new Map<string, number>();
  let drawn = 0;
  for (let i = 0; i < y.length; i++)
    if (Number.isFinite(y[i])) {
      drawn++;
      counts.set(colors[i]!, (counts.get(colors[i]!) ?? 0) + 1);
    }
  for (const [c, n] of counts) if (2 * n > drawn) return c;
  return null;
}

/** Error bars that stand where bar() puts the dodged bars of the same series; lying ones the first on top. */
const dodged = (o: Spread): Mark => {
  const lying = 'y' in o;
  return {
    ...errorBars(o),
    arrange: {
      key: lying ? 'errorBars:lying:dodge' : 'errorBars:dodge',
      lay: members =>
        members.map(({ options }, i) => {
          const own = options as Spread;
          const at = 'y' in own ? own.y : own.x;
          const slot = { at, slot: i, of: members.length };
          const [from, to] = bands(at, slot);
          const mid = from.map((v, j) => (v + to[j]!) / 2);
          // On the middle of its bar as drawn, which a cap moves towards the category's.
          const place = ({ kx, ky, dpr }: Pick<View, 'kx' | 'dpr'> & Partial<Pick<View, 'ky'>>) =>
            slid(own.maxWidth, lying ? ky! : kx, dpr, slot);
          return onBars(
            { ...own, ...(lying ? { y: mid } : { x: mid }) } as Spread,
            at,
            i,
            members.length,
            place,
          );
        }),
      arranger,
    },
  };
};

type Decor = {
  key: string;
  group: string;
  color: string;
  yAxis?: 'y2';
  alpha?: number;
  x: Col;
  y: Col;
  r: number;
  shape?: DotShape;
  at?: number;
  valued?: Col;
};

/** Dots on a series' rows with a value, or on row `at` alone, at `tops` where a stack lifts them; they answer no pointer. */
const decor = (o: Decor, tops = o.y): Mark => {
  const { at, r, ...series } = o;
  const { gl, inputs, ...m } = dots(
    at === undefined
      ? {
          ...series,
          y: tops,
          r: Float64Array.from(o.y, (v, k) =>
            Number.isFinite(v) && (!o.valued || Number.isFinite(o.valued[k])) ? r : 0,
          ),
        }
      : { ...series, x: [o.x[at]!], y: [tops[at]!], r: [r] },
  );
  return {
    ...quiet(gl && at === undefined ? { ...m, gl } : m),
    options: o,
    ...(at === undefined && r > 0 && { marker: inputs!.columns }),
  };
};

/** Decor on a series; on stacked areas at the top of its layer, laid with the shown ones. */
const decorOn = (o: Decor, stacked: boolean): Mark =>
  stacked
    ? {
        ...decor(o),
        arrange: {
          key: `${o.key.split(':')[0]}:${stackKey('area', { yAxis: o.yAxis, stack: 'stack' })}`,
          lay: members => {
            const own = members.map(k => k.options as Decor);
            return stack(own.map(k => k.y)).map(({ y2 }, j) => decor(own[j]!, y2));
          },
          arranger,
        },
      }
    : decor(o);

/** A dot on each series' last point with a value. */
const lastDots = (ys: Series[], colors: string[], stacked: boolean): Mark[] =>
  ys.flatMap((r, i) => {
    const at = lastAt(r.y);
    if (at < 0) return [];
    const o: Decor = defined({
      key: `last:${stacked ? 'stack:' : ''}${r.name}`,
      group: r.name,
      color: colors[i]!,
      yAxis: r.yAxis,
      x: r.x,
      y: r.y,
      r: 3,
      at,
    });
    return [decorOn(o, stacked)];
  });

/**
 * Bars that answer an x with the value of the row whose group, as wide as `room` gives, or the chart's category about it
 * holds it; the columns are theirs with x ascending.
 */
function sampled(
  m: Mark,
  { x, y }: { x: Col; y: Col },
  room: ReturnType<typeof spacing> | undefined,
  row?: (i: number) => number,
): Mark {
  const { arrange } = m;
  const width = room?.width ?? 1;
  return {
    ...m,
    ...byX(() => ({
      x,
      lo: Float64Array.from(x, v => v - width / 2),
      hi: Float64Array.from(x, v => v + width / 2),
      y,
      ...(row && { row }),
      // A bar alone has the whole axis as its category while no other mark gives the chart one.
      paced: room?.lone ? room.gap : 0,
    })),
    ...(arrange && {
      arrange: {
        ...arrange,
        lay: members =>
          arrange.lay(members).map((d, i) => ({
            ...d,
            sampleAtX: v => members[i]!.sampleAtX!(v),
            rows: members[i]!.rows,
          })),
      },
    }),
  };
}

const BAR_TEXT = ['format', 'at', 'rotate', 'overlap'];
const LINE_WIDTH = 2;
const BAR_RADIUS = 4;
const LONE_BAR = 0.62;
const ONE_AREA = gradient(0.5, 0.12);
const OVERLAPPING = gradient(0.35, 0.35);
const NUMBER_KEY =
  /^(style|currency\w*|unit\w*|(min|max)imum\w+|notation|compactDisplay|signDisplay|useGrouping|rounding\w+|trailingZeroDisplay|localeMatcher|numberingSystem)$/;

function barText(t: BarText) {
  // Intl.NumberFormat reads inherited and non-enumerable keys too; names only, so no getter runs.
  for (let o: object | null = t; o; o = Object.getPrototypeOf(o))
    if (Object.getOwnPropertyNames(o).some(k => NUMBER_KEY.test(k)))
      throw new Error('text takes number-format options under format');
  for (const k in t) if (!BAR_TEXT.includes(k)) throw new Error(`text.${k} is not an option`);
  const { format, at, rotate, overlap } = t;
  if (!(format === undefined || typeof format === 'function' || numberOptions(format)))
    throw new TypeError('text.format takes a function or number-format options');
  if (at !== undefined && at !== 'end' && at !== 'cap') throw new RangeError("text.at takes 'end' or 'cap'");
  labelling(rotate, overlap, 'text.rotate', 'text.overlap');
}

export function xy(
  name: string,
  kind: 'line' | 'area' | 'bar' | 'scatter' | 'combo' = 'line',
): Build<Shown<XyProps>> {
  return (p, { source: s, theme, palette, memo, zoneMoves, local }) => {
    const zone = zoneOfX(name, p.xAxis, kind === 'bar');
    const keyed = zoneKey(zone, zoneMoves);
    const scatter = kind === 'scatter';
    const rField = typeof p.r === 'number' ? undefined : p.r;
    const ticked = scatter && p.shape === 'tick';
    for (const [prop, on] of [
      ['a field of r', rField !== undefined],
      ['ring', p.ring !== undefined],
      ['shapes', p.shapes !== undefined],
    ] as const)
      if (ticked && on) throw new Error(`${name}: ${prop} does not apply to shape 'tick'`);
    if (scatter && p.tickWidth !== undefined) {
      if (!ticked) throw new Error(`${name}: tickWidth applies to shape 'tick' only`);
      asChart(name, () => widthOf('tickWidth', p.tickWidth));
    }
    const lined = kind === 'line' || kind === 'combo';
    const hitOf = (g: unknown) =>
      typeof g === 'object' && g !== null ? (g as { hit?: unknown }).hit : undefined;
    for (const g of [p, ...list(p.y), ...list(p.y2)]) {
      const hit = hitOf(g);
      if (hit !== undefined && typeof hit !== 'boolean') throw new Error(`${name}: hit takes true or false`);
    }
    if (lined && p.lineWidth !== undefined) asChart(name, () => widthOf('lineWidth', p.lineWidth));
    const lying = kind === 'bar' && !!p.horizontal;
    const asked = p.tooltip;
    const tip = typeof asked === 'object' && asked !== null && !Array.isArray(asked) ? asked : undefined;
    // Upright bars read their column, unless the app asks for the bar nearest, by mode or by a text of its own.
    const column =
      kind === 'bar' &&
      !lying &&
      (tip?.mode === undefined
        ? (tip as { text?: unknown } | undefined)?.text === undefined
        : tip.mode !== 'nearest');
    if (kind === 'bar' && !lying && p.yAxis?.reverse)
      throw new Error(`${name}: yAxis.reverse applies to horizontal bars`);
    const across = lying ? 'yAxis' : 'xAxis';
    if (kind === 'bar' && p[across] && p[across].ticks !== undefined)
      throw new Error(`${name}: ${across}.ticks does not apply to bars' categories`);
    if (kind === 'bar' && p.follow !== undefined) throw new Error(`${name}: follow does not apply to bars`);
    if (lying && (list(p.y2).length || p.y2Axis !== undefined))
      throw new Error(
        `${name}: horizontal does not apply with y2 or y2Axis, as lying bars have one value axis`,
      );
    const byX =
      lying && tip
        ? tip.mode === 'x'
          ? "mode 'x'"
          : BY_X.find(k => (tip as Record<string, unknown>)[k] !== undefined)
        : undefined;
    if (byX)
      throw new Error(
        `${name}: tooltip: ${byX} does not apply to horizontal bars, which show what is nearest`,
      );
    const barred = (i: number) => kind === 'bar' || !!p.barred?.[i];
    const combo = kind === 'combo';
    const capping = (kind === 'bar' || combo) && p.maxBarWidth !== undefined;
    if (capping) asChart(name, () => widthOf('maxBarWidth', p.maxBarWidth));
    if ((kind === 'bar' || combo) && p.radius !== undefined) asChart(name, () => widthOf('radius', p.radius));
    const hoverColor = kind === 'bar' || combo ? p.hoverColor : undefined;
    hoverColorOf(name, hoverColor);
    const barSaid: unknown = kind === 'bar' ? p.text : undefined;
    const shaped = numberOptions(barSaid) && !Array.isArray(barSaid) ? (barSaid as BarText) : undefined;
    // Each value 0.17 took draws as it did there, falsy ones none, or throws saying what to write now.
    if (barSaid && barSaid !== true && typeof barSaid !== 'function' && !shaped)
      throw new Error(`${name}: text takes true, false, a function or { format, at, rotate, overlap }`);
    if (shaped) asChart(name, () => barText(shaped));
    const pts =
      (kind === 'line' || kind === 'area' || combo) && p.points != null && p.points !== false
        ? asChart(name, () => {
            const on: unknown = p.points;
            if (on !== true && (typeof on !== 'object' || Array.isArray(on)))
              throw new Error('points takes true, false or { r, shape }');
            const { r = 3, shape = 'circle' } = typeof p.points === 'object' ? p.points : {};
            checkShape(shape, 'points.shape');
            return { r: widthOf('points.r', r), shape };
          })
        : undefined;
    const spread = kind === 'area' ? undefined : p.errorBars;
    const color = kind === 'bar' ? p.color : undefined;
    const group = (kind === 'bar' || combo ? p.group : undefined) ?? undefined;
    const field = typeof group === 'string' ? group : undefined;
    if (group !== undefined) {
      if (!p.stack)
        throw new Error(`${name}: group needs stack: true. Pass stack: true, or leave out group.`);
      if (field !== undefined && p.series === undefined)
        throw new Error(
          `${name}: group as a field needs series. Pass group as an object by series id${combo ? '' : ', or series'}.`,
        );
      const y2Bars = list(p.y2).some((_, j) => barred(list(p.y).length + j));
      const off = spread ? 'errorBars' : y2Bars ? (combo ? 'y2Bars' : 'y2') : undefined;
      if (off) throw new Error(`${name}: group does not apply with ${off}. Leave out group or ${off}.`);
    }
    const compare = kind === 'line' && p.compare != null ? p.compare : undefined;
    const days = compare?.days;
    if (compare) {
      if (!(typeof days === 'number' && Number.isInteger(days) && days > 0))
        throw new Error(`${name}: compare.days takes a whole number of days above 0, not ${String(days)}`);
      const off =
        p.series !== undefined
          ? 'series'
          : p.stack
            ? 'stack'
            : list(p.y2).length
              ? 'y2'
              : p.cumulative
                ? 'cumulative'
                : undefined;
      if (off) throw new Error(`${name}: compare does not apply with ${off}. Leave out compare or ${off}.`);
    }
    const assigned = memo(
      'fields',
      [
        s,
        p.x,
        ...keysOf(p.y),
        p.series,
        rField,
        field,
        keyed,
        spread?.low,
        spread?.high,
        spread?.axis,
        color,
        ...keysOf(p.y2),
      ],
      () =>
        assign(
          s,
          { ...p, group: field, errorBars: spread, color, xAxis: inZone(zone) },
          scatter ? 'scatter' : 'xy',
          name,
          kind === 'bar',
        ),
    );
    const stacked = kind !== 'line' && !scatter && !!p.stack;
    const cumulative = !scatter && !!p.cumulative;
    if (spread && cumulative)
      throw new Error(
        `${name}: errorBars do not apply to running totals. Leave out cumulative or errorBars.`,
      );
    if (spread && stacked && assigned.ys.length > 1)
      throw new Error(`${name}: errorBars do not apply to stacked bars. Leave out stack or errorBars.`);
    const byShare = typeof spread?.cap === 'string' && PERCENT.test(spread.cap);
    if (byShare && kind !== 'bar') throw new Error(`${name}: errorBars.cap takes a percent only on bars`);
    if (spread)
      strokes(
        `${name}: errorBars.`,
        byShare ? undefined : spread.cap,
        spread.width,
        kind === 'bar' ? ", or a percent from '0%' to '100%'" : '',
      );
    hoverColorOf(name, spread?.color, 'errorBars.color');
    if (
      color !== undefined &&
      stacked &&
      p.series === undefined &&
      Math.max(assigned.ys.length, list(p.y).length + list(p.y2).length) > 1
    )
      throw new Error(
        `${name}: color does not apply to several y stacked, as a row would paint its whole stack alike. Leave out color or stack, or pass one y.`,
      );
    if (stacked && new Set(assigned.ys.filter((_, i) => barred(i)).map(r => r.yAxis)).size > 1)
      throw new Error(
        `${name}: stack does not apply to bars on both y and y2. Leave out stack or ${kind === 'bar' ? 'y2' : 'y2Bars'}.`,
      );
    const bars =
      kind === 'bar' || (combo && assigned.x.kind === 'text')
        ? memo('bars', [assigned, keyed, String(p.locale)], () =>
            categorical(assigned, zone, p.series !== undefined, p.locale),
          )
        : undefined;
    if (compare && s.length) {
      if (assigned.x.kind !== 'time')
        throw new Error(`${name}: compare needs dates on x, as it moves the earlier rows forward by days`);
      if (assigned.ys.length > 1 || assigned.ys[0]?.name === PREVIOUS)
        throw new Error(
          `${name}: compare takes one y, not named ${PREVIOUS}, the id of the earlier series. Pass one other field.`,
        );
    }
    const drawnRows: Placed[] =
      bars?.ys ??
      (scatter ? assigned.ys : undefined) ??
      memo('sorted', [assigned, stacked, combo], () =>
        stacked && p.series !== undefined ? aligned(assigned.ys) : sorted(assigned.ys, combo),
      );
    const only = drawnRows[0];
    const cmp =
      compare && only ? memo('compare', [only, days, keyed], () => compared(only, days!, zone)) : undefined;
    const placed: Placed[] = cmp?.ys ?? drawnRows;
    const prior = cmp?.from ? placed[1] : undefined;
    const { x: ax, y: ay } = assigned;
    const room =
      p.barred?.includes(true) && !bars
        ? memo('spacing', [placed], () => spacing(placed[0]?.x ?? [], ax.kind === 'time' ? DAY : 1))
        : undefined;
    const barWidth =
      room?.width ??
      (bars && !stacked && placed.filter((_, i) => barred(i)).length === 1 ? LONE_BAR : undefined);
    const barRadius = p.radius ?? BAR_RADIUS;
    const given = p.xAxis ?? {};
    const xa = room?.lone && !Array.isArray(given.domain) ? { ...given, domain: room.lone } : given;
    const ya = p.yAxis ?? {};
    const valued = lying ? xa : ya;
    const named = titleFrom((lying ? ya : xa).label, ax.label);
    const { label } = named;
    const categories = bars?.categories ?? ax.categories ?? [];
    const banded = !lying && (!!bars || ax.kind === 'text');
    const keys = bars && ax.kind !== 'text' && { keys: bars.slots };
    if (banded && p.follow !== undefined) throw new Error(`${name}: follow does not apply to a text x`);
    if (lying) closed(ya.domain, `${name}: yAxis.domain`, 'categories');
    else if (banded || ax.kind === 'time')
      closed(xa.domain, `${name}: xAxis.domain`, banded ? 'categories' : 'dates');
    const x: Axis = lying
      ? linear(xa, ay.label, ay.titled)
      : banded
        ? band({ ...named, categories, ...keys })
        : ax.kind === 'time'
          ? dates(xa, ax.label, zone)
          : linear(xa, ax.label);
    const scaled = (
      role: 'yAxis' | 'y2Axis',
      own: { label: string; titled?: true },
    ): Axis & { col?: LogAxis['col'] } => {
      const a = p[role];
      if (a?.scale !== 'log') return linear(a, own.label, own.titled);
      const owner = kind === 'area' ? 'area' : 'bar';
      const onY = list(p.y).length;
      const barsOn = role === 'yAxis' ? p.barred?.slice(0, onY) : p.barred?.slice(onY);
      if (kind === 'area' || kind === 'bar' || barsOn?.includes(true))
        throw new Error(
          `${name}: ${role}.scale 'log' does not apply, as ${owner}s start at zero, which it cannot show`,
        );
      for (const k of ['step', 'integer', 'maxTicks'] as const)
        if (a[k] !== undefined && a[k] !== false)
          throw new Error(`${name}: ${role}.${k} does not apply to a log scale`);
      if (role === 'yAxis' && ay.categories)
        throw new Error(`${name}: yAxis.scale 'log' does not apply to a text y`);
      const { domain } = a;
      closed(domain, `${name}: ${role}.domain`, 'a log scale');
      if (Array.isArray(domain) && !domain.every(v => v > 0 && v < Infinity))
        throw new Error(`${name}: ${role}.domain must be above zero and finite on a log scale`);
      const t = titleFrom(a.label, own.label, own.titled);
      return { ...log(defined({ label: t.label, domain, format: a.format, fit: a.fit })), ...t };
    };
    const numeric = scaled('yAxis', ay);
    if (ay.categories) closed(ya.domain, `${name}: yAxis.domain`, 'categories');
    const down =
      lying || (scatter && s.length) ? topDown(name, lying || !!ay.categories, ya.reverse) : undefined;
    const y: typeof numeric = lying
      ? band({ ...named, categories, reverse: down, ...keys })
      : ay.categories
        ? band({ ...titleFrom(ya.label, ay.label, ay.titled), categories: ay.categories, reverse: down })
        : numeric;
    const align = p.y2Axis?.align;
    if (align === 'zero' && assigned.y2) {
      const off =
        p.y2Axis?.scale === 'log'
          ? 'a log scale'
          : ya.scale === 'log'
            ? 'a log y'
            : ay.categories
              ? 'a text y'
              : undefined;
      if (off) throw new Error(`${name}: y2Axis.align 'zero' does not apply to ${off}`);
    }
    const y2 = assigned.y2 && {
      ...scaled('y2Axis', assigned.y2),
      ...(align === 'zero' && { align: sharedZero }),
    };
    const totals = cumulative
      ? memo('cumulative', [placed], () => placed.map(r => ({ ...r, y: cumulate(r.y) })))
      : placed;
    const ys = memo('ys', [totals, !!y.col, !!y2?.col], () =>
      totals.map(r => {
        const a = r.yAxis ? y2! : y;
        if (!a.col) return r;
        return assigned.lying ? { ...r, y: a.col(r.y) } : { ...r, ...columns(r, c => a.col!(c)) };
      }),
    );
    const xAt = (v: XValue): number => {
      const bySlot = <T>(n: T, slots: ArrayLike<T>) => {
        const i = Array.prototype.indexOf.call(slots, n);
        return i < 0 ? Number.NaN : i;
      };
      if (typeof v === 'string' && ax.kind === 'text') return bySlot(v, categories);
      const at = dateIn(v, zone, local);
      return bars ? bySlot(at, bars.slots) : at;
    };
    const { under, over } = overlays(p, name, theme, y, y2, xAt, banded, lying);

    const number = numbersIn(p.locale);
    const formatOn = (axis: 'y' | 'y2' | undefined) => (axis === 'y2' ? p.y2Axis : valued)?.format ?? number;
    const writeOn = (axis: 'y' | 'y2' | undefined) => valueText(axis === 'y2' ? p.y2Axis : valued) ?? number;
    const written = kind === 'bar' ? p.text : undefined;
    const { format, at: textAt = 'end', rotate, overlap } = shaped ?? {};
    const labels: boolean | ((v: number, source?: number) => string) | undefined = shaped
      ? ((numberOptions(format) ? formatter(`${name}: text.format`, format, p.locale, memo) : format) ?? true)
      : (written as Exclude<typeof written, BarText>);
    // The format a label is written in where it is the library's, which the step may call with the value axis' ends.
    const builtIn = (axis: 'y' | 'y2' | undefined) => {
      const f = labels === true ? formatOn(axis) : labels;
      return f === number || madeFromOptions.has(f as never) ? (f as (v: number) => string) : undefined;
    };
    const ids = ys.map(r => r.name);
    // Read here and not by assign(), so a change of an entry's hit keeps the fields and their sort.
    const ownHit = (i: number) => {
      if (s.shape || p.series !== undefined) return undefined;
      const [y, y2] = [list(p.y), list(p.y2)];
      const n = assigned.ys.length - y2.length;
      return hitOf(i < n ? y[i] : y2[i - n]);
    };
    // The earlier series of a compare answers as its series does.
    const hits = ys.map((_, i) => (ownHit(prior ? 0 : i) ?? p.hit) !== false);
    const tinted = colorsFor(theme, p.colors, ids, palette);
    // The earlier series is the primary's colour, faded, unless colors names it by id.
    const faded = !!prior && !(p.colors && !Array.isArray(p.colors) && Object.hasOwn(p.colors, PREVIOUS));
    const colors = faded ? [tinted[0]!, tinted[0]!] : tinted;
    const perLine = lined ? perSeries(name, 'dashes', p.dashes) : undefined;
    const lineDash = p.dash === true ? [...DASH] : p.dash;
    const dashes = lined
      ? bySeries(prior && Array.isArray(perLine) ? { [ids[0]!]: perLine[0] } : perLine, ids, i =>
          prior && i ? (lineDash ?? [...DASH]) : lineDash,
        )
      : [];
    const labelOf = (r: Series, i: number) =>
      prior && i ? (compare!.label ?? 'Previous') : (r.label ?? r.name);
    const from = p.dashFrom;
    const dashFrom = lined && from !== undefined ? (anX(from) ? xAt(from) : Number.NaN) : undefined;
    const shapes =
      scatter && !ticked
        ? bySeries(perSeries(name, 'shapes', p.shapes), ids, () => p.shape).map(s =>
            s === 'dot' ? undefined : s,
          )
        : [];
    const radius = typeof p.r === 'number' ? p.r : 4;
    const radii =
      scatter && !ticked
        ? memo('radii', [ys, radius], () => ys.map(r => r.r ?? new Float64Array(r.x.length).fill(radius)))
        : undefined;
    const { cap, width, color: whiskers } = spread ?? {};
    const share = byShare ? Number((cap as string).slice(0, -1)) / 100 : undefined;
    const stacks =
      group === undefined
        ? undefined
        : bySeries(typeof group === 'object' ? group : undefined, ids, i => ys[i]!.inGroup).map((g, i) =>
            g === undefined ? `series:${ids[i]}` : `group:${g}`,
          );
    const curve = p.curve ?? 'smooth';
    const lineWidth = p.lineWidth ?? LINE_WIDTH;
    // A compare chart counts as several series even with no earlier rows to draw.
    const fill =
      p.fill ?? ((kind === 'line' && ys.length === 1 && !compare && p.lineWidth !== 0) || undefined);
    const spark = (kind === 'line' || kind === 'area') && p.sparkline;
    // A sparkline's own margins are only what its marks overhang, so its edge would take them from the fill; a margin
    // given on every side, or a dot that reserves as much, leaves the plot where it is.
    const cut =
      kind === 'area' &&
      !!spark &&
      !(['top', 'right', 'bottom', 'left'] as const).every(s => p.margin?.[s] !== undefined) &&
      !(pts ? pts.r >= LINE_WIDTH / 2 : typeof spark === 'object' && spark.last);
    const deps = [
      ys,
      stacked,
      ...(stacks ?? []),
      curve,
      p.join,
      fill,
      ticked ? radius : radii,
      p.alpha,
      p.ring,
      p.shape,
      p.tickWidth,
      pts?.r,
      pts?.shape,
      ...shapes,
      // An equal copy of a list of numbers keeps the marks; anything else is keyed as itself, so line() still rejects it.
      ...dashes.flatMap((d): unknown[] =>
        Array.isArray(d) && d.every(n => typeof n === 'number') ? [true, String(d)] : [false, d],
      ),
      dashFrom,
      ...hits,
      lined && lineWidth,
      cut,
      capping && p.maxBarWidth,
      hoverColor,
      cmp,
      faded,
      prior && labelOf(prior, 1),
      cap,
      width,
      whiskers,
      bars && theme.text,
      barWidth,
      barRadius,
      labels,
      lying,
      ...(labels ? [valued.format, p.y2Axis?.format, p.locale, !shaped, textAt, rotate, overlap] : []),
      ...colors,
      ...ys.map((_, i) => barred(i)),
    ];
    // A row with no value has its error bar answer at the middle of its ends as written, not of their logarithms.
    const pointOf = (r: Series, i: number) => {
      const t = totals[i]!;
      if (r === t) return r.y;
      const mid = (r.yAxis ? y2! : y).col!(Float64Array.from(t.y, (_, k) => middle(t.low![k]!, t.high![k]!)));
      return Float64Array.from(r.y, (v, k) => (Number.isFinite(v) ? v : mid[k]!));
    };
    const fade = (i: number) => (prior && i === 1 && faded ? 0.5 : undefined);
    const marks = memo('marks', deps, () => {
      const answering = (i: number, m: Mark) => (hits[i] ? m : noHit(m));
      const shade = fill === true ? gradient(0.18, 0) : blended(fill || undefined);
      const tints = ys.map((r, i) => r.colors && Array.from(r.colors, c => c ?? colors[i]!));
      const drawn = ys.map((r, i) => {
        if (scatter) {
          const at = {
            key: `series:${r.name}`,
            label: r.label ?? r.name,
            group: r.name,
            x: r.x,
            y: r.y,
            yAxis: r.yAxis,
            color: colors[i]!,
            alpha: p.alpha,
          };
          return answering(
            i,
            ticked
              ? ticks(defined({ ...at, size: radius, width: p.tickWidth }))
              : asChart(name, () =>
                  dots(
                    defined({ ...at, r: radii![i]!, ring: p.ring, shape: shapes[i] as DotShape | undefined }),
                  ),
                ),
          );
        }
        const o = {
          key: `series:${r.name}`,
          label: labelOf(r, i),
          group: r.name,
          x: r.x,
          y: r.y,
          color: colors[i]!,
          curve: curve === 'smooth' ? monotoneX : curve,
          join: p.join,
          ...(r.yAxis && { yAxis: r.yAxis }),
        };
        if (barred(i)) {
          // Clicks and `selected` number a bar by its row in the data.
          const own = combo
            ? whole(
                bars ? r : cumulative ? inRows(assigned.ys[i]!, r) : assigned.ys[i]!,
                assigned.rows,
                s.length,
              )
            : r;
          const tint = tints[i];
          const textFormat = labels && builtIn(r.yAxis);
          const drawn = answering(
            i,
            bar({
              key: `series:${r.name}`,
              label: r.label ?? r.name,
              group: r.name,
              ...(lying ? { x: own.y, y: own.x, horizontal: true } : { x: own.x, y: own.y }),
              color: colors[i]!,
              ...(tint && { colors: tint }),
              ...(r.yAxis && { yAxis: r.yAxis }),
              ...(barWidth !== undefined && { width: barWidth }),
              radius: barRadius,
              ...(capping && { maxWidth: p.maxBarWidth }),
              ...(hoverColor !== undefined && { hoverColor }),
              ...(stacks
                ? { stack: stacks[i]!, dodge: 'dodge' }
                : stacked
                  ? { stack: 'stack' }
                  : { dodge: 'dodge' }),
              ...(labels && {
                text: (row: number, v: number) => {
                  if (labels === true) return formatOn(r.yAxis)(v);
                  if (shaped) return labels(v);
                  const src = r.rows[row]!;
                  return labels(v, stacked || !Number.isFinite(src) ? undefined : src);
                },
                ...(rotate !== undefined && { textRotate: rotate }),
                ...(textFormat && { textFormat }),
                ...(overlap && { textOverlap: overlap }),
                // The end of the error bar farther from zero; a row with either end missing has none.
                ...(textAt === 'cap' &&
                  r.low &&
                  r.high && {
                    textAt: Float64Array.from(r.y, (v, k) =>
                      (v < 0 ? Math.min : Math.max)(r.low![k]!, r.high![k]!),
                    ),
                  }),
              }),
            }),
          );
          if (!combo) {
            const swatched =
              tint && ys.length > 1 ? { ...drawn, swatch: { fill: majority(r.y, tint) ?? 'none' } } : drawn;
            return lying ? swatched : sampled(swatched, r, room);
          }
          const kept = (i: number) => (bars ? i : (r.order?.[i] ?? i));
          return sampled(drawn, r, room, i => assigned.rows?.[kept(i)] ?? kept(i));
        }
        const drawn = lined
          ? asChart(name, () => {
              const dash = dashes[i];
              const fromX = prior && i === 1 ? undefined : dashFrom;
              const made = line(
                defined({
                  ...o,
                  fill: shade,
                  dash:
                    dash != null || fromX !== undefined ? dashed(dash ?? undefined, { fromX }) : undefined,
                  hit: hits[i] ? nearestOnLine : undefined,
                  alpha: fade(i),
                  width: lineWidth,
                  ...(lineWidth === 0 && { stroke: 'transparent' }),
                }),
              );
              // Keyed by the fill as a prop, not the paint made of it: an update keeps the mark as it did on 0.12.
              return answering(i, {
                ...made,
                options: defined({ ...made.options, fill, dash, dashFrom: fromX }),
              });
            })
          : answering(
              i,
              area(
                defined({
                  ...o,
                  ...(stacked
                    ? { stack: 'stack', alpha: assigned.y2 && ys.length >= 2 ? 0.5 : undefined }
                    : {
                        fill: ys.length >= 2 ? OVERLAPPING : ONE_AREA,
                        stroke: colors[i]!,
                        strokeWidth: LINE_WIDTH,
                      }),
                }),
              ),
            );
        const own = {
          ...(cmp && { atRows: true as const }),
          ...(pts && pts.shape !== 'circle' && !dashes[i] && { swatch: { shape: pts.shape } }),
          // Here, not in area(): an explicit area() keeps the clip it had on 0.18.
          ...(!lined && !stacked && !cut && { overhang: LINE_WIDTH / 2 }),
        };
        // In the options too, which decide whether an update keeps the mark it replaces.
        return Object.keys(own).length ? { ...drawn, ...own, options: { ...drawn.options, ...own } } : drawn;
      });
      const layered = kind === 'area' && stacked;
      const dotted = pts
        ? ys.flatMap((r, i) =>
            barred(i)
              ? []
              : [
                  decorOn(
                    defined({
                      key: `points:${layered ? 'stack:' : ''}${r.name}`,
                      group: r.name,
                      color: colors[i]!,
                      yAxis: r.yAxis,
                      alpha: fade(i),
                      x: r.x,
                      y: r.y,
                      r: pts.r,
                      shape: pts.shape,
                      valued: cumulative ? placed[i]!.y : undefined,
                    }),
                    layered,
                  ),
                ],
          )
        : [];
      const errors = ys.flatMap((r, i) => {
        if (!r.low || !r.high) return [];
        const common = defined({
          key: `errorBars:${r.name}`,
          group: r.name,
          color: whiskers ?? (bars ? theme.text : colors[i]!),
          alpha: fade(i),
          cap: share === undefined ? (cap as number | undefined) : undefined,
          share,
          band: share === undefined ? undefined : barWidth,
          width,
          maxWidth: capping ? p.maxBarWidth : undefined,
          // A hit on the stroke speaks in the colour of the bar it stands on.
          hitColor: bars ? (tints[i] ?? colors[i]!) : undefined,
        });
        if (assigned.lying)
          return [answering(i, errorBars({ ...common, y: r.y, x1: r.low, x2: r.high, point: r.x }))];
        const o: Spread = lying
          ? { ...common, y: r.x, x1: r.low, x2: r.high, point: pointOf(r, i) }
          : { ...common, x: r.x, y1: r.low, y2: r.high, point: pointOf(r, i) };
        return [
          answering(
            i,
            bars && ys.length > 1 ? dodged(o) : share === undefined ? errorBars(o) : onBars(o, r.x, 0, 1),
          ),
        ];
      });
      if (combo) drawn.sort((a, b) => +(b.type === 'bar') - +(a.type === 'bar'));
      return bars ? [...drawn, ...dotted, ...errors] : [...errors, ...drawn, ...dotted];
    });

    const ends =
      typeof spark === 'object' && spark.last && !pts
        ? memo('last', [ys, stacked, ...colors], () => lastDots(prior ? ys.slice(0, 1) : ys, colors, stacked))
        : [];
    const rowed = kind === 'line' || kind === 'area' || combo;
    const timed = (key: string, locale: Base['locale']) =>
      memo(key, [ys, keyed, String(locale), p.xAxis?.unit], () =>
        lazy(() => timeTitle([...new Set(ys.map(r => r.x))], zone, true, locale, p.xAxis?.unit)),
      );
    const listed = !bars && ax.kind === 'time' ? timed('timeTitle', p.locale) : number;
    const titled =
      rowed && listed !== number && p.locale === undefined ? timed('timeTitle.words', 'en-US') : listed;
    const titleOf = (time: (x: number) => string) =>
      banded || lying ? (v: number) => bandTitle(categories, v) : (xa.valueFormat ?? time);
    const slots = new Map<string, string[]>();
    if (lying && !down)
      ids.forEach((id, i) => {
        const key = stacks?.[i] ?? (stacked ? '' : id);
        slots.set(key, [...(slots.get(key) ?? []), id]);
      });
    const text: Text = {
      lying,
      ...(slots.size && { order: [...slots.values()].reverse().flat() }),
      xLabel: label,
      x: (v: number) => (banded ? text.title : (valueText(xa) ?? text.title))(v),
      title: titleOf(titled),
      listTitle: titleOf(listed),
      // A column is read from the pointer's own x, which a reach can then never find too far.
      snap: v => (column ? v : (text.rowKey(v) ?? v)),
      rowKey: v => {
        // A band's boundary is the category on its right, as its title and its bars read it.
        if (column) return categories.length ? categoryAt(categories, v)[0] : undefined;
        let best: number | undefined;
        for (const { x } of cmp ? ys.slice(0, 1) : ys) {
          const own = x[nearest(x, v)];
          if (
            own !== undefined &&
            (best === undefined ||
              Math.abs(own - v) < Math.abs(best - v) ||
              (Math.abs(own - v) === Math.abs(best - v) && own < best))
          )
            best = own;
        }
        return best;
      },
      value: (v, axis, observed) => {
        if (axis === 'y' && ay.categories) return bandTitle(ay.categories, v);
        const format = writeOn(axis);
        if ((axis === 'y2' ? p.y2Axis : ya)?.scale !== 'log') return format(v);
        const on = axis === 'y2' ? y2! : y;
        // A value back from its logarithm is off by a few ulps, so a row's own value is looked up.
        let best: number | undefined;
        let least = Math.abs(v) * 1e-12;
        for (const own of observed()) {
          const off = Math.abs(on.from!(on.to!(own, on), on) - v);
          if (off < least) [best, least] = [own, off];
        }
        return format(best ?? +v.toPrecision(13));
      },
      around: (x, axis) =>
        totals.flatMap(r => {
          if ((r.yAxis ?? 'y') !== axis) return [];
          const after = upTo(r.x, x);
          const rows = r.x[after - 1] === x ? [after - 1] : [after - 1, after];
          return rows.flatMap(i => r.y[i] ?? []);
        }),
      // A value its axis cannot plot, such as 0 on a log scale, is a gap, as a missing one.
      at: (id, row) => {
        const i = ids.indexOf(id);
        const own = totals[i]?.y[row ?? -1];
        if (own === undefined) return [];
        return [Number.isFinite(ys[i]!.y[row!]) ? own : NaN];
      },
      valued: (id, row) => {
        const i = ids.indexOf(id);
        return Number.isFinite(placed[i]?.y[row]) && Number.isFinite(ys[i]?.y[row]);
      },
      ...(cumulative && {
        added: (id: string, row: number) => {
          const r = placed.find(r => r.name === id);
          const own = r?.y[row];
          if (own === undefined || !Number.isFinite(own)) return '';
          const format = writeOn(r!.yAxis);
          return ` (${own < 0 ? '' : '+'}${format(own)})`;
        },
      }),
      ...(prior && {
        added: (
          id: string,
          row: number,
          paired?: (group: string) => number | undefined,
          title: (x: number) => string = text.title,
        ) => {
          const was = prior.y[row];
          if (id !== PREVIOUS || was === undefined) return '';
          const name = placed[0]!.name;
          const now = placed[0]!.y[paired?.(name) ?? text.row(name, prior.x[row]!)];
          const change =
            now !== undefined && Number.isFinite(now) && was !== 0
              ? Math.round(((now - was) / Math.abs(was)) * 100) / 100 || 0
              : Number.NaN;
          const by = Number.isFinite(change) ? `, ${change > 0 ? '+' : ''}${percent(p.locale)(change)}` : '';
          return ` (${title(cmp!.from![row]!)}${by})`;
        },
      }),
      row: (id, x) => {
        const at = placed.find(r => r.name === id)?.x ?? [];
        const after = upTo(at, x);
        return at[after - 1] === x ? after - 1 : -1;
      },
      axis: id => ys.find(r => r.name === id)?.yAxis ?? 'y',
      name: id => {
        const i = ids.indexOf(id);
        return i < 0 ? id : labelOf(ys[i]!, i);
      },
      // From the data, not the axis' column: an end a log y cannot plot is still written as the number it is.
      span: (id, row) => {
        const i = spread ? ids.indexOf(id) : -1;
        const r = totals[i];
        const [lo, hi] = [r?.low?.[row ?? -1], r?.high?.[row ?? -1]];
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) return undefined;
        const end = assigned.lying ? text.x : writeOn(r!.yAxis);
        const drawn = Number.isFinite(ys[i]!.low![row!]) && Number.isFinite(ys[i]!.high![row!]);
        const on = r!.yAxis ? y2! : y;
        const mid = middle(lo!, hi!);
        return { ends: [end(lo!), end(hi!)], ...(drawn && { at: on.to ? on.to(mid, on) : mid }) };
      },
      spread: !!spread,
      alongX: !!assigned.lying,
      interval: tip?.interval ? { ...INTERVAL, ...defined(tip.interval) } : INTERVAL,
      gap: gapOf(tip?.missing) ?? '',
      onBrush: p.onBrush,
    };
    const ref = memo<{ current?: Text }>('tooltip', [], () => ({}));

    const axesOf = <T extends { axes?: 'x' | 'y' | 'xy' }>(f: T | false, own?: 'y' | 'xy') =>
      f && own && !f.axes ? { ...f, axes: own } : f;
    const shown = featuresOf(p, ys.length);
    const features = {
      ...shown,
      ...(column && { crosshair: false, columns: true }),
      ...(rowed && { rows: true }),
      zoom: axesOf(shown.zoom, lying ? 'y' : scatter ? 'xy' : undefined),
      brush: axesOf(on(p.brush), lying ? 'y' : undefined),
    };
    const seriesAt = (m: Mark) => ys.findIndex(r => m.key === `series:${r.name}`);
    const behind = memo<{ rows?: Col; own: Col[] }>('behind', [assigned], () => ({ own: [] }));
    const rowsOf = (m: Mark) => {
      const i = seriesAt(m);
      if (i < 0) return ys.find(r => m.key === `errorBars:${r.name}`)?.rows;
      // A combo's bars already number their rows as the data does.
      return (combo && barred(i)) || ys[i]!.rows;
    };
    const adopt = () => void (ref.current = text);
    let shownX = Number.NaN;
    // A lying bar's hit has its value end at x and its band at y; its value is read from its row.
    const valueAt = (id: string, row: number | undefined, v: number) =>
      ref.current!.lying ? (ref.current!.at(id, row)[0] ?? v) : v;
    // An error bar over a row with no value of its own stands at the middle of its ends, which is not written.
    const own = (id: string, v: number, row?: number) => {
      const seen = ref.current!.at(id, row);
      return seen.length && !Number.isFinite(seen[0])
        ? ref.current!.gap
        : ref.current!.value(v, ref.current!.axis(id), () => seen);
    };
    const seriesOf = (label: string, id: string) => label || ref.current!.name(id);
    const plain = (v: number, axis: 'y' | 'y2') =>
      ref.current!.value(v, axis, () => ref.current!.around(shownX, axis));
    // A written row's error bar: its ends follow the value in the text and are cells of their own in the table.
    const shownSpan = (id: string, row?: number) =>
      Number.isFinite(ref.current!.at(id, row)[0]) ? ref.current!.span(id, row) : undefined;
    const endCells = (span: Interval | undefined): Cell[] =>
      ref.current!.spread
        ? [
            { header: ref.current!.interval.low, value: span?.ends[0] ?? '', own: true },
            { header: ref.current!.interval.high, value: span?.ends[1] ?? '', own: true },
          ]
        : [];
    const dotParts = (label: string, x: number, y: number, row: number | undefined, id: string) => ({
      span: shownSpan(id, row),
      at: { header: ref.current!.xLabel, value: ref.current!.x(x) },
      of: { header: seriesOf(label, id), value: own(id, y, row) },
    });
    const barParts = (label: string, v: number, row: number | undefined, id: string) => ({
      span: shownSpan(id, row),
      at: { header: ref.current!.xLabel, value: ref.current!.title(row!) },
      header: seriesOf(label, id),
      value: own(id, valueAt(id, row, v), row),
      added: ref.current!.added?.(id, row!) ?? '',
    });
    const readX = (table: boolean): Grouped => {
      const title = () => (table ? ref.current!.listTitle : ref.current!.title);
      return {
        mode: 'x',
        xLabel: () => ref.current!.xLabel,
        snap: v => ref.current!.snap(v),
        title: v => title()((shownX = v)),
        note: v => void (shownX = v),
        plain,
        value: (v, axis, _label, id, at, paired) => {
          const { added, row } = ref.current!;
          const shown = plain(v, axis);
          return added ? shown + added(id, at ?? row(id, shownX), paired, title()) : shown;
        },
        spans: (k, i) => ref.current!.span((k.group ?? k.label)!, i),
        interval: () => ref.current!.interval,
        dots: chart => readDots(chart, (id, row) => ref.current!.valued(id, row)),
      };
    };
    const said: Grouped = scatter
      ? {
          mode: 'nearest',
          xTitle: x => ref.current!.x(x),
          valueText: (v, axis, row, id) => (axis === 'x' ? ref.current!.x(v) : own(id, v, row)),
          text: (label, x, y, row, id) => {
            const { span, at, of } = dotParts(label, x, y, row, id);
            const { alongX: along, interval } = ref.current!;
            const [first, second] = along
              ? [at.value + (span ? bracketed(span, interval) : ''), of.value]
              : [at.value, withEnds(of.value, span, interval)];
            return `${of.header}: ${first}, ${second}`;
          },
          cells: (...args) => {
            const { span, at, of } = dotParts(...args);
            const ends = endCells(span);
            // Error bars along x are x's ends, so their cells follow x.
            return [at, ...(ref.current!.alongX ? [...ends, of] : [of, ...ends])];
          },
          key: x => (ref.current!.alongX ? undefined : x),
        }
      : kind === 'bar' && !column
        ? {
            mode: 'nearest',
            xTitle: (_x, row) => ref.current!.title(row!),
            valueText: (v, _axis, row, id) => own(id, valueAt(id, row, v), row),
            text: (label, _x, v, row, id) => {
              const { span, at, header, value, added } = barParts(label, v, row, id);
              return `${at.value} · ${header}: ${withEnds(value, span, ref.current!.interval)}${added}`;
            },
            cells: (label, _x, v, row, id) => {
              const { span, at, header, value, added } = barParts(label, v, row, id);
              return [at, { header, value: value + added }, ...endCells(span)];
            },
            key: (_x, row) => row!,
            lying: () => ref.current!.lying,
          }
        : readX(false);
    return {
      options: {
        ...sizeOf(p),
        ...(lying && { valueAxis: 'x' as const }),
        theme,
        x,
        y,
        ...(y2 && { y2 }),
        marks: under.length || over.length || ends.length ? [...under, ...marks, ...over, ...ends] : marks,
      },
      ...((lying || ay.categories) && { down }),
      ...(!lying && !s.length && { openX: true }),
      features,
      texts: [p.xAxis?.valueFormat, p.yAxis?.valueFormat, p.y2Axis?.valueFormat],
      text: said,
      rowKey: v => ref.current!.rowKey(v),
      rowOf: (m, row) => {
        const rows = rowsOf(m);
        return rows === true ? row : rows?.[row];
      },
      rowsOf: m => {
        const { rows: kept } = assigned;
        let rows = rowsOf(m);
        const i = cumulative ? seriesAt(m) : -1;
        const own =
          i < 0
            ? undefined
            : rows === true
              ? (behind.own[i] ??= whole(assigned.ys[i]!, kept, s.length).y)
              : placed[i]!.y;
        if (rows === true && kept) {
          rows = behind.rows;
          if (!rows) {
            // whole() lays a row with no place on x at another's, where a stack would give it an item.
            const at = (rows = behind.rows = new Float64Array(s.length).fill(-1));
            for (const row of kept) at[row] = row;
          }
        }
        return { rows, columns: { own } };
      },
      adopt,
      use: () => {
        adopt();
        const drawn = install(
          features,
          said,
          () => ref.current!.order,
          features.table && said.mode === 'x' ? readX(true) : undefined,
        );
        if (features.brush)
          drawn.push(
            brush({
              ...features.brush,
              zoom: !!features.zoom,
              onSelect: range => ref.current!.onBrush?.(range),
            }),
          );
        return drawn;
      },
    };
  };
}

export const lineChart = easyChart('line', xy('lineChart'));
export const areaChart = easyChart('area', xy('areaChart', 'area'));
export const barChart = easyChart('bar', xy('barChart', 'bar'));
export const scatterChart = easyChart('scatter', xy('scatterChart', 'scatter'));
