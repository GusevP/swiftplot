import { bar } from '../marks/bar.js';
import type { Grouped } from '../features/tooltip.js';
import { box } from '../marks/box.js';
import { blended } from '../paint.js';
import { band } from '../scales/band.js';
import { numberText } from '../text.js';
import { bin, binOf, cumulate, fiveNumbers } from '../transforms.js';
import type { Col, MarkColumns } from '../types.js';
import {
  defined,
  easyChart,
  featuresOf,
  UNZOOMED,
  given,
  install,
  keyed,
  linear,
  notesFor,
  NUMBERS,
  sizeOf,
  titleFrom,
  uncounted,
  unfocused,
  type Shown,
} from './build.js';
import { counting, isWhole } from '../scales/ticked.js';
import type { Build } from './controller.js';
import { exactText, formatNumber, namesOf, numbersIn, oneColor, valueText } from './defaults.js';
import { reader, type Field } from './fields.js';
import type { Source } from './source.js';
import type { Axes, Base, BoxPlotProps, HistogramProps, Noted } from './types.js';

type HistogramInput = Axes &
  Noted &
  Base & { data?: unknown; x?: Field<never> } & Pick<HistogramProps<undefined>, 'bins' | 'cumulative'>;
type Bins = ReturnType<typeof bin>;
type Counts = {
  label: string;
  bins: Bins;
  digits: number;
  full: boolean;
  counted: { data: Col; edges: Col };
};

const HISTOGRAM = 'histogramChart';
const MAX_BINS = 1_000_000;

function narrowest({ x1, x2 }: Bins) {
  let least = Infinity;
  for (let i = 0; i < x1.length; i++) {
    const w = x2[i]! - x1[i]!;
    if (w > 0 && w < least) least = w;
  }
  return least;
}

/**
 * Edges read back from their text stand in the strict order of the edges: each is off by less than half the narrowest
 * bin. As a tick past the 20 decimals all engines take, and for a finite edge of a list with no locale.
 */
function edgeFormat({ digits, full }: Counts, locale: Base['locale'], listed: boolean) {
  const exact = full ? numberText(locale) : exactText(locale);
  if (digits > 20) return exact;
  const f = new Intl.NumberFormat((locale ?? 'en-US') as string[], {
    maximumFractionDigits: digits,
    ...(locale === undefined && { useGrouping: false }),
  });
  return (v: number) => (listed && locale === undefined && Number.isFinite(v) ? exact(v) : f.format(v));
}

function count<R>(s: Source<R>, named: Field<R> | undefined, by: HistogramInput['bins']): Counts | undefined {
  const { fail, check, sole, numeric } = reader(s, HISTOGRAM);
  if (!s.length) return undefined;
  if (s.shape === 'pairs')
    fail(
      'a list of pairs has no one list of values',
      'numbers, or rows or columns with a field of numbers for x',
    );
  if (typeof by === 'number' && by > MAX_BINS)
    throw new Error(`${HISTOGRAM}: ${formatNumber(by)} bins are over the limit of ${formatNumber(MAX_BINS)}`);
  const given = s.shape ? 'value' : named;
  const x = sole('x', given, check([['x', given]], ['x']));
  const data = numeric(x, 'x').values;
  const bins = bin(data, by);
  // Both ends of the bins are views of one list, the edges.
  const edges = new Float64Array(bins.x2.buffer);
  const width = narrowest(bins);
  // Two decimals at most, or as many as tell the edges of the narrowest bin apart.
  const digits = Math.max(Math.ceil(-Math.log10(width)) + 1, 2);
  const text = exactText(undefined);
  return {
    label: typeof x === 'string' ? x : '',
    bins,
    digits,
    full: (digits > 20 || typeof by === 'object') && edges.some(v => Math.abs(+text(v) - v) >= width / 4),
    counted: { data, edges },
  };
}

const binAt = ({ data, edges }: MarkColumns, row: number) => binOf(edges as Col, data![row]!);

export const buildHistogram: Build<Shown<HistogramInput>> = (p, { source: s, theme, palette, memo }) => {
  if (s.length)
    for (const k of ['y', 'label', 'value'])
      if (given(p, k)) throw new Error(`${HISTOGRAM}: use x for the values counted, not ${k}`);
  if (given(p, 'follow')) throw new Error(`${HISTOGRAM}: follow does not apply to bins`);
  const color = oneColor(HISTOGRAM, theme, p.colors, palette);
  const { bins: by } = p;
  const picked = memo(
    'fields',
    [s, p.x, typeof by, ...(typeof by === 'object' ? Array.from(by) : [by])],
    () => count(s, p.x, by),
  );
  const noted = notesFor(HISTOGRAM, p.notes, { x: NUMBERS, y: NUMBERS }, !!s.length, memo);
  const features = { ...featuresOf(p, 1), notes: !!noted };
  const share = p.cumulative === 'share';
  const running =
    picked && p.cumulative ? memo('cumulative', [picked], () => cumulate(picked.bins.y2)) : undefined;
  const total = running?.at(-1) || 1;
  const heights = running && share ? memo('share', [running], () => running.map(v => v / total)) : running;
  const number = numbersIn(p.locale);
  const shares =
    p.locale && new Intl.NumberFormat(p.locale as string[], { style: 'percent', maximumFractionDigits: 2 });
  const percent = (v: number) =>
    shares ? shares.format(+formatNumber(v * 100) / 100) : `${formatNumber(v * 100)}%`;
  const text = {
    picked,
    running,
    total,
    share,
    x: valueText(p.xAxis) ?? (picked && edgeFormat(picked, p.locale, typeof by === 'object')),
    y: valueText(p.yAxis) ?? number,
    number,
    percent: (share && p.yAxis?.valueFormat) || percent,
  };
  const ref = memo<{ current?: typeof text }>('tooltip', [], () => ({}));
  const adopt = () => {
    ref.current = text;
    noted?.adopt();
  };
  // A bin's range, or for a running total its upper edge, then its count and, running, its share.
  const parts = (label: string, v: number, row: number) => {
    const { picked: shown, running: sums, total: all, share: shared, x, y, number, percent } = ref.current!;
    const { x1, x2 } = shown!.bins;
    if (!sums) return [`${x!(x1[row]!)} – ${x!(x2[row]!)}`, label, y(v)];
    const n = sums[row]!;
    return [
      `${row === x2.length - 1 ? '≤' : '<'} ${x!(x2[row]!)}`,
      label,
      shared ? number(n) : y(n),
      percent(n / all),
    ];
  };
  const said: Grouped = {
    mode: 'nearest',
    xTitle: (_x, row) => parts('', 0, row!)[0]!,
    valueText: v => (ref.current!.share ? ref.current!.percent : ref.current!.y)(v),
    text: (label, _x, v, row) => {
      const [range, name, count, share] = parts(label, v, row!);
      return `${range} · ${name}: ${count}${share === undefined ? '' : `, ${share}`}`;
    },
    cells: (label, _x, v, row) => {
      const [range, name, count, share] = parts(label, v, row!);
      return [
        { header: ref.current!.picked!.label, value: range! },
        { header: name!, value: count! },
        ...(share === undefined ? [] : [{ header: 'share', value: share }]),
      ];
    },
  };
  return {
    options: {
      ...sizeOf(p),
      theme,
      x: linear(p.xAxis, picked?.label ?? ''),
      y: linear(
        share ? uncounted(p.yAxis) : p.yAxis,
        picked ? (running ? `cumulative ${share ? 'share' : 'count'}` : 'count') : '',
      ),
      marks: picked
        ? [
            bar({
              key: 'histogram',
              label: 'count',
              ...picked.bins,
              ...(heights && { y2: heights }),
              color,
              gap: 1,
            }),
          ]
        : [],
    },
    features,
    texts: [p.xAxis?.valueFormat, p.yAxis?.valueFormat, noted?.list],
    text: said,
    unfocused: unfocused(HISTOGRAM),
    rowsOf: m =>
      picked && m.key === 'histogram' && m.inputs?.columns.x1
        ? { kind: 'bin', columns: picked.counted, group: binAt }
        : undefined,
    adopt,
    use: () => {
      adopt();
      return install(features, said, undefined, undefined, undefined, noted?.feature);
    },
  };
};

type BoxFields<R> = { x?: Field<R> | null; y?: Field<R> };
type BoxInput = Base &
  Noted &
  BoxFields<never> & { data?: unknown } & Pick<BoxPlotProps<undefined>, 'fill' | 'xAxis' | 'yAxis'>;
type Boxes = {
  x: string;
  y: string;
  label: string;
  categories: string[];
  /** The date or the number behind each category; none where they are text. */
  keys: number[] | undefined;
  at: Float64Array;
  five: ReturnType<typeof fiveNumbers>;
  whole: boolean;
  /** The box of each row, -1 for a row in none. */
  counted: { data: Col };
};

const BOX_PLOT = 'boxPlotChart';

function boxes<R>(s: Source<R>, props: BoxFields<R>, locale: Base['locale']): Boxes | undefined {
  const { kinds, fail, check, sole, read, numeric } = reader(s, BOX_PLOT);
  if (!s.length) return undefined;
  const p: BoxFields<R> =
    s.shape === 'numbers' ? { y: 'value' } : s.shape === 'pairs' ? { x: 'x', y: 'y' } : props;
  const pool = check(
    [
      ['x', p.x ?? undefined],
      ['y', p.y],
    ],
    ['y'],
  );
  const y = sole('y', p.y, pool);
  const { values } = numeric(y, 'y');
  let x = p.x;
  if (x === undefined) {
    const texts = pool.filter(f => kinds.get(f) === 'text');
    const pass = 'or x: null for one box';
    if (texts.length > 1)
      fail(
        `${texts.map(f => `"${f}"`).join(', ')} are all fields of text, so x cannot be guessed`,
        `x as one of them, ${pass}`,
      );
    x = texts[0];
    if (x !== undefined) {
      const c = read(x, '', 'x');
      if (c.categories!.length === c.values.length - Array.from(c.values).filter(Number.isNaN).length)
        fail(
          `no value of "${x}" repeats, so every box would hold one row`,
          `x as the field of groups, ${pass}`,
        );
    }
  }
  const groups = new Map<number, { at: number; values: number[] }>();
  let categories = [''];
  let keys: number[] | undefined;
  const by = x == null ? undefined : read(x, 'the accessor x', 'x');
  const data = new Int32Array(s.length).fill(-1);
  for (let i = 0; i < s.length; i++) {
    const g = by ? by.values[i]! : 0;
    if (!Number.isFinite(g)) continue;
    let group = by && groups.get(g);
    if (by && !group) groups.set(g, (group = { at: groups.size, values: [] }));
    group?.values.push(values[i]!);
    if (Number.isFinite(values[i])) data[i] = group?.at ?? 0;
  }
  if (by) {
    const name = namesOf(by.kind, by.categories, [by.values], true, locale);
    categories = Array.from(groups.keys(), name);
    if (by.kind !== 'text') keys = [...groups.keys()];
  }
  const lists = by ? Array.from(groups.values(), g => g.values) : [values];
  return {
    x: typeof x === 'string' ? x : '',
    y: typeof y === 'string' ? y : '',
    label: typeof y === 'string' ? y : 'y',
    categories,
    keys,
    at: Float64Array.from(categories, (_, i) => i),
    five: fiveNumbers(lists),
    whole: isWhole(lists),
    counted: { data },
  };
}

const boxAt = ({ data }: MarkColumns, row: number) => data![row] ?? -1;

export const buildBoxPlot: Build<Shown<BoxInput>> = (p, { source: s, theme, palette, memo }) => {
  if (s.length) {
    if (given(p, 'label') || given(p, 'value'))
      throw new Error(`${BOX_PLOT}: use x and y, not label and value`);
    for (const k of ['zoom', 'navigator', 'follow'])
      if (given(p, k)) throw new Error(`${BOX_PLOT}: ${k} does not apply to boxes`);
  }
  const color = oneColor(BOX_PLOT, theme, p.colors, palette);
  const picked = memo('fields', [s, p.x, p.y, String(p.locale)], () => boxes(s, p, p.locale));
  const noted = notesFor(
    BOX_PLOT,
    p.notes,
    { x: keyed(picked?.categories ?? [], picked?.keys), y: NUMBERS },
    !!s.length,
    memo,
  );
  const features = { ...featuresOf({ ...p, ...UNZOOMED }, 1), notes: !!noted };
  const text = { picked, value: valueText(p.yAxis) ?? numbersIn(p.locale) };
  const ref = memo<{ current?: typeof text }>('tooltip', [], () => ({}));
  const adopt = () => {
    ref.current = text;
    noted?.adopt();
  };
  const said: Grouped = {
    mode: 'nearest',
    text: (label, _x, _y, row) => {
      const { picked: shown, value } = ref.current!;
      const group = shown!.categories[row!];
      const numbers = Object.entries(shown!.five).map(([k, v]) => `${k} ${value(v[row!]!)}`);
      return `${group ? `${group} · ` : ''}${label}: ${numbers.join(', ')}`;
    },
    cells: (_label, _x, _y, row) => {
      const { picked: shown, value } = ref.current!;
      return [
        { header: shown!.x ?? '', value: shown!.categories[row!] ?? '' },
        ...Object.entries(shown!.five).map(([k, v]) => ({ header: k, value: value(v[row!]!) })),
      ];
    },
  };
  return {
    options: {
      ...sizeOf(p),
      theme,
      x: band({ ...titleFrom(p.xAxis?.label, picked?.x ?? ''), categories: picked?.categories ?? [] }),
      y: linear(picked?.whole ? p.yAxis : uncounted(p.yAxis), picked?.y ?? ''),
      marks: picked
        ? [
            box(
              defined({
                key: 'box',
                label: picked.label,
                x: picked.at,
                ...picked.five,
                color,
                fill: blended(p.fill),
              }),
            ),
          ]
        : [],
    },
    features,
    texts: [p.yAxis?.valueFormat, noted?.list],
    text: said,
    unfocused: unfocused(BOX_PLOT),
    rowsOf: m => (picked && m.key === 'box' ? { columns: picked.counted, group: boxAt } : undefined),
    adopt,
    use: () => {
      adopt();
      return install(features, said, undefined, undefined, undefined, noted?.feature);
    },
  };
};

/** With no rows its counts are read as one of zero, so they keep their whole ticks. */
export const histogramChart = /* @__PURE__ */ easyChart(
  'histogram',
  buildHistogram,
  (axis, at, marks, memo) => counting(axis, at, marks[0] ? marks : [{ channels: { x: [], y: [[0]] } }], memo),
);
export const boxPlotChart = /* @__PURE__ */ easyChart('boxPlot', buildBoxPlot, counting);
