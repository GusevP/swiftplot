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
import { offRules, type OffRule } from '../features/offRules.js';
import type { SnapOn } from '../features/pointing.js';
import type { Grouped } from '../features/tooltip.js';
import { middle, nearest, upTo, widthOf } from '../marks/common.js';
import { errorBars, PERCENT, strokes } from '../marks/errorBars.js';
import { hoverColorOf } from '../marks/hovered.js';
import { DASH } from '../marks/dashed.js';
import { noHit } from '../marks/noHit.js';
import { rule, zone, type RuleOptions } from '../marks/rule.js';
import { closed } from '../scale.js';
import { band } from '../scales/band.js';
import { log, type LogAxis } from '../scales/log.js';
import { roomed } from '../scales/roomed.js';
import { sharedZero } from '../scales/sharedZero.js';
import { ending } from '../scales/ticked.js';
import { cumulate, spacing } from '../transforms.js';
import { percent } from '../text.js';
import type { Theme } from '../theme.js';
import type { Axis, Col, Internals, Mark } from '../types.js';
import {
  anX,
  BY_X,
  dates,
  defined,
  featuresOf,
  FITTED,
  install,
  linear,
  notesFor,
  on,
  sizeOf,
  slotOf,
  slotted,
  inZone,
  titleFrom,
  dateIn,
  zoneKey,
  zoneOfX,
  closedX,
  type Shown,
} from './build.js';
import type { Build } from './controller.js';
import { DAY, timeTitle } from '../timeTitle.js';
import {
  asChart,
  bandTitle,
  bySeries,
  colorsFor,
  exactText,
  numbersIn,
  perSeries,
  lazy,
  textFormat,
  topDown,
  valueText,
} from './defaults.js';
import { assign, keysOf, list, type Assigned, type Field, type FieldProps, type Series } from './fields.js';
import type { ChartAxes } from './noted.js';
import { registry } from './registry.js';
import type {
  AreaProps,
  Axes,
  Base,
  Following,
  LineProps,
  Layers,
  Noted,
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
import {
  aligned,
  columns,
  LAST_RADIUS,
  LINE_WIDTH,
  PREVIOUS,
  whole,
  type Drawing,
  type Parts,
  type Placed,
  type Spread,
} from './xyShared.js';

type XyProps = Axes &
  Following &
  SecondAxis &
  ScaledAxes &
  Layers &
  Noted<unknown> &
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
    text?: BarProps<undefined>['text'] | AreaProps<undefined>['text'];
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
  snap: SnapOn;
  /** The x of the row read at x, undefined with none: the key linked() sends. */
  rowKey: SnapOn<number | undefined>;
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
  onBrush: Layers['onBrush'];
  /** The rules on an axis of values whose ends the app leaves to the chart. */
  off: readonly OffRule[];
};

const ascending = (x: Col) => {
  for (let i = 1; i < x.length; i++) if (x[i]! < x[i - 1]!) return false;
  return true;
};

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

/** A y as its axis lays it, for `rules`, `zones` and `notes` alike. */
const yOn = (v: number, a: Axis) => (a.to ? a.to(v, a) : v);

function overlays(
  p: Layers,
  name: string,
  theme: Theme,
  axis: Axis,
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
  const edge = (v: number, a = axis) => (a.to && v <= 0 ? -Infinity : yOn(v, a));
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
              : { y: yOn(y, axis) }
            : y2 !== undefined
              ? { y: yOn(y2, second(what)), yAxis: 'y2' as const }
              : neither(what);
      return named(what, () =>
        rule(defined({ key: `rule:${i}`, text, dash, width, dashed, color: color ?? theme.text, ...on })),
      );
    }),
  };
}

const BAR_RADIUS = 4;
const LONE_BAR = 0.62;

type Kind = 'line' | 'area' | 'scatter' | 'bar' | 'combo';
type Given = Shown<XyProps>;
type Tip = Exclude<NonNullable<Given['tooltip']>, boolean>;

const hitOf = (g: unknown) =>
  typeof g === 'object' && g !== null ? (g as { hit?: unknown }).hit : undefined;

/** Throws on wrong options of the dots, the lines and `hit`. */
function checkMarks(
  name: string,
  p: Given,
  scatter: boolean,
  ticked: boolean,
  lined: boolean,
  rField: unknown,
): void {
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
  for (const g of [p, ...list(p.y), ...list(p.y2)]) {
    const hit = hitOf(g);
    if (hit !== undefined && typeof hit !== 'boolean') throw new Error(`${name}: hit takes true or false`);
  }
  if (lined && p.lineWidth !== undefined) asChart(name, () => widthOf('lineWidth', p.lineWidth));
}

function checkBars(name: string, p: Given, lying: boolean, tip: Tip | undefined): void {
  if (!lying && p.yAxis?.reverse) throw new Error(`${name}: yAxis.reverse applies to horizontal bars`);
  if (lying && p.navigator)
    throw new Error(`${name}: navigator does not apply to horizontal bars, which zoom along y`);
  const across = lying ? 'yAxis' : 'xAxis';
  if (p[across] && p[across].ticks !== undefined)
    throw new Error(`${name}: ${across}.ticks does not apply to bars' categories`);
  if (p.follow !== undefined) throw new Error(`${name}: follow does not apply to bars`);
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
    throw new Error(`${name}: tooltip: ${byX} does not apply to horizontal bars, which show what is nearest`);
}

function checkGroup(
  name: string,
  p: Given,
  field: string | undefined,
  combo: boolean,
  barred: (i: number) => boolean,
  spread: boolean,
): void {
  if (!p.stack) throw new Error(`${name}: group needs stack: true. Pass stack: true, or leave out group.`);
  if (field !== undefined && p.series === undefined)
    throw new Error(
      `${name}: group as a field needs series. Pass group as an object by series id${combo ? '' : ', or series'}.`,
    );
  const y2Bars = list(p.y2).some((_, j) => barred(list(p.y).length + j));
  const off = spread ? 'errorBars' : y2Bars ? (combo ? 'y2Bars' : 'y2') : undefined;
  if (off) throw new Error(`${name}: group does not apply with ${off}. Leave out group or ${off}.`);
}

/** Throws on options that do not go with the fields; gives back whether the error bars' cap is a share of the bar. */
function checkRows(
  name: string,
  kind: Kind,
  p: Given,
  assigned: Assigned,
  spread: Given['errorBars'],
  color: Given['color'],
  stacked: boolean,
  cumulative: boolean,
  barred: (i: number) => boolean,
): boolean {
  if (spread && cumulative)
    throw new Error(`${name}: errorBars do not apply to running totals. Leave out cumulative or errorBars.`);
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
  return byShare;
}

/** An axis of values, y or y2, in numbers or on a log scale. */
function valueAxis(
  name: string,
  kind: Kind,
  p: Given,
  role: 'yAxis' | 'y2Axis',
  own: { label: string; titled?: true },
  textY = false,
): Axis & { col?: LogAxis['col'] } {
  const a = p[role];
  if (a?.scale !== 'log') return linear(a, own.label, own.titled);
  const onY = list(p.y).length;
  const barsOn = role === 'yAxis' ? p.barred?.slice(0, onY) : p.barred?.slice(onY);
  if (kind === 'area' || kind === 'bar' || barsOn?.includes(true))
    throw new Error(
      `${name}: ${role}.scale 'log' does not apply, as ${kind === 'area' ? 'area' : 'bar'}s start at zero, which it cannot show`,
    );
  for (const k of ['step', 'integer', 'maxTicks'] as const)
    if (a[k] !== undefined && a[k] !== false)
      throw new Error(`${name}: ${role}.${k} does not apply to a log scale`);
  if (textY) throw new Error(`${name}: yAxis.scale 'log' does not apply to a text y`);
  const { domain } = a;
  closed(domain, `${name}: ${role}.domain`, 'a log scale');
  if (Array.isArray(domain) && !domain.every(v => v > 0 && v < Infinity))
    throw new Error(`${name}: ${role}.domain must be above zero and finite on a log scale`);
  const t = titleFrom(a.label, own.label, own.titled);
  return { ...log(defined({ label: t.label, domain, format: a.format, fit: a.fit })), ...t };
}

/** The x of the row nearest v, the lower of two as near. */
function nearestX(ys: Series[], v: number): number | undefined {
  let best: number | undefined;
  for (const { x } of ys) {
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
}

/**
 * The x of the row whose step the pointer at px is on: the last whose pixel it has reached along the axis; of rows that
 * share a pixel, the nearest to v; else the first. v, worked out from px, can be off by a row or two near 1e15, so it
 * only finds where to look.
 */
export function steppedX(
  ys: readonly { x: Col }[],
  v: number,
  px: number,
  chart: Internals,
): number | undefined {
  const [lo, hi] = chart.view().x;
  const ahead = (x: number) => (chart.xPx(x) - px) * Math.sign(hi - lo) > 1e-6;
  let [held, next]: (number | undefined)[] = [];
  for (const { x } of ys) {
    let after = upTo(x, v);
    while (after && ahead(x[after - 1]!)) after--;
    const [a, b] = [x[after - 1], x[after]];
    if (a !== undefined && (held === undefined || a > held)) held = a;
    if (b !== undefined && (next === undefined || b < next)) next = b;
  }
  if (held === undefined || next === undefined) return held ?? next;
  if (ahead(next)) return held;
  const shared = Math.abs(chart.xPx(next) - chart.xPx(held)) <= 1e-6;
  return shared && v - held < next - v ? held : next;
}

/** The ids with the last stack first, those of a stack kept in its order: lying bars turned over stand bottom-up. */
function turned(ids: string[], stackOf: (id: string, i: number) => string): string[] {
  const slots = new Map<string, string[]>();
  ids.forEach((id, i) => {
    const key = stackOf(id, i);
    slots.set(key, [...(slots.get(key) ?? []), id]);
  });
  return [...slots.values()].reverse().flat();
}

export function xy(
  name: string,
  kind: Kind,
  {
    checkText,
    checkPoints,
    categorical,
    checkCompare,
    checkCompared,
    compared,
    draw,
    drawPoints,
    lastDots,
    placeErrors,
    shadeOf,
  }: Parts,
): Build<Given> {
  const isBar = kind === 'bar';
  return (p, { source: s, theme, palette, memo, zoneMoves, local }) => {
    const zone = zoneOfX(name, p.xAxis, isBar);
    const keyed = zoneKey(zone, zoneMoves);
    const scatter = kind === 'scatter';
    const rField = typeof p.r === 'number' ? undefined : p.r;
    const ticked = scatter && p.shape === 'tick';
    const lined = kind === 'line' || kind === 'combo';
    checkMarks(name, p, scatter, ticked, lined, rField);
    const lying = isBar && !!p.horizontal;
    const asked = p.tooltip;
    const tip = typeof asked === 'object' && asked !== null && !Array.isArray(asked) ? asked : undefined;
    // Upright bars read their column, unless the app asks for the bar nearest, by mode or by a text of its own.
    const column =
      isBar &&
      !lying &&
      (tip?.mode === undefined
        ? (tip as { text?: unknown } | undefined)?.text === undefined
        : tip.mode !== 'nearest');
    if (isBar) checkBars(name, p, lying, tip);
    const barred = (i: number) => isBar || !!p.barred?.[i];
    const combo = kind === 'combo';
    const boxed = isBar || combo;
    const capping = boxed && p.maxBarWidth !== undefined;
    if (capping) asChart(name, () => widthOf('maxBarWidth', p.maxBarWidth));
    if (boxed && p.radius !== undefined) asChart(name, () => widthOf('radius', p.radius));
    const hoverColor = boxed ? p.hoverColor : undefined;
    hoverColorOf(name, hoverColor);
    const shaped = checkText?.(name, p.text);
    const pts = checkPoints?.(name, p.points);
    const written =
      kind === 'line' || kind === 'area' ? registry.text?.(name, p.text, p.locale, memo, p.stack) : undefined;
    const spread = kind === 'area' ? undefined : p.errorBars;
    const color = isBar ? p.color : undefined;
    const group = (boxed ? p.group : undefined) ?? undefined;
    const field = typeof group === 'string' ? group : undefined;
    if (group !== undefined) checkGroup(name, p, field, combo, barred, !!spread);
    const compare = compared && p.compare != null ? p.compare : undefined;
    const days = compare && checkCompare!(name, p, compare.days);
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
          isBar,
        ),
    );
    const stacked = kind !== 'line' && !scatter && !!p.stack;
    const cumulative = !scatter && !!p.cumulative;
    const byShare = checkRows(name, kind, p, assigned, spread, color, stacked, cumulative, barred);
    const bars =
      categorical && (isBar || assigned.x.kind === 'text')
        ? memo('bars', [assigned, keyed, String(p.locale)], () =>
            categorical(assigned, zone, p.series !== undefined, p.locale),
          )
        : undefined;
    if (compare && s.length) checkCompared!(name, assigned);
    const aligns = stacked && p.series !== undefined;
    const drawnRows: Placed[] =
      bars?.ys ??
      (scatter ? assigned.ys : undefined) ??
      memo('sorted', [assigned, stacked, combo], () =>
        aligns ? aligned(assigned.ys) : sorted(assigned.ys, combo),
      );
    const only = drawnRows[0];
    const cmp =
      compare && only ? memo('compare', [only, days, keyed], () => compared!(only, days!, zone)) : undefined;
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
    else if (banded || ax.kind === 'time') closedX(name, xa.domain, banded);
    const x: Axis = lying
      ? linear(xa, ay.label, ay.titled)
      : banded
        ? band({ ...named, categories, ...keys })
        : ax.kind === 'time'
          ? dates(xa, ax.label, zone)
          : xa.domain === undefined && !scatter && !room
            ? ending(linear(xa, ax.label), written?.last(placed) ?? -Infinity)
            : linear(xa, ax.label);
    const numeric = valueAxis(name, kind, p, 'yAxis', ay, !!ay.categories);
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
      ...valueAxis(name, kind, p, 'y2Axis', assigned.y2),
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
      if (typeof v === 'string' && ax.kind === 'text') return slotOf(v, categories);
      const at = dateIn(v, zone, local);
      return bars ? slotOf(at, bars.slots) : at;
    };
    const { under, over } = overlays(p, name, theme, y, y2, xAt, banded, lying);

    const number = numbersIn(p.locale);
    const formatOn = (axis: 'y' | 'y2' | undefined) => (axis === 'y2' ? p.y2Axis : valued)?.format ?? number;
    const writeOn = (axis: 'y' | 'y2' | undefined) => valueText(axis === 'y2' ? p.y2Axis : valued) ?? number;
    const exact = exactText(p.locale ?? 'en-US');
    const off = over.flatMap(({ options, yAxis = 'y', color }, i): OffRule[] => {
      const at = lying ? 'x' : yAxis;
      const v = (options as Record<string, number>)[lying ? 'x' : 'y']!;
      const own = at === 'y2' ? p.y2Axis : valued;
      if (!Number.isFinite(v) || own?.domain || p.sparkline || (at === 'y' && ay.categories)) return [];
      const says = () => {
        const value = (own?.format ?? exact)((p.rules![i] as unknown as Record<string, number>)[at]!);
        const t = (options as RuleOptions).text;
        const said = (typeof t === 'object' ? t.value : t) || value;
        return ` ${said} `.includes(` ${value} `) ? said : `${said} ${value}`;
      };
      return [{ at, v, fit: own?.fit === 'window', color, says }];
    });
    const barText = isBar ? (p.text as BarProps<undefined>['text']) : undefined;
    const { format, at: textAt = 'end', rotate, overlap } = shaped ?? {};
    const labels: Drawing['labels'] = shaped
      ? (textFormat(name, format, p.locale, memo) ?? true)
      : (barText as Exclude<typeof barText, BarText>);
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
    const faded =
      !!prior && !(p.colors && !Array.isArray(p.colors) && Object.hasOwn(p.colors as object, PREVIOUS));
    const colors = faded ? [tinted[0]!, tinted[0]!] : tinted;
    const perLine = lined ? perSeries(name, 'dashes', p.dashes) : undefined;
    const lineDash = p.dash === true ? [...DASH] : p.dash;
    const dashes = lined
      ? bySeries(prior && Array.isArray(perLine) ? { [ids[0]!]: perLine[0] } : perLine, ids, i =>
          prior && i ? (lineDash ?? [...DASH]) : lineDash,
        )
      : [];
    let earlier: string | undefined;
    const labelOf = (r: Series, i: number) => (prior && i ? earlier! : (r.label ?? r.name));
    const from = p.dashFrom;
    const dashFrom = lined && from !== undefined ? (anX(from) ? xAt(from) : Number.NaN) : undefined;
    const shapes =
      scatter && !ticked
        ? bySeries(perSeries(name, 'shapes', p.shapes), ids, () => p.shape).map(s =>
            s === 'dot' ? undefined : s,
          )
        : [];
    const { alpha, join, ring, tickWidth } = p;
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
    const spark = lastDots && p.sparkline;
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
      join,
      fill,
      ticked ? radius : radii,
      alpha,
      ring,
      p.shape,
      tickWidth,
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
      prior && (earlier = compare!.label ?? 'Previous'),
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
      const tints = ys.map((r, i) => r.colors && Array.from(r.colors, c => c ?? colors[i]!));
      const c: Drawing = {
        name,
        ticked,
        radius,
        radii,
        shapes,
        alpha,
        ring,
        tickWidth,
        curve,
        join,
        fill,
        shade: shadeOf?.(fill),
        lineWidth,
        dashes,
        dashFrom,
        compared: !!cmp,
        prior: !!prior,
        points: pts,
        placed,
        cut,
        labelOf,
        fade,
        hits,
        barred,
        combo,
        assigned,
        length: s.length,
        slotted: !!bars,
        lying,
        stacked,
        cumulative,
        stacks,
        colors,
        tints,
        barWidth,
        barRadius,
        maxBarWidth: p.maxBarWidth,
        hoverColor,
        room,
        labels,
        shaped,
        rotate,
        overlap,
        textAt,
        number,
        formatOn,
        answering,
      };
      const drawn = ys.map((r, i) => draw(i, r, c));
      const dotted = pts ? ys.flatMap((r, i) => (barred(i) ? [] : [drawPoints!(i, r, c)])) : [];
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
        return [answering(i, placeErrors ? placeErrors(o, r.x, ys.length > 1) : errorBars(o))];
      });
      if (combo) drawn.sort((a, b) => +(b.type === 'bar') - +(a.type === 'bar'));
      return bars ? [...drawn, ...dotted, ...errors] : [...errors, ...drawn, ...dotted];
    });
    const ruled = [...new Set(off.map(({ at }) => at))];
    // The axes a mark draws a row on, as the core reads them: the base of a bar or an area alone is no row.
    const fed = memo('fed', [marks, ...ruled], () =>
      ruled.filter(at =>
        marks.some(({ points, channels, yAxis = 'y' }) => {
          const cols = at === 'x' ? channels.x : yAxis === at && channels.y;
          for (let i = 0; cols && i < points; i++)
            if (cols.every(c => Number.isFinite(c[i % c.length]))) return true;
          return false;
        }),
      ),
    );

    const ends =
      typeof spark === 'object' && spark.last && !pts
        ? memo('last', [ys, stacked, ...colors], () =>
            lastDots!(prior ? ys.slice(0, 1) : ys, colors, stacked),
          )
        : [];
    const placing = written?.place({
      margin: p.margin,
      rotate: p.xAxis?.rotate,
      y2: p.y2Axis === FITTED ? undefined : y2,
      radius: pts?.r ?? (ends.length && LAST_RADIUS),
      legend: p.legend,
      ys,
      totals,
      formatOn,
    });
    const rowed = kind === 'line' || kind === 'area' || combo;
    // A combo's bars are centred on the x they share with its lines, so with any the nearest row is read.
    const stepped = rowed && curve === 'step' && !ys.some((_, i) => barred(i));
    const readSeries = cmp ? ys.slice(0, 1) : ys;
    const timed = (key: string, locale: Base['locale']) =>
      memo(key, [ys, keyed, String(locale), p.xAxis?.unit], () =>
        lazy(() => timeTitle([...new Set(ys.map(r => r.x))], zone, true, locale, p.xAxis?.unit)),
      );
    const dated = !bars && ax.kind === 'time';
    const listed = dated ? timed('timeTitle', p.locale) : exactText(p.locale);
    const titled = rowed && dated && p.locale === undefined ? timed('timeTitle.words', 'en-US') : listed;
    const titleOf = (time: (x: number) => string) =>
      banded || lying ? (v: number) => bandTitle(categories, v) : (xa.valueFormat ?? time);
    const text: Text = {
      lying,
      ...(lying &&
        !down &&
        ids.length && { order: turned(ids, (id, i) => stacks?.[i] ?? (stacked ? '' : id)) }),
      xLabel: label,
      x: (v: number) => (banded ? text.title : (valueText(xa) ?? text.title))(v),
      title: titleOf(titled),
      listTitle: titleOf(listed),
      // A column is read from the pointer's own x, which a reach can then never find too far.
      snap: (v, px, chart) => (column ? v : (text.rowKey(v, px, chart) ?? v)),
      rowKey: (v, px, chart) => {
        // A band's boundary is the category on its right, as its title and its bars read it.
        if (column) return categories.length ? categoryAt(categories, v)[0] : undefined;
        return stepped ? steppedX(readSeries, v, px, chart) : nearestX(readSeries, v);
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
      off: off.filter(({ at }) => fed.includes(at)),
    };
    const ref = memo<{ current?: Text }>('tooltip', [], () => ({}));
    const along = { at: xAt, any: anX };
    const valuesOn = (a: Axis) => ({ at: (v: number) => yOn(v, a) });
    const noted = notesFor(
      name,
      p.notes,
      {
        on: !scatter && { ys, text, unlaid: (!!bars || aligns) && assigned.ys, bars, compare },
        ...(lying
          ? { x: valuesOn(x), y: along }
          : {
              x: along,
              // With no rows yet a scatter does not know whether its y is text.
              y: ay.categories || (scatter && !s.length) ? slotted(ay.categories ?? []) : valuesOn(y),
              y2: y2 && valuesOn(y2),
            }),
      } as ChartAxes,
      !!s.length,
      memo,
    );

    const axesOf = <T extends { axes?: 'x' | 'y' | 'xy' }>(f: T | false, own?: 'y' | 'xy') =>
      f && own && !f.axes ? { ...f, axes: own } : f;
    const shown = featuresOf(p, ys.length);
    const features = {
      ...shown,
      ...(column && { crosshair: false, columns: true }),
      ...(rowed && { rows: true }),
      ...placing?.features,
      zoom: axesOf(shown.zoom, lying ? 'y' : scatter ? 'xy' : undefined),
      brush: axesOf(on(p.brush), lying ? 'y' : undefined),
      notes: !!noted,
      off: !!off.length,
    };
    const seriesAt = (m: Mark) => ys.findIndex(r => m.key === `series:${r.name}`);
    const errorsAt = (m: Mark) => ys.findIndex(r => m.key === `errorBars:${r.name}`);
    const rowsOf = (m: Mark) => {
      const i = seriesAt(m);
      if (i < 0) return ys[errorsAt(m)]?.rows;
      // A combo's bars already number their rows as the data does.
      return (combo && barred(i)) || ys[i]!.rows;
    };
    const adopt = () => {
      ref.current = text;
      placing?.adopt();
      noted?.adopt();
    };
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
        snapOn: (...at) => ref.current!.snap(...at),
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
      : isBar && !column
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
        marks:
          under.length || over.length || ends.length || placing
            ? [...under, ...marks, ...over, ...ends, ...(placing?.marks ?? [])]
            : marks,
      },
      ...((lying || ay.categories) && { down }),
      // Lining up the zeros would widen the axes again.
      room: o => o.y2?.align || off.forEach(({ at, v }) => (o[at] = roomed(o[at]!, v, fed.includes(at)))),
      ...(!lying && (!s.length || ax.kind === 'time') && { openX: dates }),
      ...(!lying && ax.kind === 'time' && { between: bars?.between }),
      features,
      texts: [
        p.xAxis?.valueFormat,
        p.yAxis?.valueFormat,
        p.y2Axis?.valueFormat,
        written?.format,
        noted?.list,
      ],
      text: said,
      rowKey: (...at) => ref.current!.rowKey(...at),
      rowOf: (m, row) => {
        const rows = rowsOf(m);
        return rows === true ? row : rows?.[row];
      },
      rowsOf: m => {
        const rows = rowsOf(m);
        const i = cumulative ? seriesAt(m) : -1;
        if (rows === true) return registry.geometry?.combo(assigned, i, s.length, whole);
        // Of an error bar too, whose `point` is the middle of its ends where the row has no value.
        const own = i >= 0 ? placed[i]!.y : assigned.lying ? undefined : placed[errorsAt(m)]?.y;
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
          placing?.feature,
          noted?.feature,
        );
        // First, so that the notes keep clear of what it writes.
        if (off.length) drawn.unshift(offRules(() => ref.current!.off));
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
