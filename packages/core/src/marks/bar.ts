import { arranger } from '../arrange.js';
import { annotate, CROWD, turned, type Crowd } from '../labels.js';
import { glLayer, rgba, webgl } from '../gl.js';
import { inkOn, painter, paintedAt, stops, type Paint } from '../paint.js';
import { bands, spacing, stack } from '../transforms.js';
import type { Col, Hit, Label, Mark, MarkColumns, NullableCol, Prepared, View } from '../types.js';
import { base, inside, middle, num, stackKey, toBox, upTo, widthOf } from './common.js';
import type { Common } from './common.js';
import { barsDrawn, hoverColorOf, movePick, pickedRow } from './hovered.js';
import {
  across,
  capped,
  columns,
  cutTo,
  focused,
  gpuRows,
  pitch,
  slid,
  type Blend,
  type Part,
  type Slot,
} from './rects.js';
import { Path } from '../blank.js';

/**
 * One rectangle per row, from (x1, y1) to (x2, y2) in data units; either pair may be in any order.
 * A single `y` (or `x`) stands for a pair that starts at zero. On the canvas blended bars are
 * filled one at a time.
 */
export type BarOptions = Common & {
  /** Fills the bars with something other than their colour; a blend runs over each bar, and an upright one on an unstacked `y` bar from its value end to the baseline. */
  fill?: Paint;
  /** Rounds by so many CSS pixels the value end of a bar from zero, or every corner of any other; in a stack, only the outer end of its last member on each side of zero. An end the plot's edge cuts stays square, and so do WebGL bars. */
  radius?: number;
  /** Takes so many CSS pixels off the side of each bar, to set touching bars apart; a bar keeps a pixel. */
  gap?: number;
  /** Writes a label at the value end of each bar, from its row and value; a stack gets one, its shown members' net sum. An empty string writes none. */
  text?: (i: number, value: number) => string;
  /**
   * Turns each label so many degrees clockwise on the screen, from -90 to 90: a quarter turn stands on the bar's middle,
   * any other angle starts at its end and runs away from it. Level when 0. @default 0
   */
  textRotate?: number;
  /**
   * Where each row's label stands along the value axis in data units, such as the far end of its error bar; a row whose
   * place is missing or not beyond its bar's end, and a stack of more than one bar, writes at the bar's end.
   */
  textAt?: NullableCol;
  /**
   * `'drop'`: of two labels that meet, the lower is left out, as on 0.17. Left out, the labels of every bar of the chart
   * laid in a stack or a dodge are all level, all turned -90 (upright bars only) or none, as their slots allow; with
   * `textRotate`, at that angle or none. The chart's edge and a rule's or a zone's text still leave a single label out.
   * Anything else throws.
   */
  textOverlap?: 'drop';
  /**
   * The value alone as `text` writes it, which the labels' layout may call with the value axis' ends to find the widest
   * label; without it, only the labels written are measured. Anything but a function throws.
   */
  textFormat?: (value: number) => string;
  /** Lays the bars down: x holds the values, and with `stack` or `dodge`, y holds the categories. @default false */
  horizontal?: boolean;
  /** A CSS colour per row, in place of `color`; a list of another length throws. A `fill` colour still wins over it. */
  colors?: readonly string[];
  /** A CSS colour for the one bar that `hoverFocus()` or `hover()` lights, under the pointer or at the point `a11y()`'s keys chose, in place of its own colour and `fill`; the rest dim to `dim` as without it. Anything but a string throws. */
  hoverColor?: string;
  /** The most a bar may be across in CSS pixels, its height when it lies: a wider one shrinks about its middle, and dodged bars about their category's, so they stay touching. The least among the shown bars of one dodge or stack holds for all of them. A bar keeps a pixel; a width that is negative, infinite or not a number throws. */
  maxWidth?: number;
} & (
    | ((
        | {
            /** One end of each bar along x, in data units. */
            x1: NullableCol;
            /** The other end of each bar along x. */
            x2: NullableCol;
          }
        | {
            /** Where each bar ends along x; it starts at zero. */
            x: NullableCol;
          }
      ) &
        (
          | {
              /** One end of each bar along y, in data units. */
              y1: NullableCol;
              /** The other end of each bar along y. */
              y2: NullableCol;
            }
          | {
              /** Where each bar ends along y; it starts at zero. */
              y: NullableCol;
            }
        ) & { stack?: never; dodge?: never; width?: never })
    | ({
        /** The place of each bar's category on a band axis; with `horizontal`, each bar's value. */
        x: NullableCol;
        /** Each bar's value; with `horizontal`, the place of each bar's category on a band axis. */
        y: NullableCol;
        /** How much of the category axis the bars of one place take together, in data units. @default 0.8 */
        width?: number;
      } & (
        | {
            /** Bars with the same id are stacked over one another, in the order listed, among those shown. */
            stack: string;
            /** Stands this stack in the dodge of that id, one place for the whole stack beside the other stacks and bars of the dodge. */
            dodge?: string;
          }
        | {
            /** Bars with the same id stand side by side in their category, in the order listed, among those shown. */
            dodge: string;
            stack?: never;
          }
      ))
  );

type Arranged = Common & {
  x: Col;
  y: Col;
  stack?: string;
  dodge?: string;
  width?: number;
  text?: BarOptions['text'];
  textRotate?: number;
  textAt?: Col;
  textOverlap?: 'drop';
  textFormat?: (value: number) => string;
  horizontal?: boolean;
  colors?: BarOptions['colors'];
  hoverColor?: string;
  maxWidth?: number;
};

/** A laid bar knows its slot, which it shrinks with under its `maxWidth`. */
export type Laid = BarOptions & { slot?: Slot & { step: () => number } };

/** `on`: for a stack, the member each row's label ends in, by index into `members`. */
type Said = {
  text: NonNullable<BarOptions['text']>;
  at: Col;
  value: Col;
  from?: Col;
  on?: { k: Uint32Array; members: BarOptions[] };
  rotate?: number;
  cap?: NullableCol;
  drop?: 'drop';
  format?: (value: number) => string;
};

/** Throws unless a label's angle is a number from -90 to 90 and its overlap `'drop'`, each where given. */
export function labelling(rotate: unknown, overlap: unknown, turn: string, drop: string) {
  if (rotate !== undefined && !(typeof rotate === 'number' && Math.abs(rotate) <= 90))
    throw new RangeError(`${turn} takes -90 to 90`);
  if (overlap !== undefined && overlap !== 'drop') throw new RangeError(`${drop} takes 'drop'`);
}

/** What a label or a note on a bar is read against: the bar's paint where the text's middle is, at the mark's opacity. */
export const ground = (
  o: BarOptions | Arranged,
  i: number,
  view: Pick<View, 'ctx' | 'oy'>,
  box: number[],
  x: number,
  y: number,
): Ground => [
  paintedAt(view.ctx, 'fill' in o ? o.fill : undefined, o.colors?.[i] ?? o.color)(
    box,
    x,
    y,
    'y' in o ? view.oy : undefined,
  ),
  o.alpha ?? 1,
];
export type Ground = [color: string, opacity: number];

/**
 * The runs of rows of one colour. A later run lies over an earlier one on both renderers, as hit() reads them; a run
 * paints a pixel once.
 * ponytail: a run is a fill, or a WebGL draw, so alternating colours are one per bar; a colour attribute would make it one.
 */
export const runsOf = (n: number, color: string, colors?: readonly string[]) => {
  const runs: [from: number, count: number, color: string][] = colors ? [] : [[0, n, color]];
  for (let i = 0; colors && i < n; i++) {
    const c = colors[i]!;
    const last = runs.at(-1);
    if (last?.[2] === c) last[1]++;
    else runs.push([i, 1, c]);
  }
  return runs;
};

/** The row of these bars to draw in their `hoverColor`; with `row`, the one the chart focuses, only if it is that. */
export const hoveredRow = (o: BarOptions | Arranged, { ctx }: Pick<View, 'ctx'>, n: number, row = n) => {
  const at = o.hoverColor === undefined ? undefined : pickedRow(ctx.canvas, o);
  return at !== undefined && at < n && (row >= n || row === at) ? at : undefined;
};
type Strength = (row: number) => number;

/** The strength each member of a stack last drew its rows at, by its laid options, for a total written on another member. */
const strengths = new WeakMap<BarOptions | Arranged, Strength>();

/** The strength paint() and select() last drew each row at, the chart's dim included; kept for the totals unless aside. */
const drawing = (o: BarOptions, n: number, aside?: boolean) => {
  let at: Strength = () => 1;
  const set = (s: Strength) => {
    at = s;
    if (!aside) strengths.set(o, s);
  };
  return {
    at: (i: number) => at(i),
    paint: (k: number, row?: number, rest = 1) =>
      set(i => k * (row === undefined ? rest : row >= n || i === row ? 1 : rest)),
    select: (rows: readonly number[]) => {
      const [was, lifted] = [at, new Set(rows)];
      set(i => (lifted.has(i) ? 1 : was(i)));
    },
  };
};

/** Each stack, and each bar of a dodge with no stack, takes a slot of its own in each category. */
const arranged = (members: readonly Arranged[]) => {
  const slots: number[][] = [];
  const stacks = new Map<string, number[]>();
  members.forEach((m, i) => {
    const key = m.stack === undefined ? undefined : stackKey('', m);
    const slot = key === undefined ? undefined : stacks.get(key);
    if (slot) return void slot.push(i);
    slots.push([i]);
    if (key !== undefined) stacks.set(key, slots.at(-1)!);
  });
  const drawn: Mark[] = [];
  const caps = members.flatMap(m => (m.maxWidth === undefined ? [] : [m.maxWidth]));
  const cap = caps.length ? Math.min(...caps) : undefined;
  // Dodged series share their category column: its sort for the step is done once.
  const steps = new Map<Col, number>();
  const step = (at: Col) => steps.get(at) ?? steps.set(at, spacing(at, Infinity).gap).get(at)!;
  slots.forEach((slot, s) =>
    laidIn(
      slot.map(i => members[i]!),
      s,
      slots.length,
      step,
      cap,
    ).forEach((d, k) => (drawn[slot[k]!] = d)),
  );
  return drawn;
};

/** The values a stack adds up: a row whose place is missing draws nothing, so it gives none. */
const placed = (value: Col, at: Col): Col => {
  for (let i = 0; i < value.length; i++)
    if (!Number.isFinite(at[i]))
      return Float64Array.from(value, (_, j) => (Number.isFinite(at[j]) ? num(value, j) : NaN));
  return value;
};

const laidIn = (
  members: readonly Arranged[],
  slot: number,
  of: number,
  step: (at: Col) => number,
  maxWidth?: number,
) => {
  const lying = !!members[0]?.horizontal;
  const piled = members[0]?.stack !== undefined;
  const values = members.map(m => {
    const [value, at] = lying ? [m.x, m.y] : [m.y, m.x];
    return piled ? placed(value, at) : value;
  });
  const stacked = piled && stack(values);
  const lead = stacked && members.find(m => m.text);
  const text = lead && lead.text;
  const shaped = members.map((m, i) => {
    const { x, y, stack: _, dodge: __, width, ...rest } = m;
    const at = lying ? y : x;
    const [c1, c2] = bands(at, { slot, of, width });
    const value = values[i]!;
    const layer = stacked && stacked[i]!;
    const shape = lying
      ? { y1: c1, y2: c2, ...(layer ? { x1: layer.y1, x2: layer.y2 } : { x: value }) }
      : { x1: c1, x2: c2, ...(layer || { y: value }) };
    return {
      ...rest,
      horizontal: lying,
      ...(stacked && { text: undefined }),
      ...shape,
      maxWidth,
      slot: { at, slot, of, width, step: () => step(at) },
    } as Laid;
  });
  const n = values[0]?.length ?? 0;
  const [at, value] = text ? [new Float64Array(n), new Float64Array(n)] : [];
  let ends: [Int32Array, Int32Array] | undefined;
  // Per row, the last member above zero and the last below, -1 for none: the stack's outer ends. Made at the first
  // read, as WebGL bars, which stay square, read none.
  const scan = () => {
    if (ends) return ends;
    const [over, under] = (ends = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)]);
    for (let i = 0; i < n; i++) {
      let up = 0;
      let down = 0;
      let shown = 0;
      for (let k = 0; k < values.length; k++) {
        const v = values[k]![i]!;
        if (!Number.isFinite(v)) continue;
        shown++;
        if (v < 0) [down, under[i]] = [down + v, k];
        else up += v;
        if (v > 0) over[i] = k;
      }
      if (!at || !value) continue;
      value[i] = shown ? up + down : NaN;
      at[i] = value[i]! < 0 ? down : up;
    }
    return ends;
  };
  let said: Said | undefined;
  if (text && at && value) {
    const [over, under] = scan();
    const k = Uint32Array.from(value, (v, i) => {
      const end = v < 0 ? under[i]! : over[i]!;
      return end < 0 ? members.length - 1 : end;
    });
    said = {
      text,
      at,
      value,
      on: { k, members: shaped },
      rotate: lead.textRotate,
      drop: lead.textOverlap,
      format: lead.textFormat,
      ...(members.length === 1 && { cap: lead.textAt }),
    };
  }
  return shaped.map((o, i) => ({
    ...(stacked
      ? make(
          o,
          values[i],
          i === members.length - 1 ? said : undefined,
          o.radius
            ? (j: number) => {
                const [over, under] = scan();
                return over[j] === i || under[j] === i;
              }
            : undefined,
        )
      : make(o)),
    ...(!lying && { places: [members[i]!.x] }),
  }));
};

// A bound left out is zero throughout, which needs no column.
type Bounds = { x1?: Col; x2: Col; y1?: Col; y2: Col };
const bounds = (o: BarOptions) =>
  ({
    x1: 'x' in o ? undefined : o.x1,
    x2: 'x' in o ? o.x : o.x2,
    y1: 'y' in o ? undefined : o.y1,
    y2: 'y' in o ? o.y : o.y2,
  }) as Bounds;

// The gap and the cap come off a bar's thickness: its width, or its height when it lies down.
export const lies = (o: BarOptions) => !!o.horizontal || ('x' in o && !('y' in o));
export const lying = (k: Mark) => k.type === 'bar' && lies(k.options as Laid);

const gapsOf = (o: BarOptions, dpr: number, gap = o.gap): [number, number] => {
  const g = Math.round((gap ?? 0) * dpr);
  return lies(o) ? [0, g] : [g, 0];
};

/** `own`, the bounds of `o`, within its `maxWidth` in this view; `own` itself where no bar is wider. A lying bar needs `ky`. */
const cut = (
  o: BarOptions,
  own: Bounds,
  { kx, ky, dpr }: Pick<View, 'kx' | 'dpr'> & Partial<Pick<View, 'ky'>>,
): Bounds => {
  const flat = lies(o);
  const [a, b] = capped(
    flat ? own.y1 : own.x1,
    flat ? own.y2 : own.x2,
    o.maxWidth,
    flat ? ky! : kx,
    dpr,
    (o as Laid).slot,
  );
  if (b === (flat ? own.y2 : own.x2)) return own;
  return flat ? { ...own, y1: a, y2: b } : { ...own, x1: a, x2: b };
};

// A value at a domain end can land a float error past the plot's edge.
const beyond = (v: number, from: number, size: number) => v < from - 1e-6 || v > from + size + 1e-6;

// ponytail: a morph rebuilds every bar each frame, so beyond this many they cross-fade instead.
const MORPH_MAX = 2000;

// Edges are snapped to device pixels so neighbours meet without a seam.
// A bar with a size keeps one pixel of it, so a narrow bin or a small value stays visible.
const snapped = (p: number, q: number, sized: boolean, gap: number): [lo: number, hi: number] => {
  const lo = Math.round(Math.min(p, q));
  const hi = Math.max(Math.round(Math.max(p, q)), lo + +sized);
  return [lo, hi - Math.max(0, Math.min(gap, hi - lo - 1))];
};

// Holds l, t, r, b per bar, as doubles: a bar far outside the domain must not wrap round into view as a 32-bit integer would.
function boxes(
  { x1, x2, y1, y2 }: Bounds,
  { ox, kx, oy, ky }: Pick<View, 'ox' | 'kx' | 'oy' | 'ky'>,
  [gapX, gapY] = [0, 0],
) {
  const box = new Float64Array(x2.length * 4);
  for (let i = 0, j = 0; j < box.length; i++, j += 4) {
    const xa = x1 ? num(x1, i) : 0;
    const xb = num(x2, i);
    const ya = y1 ? num(y1, i) : 0;
    const yb = num(y2, i);
    [box[j], box[j + 2]] = snapped(ox + xa * kx, ox + xb * kx, xa !== xb, gapX);
    [box[j + 1], box[j + 3]] = snapped(oy - ya * ky, oy - yb * ky, ya !== yb, gapY);
  }
  return box;
}

const atRest: NonNullable<Mark['boxes']> = (view, columns, options) => {
  const { slot } = options as Laid;
  const of = { ...options, slot: slot && { ...slot, at: columns.at } } as Laid;
  return [boxes(cut(of, columns as MarkColumns & Bounds, view), view, gapsOf(of, view.dpr))];
};

/** Each bar's box across as drawn in this view, the value axis left at 0. A lying bar needs `oy` and `ky`. */
const acrossBoxes = (o: BarOptions, own: Bounds, view: Pick<View, 'ox' | 'kx' | 'dpr'> & Partial<View>) =>
  boxes(
    cut(o, own, view),
    lies(o) ? { ox: 0, kx: 0, oy: view.oy!, ky: view.ky! } : { ox: view.ox, kx: view.kx, oy: 0, ky: 0 },
    gapsOf(o, view.dpr),
  );

/** What draws `o` on the GPU in this view, its four columns numbered x1, x2, y1, y2. */
const barPart = (o: BarOptions, view: View): Part => {
  const flat = lies(o);
  const [l, s] = across(o.maxWidth, flat ? -view.ky : view.kx, view.dpr, (o as Laid).slot);
  return {
    xa: 0,
    xb: 1,
    ya: 2,
    yb: 3,
    snap: true,
    gap: gapsOf(o, view.dpr),
    cap: flat ? [0, 0, l, s] : [l, s, 0, 0],
  };
};

/**
 * The bars `bar()` lays in `slot`, across alone: each one's band, and in a view each one's box as drawn, the two edges
 * of that box for a row whose category is within `reach` device pixels of `v` across, with no column built, and the
 * part that draws it on the GPU, for a mark that stands on them.
 */
export function laidBars(o: Pick<BarOptions, 'color' | 'horizontal' | 'maxWidth'>, slot: Slot) {
  const ends = bands(slot.at, slot);
  const l = {
    ...o,
    ...(o.horizontal ? { y1: ends[0], y2: ends[1], x: slot.at } : { x1: ends[0], x2: ends[1], y: slot.at }),
    slot,
  } as BarOptions & { slot: Slot };
  const own = bounds(l);
  return {
    ends,
    boxes: (view: Pick<View, 'ox' | 'kx' | 'dpr'> & Partial<View>) => acrossBoxes(l, own, view),
    edges({ ox, kx, oy, ky, dpr }: View) {
      const { at, width = 0.8 } = slot;
      const [near, far] = ends;
      const [from, k, gap] = o.horizontal ? [oy, -ky, gapsOf(l, dpr)[1]] : [ox, kx, gapsOf(l, dpr)[0]];
      const cuts = cutTo(o.maxWidth, k, dpr, slot);
      // Snapping moves an edge by up to a pixel, and a place far from zero is rounded by more.
      const loose = Math.abs(width * k) / 2 + 2 + 8 * Number.EPSILON * Math.abs(from);
      return (v: number, reach: number) => {
        const most = reach + loose;
        return (i: number) => {
          const c = at[i]!;
          if (Math.abs(from + c * k - v) > most) return undefined;
          const [a, b] = cuts ? [c + cuts[0], c + cuts[1]] : [near[i]!, far[i]!];
          return snapped(from + a * k, from + b * k, a !== b, gap);
        };
      };
    },
    part: (view: View) => barPart(l, view),
  };
}

/** Error bars laid in a slot of each category, as `laidBars` lays bars `band` of their category wide. */
export type Standing = Pick<BarOptions, 'color' | 'maxWidth'> & {
  slot: number;
  of: number;
  band?: number;
  share?: number;
};

/** Where error bars with these options stand among the bars laid at `at`: moved as a cap moves those, or with `share` on them. */
export const footing = (o: Standing, at: NullableCol) => {
  const lying = 'y' in o;
  const slot = { at, slot: o.slot, of: o.of, width: o.band };
  return {
    /** How many units along a cap moves them in this view. */
    place: ({ kx, ky, dpr }: Pick<View, 'kx' | 'dpr'> & Partial<Pick<View, 'ky'>>) =>
      slid(o.maxWidth, lying ? ky! : kx, dpr, slot),
    bars:
      o.share === undefined
        ? undefined
        : laidBars({ color: o.color, horizontal: lying, maxWidth: o.maxWidth }, slot),
  };
};

/**
 * `paced`: each row reads at least the chart's category about its x as well, the `pitch` holding() is given, or `paced`
 * where that is none.
 */
type Spans = { x: Col; lo: Col; hi: Col; y: Col; row?: (i: number) => number; paced?: number };

/**
 * Bars read by x, made at the first read: row i, at x[i], reads every x from lo[i] to hi[i], and no other. x ascends;
 * where intervals overlap, x reads the one holding it with the greatest lo, of equal ones the later row.
 */
export function byX(spans: () => Spans): Required<Pick<Mark, 'rows' | 'sampleAtX'>> {
  let s: Spans | undefined;
  let made: { pitch: number | false; hi: Col; by: number[]; from: Col; top: Col } | undefined;
  const get = () => (s ??= spans());
  const reading = (given = 0) => {
    const { x, lo: own, hi: end, row, paced } = get();
    const pitch = paced !== undefined && (given || paced);
    if (made?.pitch === pitch) return made;
    const lo = pitch ? Float64Array.from(x, (v, i) => Math.min(own[i]!, v - pitch / 2)) : own;
    const hi = pitch ? Float64Array.from(x, (v, i) => Math.max(end[i]!, v + pitch / 2)) : end;
    const of = (i: number) => row?.(i) ?? i;
    const by = Array.from(x, (_, i) => i).sort((i, j) => lo[i]! - lo[j]! || of(i) - of(j));
    let most = -Infinity;
    return (made = {
      pitch,
      hi,
      by,
      from: Float64Array.from(by, i => lo[i]!),
      top: Float64Array.from(by, i => (most = Math.max(most, hi[i]!))),
    });
  };
  const at = (i: number) => {
    const v = get().y[i]!;
    return Number.isFinite(v) ? v : undefined;
  };
  const holding = (v: number, pitch?: number) => {
    const { hi, by, from, top } = reading(pitch);
    for (let j = upTo(from, v) - 1; j >= 0 && top[j]! >= v; j--) if (hi[by[j]!]! >= v) return by[j]!;
    return -1;
  };
  return {
    rows: {
      get x() {
        return get().x;
      },
      at,
      row: i => get().row?.(i) ?? i,
      holding,
    },
    sampleAtX: v => {
      const i = holding(v);
      return i < 0 ? undefined : at(i);
    },
  };
}

/**
 * An upright bar's interval along x: a laid bar's own width about its category, paced to the chart's category; else its
 * two ends. A row with an end missing reads no value.
 */
const spansOf = (o: BarOptions, { x1, x2, y1, y2 }: Bounds, value?: Col): Spans => {
  const { at, width = 0.8 } = (o as Laid).slot ?? {};
  const y = value ?? (y1 ? Float64Array.from(y2, (_, i) => (Number.isFinite(y1[i]) ? num(y2, i) : NaN)) : y2);
  const n = x2.length;
  const [lo, hi, mid] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const [a, b] = at ? [num(at, i) - width / 2, num(at, i) + width / 2] : [x1 ? num(x1, i) : 0, num(x2, i)];
    [lo[i], hi[i]] = a < b ? [a, b] : [b, a];
    mid[i] = at ? num(at, i) : middle(a, b);
  }
  const order = Array.from(x2, (_, i) => i)
    .filter(i => Number.isFinite(mid[i]!))
    .sort((i, j) => mid[i]! - mid[j]! || i - j);
  const of = (c: Col) => Float64Array.from(order, i => num(c, i));
  return {
    x: of(mid),
    lo: of(lo),
    hi: of(hi),
    y: of(y),
    row: i => order[i]!,
    ...(at && { paced: 0 }),
  };
};

function rects(box: Float64Array, from: number, count: number) {
  const path = new Path();
  for (let j = from * 4; j < (from + count) * 4; j += 4) {
    path.rect(box[j]!, box[j + 1]!, box[j + 2]! - box[j]!, box[j + 3]! - box[j + 1]!);
  }
  return path;
}

export function bar(o: BarOptions): Mark {
  if (o.maxWidth !== undefined) widthOf('maxWidth', o.maxWidth);
  hoverColorOf('bar', o.hoverColor);
  labelling(o.textRotate, o.textOverlap, 'bar: textRotate', 'bar: textOverlap');
  if (o.textFormat !== undefined && typeof o.textFormat !== 'function')
    throw new TypeError('bar: textFormat takes a function');
  if (o.stack === undefined && o.dodge === undefined) return make(o);
  const a = o as Arranged;
  return {
    ...arranged([a])[0]!,
    options: o,
    arrange: {
      key:
        a.dodge === undefined
          ? stackKey(a.horizontal ? 'bar:lying' : 'bar', a)
          : `${a.horizontal ? 'bar:lying' : 'bar'}:dodge:${a.dodge}`,
      lay: members => arranged(members.map(k => k.options as Arranged)),
      arranger,
    },
  };
}

/** `outer`: for a member of a stack, whether a row's segment ends the stack on its side of zero. */
function make(o: BarOptions, value?: Col, stacked?: Said, outer?: (row: number) => boolean): Mark {
  const { color, colors, alpha = 1 } = o;
  const own = bounds(o);
  const { x1, x2, y2 } = own;
  const n = x2.length;
  if (colors && colors.length !== n)
    throw new RangeError(`colors takes one colour per bar: ${colors.length} for ${n} bars`);
  const shade = (i: number) => (colors ? colors[i]! : color);
  const runs = runsOf(n, color, colors);
  const hues = new Set(runs.map(r => r[2]));
  const zero = n ? [0] : [];
  const corner = o.radius ?? 0;
  const flat = lies(o);
  const laid = (of: Bounds, view: View) => boxes(of, view, gapsOf(o, view.dpr));
  // Kept while the view's scale across the bars is, so a pan does not cut them again.
  let fit: [k: number, dpr: number, Bounds] | undefined;
  const fitted = (view: View) => {
    const k = flat ? view.ky : view.kx;
    if (fit?.[0] === k && fit[1] === view.dpr) return fit[2];
    const made = cut(o, own, view);
    if (!view.aside) fit = [k, view.dpr, made];
    return made;
  };
  const said: Said | undefined =
    stacked ??
    (o.text && {
      text: o.text,
      rotate: o.textRotate,
      cap: o.textAt,
      drop: o.textOverlap,
      format: o.textFormat,
      ...(flat ? { at: x2, value: x2, from: x1 } : { at: y2, value: y2, from: own.y1 }),
    });
  // Upright: above the value end, or inside it where the chart or the plot's bottom has no room.
  // Lying: inside the far end with 8 px to spare or where beside it leaves the plot. Inked for the fill
  // only where it fits. A turned label's box is placed as a level one's, the gap beyond the end or the cap.
  // A label inside a bar is inked for the fill behind it at the strength that bar was last drawn at, read
  // whenever the chart reads its colour: a repaint changes only its ink.
  const labelled = (view: View, box: Float64Array, strength: Strength) => {
    const labels: Label[] = [];
    const inked = inkOn(view.ctx, view.theme.surface);
    const tinted = (m: BarOptions | Arranged, i: number, [c, a]: Ground, label: Label) => {
      const at = m === o ? strength : (j: number) => strengths.get(m)?.(j) ?? 1;
      // Rounded, as a dim that eases in would otherwise ink at a new strength each frame and fill inked's cache.
      return Object.defineProperty(label, 'color', {
        enumerable: true,
        get: () =>
          inked(hoveredRow(m, view, n) === i ? m.hoverColor! : c, a * (Math.round(at(i) * 100) / 100)),
      });
    };
    const { dpr, left, top, width, height } = view;
    const font = view.fontFor('dataLabel');
    const s = font.size / 12;
    const half = 8 * s * dpr;
    const pos = (v: number) => (flat ? view.ox + v * view.kx : view.oy - v * view.ky);
    const [lo, size, first, last] = flat
      ? [left, width, top, top + height]
      : [top, height, left, left + width];
    // A rounded end can pass a plot edge that falls between pixels; an upright label is placed from inside it.
    const clamp = flat
      ? Math.round
      : (e: number) => Math.min(Math.max(Math.round(e), Math.ceil(top)), Math.floor(top + height));
    const fixed = said?.rotate;
    const slot = (o as Laid).slot;
    // A view aside, as the loupe's, and `'drop'` take no part in the chart's step.
    const crowd: Crowd | undefined =
      said && slot && !said.drop && !view.aside
        ? {
            slot: pitch(o.maxWidth, flat ? view.ky : view.kx, dpr, slot, slot.step()) / dpr,
            ends: said.format
              ? Math.max(
                  ...(flat
                    ? [left, left + width].map(e => (e - view.ox) / view.kx)
                    : [top, top + height].map(e => (view.oy - e) / view.ky)
                  )
                    // The inversion's float error, a few units in the 16th digit of the wider end, would otherwise be
                    // written as digits by a format that keeps them: each end keeps the 15 digits that wider end has.
                    .map((e, _, ends) => {
                      const digits =
                        15 - Math.ceil(Math.log10(Math.max(...ends.map(Math.abs)) / Math.abs(e)));
                      return font.width(said.format!(digits >= 1 ? +e.toPrecision(digits) : 0));
                    }),
                )
              : 0,
            lying: flat,
            fixed: fixed !== undefined,
          }
        : undefined;
    const theirs = said?.on?.members.map(m =>
      m === o ? box : boxes(cut(m, bounds(m), view), view, gapsOf(o, view.dpr, m.gap ?? 0)),
    );
    for (let i = 0, j = 0; said && i < n; i++, j += 4) {
      const m = said.on ? said.on.members[said.on.k[i]!]! : o;
      const b = theirs ? theirs[said.on!.k[i]!]! : box;
      const at = said.at[i]!;
      const v = said.value[i]!;
      const from = said.from ? said.from[i]! : 0;
      const drawn =
        Number.isFinite(at) &&
        Number.isFinite(v) &&
        Number.isFinite(b[j]!) &&
        Number.isFinite(b[j + 1]!) &&
        Number.isFinite(b[j + 2]!) &&
        Number.isFinite(b[j + 3]!);
      const text = drawn ? said.text(i, v) : '';
      if (!text) continue;
      const across = flat ? (b[j + 1]! + b[j + 3]!) / 2 : (b[j]! + b[j + 2]!) / 2;
      if (beyond(pos(at), lo, size) || across < first || across > last) continue;
      // A place missing reads NaN, which is not beyond the end.
      const cap = said.cap ? num(said.cap, i) : NaN;
      const capped = (cap - at) * (at >= from ? 1 : -1) > 0;
      const w = font.width(text) * dpr;
      const way = (flat ? 1 : -1) * (at >= from === (flat ? view.kx : view.ky) >= 0 ? 1 : -1);
      const form = (deg: number) => {
        const gap = (flat || deg ? 4 : 0) * s * dpr;
        // The box starts the gap beyond e, the way `way` points on the screen, anchored by the end of the text nearer
        // the bar so that it runs away from it, or by its middle where it stands across the bar.
        const put = (e: number, way: number) => {
          const d = way * Math.sign(flat ? 90 - Math.abs(deg) : deg);
          const [on] = turned(0, 0, d > 0 ? 0 : d < 0 ? -w : -w / 2, w, half, deg);
          const along = e + way * gap - (way > 0 ? (flat ? on.l : on.t) : flat ? on.r : on.b);
          const [x, y] = flat ? [along, across] : [across, along];
          const align: Label['align'] = d > 0 ? 'start' : d < 0 ? 'end' : undefined;
          return { x, y, align, l: x + on.l, t: y + on.t, r: x + on.r, b: y + on.b };
        };
        let p = put(clamp(pos(capped ? cap : at)), way);
        const off =
          (capped && beyond(pos(cap), lo, size)) ||
          (flat ? p.l < left || p.r > left + width : p.t < 0 || p.b > top + height);
        const q = put(clamp(pos(at)), -way);
        const [gx, gy] = flat ? [gap - 1e-6, -1e-6] : [-1e-6, gap - 1e-6];
        const room =
          q.l >= b[j]! + gx && q.r <= b[j + 2]! - gx && q.t >= b[j + 1]! + gy && q.b <= b[j + 3]! - gy;
        // A stack's total goes beside it, as an upright one's goes above, so it does not read as its last member's.
        const inner = off || (flat && room && !stacked && !capped);
        if (inner) p = q;
        const label: Label = {
          x: p.x,
          y: p.y,
          text,
          ...(p.align && { align: p.align }),
          ...(deg && { rotate: deg }),
          priority: v,
          role: 'dataLabel',
        };
        return inner && room
          ? tinted(
              m,
              i,
              ground(m, i, view, [...b.subarray(j, j + 4)], (p.l + p.r) / 2, (p.t + p.b) / 2),
              label,
            )
          : label;
      };
      const label: Label & { [CROWD]?: Crowd } = form(fixed || 0);
      if (crowd) label[CROWD] = { ...crowd, ...(!flat && fixed === undefined && { turned: form(-90) }) };
      labels.push(label);
    }
    return labels;
  };
  const trace = (path: CanvasPath, box: Float64Array, i: number, view: View) => {
    const { dpr, kx, ky, ox, oy } = view;
    const j = i * 4;
    const [l, t, w, h] = [box[j]!, box[j + 1]!, box[j + 2]! - box[j]!, box[j + 3]! - box[j + 1]!];
    const r = Math.min(corner * dpr, w / 2, h / 2);
    if (!(r >= 1)) return path.rect(l, t, w, h);
    const [near, far] = [(flat ? x1 : own.y1)?.[i] ?? 0, (flat ? x2 : y2)[i]!];
    // From the data, not the box: its edges are rounded, and mid-morph not yet where the bar ends.
    const end = (v: number, rounded: boolean) =>
      rounded &&
      !(flat ? beyond(ox + v * kx, view.left, view.width) : beyond(oy - v * ky, view.top, view.height))
        ? r
        : 0;
    const [a, b] = [end(near, !outer && near !== 0), end(far, outer ? outer(i) : true)];
    if (!a && !b) return path.rect(l, t, w, h);
    // Top left, top right, bottom right, bottom left.
    if (flat) {
      const [lo, hi] = far >= near === kx >= 0 ? [a, b] : [b, a];
      path.roundRect(l, t, w, h, [lo, hi, hi, lo]);
    } else {
      const [hi, lo] = far >= near === ky >= 0 ? [b, a] : [a, b];
      path.roundRect(l, t, w, h, [hi, hi, lo, lo]);
    }
  };
  const shaped = (box: Float64Array, view: View): [string, Path2D][] =>
    runs.map(([at, length, c]) => {
      if (!corner) return [c, rects(box, at, length)];
      const path = new Path();
      for (let i = at; i < at + length; i++) trace(path, box, i, view);
      return [c, path];
    });
  const blended = typeof o.fill === 'object' ? o.fill : undefined;
  const upright = blended?.toward === 'down' || blended?.toward === 'up';
  const rows = gpuRows(new WeakMap(), [x1, x2], [own.y1, y2]);
  // ponytail: linear scan per pointer move. The value end is y2, or x2 for a lying bar.
  // The middle across is that of the bar as drawn, within its cap.
  const report = (i: number, distance: number, { x1, x2, y1, y2 }: Bounds): Hit => {
    const y1i = y1 ? y1[i]! : 0;
    const extra = { ...(value && { value: value[i]! }), ...(colors && { color: colors[i]! }) };
    return flat
      ? { x: x2[i]!, y: (y1i + y2[i]!) / 2, distance, row: i, valueAxis: 'x' as const, ...extra }
      : { x: ((x1 ? x1[i]! : 0) + x2[i]!) / 2, y: y2[i]!, distance, row: i, ...extra };
  };
  const answers = (
    view: View,
    boxed: () => Float64Array,
    strength: Strength,
  ): Pick<Prepared, 'hit' | 'row' | 'labels' | 'annotate'> => {
    return {
      labels: said && labelled(view, boxed(), strength),
      annotate,
      hit(px, py, max) {
        const { dpr, left, top, width, height } = view;
        const box = boxed();
        const x = px * dpr;
        const y = py * dpr;
        if (x < left || x > left + width || y < top || y > top + height) return null;
        // The bar the pointer is inside reports max, as on 0.14, so a dot within reach still beats it in chart.hit.
        let best = max;
        let at = -1;
        for (let i = n - 1; i >= 0; i--) {
          const j = i * 4;
          const [l, t, r, b] = [box[j]!, box[j + 1]!, box[j + 2]!, box[j + 3]!];
          if (x >= l && y >= t && x < r && y < b) return report(i, max, fitted(view));
          if (!(best > 0)) continue;
          const d = toBox(x, y, l, t, r, b) / dpr;
          if (d < best && inside(view, l, t, r, b)) [best, at] = [d, i];
        }
        return at < 0 ? null : report(at, best, fitted(view));
      },
      row(i) {
        const box = boxed();
        const spot = inside(view, box[i * 4]!, box[i * 4 + 1]!, box[i * 4 + 2]!, box[i * 4 + 3]!);
        return spot && { ...report(i, 0, fitted(view)), ...spot };
      },
    };
  };
  return {
    ...base('bar', o, [x2, x1 ?? zero], [y2, own.y1 ?? zero], flat ? [] : [x2, x1 ?? zero]),
    ...(!flat && {
      ...byX(() => spansOf(o, own, value)),
      drawnX: (view: Pick<View, 'ox' | 'kx' | 'dpr'>) => columns(acrossBoxes(o, own, view), 4, 2, view),
    }),
    ...(said && !flat && { above: 16 }),
    inputs: {
      kind: 'bar',
      valueAxis: flat ? 'x' : 'y',
      columns: {
        ...own,
        value: value ?? (flat ? x2 : y2),
        at: o.maxWidth === undefined ? undefined : (o as Laid).slot?.at,
      },
    },
    boxes: atRest,
    prepare(view, previous) {
      const { ctx } = view;
      if (previous) movePick(ctx.canvas, previous.options, o);
      const box = laid(fitted(view), view);
      const full = shaped(box, view);
      const inks = new Map([...hues].map(c => [c, painter(ctx, o.fill, c)]));
      const ink = (i: number) => inks.get(shade(i))!;
      const drawn = drawing(o, n, view.aside);
      const fill = (made: [string, Path2D][]) => {
        for (const [c, path] of made) {
          ctx.fillStyle = inks.get(c)!([]);
          ctx.fill(path);
        }
      };
      let path = full;
      // What is drawn now, which during a move is not yet `box`; hit() keeps answering for `box`.
      let shown = box;
      // Rows are matched by position, so the previous bars must be as many.
      const before =
        previous?.type === 'bar' && previous.points === n && n <= MORPH_MAX
          ? (previous.options as BarOptions)
          : undefined;
      let start: Float64Array | undefined;
      const tone = (i: number, hovered?: number) =>
        i === hovered
          ? o.hoverColor!
          : ink(i)([...shown.subarray(i * 4, i * 4 + 4)], 'y' in o ? view.oy : undefined);
      return {
        paint(k, row, rest = 1) {
          drawn.paint(k, row, rest);
          barsDrawn(ctx.canvas);
          const hovered = hoveredRow(o, view, n, row);
          for (let i = 0, j = 0; blended && i < n; i++, j += 4) {
            ctx.globalAlpha = alpha * k * (row === undefined || row >= n || row === i ? 1 : rest);
            ctx.fillStyle = tone(i, hovered);
            ctx.beginPath();
            trace(ctx, shown, i, view);
            ctx.fill();
          }
          if (blended) return;
          ctx.globalAlpha = alpha * k;
          const at = hovered ?? row;
          if (at === undefined || at >= n) return fill(path);
          const one = new Path();
          trace(one, shown, at, view);
          ctx.fillStyle = tone(at, hovered);
          ctx.fill(one);
          // The rest is drawn through a hole where that bar is, so it is not painted twice.
          const around = new Path(one);
          around.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
          ctx.save();
          ctx.clip(around, 'evenodd');
          ctx.globalAlpha = alpha * k * (row === undefined || row >= n ? 1 : rest);
          fill(path);
          ctx.restore();
        },
        select(rows, outline) {
          drawn.select(rows);
          for (const i of rows) {
            const one = new Path();
            trace(one, shown, i, view);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = tone(i, hoveredRow(o, view, n));
            ctx.fill(one);
            ctx.save();
            ctx.clip(one);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = outline;
            ctx.lineWidth = 2 * view.dpr;
            ctx.stroke(one);
            ctx.restore();
          }
        },
        morph:
          before &&
          (t => {
            if (t >= 1) return void ([path, shown] = [full, box]);
            // In this view, not the one the previous bars were drawn in: the axes have already moved.
            const from = (start ??= laid(cut(before, bounds(before), view), view));
            shown = box.map((v, i) => Math.round(from[i]! + (v - from[i]!) * t));
            path = shaped(shown, view);
          }),
        ...answers(view, () => box, drawn.at),
      };
    },
    gl: {
      source: [...rows.source, runs],
      webgl,
      layer: glLayer,
      under: true,
      prepare(view, { gl }) {
        const based = upright && 'y' in o;
        const pens = new Map(
          [...hues].map(c => {
            const blend: Blend | undefined = blended && {
              stops: stops(view.ctx, blended, c, based),
              upright,
              based,
            };
            return [c, rows.on(view, gl, typeof o.fill === 'string' ? o.fill : c, 0, blend)];
          }),
        );
        const plain = rows.on(view, gl, color);
        const hoverInk = o.hoverColor === undefined ? undefined : rgba(view.ctx, o.hoverColor);
        const { once } = plain;
        const drawn = drawing(o, n);
        let box: Float64Array | undefined;
        const part = barPart(o, view);
        // Order is drawn as depth, each draw 256 steps of the buffer nearer than the last; it tells only so many
        // depths apart, so it is cleared every `batch` draws.
        const batch = 2 ** Math.max(0, gl.getParameter(gl.DEPTH_BITS) - 8);
        const depth = (i: number) => {
          const j = i % batch;
          if (i && !j) gl.clear(gl.DEPTH_BUFFER_BIT);
          return [1 - (j + 1) / (batch + 1), !j] as const;
        };
        const one = (part: Part, strength: number, i: number, hovered?: number) =>
          i === hovered
            ? plain.draw(part, strength, i, 1, hoverInk)
            : pens.get(shade(i))!.draw(part, strength, i, 1);
        return {
          paint(k, row, rest = 1) {
            drawn.paint(k, row, rest);
            barsDrawn(view.ctx.canvas);
            const hovered = hoveredRow(o, view, n, row);
            const at = hovered ?? row;
            const [first, ...others] = focused(n, at, row === undefined || row >= n ? 1 : rest);
            const lit = at !== undefined && at < n;
            once(() => {
              runs.forEach(([start, length, c], r) => {
                const [z, fresh] = depth(r);
                // The focused row is nearest of all, stamped anew after each clear, so nothing paints over it.
                if (lit && fresh) {
                  gl.depthRange(0, 0);
                  gl.colorMask(!r, !r, !r, !r);
                  one(part, alpha * k, at, hovered);
                  gl.colorMask(true, true, true, true);
                }
                gl.depthRange(z, z);
                for (const [strength, from, count] of lit ? others : [first!]) {
                  const [a, b] = [Math.max(from, start), Math.min(from + count, start + length)];
                  if (a < b) pens.get(c)!.draw(part, alpha * k * strength, a, b - a);
                }
              });
              gl.depthRange(0, 1);
            });
          },
          // Each row lies nearer than the rows before it, so its fill blends over theirs as on the canvas,
          // and its ring, at its own depth, keeps out of its inset fill.
          select(chosen, outline) {
            drawn.select(chosen);
            const ring = rgba(view.ctx, outline);
            const inset: Part = { ...part, pad: [-view.dpr, -view.dpr] };
            once(() => {
              chosen.forEach((i, k) => {
                const [z] = depth(k);
                gl.depthRange(z, z);
                one(inset, alpha, i, hoveredRow(o, view, n));
                plain.draw(part, 1, i, 1, ring);
              });
              gl.depthRange(0, 1);
            });
          },
          ...answers(view, () => (box ??= laid(fitted(view), view)), drawn.at),
        };
      },
    },
    release(layer) {
      if (layer) rows.release(layer.gl);
    },
  };
}
