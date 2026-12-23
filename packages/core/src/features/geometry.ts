import { captures, idOf } from '../chart.js';
import { every as everyPair, sameData, typed } from '../equal.js';
import { layers } from '../gl.js';
import type { Axis, Chart, Col, Feature, Internals, Mark, MarkColumns } from '../types.js';
import { CURVE, moves } from './unprinted.js';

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
 * Where the chart laid its rows at one draw. It never changes: an update that moves something makes another. Boxes
 * are worked out when first read, from copies of the marks' columns: made at the draw where a report listens, and else as
 * a mark is first read, which shows what was written in place until then. The canvas paints them exactly; WebGL can paint
 * an edge that falls on half a device pixel one device pixel off.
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
  /**
   * How the chart goes to these boxes from those before, in milliseconds and as a CSS timing function: bars on the canvas
   * move, anything else cross-fades. Null where it is there at once: with no animation, on the first draw, after a resize or
   * a zoom, for updates that come faster than `duration`, and with marks on WebGL, unless those marks, the axes and the plot
   * are as they were. It stays as it was at the draw, though a focus or a resize can end the move early.
   */
  readonly transition: { readonly duration: number; readonly easing: string } | null;
};

export type GeometryReport = (geometry: Geometry | undefined) => void;

/**
 * The row of the data behind each row of a mark, NaN where there is none; true where the two are the same, and
 * undefined where they are not known.
 */
export type RowsOf = (mark: Mark) => Col | true | undefined;

/** All a snapshot reads of a mark, sharing no memory with the app; `edges` once a box was read. */
type Kept = { columns?: MarkColumns; options: object; origin: { stack?: string }; edges?: Float64Array };
/** `at`: the mark's row by the data's, once asked for. */
type Drawn = {
  mark: Mark;
  origin: Mark;
  y: 1 | 2;
  rows: ReturnType<RowsOf>;
  kept?: Kept;
  at?: Map<number, number>;
};
/** `frame`: every number the view is made of; `on`: whether a mark is on WebGL, none once the context is lost. */
type Taken = {
  chart: Internals;
  on?: (k: Mark) => boolean;
  frame: unknown[];
  axes: { axis: Axis; at: number; by: number; real: (v: number) => number }[];
  density: number;
  plot: Box;
  marks: Drawn[];
  transition: Geometry['transition'];
};

const take = (chart: Internals, rowsOf?: RowsOf): Taken | undefined => {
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
    chart,
    on: layers.get(chart.canvas),
    frame,
    axes,
    density: laid.density,
    plot: Object.freeze({ x1: left, x2: width - right, y1: top, y2: height - bottom }),
    marks: chart.marks().map(mark => {
      const origin = chart.origin(mark);
      return { mark, origin, y: chart.yAxis(mark) === 'y2' ? 2 : 1, rows: rowsOf?.(origin) };
    }),
    transition: null,
  };
};

// Not slice(), which gives a view of the same memory on Node's Buffer.
const copyOf = (v: Col): Col => (typed(v) ? new Float64Array(v) : Array.from(v));

/** Copies a mark's inputs once; `copies` lets marks that share a column share its copy. */
const keep = (k: Drawn, copies = new Map<Col, Col>()) => {
  if (k.kept) return k.kept;
  const copied = (v?: Col) => v && (copies.get(v) ?? copies.set(v, copyOf(v)).get(v));
  const columns = k.mark.inputs?.columns;
  return (k.kept = {
    columns:
      columns && (Object.fromEntries(Object.entries(columns).map(([c, v]) => [c, copied(v)])) as MarkColumns),
    options: { ...k.mark.options },
    origin: { ...k.origin.options },
  });
};

const edgesOf = ({ axes, density }: Taken, k: Drawn) => {
  const kept = keep(k);
  const [x, y] = [axes[0]!, axes[k.y]!];
  return (kept.edges ??=
    kept.columns &&
    k.mark.boxes?.({ ox: x.at, kx: x.by, oy: y.at, ky: -y.by, dpr: density }, kept.columns, kept.options));
};

const alike = (a: Mark, b: Mark) => a === b || sameData(a.options, b.options);

// Views of one memory read alike whatever was written there, so before anything is copied another view is new data.
const reviewed = (a: Mark, b: Mark) => {
  const [p, q] = [a.options, b.options] as Record<string, unknown>[];
  return Object.keys(p!).some(k => {
    const [v, w] = [p![k], q![k]];
    return v !== w && typed(v) && typed(w) && v.buffer === w.buffer;
  });
};

const settings = (o: object) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'object'));

const holds = ({ columns, options, origin }: Kept, { mark, origin: from }: Drawn) => {
  const next = mark.inputs?.columns;
  return (
    sameData(settings(origin), settings(from.options)) &&
    sameData(settings(options), settings(mark.options)) &&
    Object.keys(columns ?? {}).every(c => {
      const [v, w] = [columns![c], next?.[c]];
      return v && w ? everyPair(v, w, sameData) : v === w;
    })
  );
};

const unchanged = (k: Drawn, o: Drawn) =>
  k.mark === o.mark ||
  (k.kept
    ? holds(k.kept, o)
    : alike(k.origin, o.origin) && alike(k.mark, o.mark) && !reviewed(k.origin, o.origin));

// By the rows' values, as a function made anew says nothing of what it gives.
const converts = (a: Taken, b: Taken, k: Drawn) => {
  const { inputs } = k.mark;
  if (!inputs) return true;
  const i = inputs.valueAxis === 'x' ? 0 : k.y;
  const [p, q] = [a.axes[i]!, b.axes[i]!];
  if (!q.axis.from || p.axis === q.axis) return true;
  const { value } = k.kept?.columns ?? inputs.columns;
  for (let row = 0; row < value.length; row++) {
    const v = value[row]!;
    if (Number.isFinite(v) && !Object.is(p.real(v), q.real(v))) return false;
  }
  return true;
};

const sameRows = ({ mark, rows: a }: Drawn, { rows: b }: Drawn) =>
  !mark.inputs || a === b || (typeof a === 'object' && typeof b === 'object' && everyPair(a, b, Object.is));

const same = (a: Taken, b: Taken) =>
  sameData(a.frame, b.frame) &&
  a.marks.length === b.marks.length &&
  a.marks.every((k, i) => {
    const o = b.marks[i]!;
    return (
      k.y === o.y &&
      k.mark.type === o.mark.type &&
      idOf(k.mark) === idOf(o.mark) &&
      k.mark.inputs?.valueAxis === o.mark.inputs?.valueAxis &&
      sameRows(k, o) &&
      unchanged(k, o) &&
      converts(a, b, k)
    );
  });

const onLayer = ({ marks, on }: Taken) => marks.filter(k => on?.(k.mark));

// By all the options, as a mark need not give its columns.
const stays = (k: Drawn, o: Drawn) =>
  k.y === o.y &&
  (k.mark === o.mark ||
    (k.mark.type === o.mark.type &&
      alike(k.origin, o.origin) &&
      alike(k.mark, o.mark) &&
      (k.kept?.columns ? holds(k.kept, o) : !reviewed(k.origin, o.origin))));

/** Whether WebGL, which puts up any change at once, shows what it did: the same marks, each as many times, in the same view. */
const steady = (a: Taken, b: Taken) => {
  const [was, left] = [onLayer(a), onLayer(b)];
  if (!was.length && !left.length) return true;
  return (
    a.chart === b.chart &&
    was.length === left.length &&
    sameData(a.frame, b.frame) &&
    was.every(k => {
      const i = left.findIndex(o => stays(k, o));
      return i >= 0 && left.splice(i, 1);
    })
  );
};

/** Goes on with the newest marks after a draw that changed nothing, so that the next compare finds them by identity. */
const renew = (of: Taken, { axes, marks, on }: Taken) => {
  of.axes.forEach((a, i) => Object.assign(a, axes[i]));
  of.marks.forEach((k, i) => {
    const { mark, origin, rows } = marks[i]!;
    Object.assign(k, { mark, origin, rows });
  });
  of.on = on;
  return of;
};

const rowAt = ({ rows }: Drawn, i: number) => {
  const row = rows === true ? i : rows?.[i];
  return Number.isInteger(row) ? row : undefined;
};

/** The mark's row that draws `row` of the data. */
const drawnAt = (k: Drawn, row: number) => {
  if (!k.rows || rowAt(k, row) === row) return k.rows && row;
  k.at ??= new Map(Array.from(k.rows as Col, (r, i) => [r, i]));
  return Number.isInteger(row) ? k.at.get(row) : undefined;
};

let made = 0;

const snapshot = (taken: Taken): Geometry => {
  const { axes, density, plot, marks, transition } = taken;
  const id = String(++made);
  const drew = (k: Drawn, row: number) => {
    const edges = edgesOf(taken, k);
    return !!edges && Number.isInteger(row) && [0, 1, 2, 3].every(e => Number.isFinite(edges[row * 4 + e]));
  };
  const keyOf = (m: number, row: number) => `${id}:${m}:${row}` as GeometryKey;
  const find = (key: GeometryKey) => {
    const [of, m, row] = key.split(':');
    return of === id ? { k: marks[Number(m)]!, row: Number(row) } : undefined;
  };
  const boxOf = (k: Drawn, row: number): Box => {
    const [x1, y1, x2, y2] = edgesOf(taken, k)!.subarray(row * 4, row * 4 + 4);
    return Object.freeze({ x1: x1! / density, x2: x2! / density, y1: y1! / density, y2: y2! / density });
  };
  // A side of no length, such as a missing segment's, stands on a whole device pixel, up to half of one past the plot's edge.
  const meets = (a: number, b: number, lo: number, hi: number) => {
    const slack = b > a ? -1e-6 : 0.5 / density + 1e-6;
    return b >= lo - slack && a <= hi + slack;
  };
  const itemOf = (m: number, row: number): GeometryItem => {
    const k = marks[m]!;
    const { kind, valueAxis } = k.mark.inputs!;
    const box = boxOf(k, row);
    const { columns, origin } = keep(k);
    const v = columns!.value[row]!;
    const { stack } = origin;
    const from = rowAt(k, row);
    return Object.freeze({
      key: keyOf(m, row),
      kind,
      seriesId: idOf(k.mark),
      box,
      ink: box,
      inView: meets(box.x1, box.x2, plot.x1, plot.x2) && meets(box.y1, box.y2, plot.y1, plot.y2),
      value: Number.isFinite(v) ? axes[valueAxis === 'x' ? 0 : k.y]!.real(v) : null,
      ...(from !== undefined && { row: from }),
      ...(stack !== undefined && { stack }),
    });
  };
  let all: readonly GeometryItem[] | undefined;
  const every = () => {
    if (all) return all;
    const items: GeometryItem[] = [];
    marks.forEach((k, m) => {
      const n = (edgesOf(taken, k)?.length ?? 0) / 4;
      for (let row = 0; row < n; row++) {
        const item = drew(k, row) && itemOf(m, row);
        if (item && item.inView) items.push(item);
      }
    });
    return (all = Object.freeze(items));
  };
  const keysOf = (row: number, series?: string) =>
    marks.flatMap((k, m) => {
      if (!k.mark.boxes || (series !== undefined && idOf(k.mark) !== series)) return [];
      const at = drawnAt(k, row);
      return at !== undefined && drew(k, at) ? [keyOf(m, at)] : [];
    });
  return Object.freeze<Geometry>({
    items: series => (series === undefined ? every() : every().filter(k => k.seriesId === series)),
    keysOf,
    rowsOf(key) {
      const at = find(key);
      const row = at && rowAt(at.k, at.row);
      return row === undefined ? undefined : [row];
    },
    box(...[of, row]: [string, number?]) {
      const key = row === undefined ? (of as GeometryKey) : keysOf(row, of)[0];
      const at = key && find(key);
      return at ? boxOf(at.k, at.row) : undefined;
    },
    plot,
    transition,
  });
};

/** `listened`: a report in `use` hears each draw; `asked`: a prop of the chart hears each commit. */
type Watch = {
  rows?: RowsOf;
  /** Whether the rows are those of a build, which a spec's own in `use` do not replace. */
  built: boolean;
  listened: boolean;
  asked: boolean;
  /** Captures the draw on screen, or that there is none; `committed` where no other capture of the draw follows. */
  take(chart: Internals | undefined, committed: boolean): void;
  now(): Geometry | undefined;
};
const watches = new WeakMap<Internals, Watch>();

const watching = (rows?: RowsOf, built = false): Watch => {
  let taken: Taken | undefined;
  let last: { of: Taken; geometry: Geometry } | undefined;
  // The animation the last draw found, and what it says of the draws until the commit: an easy chart captures one twice.
  let seen: object | undefined;
  let hint: Geometry['transition'] = null;
  const made: Watch = {
    rows,
    built,
    listened: false,
    asked: false,
    take(chart, committed) {
      const before = taken;
      taken = chart && take(chart, made.rows);
      const run = chart && moves.get(chart);
      if (run !== seen)
        hint =
          run && before && taken && steady(before, taken)
            ? Object.freeze({ duration: run.duration, easing: CURVE })
            : null;
      seen = run;
      if (taken) {
        // A draw that changed nothing leaves the timing of the one before, also where no one has read that yet.
        if (before && (before.transition || hint) && same(before, taken)) taken = renew(before, taken);
        else taken.transition = hint;
      }
      if (committed) hint = null;
      if (!taken) last = undefined;
      else if (made.listened) made.now();
    },
    now() {
      if (!taken) return undefined;
      if (last?.of !== taken) {
        if (last && same(last.of, taken)) taken = renew(last.of, taken);
        else last = { of: taken, geometry: snapshot(taken) };
      }
      if (made.listened || made.asked) {
        const copies = new Map<Col, Col>();
        for (const k of last.of.marks) keep(k, copies);
      }
      return last.geometry;
    },
  };
  return made;
};

const watch = (chart: Internals, rows: RowsOf): Watch => {
  const made = watching(rows);
  chart.onReport(() => made.take(chart, true));
  watches.set(chart, made);
  return made;
};

const own: RowsOf = () => true;

/** geometry() with the rows of the data behind the marks', on a chart whose marks an easy chart made. */
const geometryOn =
  (report?: GeometryReport, rows?: RowsOf): Feature =>
  chart => {
    const watched = watches.get(chart) ?? watch(chart, own);
    if (rows && !watched.built) watched.rows = rows;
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

/** `onOverlayGeometry` is a wrapper's own, told before `onLayout`, and with whether an `onLayout` follows. */
type Reports = {
  onGeometry?: GeometryReport;
  onOverlayGeometry?: (geometry: Geometry | undefined, laying: boolean) => void;
};

/**
 * The geometry of an easy chart, one for all the charts its updates make: what it compares with and what each report
 * was told last outlive them.
 */
const geometryFor = (read: () => Reports) => {
  const made = watching(undefined, true);
  const told: { [K in keyof Reports]: Geometry } = {};
  const tell = (k: keyof Reports, ...more: boolean[]) => {
    const report = read()[k] as ((geometry: Geometry | undefined, ...more: boolean[]) => void) | undefined;
    const next = report && made.now();
    if (next === told[k]) return;
    told[k] = next;
    report?.(next, ...more);
  };
  /** Captures a draw. A chart made before the import was never opened. */
  const draw = (chart: Internals | undefined, rows: RowsOf | undefined, committed = false) => {
    made.rows = rows;
    if (chart) watches.set(chart, made);
    made.take(chart, committed);
  };
  return {
    /** Before the features of a new chart, so that those in `use` share this geometry. */
    open(chart: Internals) {
      watches.set(chart, made);
    },
    draw,
    /** Publishes the draw on screen with the rows of the build committed, before any code of the app runs. */
    commit(chart: Internals | undefined, rows: RowsOf | undefined, laying: boolean) {
      const { onGeometry, onOverlayGeometry } = read();
      made.asked = !!(onGeometry || onOverlayGeometry);
      draw(chart, rows, true);
      if (made.asked) made.now();
      tell('onOverlayGeometry', laying);
    },
    tell: () => tell('onGeometry'),
  };
};

/** What the easy charts reach geometry through. */
export const geometries = { on: geometryOn, for: geometryFor };

/**
 * Keeps where the chart drew each row, which geometryOf() reads: put it in `use`. `report` gets the same snapshot
 * after the first draw and after each change that moves a box, never for a hover, and `undefined` once where the chart
 * has no geometry any more. Reports come in the order of `use`: put it before an onLayout() that reads geometryOf().
 * With a report, each new snapshot copies the marks' columns, and a mark made anew is compared with those copies by
 * number, so another view of the same typed array is new data only once its numbers were written over. With none,
 * nothing is copied at a draw: a mark's columns are copied when the snapshot is first read for it, and until then any
 * other view of the same typed array is new data.
 */
export const geometry = (report?: GeometryReport): Feature => geometryOn(report);

/**
 * Where the chart drew each row at its last draw, from the handle that plot(), mount() or an easy chart gave; the same
 * snapshot until something moves. Undefined while it has no room to draw or no axes, once it is destroyed, and on
 * plot() without geometry() in `use`, which an easy chart's spec() brings. Its rows are those of an easy chart's data,
 * and on plot() and mount() the mark's own; an update() of plot() with another spec() keeps the rows of the first.
 */
export const geometryOf = (chart: Chart | { readonly chart: Chart }): Geometry | undefined => {
  const internals = captures.get('chart' in chart ? chart.chart : chart)?.(true);
  return internals ? watches.get(internals)?.now() : undefined;
};
