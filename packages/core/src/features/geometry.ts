import { captures, idOf } from '../chart.js';
import type { Built } from '../charts/controller.js';
import { every as everyPair, plain, sameData, typed } from '../equal.js';
import { layers, ownerOf } from '../gl.js';
import { footing, type Standing } from '../marks/bar.js';
import { num } from '../marks/common.js';
import { rimOf, type DotsOptions } from '../marks/dots.js';
import { spotOf, type ErrorBarsOptions } from '../marks/errorBars.js';
import { gapOf, laneOf } from '../marks/heatmap.js';
import type { TicksOptions } from '../marks/ticks.js';
import { from as raised } from '../scales/log.js';
import type { Axis, Chart, Col, Feature, Internals, Mark, MarkColumns, NullableCol } from '../types.js';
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
  /**
   * The body, where a node is anchored: of a dot the square its radius reaches, whatever its shape, of a tick its own
   * stroke, and of a row of a line or an area its marker, or with none a box of no size on the point. Of an error bar
   * from cap to cap and from end to end, of a candle from its open to its close, and of a box plot's box from its first
   * quartile to its third. Of a heatmap's cell without the gap beside it and, where there is none, as it lies between
   * device pixels: of cells that share a pixel, which shows the largest of them, each has its own.
   */
  readonly box: Box;
  /** Everything the item paints, such as a dot with its ring, a candle with its wick or a box with its whiskers. */
  readonly ink: Box;
  /** Whether `ink` touches the plot. */
  readonly inView: boolean;
  /**
   * The row's own value as the app passes it, not a stack's running total nor that of `cumulative`; of a histogram's bin
   * what its bar shows, of a candle its close, of a box its median, and of an error bar the value it stands on. Null for a
   * row with no value that a stack, a running total or an error bar still draws.
   */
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
 * Where the chart laid its rows at one draw. It never changes: a draw that differs makes another. Boxes are worked out
 * when first read, from copies of the marks' columns: made at the draw where a report listens, and else as a mark is first
 * read, which shows what was written in place until then. The canvas paints them exactly, but for a heatmap's cells with no
 * gap, which it puts on whole device pixels; WebGL can paint an edge that falls on half a device pixel one device pixel
 * off, and so the left or right of a candle or a box wherever it is off a whole one. Two flat shapes are boxed alike and
 * painted apart: WebGL gives a candle that closes where it opens no body, and the canvas a box plot's box of no height no
 * ends to its outline, 0.75 px less than its `ink` on each side.
 */
export type Geometry = {
  /**
   * The items whose ink touches the plot, of one series or of all, in the order of the marks and their rows. All are made at
   * the first call, which is slow on a heatmap of more than 100,000 cells: ask for those you need by `box()` there.
   */
  items(series?: string): readonly GeometryItem[];
  /**
   * What a row drew, also off the plot, an error bar after what it stands on; empty for a row that drew nothing,
   * such as one whose cell of a heatmap a later row has. The first call that asks for a row of a heatmapChart(), here
   * or of the others, goes through all of its data once.
   */
  keysOf(row: number, series?: string): readonly GeometryKey[];
  /**
   * The rows behind an item, in their order; undefined for a key of another snapshot. A histogram sorts its rows into
   * bins at the first call, and a box plot into boxes.
   */
  rowsOf(key: GeometryKey): ArrayLike<number> | undefined;
  /** An item's box; undefined for a key of another snapshot. */
  box(key: GeometryKey): Box | undefined;
  /** The box of what a row of a series drew, also off the plot and never its error bar's; undefined where it drew nothing else. */
  box(series: string, row: number): Box | undefined;
  /** The plot rectangle, inside the margins. */
  readonly plot: Box;
  /**
   * How the chart goes to these boxes from those before, in milliseconds and as a CSS timing function: bars on the canvas
   * move where nothing but bars changed, each series has as many as before and at most 2,000, and the chart draws within
   * 6 ms; anything else cross-fades. Null where it is there at once: with no animation, on the first draw, after a resize or
   * a zoom, for updates that come faster than `duration` or before the last animation has ended, and with marks on WebGL,
   * unless those marks, the axes and the plot are as they were; always null while a sankey is on WebGL. It stays as it was
   * at the draw, though a focus or a resize can end the move early.
   */
  readonly transition: { readonly duration: number; readonly easing: string } | null;
};

export type GeometryReport = (geometry: Geometry | undefined) => void;

/** The mark's row each row of the data goes to, below 0 for none, and the one of them the mark's row shows. */
type Owned = { at: Col; of(i: number): number | undefined };
/** What the build of an easy chart knows of the data behind a mark. */
type Behind = {
  /**
   * The row of the data behind each row of the mark: NaN where there is none, -1 where the mark's row is no item
   * either, and true where the two are the same. Left out where they are not known.
   */
  rows?: Col | true | Owned;
  /**
   * Kept beside the mark's columns: as `own` each row's value as the app gave it, where the mark's is another, and what
   * `group` reads.
   */
  columns?: { own?: Col; data?: Col; edges?: Col };
  /**
   * On a mark that makes each row from many: the one that holds a row of `columns.data`, below 0 for none. A geometry
   * held after the chart is gone keeps it: it closes over nothing of the build.
   */
  group?: (columns: MarkColumns, row: number) => number;
  /** In place of the mark's. */
  kind?: GeometryKind;
};
export type RowsOf = (mark: Mark) => Behind | undefined;

type Fields = Record<string, unknown>;
/**
 * What a snapshot holds of a mark, whose own options and functions can lead to the chart: `columns` are the app's until
 * `copied`, `edges` there once a box was read, `at` the mark's row by the data's once asked for. `grouped`, once asked
 * for: where each group starts and the last one ends, then the rows of the data, group by group.
 */
type Part = {
  id: string | undefined;
  kind?: GeometryKind;
  valueAxis?: 'x' | 'y' | null;
  boxes: Mark['boxes'];
  y: 1 | 2;
  rows: Behind['rows'];
  group: Behind['group'];
  columns?: MarkColumns;
  options: Fields;
  origin: Fields & { stack?: string };
  copied: boolean;
  edges?: ReturnType<Boxes>;
  at?: Map<number, number>;
  grouped?: Uint32Array;
};
/** All a snapshot is made of. It outlives its chart, so it holds nothing that leads to one. */
type Picture = {
  /** `lo <= hi`: the ends shown, in the marks' values, also of an axis that runs down. */
  axes: { at: number; by: number; lo: number; hi: number; real: (v: number) => number }[];
  density: number;
  plot: Box;
  parts: Part[];
  transition: Geometry['transition'];
  geometry?: Geometry;
};
/** `held`: what stands for the mark's WebGL buffers, on the layer now or not. */
type Drawn = {
  mark: Mark;
  origin: Mark;
  options: Fields;
  part: Part;
  /** The mark's own lists, by the names `part` has them or their copies under. */
  columns?: MarkColumns;
  held?: object;
};
/**
 * Copies of what WebGL buffers were filled from, by what stands for those: made at the draw that fills them where a report
 * listens, and gone with them.
 */
const sources = new WeakMap<object, Fields>();
/**
 * One draw, whole: only its picture can be that of an equal draw before. `frame`: every number the view is made of;
 * `on`: whether a mark is on WebGL, none once the context is lost.
 */
type Taken = {
  chart: Internals;
  on?: (k: Mark) => boolean;
  frame: unknown[];
  axes: Axis[];
  marks: Drawn[];
  picture: Picture;
};

const isList = (v: unknown): v is Col =>
  typeof v === 'object' && v !== null && typeof (v as Col).length === 'number';
const nested = (v: unknown): v is Fields => plain(v) && !isList(v);

/** An object's values without its functions, nor those of an object in it, such as a laid bar's slot. */
const inert = (o: object, deep = true): Fields =>
  Object.fromEntries(
    Object.entries(o)
      .filter(([, v]) => typeof v !== 'function')
      .map(([k, v]) => [k, deep && nested(v) ? inert(v, false) : v]),
  );

const flat = (o: Fields): Fields =>
  Object.fromEntries(
    Object.entries(o).flatMap(([k, v]) =>
      nested(v) ? Object.entries(v).map(([c, w]) => [`${k}.${c}`, w]) : [[k, v]],
    ),
  );

const settings = (o: object): Fields =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function'));

const itself = (v: number) => v;
// Apart from realOf(), whose scope would keep the axis it was given.
const through = (a: Axis) => (v: number) => a.from!(v, a);
/**
 * An easy chart's `format` and `scale` lead to the chart, so a log()'s own conversion is given the axis without them. An
 * app's may read any field, or know its axis by identity.
 */
const realOf = (a: Axis) =>
  !a.from ? itself : through(a.from === raised ? ({ ...a, format: undefined, scale: undefined } as Axis) : a);

type Boxes = NonNullable<Mark['boxes']>;

/** A box round each row's place, `across` CSS pixels to each side and `up` above and below: NaN for a row that draws nothing. */
const around = (
  { ox, kx, oy, ky, dpr }: Parameters<Boxes>[0],
  x: NullableCol,
  y: NullableCol,
  across: (i: number) => number,
  up = across,
) => {
  const box = new Float64Array(x.length * 4);
  for (let i = 0; i < x.length; i++) {
    const cx = ox + num(x, i) * kx;
    const cy = oy - num(y, i) * ky;
    const w = across(i) * dpr;
    const h = up(i) * dpr;
    box[i * 4] = cx - w;
    box[i * 4 + 1] = cy - h;
    box[i * 4 + 2] = cx + w;
    box[i * 4 + 3] = cy + h;
  }
  return box;
};

/** Of dots(), and of ticks(), which have no `r`. */
const dotBoxes: Boxes = (view, { x, value, r }, options) => {
  if (!r) {
    const { size, width = 1 } = options as TicksOptions;
    const [half, up] = size && width ? [width / 2, Math.abs(size)] : [NaN, NaN];
    return [
      around(
        view,
        x!,
        value,
        () => half,
        () => up,
      ),
    ];
  }
  const grown = (by: number) => around(view, x!, value, i => (r[i]! > 0 ? r[i]! + by : NaN));
  const rim = rimOf(options as DotsOptions);
  return rim > 0 ? [grown(0), grown(rim)] : [grown(0)];
};

/** The `inputs` of a mark, with those of errorBars(), which gives none: `among` where laid beside others or on bars. */
const inputsOf = (mark: Mark, origin: Mark): Mark['inputs'] => {
  // quiet() sets them to undefined: its mark is no item.
  if (mark.type !== 'errorBars' || 'inputs' in mark) return mark.inputs;
  const upright = 'x' in mark.options;
  const placeOf = ({ options }: Mark) => (options as { x?: Col; y?: Col })[upright ? 'x' : 'y'];
  const at = placeOf(mark);
  const { x1, x2, y1 = x1, y2 = x2, point: value = [] } = mark.options as { [name: string]: Col | undefined };
  if (!isList(at) || !isList(y1) || !isList(y2)) return undefined;
  const among = 'slot' in mark.options ? placeOf(origin) : undefined;
  return {
    kind: 'errorBar',
    valueAxis: upright ? 'y' : 'x',
    columns: { at, from: y1, to: y2, value, among },
  };
};

/** Of errorBars(), `among` the categories of those laid beside others or on bars. */
const errorBoxes: Boxes = (view, { at, from, to, among }, options) => {
  const o = options as ErrorBarsOptions & Standing;
  const upright = 'x' in o;
  const on = among && footing(o, among);
  const [by, bars] = [on?.place(view) ?? 0, on?.bars?.boxes(view)];
  const half = ((o.width ?? 1) * view.dpr) / 2;
  const box = new Float64Array(at!.length * 4).fill(NaN);
  const ink = box.slice();
  const own = { ...o, at: at!, upright };
  for (let i = 0; i < at!.length; i++) {
    const [p, cap] = spotOf(own, view, bars, by, i);
    const [a, b] = [num(from!, i), num(to!, i)].map(v =>
      upright ? view.oy - v * view.ky : view.ox + v * view.kx,
    );
    const [lo, hi] = [Math.min(a!, b!), Math.max(a!, b!)];
    // A stem of no length with no caps paints nothing.
    if (!Number.isFinite(p + lo + hi) || (!cap && lo === hi)) continue;
    const put = (list: Float64Array, side: number, end: number) =>
      list.set(
        upright ? [p - side, lo - end, p + side, hi + end] : [lo - end, p - side, hi + end, p + side],
        i * 4,
      );
    put(box, cap, 0);
    put(ink, Math.max(cap, half), cap && half);
  }
  return [box, ink];
};

const pointBoxes: Boxes = (view, { x, value, y = value, y1, marker }) => [
  around(view, x!, y, i => (y1 && !Number.isFinite(y1[i]) ? NaN : (marker?.[i] ?? 0))),
];

/** What a line or an area would give of its rows: each at the y it is drawn to, on a stack the top of its layer. */
const pointsOf = ({ type, options }: Mark, origin: Mark): Pick<Mark, 'inputs' | 'boxes'> | undefined => {
  if (type !== 'line' && type !== 'area') return undefined;
  const { x, y, y1, y2 = y } = options as { [K in 'x' | 'y' | 'y1' | 'y2']?: Col };
  if (!isList(x) || !isList(y2)) return undefined;
  const { y: value } = origin.options as { y?: Col };
  // Both edges of a stack's layer are finite wherever its top is.
  const columns = value ? { x, value, ...(value !== y2 && { y: y2 }) } : { x, value: y2, y1 };
  return { inputs: { kind: 'point', valueAxis: 'y', columns }, boxes: pointBoxes };
};

const sameList = (a: NullableCol, b: NullableCol) => a === b || everyPair(a, b, Object.is);

/** The radius of the marker drawn on each point of a line or an area, by where both are drawn. */
const markerOf = (chart: Internals, mark: Mark, { x, value, y = value }: MarkColumns) =>
  chart
    .marks()
    .find(
      k =>
        k.marker &&
        idOf(k) === idOf(mark) &&
        chart.yAxis(k) === chart.yAxis(mark) &&
        sameList(k.marker.x!, x!) &&
        sameList(k.marker.value, y),
    )?.marker!.r;

const take = (chart: Internals, rowsOf?: RowsOf): Taken | undefined => {
  const laid = chart.laid();
  if (!laid || !laid.axes.length) return undefined;
  const { width, height } = chart.size();
  const { left, top, right, bottom } = chart.margin();
  const frame: unknown[] = [laid.density, width, height, left, top, right, bottom];
  const axes = laid.axes.map(([, a, { lo, hi }, at, by]) => {
    const real = realOf(a);
    frame.push(at, by, !a.from, real(lo), real(hi));
    return { at, by, lo: Math.min(lo, hi), hi: Math.max(lo, hi), real };
  });
  const [on, held] = layers.get(chart.canvas) ?? [];
  const marks = chart.marks().map((mark): Drawn => {
    const origin = chart.origin(mark);
    const options = inert(mark.options);
    const points = pointsOf(mark, origin);
    const { inputs, boxes } = points ?? { inputs: inputsOf(mark, origin), boxes: mark.boxes };
    const { kind, valueAxis, columns } = inputs ?? {};
    const behind = rowsOf?.(origin) ?? {};
    const marker = points && markerOf(chart, mark, columns!);
    const part: Part = {
      id: idOf(mark),
      kind: behind.kind ?? kind,
      valueAxis,
      boxes: boxes ?? (kind === 'dot' ? dotBoxes : kind === 'errorBar' ? errorBoxes : undefined),
      y: chart.yAxis(mark) === 'y2' ? 2 : 1,
      rows: behind.rows,
      group: behind.group,
      columns: columns && { ...columns, ...behind.columns, ...(marker && { marker }) },
      options,
      origin: settings(origin.options),
      copied: false,
    };
    return { mark, origin, options, part, columns, held: held?.get(ownerOf(mark)) };
  });
  return {
    chart,
    on,
    frame,
    axes: laid.axes.map(([, a]) => a),
    marks,
    picture: {
      axes,
      density: laid.density,
      plot: Object.freeze({ x1: left, x2: width - right, y1: top, y2: height - bottom }),
      parts: marks.map(k => k.part),
      transition: null,
    },
  };
};

// Not slice(), which gives a view of the same memory on Node's Buffer.
const copyOf = (v: NullableCol): NullableCol => (typed(v) ? new Float64Array(v) : Array.from(v));

/** Copies each list once, so that marks that share a column share its copy. */
const copier = () => {
  const copies = new Map<NullableCol, NullableCol>();
  return (v: NullableCol) => copies.get(v) ?? copies.set(v, copyOf(v)).get(v)!;
};

const keep = (part: Part, copied = copier()) => {
  if (part.copied) return;
  const { columns } = part;
  part.columns =
    columns &&
    (Object.fromEntries(Object.entries(columns).map(([c, v]) => [c, v && copied(v)])) as MarkColumns);
  part.copied = true;
};

const edgesOf = ({ axes, density }: Picture, part: Part) => {
  keep(part);
  const [x, y] = [axes[0]!, axes[part.y]!];
  return (part.edges ??=
    part.columns &&
    part.boxes?.({ ox: x.at, kx: x.by, oy: y.at, ky: -y.by, dpr: density }, part.columns, part.options));
};

/** What places a mark's boxes. */
const placed = ({ part: { columns, options, origin } }: Drawn) =>
  flat({ columns, options: settings(options), origin });

const sourceOf = ({ held }: Drawn) => held && sources.get(held);

/** What WebGL draws a mark from, each list by its copy where there is one. */
const painted = (k: Drawn, copied = (v: NullableCol) => v): Fields => {
  const source = sourceOf(k);
  if (source) return source;
  const { mark, options, part, columns = {} } = k;
  const own = part.copied ? Object.entries(columns) : [];
  const read = (v: Col) => {
    const name = own.find(([, w]) => w === v)?.[0];
    return name === undefined ? copied(v) : part.columns![name];
  };
  // Not the lists in the options where the mark fixed what it made of them, as those may have been written over since.
  const lists = mark.gl?.source;
  const facts = lists ? Object.assign(settings(flat(options)), lists) : flat(options);
  return Object.fromEntries(Object.entries(facts).map(([k, v]) => [k, isList(v) ? read(v) : v]));
};

const sameFields = (a: Fields, b: Fields) => {
  const names = Object.keys(a);
  return (
    names.length === Object.keys(b).length &&
    names.every(k => {
      const [v, w] = [a[k], b[k]];
      return Object.hasOwn(b, k) && (isList(v) && isList(w) ? everyPair(v, w, sameData) : sameData(v, w));
    })
  );
};

// Views of one memory read alike whatever was written there, so before anything is copied another view is new data.
const reviewed = (a: object = {}, b: object = {}) =>
  Object.entries(a).some(([k, v]) => {
    const w = (b as Fields)[k];
    return v !== w && typed(v) && typed(w) && v.buffer === w.buffer;
  });

/** A mark that has stayed, with its buffers: one drawn from its lists again has what was written there since. */
const stayed = (a: Taken, b: Taken, k: Drawn, o: Drawn) =>
  a.chart === b.chart && k.mark === o.mark && k.held === o.held;

/** Whether a mark is the one before by value. Copies of that one's lists decide alone, as the app may have written over the lists since. */
const unchanged = (k: Drawn, o: Drawn, facts: (k: Drawn) => Fields, copied: boolean) =>
  sameFields(facts(k), facts(o)) && (copied || !reviewed(k.origin.options, o.origin.options));

// By the rows' values, as a function made anew says nothing of what it gives.
const converts = (a: Taken, b: Taken, { part: { valueAxis, columns, y } }: Drawn) => {
  if (!columns || !valueAxis) return true;
  const i = valueAxis === 'x' ? 0 : y;
  if (!b.axes[i]!.from || a.axes[i] === b.axes[i]) return true;
  const [p, q] = [a.picture.axes[i]!, b.picture.axes[i]!];
  const { value } = columns;
  for (let row = 0; row < value.length; row++) {
    const v = value[row]!;
    if (Number.isFinite(v) && !Object.is(p.real(v), q.real(v))) return false;
  }
  return true;
};

const listed = (rows: Behind['rows']) => (typeof rows === 'object' && !isList(rows) ? rows.at : rows);

const sameRows = ({ columns, rows }: Part, { rows: next }: Part) => {
  const [a, b] = [listed(rows), listed(next)];
  return (
    !columns || a === b || (typeof a === 'object' && typeof b === 'object' && everyPair(a, b, Object.is))
  );
};

const same = (a: Taken, b: Taken) =>
  sameData(a.frame, b.frame) &&
  a.marks.length === b.marks.length &&
  a.marks.every((k, i) => {
    const o = b.marks[i]!;
    const [p, q] = [k.part, o.part];
    return (
      p.y === q.y &&
      k.mark.type === o.mark.type &&
      p.id === q.id &&
      p.valueAxis === q.valueAxis &&
      sameRows(p, q) &&
      (p.copied || !reviewed(p.columns, q.columns)) &&
      // A line that stayed can have its markers drawn by another mark.
      sameData(p.columns?.marker, q.columns?.marker) &&
      (stayed(a, b, k, o) || unchanged(k, o, placed, p.copied)) &&
      converts(a, b, k)
    );
  });

const onLayer = ({ marks, on }: Taken) => marks.filter(k => on?.(k.mark));

/** Whether WebGL, which puts up any change at once, shows what it did: the same marks, each as many times, in the same view. */
const steady = (a: Taken, b: Taken) => {
  const [was, left] = [onLayer(a), onLayer(b)];
  if (!was.length && !left.length) return true;
  return (
    was.length === left.length &&
    sameData(a.frame, b.frame) &&
    was.every(k => {
      const copied = !!sourceOf(k) || (k.part.copied && !!k.part.columns);
      const i = left.findIndex(
        o =>
          k.part.y === o.part.y &&
          k.mark.type === o.mark.type &&
          (stayed(a, b, k, o) || unchanged(k, o, painted, copied)),
      );
      // Buffers with no source are filled at any draw, from what no copy tells.
      return k.mark.gl!.source?.length !== 0 && i >= 0 && left.splice(i, 1);
    })
  );
};

/** Gives a draw that changed nothing the picture of the one before, which reads its own columns from then on if none are copied. */
const adopt = (from: Taken, to: Taken) => {
  to.picture = from.picture;
  to.marks.forEach((k, i) => {
    const { part } = from.marks[i]!;
    const { rows, columns, options } = k.part;
    Object.assign(part, { rows }, !part.copied && { columns, options });
    k.part = part;
  });
};

const rowAt = ({ rows }: Part, i: number) => {
  const row = rows === true ? i : isList(rows) ? rows[i] : rows?.of(i);
  return Number.isInteger(row) ? row : undefined;
};

/** The mark's row that draws `row` of the data. */
const drawnAt = (k: Part, row: number) => {
  if (k.group) {
    keep(k);
    return k.group(k.columns!, row);
  }
  if (!k.rows || rowAt(k, row) === row) return k.rows && row;
  if (k.rows === true) return undefined;
  if (!isList(k.rows)) return k.rows.of(k.rows.at[row]!) === row ? k.rows.at[row] : undefined;
  k.at ??= new Map(Array.from(k.rows, (r, i) => [r, i]));
  return Number.isInteger(row) ? k.at.get(row) : undefined;
};

/** The rows of the data that row `i` of a mark is made from, all sorted into one list at the first call. */
const groupAt = (k: Part, i: number) => {
  if (!k.grouped) {
    keep(k);
    const { value, data } = k.columns!;
    const [n, rows] = [value.length, data!.length];
    const sorted = (k.grouped = new Uint32Array(n + 1 + rows));
    const of = (row: number) => k.group!(k.columns!, row);
    for (let row = 0; row < rows; row++) {
      const g = of(row);
      if (g >= 0) sorted[g]!++;
    }
    let end = n + 1;
    for (let g = 0; g < n; g++) sorted[g] = end += sorted[g]!;
    sorted[n] = end;
    // From the last row back, so that each group's end comes down to its start.
    for (let row = rows - 1; row >= 0; row--) {
      const g = of(row);
      if (g >= 0) sorted[--sorted[g]!] = row;
    }
  }
  return k.grouped.slice(k.grouped[i], k.grouped[i + 1]);
};

const sidesOf = ([box]: ReturnType<Boxes>, row: number) =>
  typeof box === 'function' ? box(row) : box.subarray(row * 4, row * 4 + 4);

let made = 0;

const snapshot = (picture: Picture): Geometry => {
  const { axes, density, plot, parts, transition } = picture;
  const id = String(++made);
  const drew = (k: Part, row: number) => {
    // A negative one would count from the end of the boxes.
    if (!Number.isInteger(row) || row < 0) return false;
    const edges = edgesOf(picture, k);
    const sides = edges && sidesOf(edges, row);
    return (
      !!sides &&
      (k.rows as Col | undefined)?.[row] !== -1 &&
      [0, 1, 2, 3].every(e => Number.isFinite(sides[e]))
    );
  };
  const keyOf = (m: number, row: number) => `${id}:${m}:${row}` as GeometryKey;
  const find = (key: GeometryKey) => {
    const [of, m, row] = key.split(':');
    return of === id ? { k: parts[Number(m)]!, row: Number(row) } : undefined;
  };
  const boxOf = (edges: ReturnType<Boxes>, row: number): Box => {
    const { 0: x1, 1: y1, 2: x2, 3: y2 } = sidesOf(edges, row);
    return Object.freeze({ x1: x1! / density, x2: x2! / density, y1: y1! / density, y2: y2! / density });
  };
  // A bar's side of no length, such as a missing segment's, stands on a whole device pixel, up to half of one past the plot's edge.
  const meets = (a: number, b: number, lo: number, hi: number) => {
    const slack = b > a ? -1e-6 : 0.5 / density + 1e-6;
    return b >= lo - slack && a <= hi + slack;
  };
  // By the values, as the pixel of a time in ms is a difference of numbers so large that its rounding shows. The 0.01 px
  // are for the values' own: a Float32Array's, or shares that add up to just over 1.
  const holds = ({ by, lo, hi }: Picture['axes'][number], v: number) => {
    const scale = Math.abs(by) / density;
    return !((v - lo) * scale < -0.01 || (v - hi) * scale > 0.01);
  };
  /**
   * Whether more than 0.01 px of cell i of a grid is between the ends shown, or half of a smaller one. Counted from the
   * grid's start, as a small part of a cell added to a time in ms is lost.
   */
  const spans = ({ by, lo, hi }: Picture['axes'][number], ends: NullableCol, i: number) => {
    const [from, step] = laneOf(ends, 0, 1);
    const [a, b] = [i * step, (i + 1) * step];
    const shown = Math.min(Math.max(a, b), hi - from) - Math.max(Math.min(a, b), lo - from);
    return shown > Math.min((0.01 * density) / Math.abs(by), Math.abs(step) / 2);
  };
  const shows = (k: Part, row: number, { x1, x2, y1, y2 }: Box) => {
    if (k.kind === 'cell') {
      const { x, y } = k.columns!;
      const [across, up] = [axes[0]!, axes[k.y]!];
      if (!spans(across, x!, row % x![2]!) || !spans(up, y!, Math.floor(row / x![2]!))) return false;
      // Only a gap keeps the ink of a cell in the plot out of it, and pixels of times in ms can be off by a small cell's size.
      if (!gapOf(laneOf(x!, 0, across.by)[1], laneOf(y!, 0, up.by)[1], density)) return true;
    }
    if (k.kind !== 'point') return meets(x1, x2, plot.x1, plot.x2) && meets(y1, y2, plot.y1, plot.y2);
    const { x, value, y = value } = k.columns!;
    return (
      (holds(axes[0]!, x![row]!) || (x2 > x1 && meets(x1, x2, plot.x1, plot.x2))) &&
      (holds(axes[k.y]!, y[row]!) || (y2 > y1 && meets(y1, y2, plot.y1, plot.y2)))
    );
  };
  const itemOf = (m: number, row: number): GeometryItem => {
    const k = parts[m]!;
    const edges = edgesOf(picture, k)!;
    const box = boxOf(edges, row);
    const ink = edges[1] ? boxOf([edges[1]], row) : box;
    const { value, own, x1, x2 } = k.columns!;
    const v = (own ?? value)[row]!;
    const real = own || !k.valueAxis ? itself : axes[k.valueAxis === 'x' ? 0 : k.y]!.real;
    const { stack } = k.origin;
    const from = rowAt(k, row);
    return Object.freeze({
      key: keyOf(m, row),
      kind: k.kind!,
      seriesId: k.id,
      box,
      ink,
      inView: shows(k, row, ink),
      value: Number.isFinite(v) ? real(v) : null,
      ...(from !== undefined && { row: from }),
      ...(stack !== undefined && { stack }),
      ...(k.kind === 'bin' && { x0: x1![row]!, x1: x2![row]! }),
    });
  };
  let all: readonly GeometryItem[] | undefined;
  const every = () => {
    if (all) return all;
    const items: GeometryItem[] = [];
    parts.forEach((k, m) => {
      const box = edgesOf(picture, k)?.[0] ?? [];
      const n = typeof box === 'function' ? k.columns!.value.length : box.length / 4;
      for (let row = 0; row < n; row++) {
        const item = drew(k, row) && itemOf(m, row);
        if (item && item.inView) items.push(item);
      }
    });
    return (all = Object.freeze(items));
  };
  /** The marks in the order of keysOf(): an error bar after the last of its series that it can stand on. */
  let order: number[] | undefined;
  const ordered = () => {
    if (order) return order;
    const after = parts.map((k, m) => {
      if (k.kind !== 'errorBar') return m;
      const on = parts.findLastIndex(o => o.id === k.id && o.kind && o.kind !== 'errorBar');
      return (on < 0 ? m : on) + 0.5;
    });
    return (order = after.map((_, m) => m).sort((a, b) => after[a]! - after[b]!));
  };
  const keysOf = (row: number, series?: string, bare = false) =>
    ordered().flatMap(m => {
      const k = parts[m]!;
      if (!k.boxes || (series !== undefined && k.id !== series) || (bare && k.kind === 'errorBar')) return [];
      const at = drawnAt(k, row);
      return at !== undefined && drew(k, at) ? [keyOf(m, at)] : [];
    });
  return Object.freeze<Geometry>({
    items: series => (series === undefined ? every() : every().filter(k => k.seriesId === series)),
    keysOf: (row, series) => keysOf(row, series),
    rowsOf(key) {
      const at = find(key);
      if (at?.k.group) return groupAt(at.k, at.row);
      const row = at && rowAt(at.k, at.row);
      return row === undefined ? undefined : [row];
    },
    box(...[of, row]: [string, number?]) {
      const key = row === undefined ? (of as GeometryKey) : keysOf(row, of, true)[0];
      const at = key && find(key);
      return at ? boxOf(edgesOf(picture, at.k)!, at.row) : undefined;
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
  let last: Taken | undefined;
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
        if (before && (before.picture.transition || hint) && same(before, taken)) adopt(before, taken);
        else taken.picture.transition = hint;
      }
      if (committed) hint = null;
      if (!taken) last = undefined;
      else if (made.listened) made.now();
    },
    now() {
      if (!taken) return undefined;
      if (last && last.picture !== taken.picture && same(last, taken)) adopt(last, taken);
      last = taken;
      if (made.listened || made.asked) {
        const copied = copier();
        for (const k of taken.marks) keep(k.part, copied);
        for (const k of onLayer(taken))
          if (k.held && !sources.has(k.held)) sources.set(k.held, painted(k, copied));
      }
      return (taken.picture.geometry ??= snapshot(taken.picture));
    },
  };
  return made;
};

const own: RowsOf = () => ({ rows: true });

const watch = (chart: Internals): Watch => {
  const made = watching(own);
  chart.onReport(() => made.take(chart, true));
  watches.set(chart, made);
  return made;
};

/**
 * A build's rows and values, for the marks it made alone: in its spec an app can put another under the key of one, which
 * has them still where it is of the same type, as the same mark in another colour. Listed at once, as the app can write
 * to the spec's own list.
 */
const rowsIn = ({ rowsOf, options }: Pick<Built, 'options' | 'rowsOf'>): RowsOf => {
  const made = options.marks.map(k => [k.key, k.type]);
  return mark =>
    made.some(([key, type]) => key === mark.key && type === mark.type) ? rowsOf?.(mark) : undefined;
};

/** geometry() with the rows of the data behind the marks', on a chart whose marks an easy chart made. */
const geometryOn = (report?: GeometryReport, build?: Parameters<typeof rowsIn>[0]): Feature => {
  const rows = build && rowsIn(build);
  return chart => {
    const watched = watches.get(chart) ?? watch(chart);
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

/** The columns of an easy chart, and with a row left out for having no x the rows of the data that theirs are. */
type Fielded = { ys: { x: Col; y: Col }[]; rows?: number[] };
const combos = new WeakMap<Fielded, { rows?: Col; own: Col[] }>();
/**
 * Behind the bars of a combo, which number their rows as the data does: `i` is the series whose values are running totals,
 * below 0 for none. The lists are made once for each `assigned`.
 */
const comboRows = (
  assigned: Fielded,
  i: number,
  length: number,
  whole: (s: { x: Col; y: Col }, rows: number[] | undefined, length: number) => { y: Col },
): Behind => {
  const { rows: kept, ys } = assigned;
  const made = combos.get(assigned) ?? { own: [] };
  combos.set(assigned, made);
  if (kept && !made.rows) {
    // whole() lays a row with no place on x at another's, where a stack would give it an item.
    const at = (made.rows = new Float64Array(length).fill(-1));
    for (const row of kept) at[row] = row;
  }
  const own = i < 0 ? undefined : (made.own[i] ??= whole(ys[i]!, kept, length).y);
  return { rows: made.rows ?? true, columns: { own } };
};

/** What the easy charts reach geometry through. */
export const geometries = { on: geometryOn, for: geometryFor, combo: comboRows };

/**
 * Keeps where the chart drew each row, which geometryOf() reads: put it in `use`. `report` gets the same snapshot
 * after the first draw and after each change that moves a box or what it stands for, never for a hover, and `undefined`
 * once where the chart has no geometry any more. Reports come in the order of `use`: put it before an onLayout() that
 * reads geometryOf(). With a report, each new snapshot copies the marks' columns, and a mark made anew is compared with those copies by
 * number, so another view of the same typed array is new data only once its numbers were written over. With none,
 * nothing is copied at a draw: a mark's columns are copied when the snapshot is first read for it, and until then any
 * other view of the same typed array is new data.
 */
export const geometry = (report?: GeometryReport): Feature => geometryOn(report);

/**
 * Where the chart drew each row at its last draw, from the handle that plot(), mount() or an easy chart gave; the same
 * snapshot until a draw differs. Undefined while it has no room to draw or no axes, once it is destroyed, and on
 * plot() without geometry() in `use`, which an easy chart's spec() brings. Its rows are those of an easy chart's data, on
 * mount() the mark's own, and on plot() too but with an easy chart's spec(): those of the first spec's data, which an update()
 * with another spec() does not change.
 */
export const geometryOf = (chart: Chart | { readonly chart: Chart }): Geometry | undefined => {
  const internals = captures.get('chart' in chart ? chart.chart : chart)?.(true);
  return internals ? watches.get(internals)?.now() : undefined;
};
