import { context } from '../blank.js';
import type { Grouped } from '../features/tooltip.js';
import { heatmap } from '../marks/heatmap.js';
import { isDark, palette as builtIn, rgbaOf } from '../paint.js';
import { sequential, type ColorScale } from '../scales/color.js';
import { light } from '../theme.js';
import { band } from '../scales/band.js';
import type { Col, Feature, Internals } from '../types.js';
import {
  defined,
  easyChart,
  featuresOf,
  given,
  install,
  sizeOf,
  titleFrom,
  unfocused,
  type Shown,
} from './build.js';
import type { Build } from './controller.js';
import { colorsFor, formatNumber, listOnly, namesOf, numbersIn, topDown } from './defaults.js';
import { reader, type Field } from './fields.js';
import type { Column, Source } from './source.js';
import type { Base, HeatmapProps } from './types.js';

type HeatmapFields<R> = { x?: Field<R>; y?: Field<R>; value?: Field<R> };
type HeatmapInput = Base &
  HeatmapFields<never> &
  Pick<HeatmapProps<undefined>, 'color' | 'xAxis' | 'yAxis'> & { data?: unknown };
type Side = { label: string; categories: string[]; kind: Column['kind']; keys?: number[] };
type Picked = {
  x: Side;
  y: Side;
  label: string;
  values: Col;
  some: boolean;
  rowOf: (cell: number) => number | undefined;
};

const NAME = 'heatmapChart';
const MAX_CELLS = 10_000_000;

export const fits = (columns: number, rows: number) => columns * rows <= MAX_CELLS;

const hex = (rgb: number[]) =>
  `#${rgb
    .map(v =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);

/**
 * From near the surface through the first colour to a deep step of it, toward black on a light surface and white on
 * a dark one. A colour `ctx` cannot read is the built-in palette's first, or the light surface.
 * ponytail: mixes with the surface and black or white, so a very pale colour gives a short ramp; `color` is the way out.
 */
function rampOf(ctx: CanvasRenderingContext2D | undefined, first: string, surface: string): ColorScale {
  const read = (css: string, or: string) => rgbaOf(ctx, css) ?? rgbaOf(undefined, or)!;
  const [s, c] = [read(surface, light.surface), read(first, builtIn[0]!)];
  // Over white, as a surface of no opacity is no dark one.
  const back = s.slice(0, 3).map(v => v * s[3]! + 1 - s[3]!);
  const own = mix(back, c.slice(0, 3), c[3]!);
  const deep = +isDark(ctx, surface);
  return sequential({ stops: [hex(mix(back, own, 0.1)), hex(own), hex(mix(own, [deep, deep, deep], 0.45))] });
}

/** The default ramp: made at once from colours of hex, else read on the chart's own canvas as it is asked for. */
function defaultRamp(host: { chart?: Internals }, first: string, surface: string): ColorScale {
  if (rgbaOf(undefined, first) && rgbaOf(undefined, surface)) return rampOf(undefined, first, surface);
  let key: unknown[] = [];
  let made!: ColorScale;
  const now = () => {
    const c = host.chart;
    // Keyed by the colours as resolved: a CSS variable changes its value and not its text.
    const next = [c, c?.color(first) ?? first, c?.color(surface) ?? surface];
    if (next.some((v, i) => v !== key[i])) {
      key = next;
      made = rampOf((c && context(c.canvas)) || undefined, next[1] as string, next[2] as string);
    }
    return made;
  };
  return {
    get stops() {
      return now().stops;
    },
    get table() {
      return now().table;
    },
  };
}

function pick<R>(s: Source<R>, p: HeatmapFields<R>, locale: Base['locale']): Picked | undefined {
  const { kinds, fail, check, sole, read, numeric } = reader(s, NAME);
  if (!s.length) return undefined;
  if (s.shape)
    fail('a list of numbers or pairs has no cells', 'rows or columns with fields for x, y and value');
  const pool = check(
    [
      ['x', p.x],
      ['y', p.y],
      ['value', p.value],
    ],
    ['value'],
  );
  const named = pool.filter(f => kinds.get(f) === 'text' || kinds.get(f) === 'time');
  const side = (role: 'x' | 'y') =>
    p[role] ??
    named.shift() ??
    fail(`there is no field of text or dates left for ${role}`, `${role} as a field of the cells' places`);
  const x = side('x');
  const y = side('y');
  const value = sole('value', p.value, pool);

  const { values } = numeric(value, 'value');
  const xs = read(x, 'the accessor x', 'x');
  const ys = read(y, 'the accessor y', 'y');
  const kept = Array.from({ length: s.length }, (_, i) => i).filter(
    i => Number.isFinite(xs.values[i]) && Number.isFinite(ys.values[i]),
  );
  const lay = (f: Field<R>, { kind, values: at, categories }: Column) => {
    const order = [...new Set(kept.map(i => at[i]!))];
    if (kind !== 'text') order.sort((a, b) => a - b);
    return {
      kind,
      label: typeof f === 'string' ? f : '',
      categories: order.map(namesOf(kind, categories, [order], true, locale)),
      ...(kind !== 'text' && { keys: order }),
      slots: new Map(order.map((v, i) => [v, i])),
    };
  };
  const { slots: columns, ...across } = lay(x, xs);
  const { slots: rows, ...up } = lay(y, ys);
  if (!fits(columns.size, rows.size))
    fail(
      `a grid of ${formatNumber(columns.size)} columns by ${formatNumber(rows.size)} rows is over the limit of ${formatNumber(MAX_CELLS)} cells`,
      'x and y as fields with fewer distinct values',
    );
  const cellOf = (i: number) => rows.get(ys.values[i]!)! * columns.size + columns.get(xs.values[i]!)!;
  const cells = new Float64Array(columns.size * rows.size).fill(Number.NaN);
  for (const i of kept) cells[cellOf(i)] = values[i]!;
  // Made on the first hit rather than beside cells, which may be millions long.
  let owners: Map<number, number> | undefined;
  const rowOf = (cell: number) => {
    if (!owners) {
      owners = new Map();
      for (const i of kept) owners.set(cellOf(i), i);
    }
    return owners.get(cell);
  };
  return {
    x: across,
    y: up,
    label: typeof value === 'string' ? value : 'value',
    values: cells,
    some: cells.some(Number.isFinite),
    rowOf,
  };
}

export const build: Build<Shown<HeatmapInput>> = (p, { source: s, theme, palette, memo }) => {
  listOnly(NAME, p.colors, 'the cells take their colours from color');
  if (s.length) {
    if (given(p, 'label')) throw new Error(`${NAME}: use x, y and value, not label and value`);
    for (const k of ['zoom', 'follow'])
      if (given(p, k)) throw new Error(`${NAME}: ${k} does not apply to a grid of cells`);
  }
  const picked = memo('fields', [s, p.x, p.y, p.value, String(p.locale)], () => pick(s, p, p.locale));
  const { color: scale } = p;
  // By value, not identity: a scale made inline is new on every render.
  const chosen = memo(
    'color',
    scale ? [...(scale.domain ?? []), ...scale.stops, ...scale.table] : [],
    () => scale,
  );
  const host = memo<{ chart?: Internals }>('host', [], () => ({}));
  const first = colorsFor(theme, undefined, 1, palette)[0]!;
  const ramp = memo('ramp', [first, theme.surface], () => defaultRamp(host, first, theme.surface));
  const color = chosen ?? ramp;
  const hosted: Feature = c => {
    host.chart = c;
    return { destroy: () => void (host.chart === c && (host.chart = undefined)) };
  };
  const axis = (side: Side | undefined, label: string | false | undefined, reverse?: boolean) =>
    band(
      defined({
        ...titleFrom(label, side?.label ?? ''),
        categories: side?.categories ?? [],
        keys: side?.keys,
        reverse,
      }),
    );
  const down = picked && topDown(NAME, picked.y.kind === 'text', p.yAxis?.reverse);
  const features = featuresOf({ ...p, zoom: false }, picked?.some ? 2 : 0);
  const shown = picked && { ...picked, number: numbersIn(p.locale) };
  const ref = memo<{ current?: typeof shown }>('tooltip', [], () => ({}));
  const adopt = () => void (ref.current = shown);
  const place = (row: number) => {
    const { x, y } = ref.current!;
    const n = x.categories.length;
    return [x.categories[row % n], y.categories[Math.floor(row / n)]] as const;
  };
  const text: Grouped = {
    mode: 'nearest',
    text: (label, _x, _y, row) => {
      const [column, line] = place(row!);
      return `${column} · ${line} · ${label}: ${ref.current!.number(ref.current!.values[row!]!)}`;
    },
    cells: (label, _x, _y, row) => {
      const { x, y, values, number } = ref.current!;
      const [column, line] = place(row!);
      return [
        { header: x.label, value: column ?? '' },
        { header: y.label, value: line ?? '' },
        { header: label, value: number(values[row!]!) },
      ];
    },
  };
  return {
    options: {
      ...sizeOf(p),
      theme,
      x: axis(picked?.x, p.xAxis?.label),
      y: axis(picked?.y, p.yAxis?.label, down || undefined),
      marks: picked
        ? [
            heatmap(
              defined({
                key: 'heatmap',
                label: picked.label,
                values: picked.values,
                columns: picked.x.categories.length,
                color,
              }),
            ),
          ]
        : [],
    },
    features,
    text,
    rowOf: (_, row) => picked?.rowOf(row),
    unfocused: unfocused(NAME),
    adopt,
    use: () => {
      adopt();
      return [...install(features, text), hosted];
    },
  };
};

export const heatmapChart = easyChart('heatmap', build);
