import { span, upTo } from '../marks/common.js';
import type { BandAxis } from '../scales/band.js';
import { spacing } from '../transforms.js';
import type { Axis, Col, Hit, Internals, Mark, Sample } from '../types.js';
import type { Grouped, TooltipSeries, TooltipText } from './tooltip.js';

type Mode<M> = Extract<Grouped, { mode: M }>;

/** A row as the live region reads it. */
export const spoken = (r: { label: string; value: string }) => `${r.label}: ${r.value}`;

/** The library's text for a value with none. */
export const MISSING = '–';
/** The value of a mark with none: `missing` as given, null leaving it out, else the dash. */
export const gapOf = (missing: string | null | undefined) => (missing === undefined ? MISSING : missing);
/** The library's words for an error bar: round its ends after a value, and the table's headers of its two ends. */
export const INTERVAL = { open: ' (', to: ' – ', close: ')', low: 'low', high: 'high' };
export type Words = typeof INTERVAL;
/**
 * A row's error bar, both ends finite in the data: the ends as written, and where the axis can draw both, the middle
 * of the ends in the marks' space, which a row with no value of its own stands at.
 */
export type Interval = { ends: readonly [low: string, high: string]; at?: number };
/** An interval's ends as they follow a value. */
export const bracketed = ({ ends: [low, high] }: Interval, w: Words = INTERVAL) =>
  `${w.open}${low}${w.to}${high}${w.close}`;
/** A value with its error bar's ends after it, or the ends alone where the value is empty. */
export const withEnds = (value: string, span: Interval | undefined, w?: Words) =>
  !span ? value : value ? value + bracketed(span, w) : bracketed(span, w).trimStart();
/** A sample with no value as undefined, not NaN, so it is written as a gap. */
export const kept = (v: number | Sample | undefined) => {
  const own = typeof v !== 'object' ? [v] : v.band ? [v.y1, v.y2] : [v.value ?? v.y2];
  return own.every(Number.isFinite) ? v : undefined;
};

/**
 * A line of a tooltip in mode 'x': the mark's label, its value as text, and its colour; a row added by `after` has none.
 * A bar's line holds its mark and its row, as chart.row() numbers it.
 */
type Line = { label: string; value: string; color?: string; mark?: Mark; row?: number };
/**
 * One value of what is hit in mode 'nearest', under its header. `own` is the series', as its value is: where a key
 * merges series into one row, each series has a column of it.
 */
export type Cell = { header: string; value: string; own?: boolean };

/** What a sample reads as in real units: a band's thickness, else its value. */
export function reading(chart: Internals, k: Mark, s: number | Sample | undefined) {
  const on = chart.yAxis(k);
  return typeof s === 'number'
    ? chart.real(on, s)
    : s && (s.band ? chart.real(on, s.y2) - chart.real(on, s.y1) : chart.real(on, s.value ?? s.y2));
}

/** A hit's value in the marks' space and the axis carrying it, as its `valueAxis` declares; none where it declares none. */
export const valueOf = (hit: Hit, on: 'y' | 'y2'): [value: number, axis: 'x' | 'y' | 'y2'] | undefined =>
  hit.valueAxis === null
    ? undefined
    : hit.valueAxis === 'x'
      ? [hit.value ?? hit.x, 'x']
      : [hit.value ?? hit.y, on];

/** A hit in real units, its value on the axis it declares, with the mark the app gave. */
export const realHit = <H extends Hit & { mark: Mark }>(chart: Internals, hit: H) => {
  const on = chart.yAxis(hit.mark);
  const axis = hit.valueAxis === undefined ? on : hit.valueAxis;
  return {
    ...hit,
    mark: chart.origin(hit.mark),
    x: chart.real('x', hit.x),
    y: chart.real(on, hit.y),
    ...(hit.value !== undefined && { value: axis ? chart.real(axis, hit.value) : hit.value }),
  };
};

const one = (k: Mark) => k.channels.x.length === 1 && k.channels.y.length === 1;
/** Whether a mark's rows can be read: it gives `rows`, or has one x and one y. */
export const readable = (k: Mark) => !!k.rows || one(k);
/**
 * The x of each of a mark's rows: its `rows`, else its one x column when it has one x and one y. A null is there only
 * on a mark that is not read at an x, such as dots().
 */
export const xsOf = (k: Mark) => k.rows?.x ?? (one(k) ? (k.channels.x[0] as Col) : []);
/** What row i of a mark shows, read as a sample is. */
export const sampleOf = (k: Mark, i: number) => (k.rows ? k.rows.at(i) : (k.channels.y[0]![i] ?? undefined));

/** Whether a smooth curve is drawn straight at v, as line() and area() draw a run of rows where two share a pixel column. */
export const straightAt = (chart: Internals, k: Mark, v: number) => {
  const laid = chart.laid();
  if (!laid || typeof (k.options as { curve?: unknown }).curve !== 'object') return false;
  const [, , { lo, hi }, ox, kx] = laid.axes[0]!;
  const x = k.channels.x[0] as Col;
  // An area from 0 has one 0 as its lower edge, and a run ends where either edge has no value.
  const ok = (i: number) => k.channels.y.every(y => y.length < 2 || Number.isFinite(y[i]));
  const past = k.type === 'line' ? 2 * k.overhang! * laid.density : 1;
  const [from, to] = span(x, ox, kx, ox + lo * kx - past, ox + hi * kx + past, 2);
  const joins = (i: number) => Math.round(ox + x[i]! * kx) === Math.round(ox + x[i - 1]! * kx);
  const at = upTo(x, v) - 1;
  for (let i = at; i > from && ok(i - 1); i--) if (joins(i)) return true;
  for (let i = at + 1; i < to && ok(i); i++) if (joins(i)) return true;
  return false;
};

/** The chart's x axis as it was given, while it has a layout. */
export const xAxisOf = (chart: Internals) => {
  const laid = chart.laid();
  return laid ? laid.axes.find(a => a[0] === 'x')?.[1] : undefined;
};

const pitches = new WeakMap<Internals, [marks: readonly Mark[], pitch: number]>();
/**
 * The width of a category on the chart's x: 1 on a band axis, else the smallest gap between the places of all its
 * marks, hidden ones too, or 0 where there is none.
 */
export function pitchOf(chart: Internals) {
  const x = xAxisOf(chart);
  if (x && 'categories' in x) return 1;
  const marks = chart.listed();
  let had = pitches.get(chart);
  if (had?.[0] !== marks) {
    const at = marks.flatMap(k =>
      (k.places ?? k.channels.x.filter(c => c.length === k.points)).flatMap(c => Array.from(c)),
    );
    pitches.set(chart, (had = [marks, spacing(at, 0).gap]));
  }
  return had[1];
}

/** On an axis of categories, the index of the category x is in, kept to them, and that category. */
export const categoryAt = (categories: readonly string[], x: number): [index: number, category: string] => {
  const i = Math.min(Math.max(Math.round(x), 0), categories.length - 1);
  return [i, categories[i]!];
};

/** A band axis' categories; none for another axis. */
export const categoriesOf = (a: Axis | undefined) =>
  a && 'categories' in a ? (a as BandAxis).categories : undefined;

/** What mode 'x''s title is called with at x: on a band axis its column's index and category, else x in real units. */
export const titleArgs = (chart: Internals, x: number): [x: number, category?: string] => {
  const c = categoriesOf(xAxisOf(chart));
  return c?.length ? categoryAt(c, x) : [chart.real('x', x)];
};

/** Row i of a mark read by intervals at x, on this chart: its category's width there is the chart's. */
export const holding = (chart: Internals, k: Mark, x: number) => k.rows?.holding?.(x, pitchOf(chart)) ?? -1;
const orders = new WeakMap<Mark, number[]>();
/** Of a row as chart.row() numbers it, its index among its mark's rows in x order, as xsOf and sampleOf read them, or -1. */
export function inOrder(k: Mark, row: number) {
  const r = k.rows;
  if (!r?.row) return row;
  let of = orders.get(k);
  if (!of) {
    orders.set(k, (of = []));
    for (let i = r.x.length; i--;) of[r.row(i)] = i;
  }
  return of[row] ?? -1;
}
/** Of a mark that reads at x, its row there in x order: the one whose interval holds x, else the last at x; -1 for none. */
export function rowAt(chart: Internals, k: Mark, x: number) {
  if (k.rows?.holding) return holding(chart, k, x);
  const xs = xsOf(k);
  const i = upTo(xs, x) - 1;
  return xs[i] === x ? i : -1;
}
/** The row of a mark read by intervals that holds x with a value there, as chart.row() numbers it, or -1. */
export function heldRow(chart: Internals, k: Mark, x: number) {
  const i = holding(chart, k, x);
  return i < 0 || k.rows!.at(i) === undefined ? -1 : (k.rows!.row?.(i) ?? i);
}

export type Samples = ReadonlyMap<Mark, number | Sample | undefined>;
/** What each shown mark that reads at an x shows at this one, in the marks' space. */
export const sampled = (chart: Internals, x: number): Samples =>
  new Map(
    chart.marks().flatMap(k => {
      if (!k.sampleAtX) return [];
      if (!k.rows?.holding) return [[k, k.sampleAtX(x)] as const];
      const i = holding(chart, k, x);
      return [[k, i < 0 ? undefined : k.rows.at(i)] as const];
    }),
  );

/** An app's rows as text, each label and value through String(), so anything else it gives is written, not kept. */
const texted = (rows: ArrayLike<{ label?: unknown; value?: unknown } | undefined>) =>
  Array.from(rows, r => ({ label: String(r?.label), value: String(r?.value) }));

/**
 * A labelled mark's line for this sample: its reading, else `missing` (a dash by default), as the value; the value is
 * null where the row is left out. y is its reading in real units, undefined for a gap. A bar's line gives `held`, its row
 * as chart.row() numbers it, and takes that bar's own colour.
 */
export function lineOf(
  chart: Internals,
  t: Mode<'x'>,
  k: Mark,
  s: number | Sample | undefined,
  row?: number,
  paired?: (group: string) => number | undefined,
  near?: number | Sample,
  held?: number,
) {
  const value = reading(chart, k, s);
  const label = k.label!;
  const on = chart.yAxis(k);
  const band = typeof s === 'object' && s.band;
  const size = band ? Math.max(Math.abs(chart.real(on, s.y1)), Math.abs(chart.real(on, s.y2))) : undefined;
  // An edge that is not the row's before it was interpolated, off by up to the error of a row's own edge again.
  const slack = band && typeof near === 'object' ? 1 + +(s.y1 !== near.y1) + +(s.y2 !== near.y2) : 1;
  return {
    label,
    value:
      value === undefined
        ? gapOf(t.missing)
        : t.value(value, on, label, k.group ?? label, row, paired, size, slack),
    color: (held !== undefined && (k.options as { colors?: readonly string[] }).colors?.[held]) || k.color,
    y: value,
    axis: on,
    ...(held !== undefined && { mark: k, row: held }),
  };
}

/** A line's value as the table and "passed over" write it: one the tooltip leaves out is written plain, a gap as ''. */
export const written = (t: Mode<'x'>, l: ReturnType<typeof lineOf>) =>
  l.value ?? (l.y === undefined ? '' : t.plain ? t.plain(l.y, l.axis) : String(l.y));

/**
 * The text at x, in the marks' space as the tooltip shows it there: a title, then a line for each
 * shown mark with a label that reads its value at x, from `samples`. The mark of
 * `own` reads that row's own value, so two rows at one x read apart, and the other marks are paired with it. A mark read `atRows` gives its last row at x,
 * and no line where it has none or that row has no value; nor does a bar, read by its intervals, where none holds x.
 * A line whose value is null, or a gap where `missing` is null, is left out; `after`'s rows follow. `series` is what
 * `after` is given: each mark read, its row shown or not. A row of x with an error bar has its ends after its value,
 * and one with none has a line where its bar is drawn. With `marked` every line holds its mark, not only a bar's.
 */
export function atX(
  chart: Internals,
  t: Mode<'x'>,
  x: number,
  samples: Samples = sampled(chart, x),
  own?: { mark: Mark; row: number },
  marked = false,
): { title: string; rows: Line[]; series: TooltipSeries[] } {
  // First: a title may note the x that the values after it read.
  const args = titleArgs(chart, x);
  const title = t.title(...args);
  const rows: Line[] = [];
  const series: TooltipSeries[] = [];
  const words = t.interval?.();
  const add = (k: Mark, l: ReturnType<typeof lineOf>, span?: Interval) => {
    const { label, color, y, axis, row } = l;
    const mark = l.mark ?? (marked ? k : undefined);
    const ended = span && (y === undefined ? span.at !== undefined : l.value !== null);
    const value = ended ? withEnds(l.value ?? '', span, words) : l.value;
    series.push({ label, y: y ?? null, axis, visible: value !== null });
    if (value !== null) rows.push({ label, value, color, ...(mark && { mark, row }) });
  };
  const paired = own && ((g: string) => (g === (own.mark.group ?? own.mark.label) ? own.row : undefined));
  for (const k of chart.marks()) {
    if (!samples.has(k) || k.label === undefined) continue;
    const mine = k === own?.mark;
    const i = mine ? own.row : k.atRows || k.rows?.holding || t.spans ? rowAt(chart, k, x) : -1;
    const span = i < 0 ? undefined : t.spans?.(k, i);
    // A row with an error bar reads its own value, not the one a joined line draws across its gap.
    const s = mine || k.atRows || span ? (i < 0 ? undefined : kept(sampleOf(k, i))) : samples.get(k);
    const alone = span?.at !== undefined;
    if (s === undefined && !mine && !alone && (k.atRows || k.rows?.holding)) continue;
    const held = k.rows?.holding && (i < 0 ? -1 : (k.rows.row?.(i) ?? i));
    if (mine) add(k, lineOf(chart, t, k, s, own.row, undefined, undefined, held), span);
    else if (k.atRows) add(k, lineOf(chart, t, k, s, i, paired), span);
    else {
      const j = k.rows && typeof s === 'object' && s.band ? upTo(k.rows.x, x) - 1 : -1;
      const near = j < 0 ? undefined : k.rows!.at(j);
      add(k, lineOf(chart, t, k, s, undefined, undefined, near, held), span);
    }
  }
  // A copy, so what the app does to it reaches no report of the rows.
  const added = t.after?.(
    args[0],
    series.map(s => ({ ...s })),
  );
  if (Array.isArray(added)) rows.push(...texted(added));
  return { title, rows, series };
}

/**
 * What is hit, in mode 'nearest': the tooltip's text, with its title and rows where it has them and as the lines the live
 * region reads, its colour, and its values as cells; text an app wrote is one cell.
 */
export function nearest(chart: Internals, t: Mode<'nearest'>, hit: Hit & { mark: Mark }) {
  // A mark made of named parts, such as slices, is spoken for by the part that was hit.
  const part = hit.row === undefined ? undefined : hit.mark.entries?.[hit.row];
  const { label = '', color } = part ?? hit.mark;
  const on = chart.yAxis(hit.mark);
  const value = valueOf(hit, on);
  const args = [
    label,
    chart.real('x', hit.x),
    chart.real(on, value?.[1] === on ? value[0] : hit.y),
    hit.row,
    hit.mark.group ?? label,
  ] as const;
  const said: unknown = t.text(...args, on, hit);
  // Not checked: an app's text runs on a pointer move, where no caller could catch a throw.
  const shaped =
    typeof said === 'object' && said !== null && Array.isArray((said as TooltipText).rows)
      ? (said as TooltipText)
      : undefined;
  const title = shaped?.title === undefined ? undefined : String(shaped.title);
  const rows = shaped && texted(shaped.rows);
  const lines = rows ? [...(title === undefined ? [] : [title]), ...rows.map(spoken)] : [String(said)];
  const text = lines.join('\n');
  return {
    text,
    title,
    rows,
    lines,
    color: hit.color ?? color,
    cells: () => t.cells?.(...args) ?? [{ header: '', value: text }],
  };
}
