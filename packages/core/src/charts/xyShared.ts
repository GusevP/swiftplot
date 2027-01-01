import type { spacing } from '../transforms.js';
import type { LineOptions } from '../marks/line.js';
import type { Col, DotShape, Mark, Span } from '../types.js';
import type { Base, BarText, LineProps } from './types.js';
import type { Assigned, Series } from './fields.js';

export type Placed = Series & { order?: number[] };

export type Spread = {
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

/** The options a `compare` does not go with. */
type Whole = { series?: unknown; stack?: boolean; y2?: unknown; cumulative?: boolean };

export type Points = { r: number; shape: DotShape };

type OnAxis = 'y' | 'y2' | undefined;

/** What the shared builder has worked out by the time it draws the series, for a part's `draw`. */
export type Drawing = {
  name: string;
  combo: boolean;
  assigned: Assigned;
  /** How many rows the data has. */
  length: number;
  /** Whether x is laid out as categories, one slot each. */
  slotted: boolean;
  lying: boolean;
  stacked: boolean;
  cumulative: boolean;
  /** The id of the stack each series stands in, with `group`. */
  stacks: string[] | undefined;
  colors: string[];
  /** The colour of each row of a series with a colour per row. */
  tints: (string[] | undefined)[];
  barWidth: number | undefined;
  barRadius: number;
  maxBarWidth: number | undefined;
  hoverColor: string | undefined;
  room: ReturnType<typeof spacing> | undefined;
  labels: boolean | ((v: number, source?: number) => string) | undefined;
  /** What `text` was given as an object. */
  shaped: BarText | undefined;
  /** Its `rotate`, `overlap` and `at`, as the marks are keyed. */
  rotate: BarText['rotate'];
  overlap: BarText['overlap'];
  textAt: BarText['at'];
  /** Whether a scatter draws ticks, each `radius` long. */
  ticked: boolean;
  radius: number;
  /** The radius of each dot, by series. */
  radii: Col[] | undefined;
  shapes: (string | undefined)[];
  alpha: number | undefined;
  ring: number | undefined;
  tickWidth: number | undefined;
  curve: NonNullable<LineProps<undefined>['curve']>;
  join: boolean | undefined;
  /** The fill of the lines as the chart was given it, and the paint made of it. */
  fill: unknown;
  shade: LineOptions['fill'];
  lineWidth: number;
  dashes: (number[] | null | undefined)[];
  dashFrom: number | undefined;
  /** Whether the rows are those of a `compare`, and whether the second series is the earlier one. */
  compared: boolean;
  prior: boolean;
  points: Points | undefined;
  /** The series before any running total. */
  placed: Placed[];
  /** Whether a sparkline's edge takes its margins from the fill. */
  cut: boolean;
  labelOf: (r: Series, i: number) => string;
  /** The opacity of series `i` where it is faded. */
  fade: (i: number) => number | undefined;
  number: (v: number) => string;
  formatOn: (axis: OnAxis) => (v: number) => string;
  /** Whether each series answers the pointer. */
  hits: boolean[];
  /** Whether series `i` is drawn as bars. */
  barred: (i: number) => boolean;
  /** The mark of series `i`, silenced where its `hit` is false. */
  answering: (i: number, m: Mark) => Mark;
};

/** The window from the first to the last slot whose value lies between two, both included. */
export type Slotted = (from: number, to: number) => Span | undefined;

/** What a kind brings to the shared builder, so that a chart without it carries none of its code. */
export type Parts = {
  /** Throws on a wrong `text`; gives it back where it is an object of options. */
  checkText?: (name: string, text: unknown) => BarText | undefined;
  categorical?: (
    assigned: Assigned,
    zone: string | false,
    long: boolean,
    locale: Base['locale'],
  ) => { categories: string[]; ys: Series[]; slots: ArrayLike<number>; between: Slotted };
  /** Throws on wrong `points`; gives them back where they are drawn. */
  checkPoints?: (name: string, points: LineProps<undefined>['points']) => Points | undefined;
  /** Throws on wrong `days` of a `compare`, or an option it does not go with; gives the days back. */
  checkCompare?: (name: string, p: Whole, days: unknown) => number;
  /** Throws on fields a `compare` cannot take. */
  checkCompared?: (name: string, assigned: Assigned) => void;
  /** The rows of a `compare`: the newest days, and those before them moved forward, with their own dates in `from`. */
  compared?: (s: Series, days: number, zone: string | false) => { ys: Series[]; from?: Float64Array };
  /** The mark of series `i`. */
  draw: (i: number, r: Placed, c: Drawing) => Mark;
  /** The paint of the lines' `fill`, made once for all of them. */
  shadeOf?: (fill: LineProps<undefined>['fill']) => LineOptions['fill'];
  /** The dots on its rows, given with `checkPoints`. */
  drawPoints?: (i: number, r: Placed, c: Drawing) => Mark;
  /** A dot on each series' last point with a value, for a sparkline. */
  lastDots?: (ys: Series[], colors: string[], stacked: boolean) => Mark[];
  /** Error bars of a series whose rows stand at `x`, `beside` other series or alone. */
  placeErrors?: (o: Spread, x: Col, beside: boolean) => Mark;
};

export const LINE_WIDTH = 2;
/** The radius of the dot on a sparkline's last point. */
export const LAST_RADIUS = 3;
/** The id of the earlier series of a `compare`. */
export const PREVIOUS = 'previous';

export const columns = (s: Series, cut: (c: Col) => Col) => ({
  y: cut(s.y),
  ...(s.low && { low: cut(s.low) }),
  ...(s.high && { high: cut(s.high) }),
});

/** Each series' values at the slot of its x in order, NaN where it has no row, the last row winning. */
export function laid(ys: Series[], order: ArrayLike<number>, x: Col): Series[] {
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
export function aligned(ys: Series[]): Series[] {
  const x = Float64Array.from(new Set(ys.flatMap(s => Array.from(s.x)))).sort();
  return laid(ys, x, x);
}

/** A series with the rows left out put back as missing, so that its rows are those of the data again. */
export function whole(s: { x: Col; y: Col }, rows: number[] | undefined, length: number): { x: Col; y: Col } {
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
