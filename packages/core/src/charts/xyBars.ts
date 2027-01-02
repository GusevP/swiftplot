import { arranger } from '../arrange.js';
import { bar, byX, footing, labelling } from '../marks/bar.js';
import { errorBars, standing } from '../marks/errorBars.js';
import { bands, type spacing } from '../transforms.js';
import type { Col, Mark } from '../types.js';
import { easyChart } from './build.js';
import { counting } from '../scales/ticked.js';
import { asChart, checkFormat, madeFromOptions, namesOf, numberOptions } from './defaults.js';
import type { Assigned, Series } from './fields.js';
import type { BarText, Base } from './types.js';
import { xy } from './xy.js';
import { laid, whole, type Drawing, type Parts, type Placed, type Slotted, type Spread } from './xyShared.js';

const BAR_TEXT = ['format', 'at', 'rotate', 'overlap'];
const NUMBER_KEY =
  /^(style|currency\w*|unit\w*|(min|max)imum\w+|notation|compactDisplay|signDisplay|useGrouping|rounding\w+|trailingZeroDisplay|localeMatcher|numberingSystem)$/;

function barText(t: BarText) {
  // Intl.NumberFormat reads inherited and non-enumerable keys too; names only, so no getter runs.
  for (let o: object | null = t; o; o = Object.getPrototypeOf(o))
    if (Object.getOwnPropertyNames(o).some(k => NUMBER_KEY.test(k)))
      throw new Error('text takes number-format options under format');
  for (const k in t) if (!BAR_TEXT.includes(k)) throw new Error(`text.${k} is not an option`);
  const { format, at, rotate, overlap } = t;
  checkFormat(format);
  if (at !== undefined && at !== 'end' && at !== 'cap') throw new RangeError("text.at takes 'end' or 'cap'");
  labelling(rotate, overlap, 'text.rotate', 'text.overlap');
}

function checkText(name: string, text: unknown): BarText | undefined {
  const shaped = numberOptions(text) && !Array.isArray(text) ? (text as BarText) : undefined;
  // Each value 0.17 took draws as it did there, falsy ones none, or throws saying what to write now.
  if (text && text !== true && typeof text !== 'function' && !shaped)
    throw new Error(`${name}: text takes true, false, a function or { format, at, rotate, overlap }`);
  if (shaped) asChart(name, () => barText(shaped));
  return shaped;
}

const slotted =
  (slots: ArrayLike<number>): Slotted =>
  (from, to) => {
    const inside = Array.from(slots, v => v >= from && v <= to);
    const first = inside.indexOf(true);
    return first < 0 ? undefined : [first - 0.5, inside.lastIndexOf(true) + 0.5];
  };

/** Wide data is one category per row; long data one per distinct x in order of first appearance, the last row winning. */
export function categorical(
  { x: ax, ys, order: seen }: Assigned,
  zone: string | false,
  long: boolean,
  locale: Base['locale'],
): ReturnType<NonNullable<Parts['categorical']>> {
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
    return {
      categories: Array.from(xs, name),
      ys: ys.map(s => ({ ...s, x: index })),
      slots: xs,
      between: slotted(xs),
    };
  }
  const order = seen ?? [];
  return {
    slots: order,
    between: slotted(order),
    categories: order.map(name),
    ys: laid(
      ys,
      order,
      Float64Array.from(order, (_, i) => i),
    ),
  };
}

/** A sorted series' y put back in the order of its rows. */
function inRows(raw: Series, r: Placed): { x: Col; y: Col } {
  const { order } = r;
  if (!order) return { x: raw.x, y: r.y };
  const y = new Float64Array(order.length);
  order.forEach((row, i) => (y[row] = r.y[i]!));
  return { x: raw.x, y };
}

/** Error bars on the bars `bar()` lays at `at` in this slot, each cap its share of its bar where `o` gives one. */
const onBars = (o: Spread, at: Col, slot: number, of: number) => {
  const laid = { ...o, slot, of };
  return standing(laid, footing(laid, at));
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
          const [from, to] = bands(at, { slot: i, of: members.length });
          const mid = from.map((v, j) => (v + to[j]!) / 2);
          return onBars({ ...own, ...(lying ? { y: mid } : { x: mid }) } as Spread, at, i, members.length);
        }),
      arranger,
    },
  };
};

const placeErrors = (o: Spread, x: Col, beside: boolean): Mark =>
  beside ? dodged(o) : o.share === undefined ? errorBars(o) : onBars(o, x, 0, 1);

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

export function drawBars(i: number, r: Placed, drawing: Drawing): Mark {
  const { combo, assigned, length, slotted, lying, stacked, cumulative, stacks, colors, tints } = drawing;
  const { barWidth, barRadius, maxBarWidth, hoverColor, room } = drawing;
  const { labels, shaped, rotate, overlap, textAt, number, formatOn, answering } = drawing;
  // The format a label is written in where it is the library's, which the step may call with the value axis' ends.
  const builtIn = (axis: 'y' | 'y2' | undefined) => {
    const f = labels === true ? formatOn(axis) : labels;
    return f === number || madeFromOptions.has(f as never) ? (f as (v: number) => string) : undefined;
  };
  // Clicks and `selected` number a bar by its row in the data.
  const own = combo
    ? whole(slotted ? r : cumulative ? inRows(assigned.ys[i]!, r) : assigned.ys[i]!, assigned.rows, length)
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
      ...(maxBarWidth !== undefined && { maxWidth: maxBarWidth }),
      ...(hoverColor !== undefined && { hoverColor }),
      ...(stacks ? { stack: stacks[i]!, dodge: 'dodge' } : stacked ? { stack: 'stack' } : { dodge: 'dodge' }),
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
            textAt: Float64Array.from(r.y, (v, k) => (v < 0 ? Math.min : Math.max)(r.low![k]!, r.high![k]!)),
          }),
      }),
    }),
  );
  if (!combo) {
    const swatched =
      tint && tints.length > 1 ? { ...drawn, swatch: { fill: majority(r.y, tint) ?? 'none' } } : drawn;
    return lying ? swatched : sampled(swatched, r, room);
  }
  const kept = (i: number) => (slotted ? i : (r.order?.[i] ?? i));
  return sampled(drawn, r, room, i => assigned.rows?.[kept(i)] ?? kept(i));
}

export const build = /* @__PURE__ */ xy('barChart', 'bar', {
  checkText,
  categorical,
  draw: drawBars,
  placeErrors,
});

export const barChart = /* @__PURE__ */ easyChart('bar', build, counting);
