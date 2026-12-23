import { captures, idOf } from '../chart.js';
import { sameData, typed } from '../equal.js';
import type { Axis, Chart, Col, Feature, Internals, Mark } from '../types.js';

/** CSS pixels of the chart, from its left and its top: `x1 <= x2` and `y1 <= y2`. */
export type Box = { readonly x1: number; readonly x2: number; readonly y1: number; readonly y2: number };

/** Names an item in the one snapshot that gave it, and nothing in any other: not a key for a node, which `seriesId` and `row` make. */
export type GeometryKey = string & { readonly __geometry: unique symbol };

export type GeometryKind = 'bar' | 'bin' | 'dot' | 'point' | 'errorBar' | 'box' | 'candle' | 'cell';

/** One drawn part of a mark. */
export type GeometryItem = {
  readonly key: GeometryKey;
  readonly kind: GeometryKind;
  /** The mark's `group`, or its `label`; undefined for a mark with neither. */
  readonly seriesId: string | undefined;
  /** The body, where a node is anchored. */
  readonly box: Box;
  /** Everything the item paints, such as a candle with its wick. */
  readonly ink: Box;
  /** Whether `ink` touches the plot. */
  readonly inView: boolean;
  /** The row's own value as the app passes it, not a stack's running total; null for a member of a stack with no value. */
  readonly value: number | null;
  /** The index of the row, on an item made from one. */
  readonly row?: number;
  /** The id of the stack it is a segment of. */
  readonly stack?: string;
  /** The ends of a histogram's bin, in data values. */
  readonly x0?: number;
  readonly x1?: number;
};

/**
 * Where the chart laid its rows at one draw. It never changes: an update that moves something makes another. A mark's boxes
 * and values are made together, at the draw where a report listens and else when first read, which shows what was written
 * in place until then. The canvas paints them exactly; WebGL can paint an edge that falls on half a device pixel one
 * device pixel off.
 */
export type Geometry = {
  /** The items whose ink touches the plot, of one series or of all, in the order of the marks and their rows. */
  items(series?: string): readonly GeometryItem[];
  /** What a row drew, also off the plot; empty for a row that drew nothing. */
  keysOf(row: number, series?: string): readonly GeometryKey[];
  /** The rows behind an item; undefined for a key of another snapshot. */
  rowsOf(key: GeometryKey): ArrayLike<number> | undefined;
  /** An item's box; undefined for a key of another snapshot. */
  box(key: GeometryKey): Box | undefined;
  /** The box of what a row of a series drew, also off the plot; undefined where it drew nothing. */
  box(series: string, row: number): Box | undefined;
  /** The plot rectangle, inside the margins. */
  readonly plot: Box;
  /** How the chart moves to these boxes, in milliseconds and as a CSS timing function; null where it is there at once. */
  readonly transition: { readonly duration: number; readonly easing: string } | null;
};

export type GeometryReport = (geometry: Geometry | undefined) => void;

type Shown = ReturnType<NonNullable<Mark['boxes']>>;
/** `shown`: all a snapshot says of the mark's rows, sharing no memory with the app; null for a mark with no boxes, absent until made. */
type Drawn = { mark: Mark; origin: Mark; y: 1 | 2; shown?: Shown | null };
/** `frame`: every number the view is made of. */
type Taken = {
  frame: unknown[];
  axes: { axis: Axis; at: number; by: number; real: (v: number) => number }[];
  density: number;
  plot: Box;
  marks: Drawn[];
};

const take = (chart: Internals): Taken | undefined => {
  const laid = chart.laid();
  if (!laid || !laid.axes.length) return undefined;
  const { width, height } = chart.size();
  const { left, top, right, bottom } = chart.margin();
  const frame: unknown[] = [laid.density, width, height, left, top, right, bottom];
  const axes = laid.axes.map(([, a, { lo, hi }, at, by]) => {
    const from = a.from?.bind(a);
    const real = (v: number) => (from ? from(v, a) : v);
    frame.push(at, by, !from, real(lo), real(hi));
    return { axis: a, at, by, real };
  });
  return {
    frame,
    axes,
    density: laid.density,
    plot: Object.freeze({ x1: left, x2: width - right, y1: top, y2: height - bottom }),
    marks: chart
      .marks()
      .map(mark => ({ mark, origin: chart.origin(mark), y: chart.yAxis(mark) === 'y2' ? 2 : 1 })),
  };
};

const shownOf = ({ axes, density }: Taken, k: Drawn) => {
  if (k.shown !== undefined) return k.shown;
  const [x, y] = [axes[0]!, axes[k.y]!];
  const made = k.mark.boxes?.({ ox: x.at, kx: x.by, oy: y.at, ky: -y.by, dpr: density, aside: true });
  // Not slice(), which gives a view of the same memory on Node's Buffer.
  const copy = (v: Col) => (typed(v) ? new Float64Array(v) : Array.from(v));
  return (k.shown = made ? { ...made, value: copy(made.value) } : null);
};
const valueAt = (k: Drawn, valueAxis: 'x' | 'y') => (valueAxis === 'x' ? 0 : k.y);

const alike = (a: Mark, b: Mark) => a === b || sameData(a.options, b.options);

// Views of one memory read alike whatever was written there, so before anything is shown another view is new data.
const reviewed = (a: Mark, b: Mark) => {
  const [p, q] = [a.options, b.options] as Record<string, unknown>[];
  return Object.keys(p!).some(k => {
    const [v, w] = [p![k], q![k]];
    return v !== w && typed(v) && typed(w) && v.buffer === w.buffer;
  });
};

// The options are the app's live memory, so the rows are compared by what the snapshot shows of them.
const shows = (b: Taken, k: Drawn, o: Drawn) =>
  k.mark === o.mark ||
  (k.shown === undefined ? !reviewed(k.origin, o.origin) : sameData(k.shown, shownOf(b, o)));

// By the rows' values, as a function made anew says nothing of what it gives.
const converts = (a: Taken, b: Taken, k: Drawn) => {
  const other = (i: number) => !!b.axes[i]!.axis.from && a.axes[i]!.axis !== b.axes[i]!.axis;
  if (!other(0) && !other(k.y)) return true;
  const made = shownOf(a, k);
  const i = made ? valueAt(k, made.valueAxis) : undefined;
  if (i === undefined || !other(i)) return true;
  const [p, q] = [a.axes[i]!, b.axes[i]!];
  return Array.from(made!.value).every(v => !Number.isFinite(v) || Object.is(p.real(v), q.real(v)));
};

const same = (a: Taken, b: Taken) =>
  sameData(a.frame, b.frame) &&
  a.marks.length === b.marks.length &&
  a.marks.every((k, i) => {
    const o = b.marks[i]!;
    return (
      k.y === o.y &&
      k.mark.type === o.mark.type &&
      idOf(k.mark) === idOf(o.mark) &&
      alike(k.origin, o.origin) &&
      alike(k.mark, o.mark) &&
      shows(b, k, o) &&
      converts(a, b, k)
    );
  });

let made = 0;

const snapshot = (taken: Taken): Geometry => {
  const { axes, density, plot, marks } = taken;
  const id = String(++made);
  const boxes = (k: Drawn) => shownOf(taken, k);
  const drew = (k: Drawn, row: number) => {
    const edges = boxes(k)?.edges;
    return !!edges && Number.isInteger(row) && [0, 1, 2, 3].every(e => Number.isFinite(edges[row * 4 + e]));
  };
  const keyOf = (m: number, row: number) => `${id}:${m}:${row}` as GeometryKey;
  const find = (key: GeometryKey) => {
    const [of, m, row] = key.split(':');
    return of === id ? { k: marks[Number(m)]!, row: Number(row) } : undefined;
  };
  const boxOf = (k: Drawn, row: number): Box => {
    const [x1, y1, x2, y2] = boxes(k)!.edges.subarray(row * 4, row * 4 + 4);
    return Object.freeze({ x1: x1! / density, x2: x2! / density, y1: y1! / density, y2: y2! / density });
  };
  // A side of no length, such as a missing segment's, stands on a whole device pixel, up to half of one past the plot's edge.
  const meets = (a: number, b: number, lo: number, hi: number) => {
    const slack = b > a ? -1e-6 : 0.5 / density + 1e-6;
    return b >= lo - slack && a <= hi + slack;
  };
  const itemOf = (m: number, row: number): GeometryItem => {
    const k = marks[m]!;
    const { kind, value, valueAxis } = boxes(k)!;
    const box = boxOf(k, row);
    const v = value[row]!;
    const { stack } = k.origin.options as { stack?: string };
    return Object.freeze({
      key: keyOf(m, row),
      kind,
      seriesId: idOf(k.mark),
      box,
      ink: box,
      inView: meets(box.x1, box.x2, plot.x1, plot.x2) && meets(box.y1, box.y2, plot.y1, plot.y2),
      value: Number.isFinite(v) ? axes[valueAt(k, valueAxis)]!.real(v) : null,
      row,
      ...(stack !== undefined && { stack }),
    });
  };
  let all: readonly GeometryItem[] | undefined;
  const every = () => {
    if (all) return all;
    const items: GeometryItem[] = [];
    marks.forEach((k, m) => {
      const n = (boxes(k)?.edges.length ?? 0) / 4;
      for (let row = 0; row < n; row++) {
        const item = drew(k, row) && itemOf(m, row);
        if (item && item.inView) items.push(item);
      }
    });
    return (all = Object.freeze(items));
  };
  const keysOf = (row: number, series?: string) =>
    marks.flatMap((k, m) =>
      (series === undefined || idOf(k.mark) === series) && drew(k, row) ? [keyOf(m, row)] : [],
    );
  return Object.freeze<Geometry>({
    items: series => (series === undefined ? every() : every().filter(k => k.seriesId === series)),
    keysOf,
    rowsOf(key) {
      const at = find(key);
      return at && [at.row];
    },
    box(...[of, row]: [string, number?]) {
      const key = row === undefined ? (of as GeometryKey) : keysOf(row, of)[0];
      const at = key && find(key);
      return at ? boxOf(at.k, at.row) : undefined;
    },
    plot,
    transition: null,
  });
};

type Watch = { now(): Geometry | undefined; listened: boolean };
const watches = new WeakMap<Internals, Watch>();

const watch = (chart: Internals): Watch => {
  let taken: Taken | undefined;
  let last: { of: Taken; geometry: Geometry } | undefined;
  chart.onReport(() => {
    taken = take(chart);
    if (!taken) last = undefined;
  });
  const now = () => {
    if (!taken) return undefined;
    const { axes, marks } = taken;
    if (last && same(last.of, taken)) {
      // The snapshot goes on with the newest marks, so that the next compare finds them by identity.
      last.of.axes.forEach((a, i) => Object.assign(a, axes[i]));
      last.of.marks.forEach((k, i) => Object.assign(k, { mark: marks[i]!.mark, origin: marks[i]!.origin }));
    } else {
      last = { of: taken, geometry: snapshot(taken) };
      if (made.listened) for (const k of marks) shownOf(taken, k);
    }
    return last.geometry;
  };
  const made: Watch = { now, listened: false };
  watches.set(chart, made);
  return made;
};

/**
 * Keeps where the chart drew each row, which geometryOf() reads: put it in `use`. `report` gets the same snapshot
 * after the first draw and after each change that moves a box, never for a hover, and `undefined` once where the chart
 * has no geometry any more. Reports come in the order of `use`: put it before an onLayout() that reads geometryOf().
 * A mark made anew is compared by the boxes and values the snapshot shows, so another view of the same typed array is
 * new data only once its numbers were written over; with no report, before the snapshot is read, any other view is.
 */
export const geometry =
  (report?: GeometryReport): Feature =>
  chart => {
    const watched = watches.get(chart) ?? watch(chart);
    let told: Geometry | undefined;
    if (report) {
      watched.listened = true;
      chart.onReport(() => {
        const next = watched.now();
        if (next === told) return;
        told = next;
        report(next);
      });
    }
    return { destroy() {} };
  };

/**
 * Where the chart drew each row at its last draw, from the handle plot() gave; the same snapshot until something moves.
 * Undefined while it has no room to draw or no axes, once it is destroyed, and without geometry() in `use`.
 */
export const geometryOf = (chart: Chart | { readonly chart: Chart }): Geometry | undefined => {
  const internals = captures.get('chart' in chart ? chart.chart : chart)?.(true);
  return internals ? watches.get(internals)?.now() : undefined;
};
