import { expect, vi } from 'vitest';

import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  funnelChart,
  heatmapChart,
  histogramChart,
  lineChart,
  pieChart,
  radarChart,
  radialBarChart,
  sankeyChart,
  scatterChart,
  sunburstChart,
  treemapChart,
} from '../src/charts/index.js';
import type { Geometry, GeometryKind } from '../src/geometry.js';
import { named } from '../src/sync.js';
import '../src/endText.js';
import '../src/navigator.js';
import '../src/syncing.js';
import { host, loupeBox, loupeTexts, shows, tipBoxOf } from './helpers.js';

/** Rows for the line specimens: a dips below zero, so y2Axis.align 'zero' moves the right axis. */
const rows = Array.from({ length: 11 }, (_, x) => ({
  x,
  a: Math.round(Math.sin(x) * 40) / 10 + 1,
  b: x * 3 - 6,
}));
const bars = ['north', 'south', 'east'].map((c, i) => ({ c, a: i + 2, b: 4 - i }));
const many = Array.from({ length: 20_000 }, (_, i) => ({ x: i % 200, y: Math.floor(i / 200) }));
const shown = { width: 300, height: 200, animate: false };
const lines = { ...shown, data: rows, x: 'x', y: ['a', 'b'] };

/**
 * Each moved piece reached through an easy chart's props, spelled as on 0.12.0, beside the same chart without it.
 * All of it is JSON, so the element takes it as an attribute.
 */
export const SPECIMENS = [
  ['line', "curve: 'smooth'", { ...lines, curve: 'smooth' }, { ...lines, curve: 'linear' }],
  ['line', 'dash', { ...lines, dash: [6, 6] }, lines],
  ['line', 'dashFrom', { ...lines, dash: [6, 6], dashFrom: 4 }, { ...lines, dash: [6, 6] }],
  ['line', 'hit: true', { ...lines, hit: true }, { ...lines, hit: false }],
  ['line', 'hit: false', { ...lines, hit: false }, lines],
  ['line', 'fill: true', { ...lines, fill: true }, lines],
  [
    'line',
    'a plain gradient',
    { ...lines, fill: { from: '#ff0000', to: '#0000ff', toward: 'right' } },
    lines,
  ],
  ['line', 'xAxis.step', { ...lines, xAxis: { step: 2.5 } }, lines],
  [
    'line',
    "y2Axis.align: 'zero'",
    { ...lines, y: 'a', y2: 'b', y2Axis: { align: 'zero' } },
    { ...lines, y: 'a', y2: 'b' },
  ],
  [
    'bar',
    'a stacked bar with labels',
    { ...shown, data: bars, x: 'c', y: ['a', 'b'], stack: true, text: true },
    { ...shown, data: bars, x: 'c', y: ['a', 'b'], stack: true },
  ],
  [
    'line',
    'a rule with text',
    { ...lines, rules: [{ y: 2, text: 'goal' }] },
    { ...lines, rules: [{ y: 2 }] },
  ],
  [
    'scatter',
    'a WebGL scatter',
    { ...shown, data: many, x: 'x', y: 'y' },
    { ...shown, data: many.slice(0, 100), x: 'x', y: 'y' },
  ],
] as const;

const counts = [0, 1, 2].map(v => ({ x: v, c: `c${v}`, v, w: v }));
const counted = { ...shown, data: counts, x: 'x', y: 'v' };
/** Every kind with number axes, counts of 0 to 2 along each of those named. */
const COUNTED = [
  ['line', 'line', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  ['area', 'area', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  ['bar', 'bar', { ...counted, x: 'c', y2: 'w' }, ['yAxis', 'y2Axis']],
  ['bar', 'lying bar', { ...counted, x: 'c', horizontal: true }, ['xAxis']],
  ['scatter', 'scatter', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  [
    'combo',
    'combo',
    { ...shown, data: counts, x: 'x', lines: 'v', y2Lines: 'w' },
    ['xAxis', 'yAxis', 'y2Axis'],
  ],
  ['histogram', 'histogram', { ...shown, data: [0, 1, 1, 1] }, ['xAxis', 'yAxis']],
  ['boxPlot', 'boxPlot', { ...counted, x: 'c' }, ['yAxis']],
  [
    'candlestick',
    'candlestick',
    {
      ...shown,
      data: counts.map(r => ({ ...r, x: r.x / 2 })),
      x: 'x',
      open: 'v',
      high: 'v',
      low: 'v',
      close: 'v',
    },
    ['xAxis', 'yAxis'],
  ],
] as const;
const crossed = [
  ['line', lines],
  ['area', lines],
  ['combo', { ...shown, data: rows, x: 'x', lines: ['a', 'b'] }],
] as const;
const coloured = [
  ['bar', { ...shown, data: bars, x: 'c', y: 'a' }],
  ['combo', { ...shown, data: bars, x: 'c', bars: 'a' }],
] as const;

type Specimen = readonly [kind: keyof typeof CHARTS, name: string, props: object, without: object];
/** Each option of 0.14 on every kind that takes it, beside the same chart without it; all of it JSON too. */
export const SPECIMENS_14: readonly Specimen[] = [
  ...crossed.map(([kind, p]): Specimen => [kind, `${kind} crosshair`, { ...p, crosshair: false }, p]),
  ...coloured.map(([kind, p]): Specimen => [kind, `${kind} hoverColor`, { ...p, hoverColor: '#00ff00' }, p]),
  ...(['integer', 'maxTicks'] as const).flatMap(option =>
    COUNTED.map(([kind, name, p, axes]): Specimen => {
      const axis = { [option]: option === 'integer' ? true : 3 };
      // A histogram's counts are whole unless told otherwise.
      const without = name === 'histogram' && option === 'integer' ? { ...p, yAxis: { integer: false } } : p;
      return [kind, `${name} ${option}`, { ...p, ...Object.fromEntries(axes.map(a => [a, axis])) }, without];
    }),
  ),
];
/** The key of every sync specimen, which answers() hears. */
export const SPECIMEN_SYNC = 'specimens';
const BASES = {
  line: lines,
  area: lines,
  bar: { ...shown, data: bars, x: 'c', y: ['a', 'b'] },
  scatter: {
    ...shown,
    data: rows.flatMap(r => [
      { x: r.x, y: r.a, s: 'a' },
      { x: r.x, y: r.b, s: 'b' },
    ]),
    x: 'x',
    y: 'y',
    series: 's',
  },
  combo: { ...shown, data: rows, x: 'x', lines: 'a', bars: 'b' },
  histogram: { ...shown, data: [1, 2, 2, 3, 3, 3, 4, 4, 5], bins: 5 },
  boxPlot: {
    ...shown,
    data: ['p', 'q', 'r'].flatMap(g => [1, 2, 3, 4, 5].map(v => ({ g, v }))),
    x: 'g',
    y: 'v',
  },
  candlestick: {
    ...shown,
    data: [0, 1, 2].map(t => ({ t, o: 1, h: 3, l: 0, c: 2 })),
    x: 't',
    open: 'o',
    high: 'h',
    low: 'l',
    close: 'c',
  },
  heatmap: {
    ...shown,
    data: ['p', 'q', 'r'].flatMap((d, i) => ['u', 'w'].map((h, j) => ({ d, h, v: i + j }))),
    x: 'd',
    y: 'h',
    value: 'v',
    // answers() points off the plot last, as on every other kind, so the link is clear for the specimens after it.
    margin: { left: 40 },
  },
  radar: {
    ...shown,
    data: ['p', 'q', 'r'].map((f, i) => ({ f, a: [10, 4, 6][i], b: [5, 8, 5][i] })),
    x: 'f',
    y: ['a', 'b'],
  },
} as const;
/** A reach each kind whose marks follow one shows at the places answers() points to. */
const REACHES = [
  ['line', 0],
  ['bar', 40],
  ['scatter', 0],
  ['combo', 0],
  ['histogram', 40, { data: [0, 1, 1, 2, 5, 7] }],
  ['radar', 0],
] as const;
/** sync and a focused list on each kind the schema gives them, and reach on each whose marks follow it, beside the same chart without. */
export const SPECIMENS_15: readonly Specimen[] = [
  ...Object.entries(BASES).flatMap(([kind, p]): Specimen[] =>
    kind === 'radar' ? [] : [[kind as keyof typeof CHARTS, `${kind} sync`, { ...p, sync: SPECIMEN_SYNC }, p]],
  ),
  ...(['line', 'area', 'bar', 'scatter', 'combo', 'radar'] as const).map((kind): Specimen => [
    kind,
    `${kind} focused`,
    { ...BASES[kind], focused: ['a'] },
    BASES[kind],
  ]),
  ...REACHES.map(([kind, reach, more]): Specimen => {
    const p = { ...BASES[kind], ...more };
    return [kind, `${kind} reach`, { ...p, reach }, p];
  }),
];
/** The tooltip's JSON options and valueFormat on each kind and axis that takes them, beside the same chart without. */
export const SPECIMENS_16: readonly Specimen[] = [
  ...(['line', 'area', 'combo', 'bar'] as const).map((kind): Specimen => [
    kind,
    `${kind} tooltip title prefix`,
    { ...BASES[kind], tooltip: { mode: 'x', title: { prefix: 'N: ' }, missing: null } },
    BASES[kind],
  ]),
  ['bar', 'bar tooltip nearest', { ...BASES.bar, tooltip: { mode: 'nearest' } }, BASES.bar],
  [
    'scatter',
    'scatter tooltip reach',
    { ...BASES.scatter, tooltip: { mode: 'nearest', reach: 0 } },
    BASES.scatter,
  ],
  ...COUNTED.map(([kind, name, p, axes]): Specimen => {
    const axis = { valueFormat: { style: 'percent' } };
    // A box or a candle of one value draws too thin for answers() to meet.
    const drawn = kind === 'boxPlot' || kind === 'candlestick' ? BASES[kind] : p;
    return [
      kind,
      `${name} valueFormat`,
      { ...drawn, ...Object.fromEntries(axes.map(a => [a, axis])) },
      drawn,
    ];
  }),
];
/** loupe on each kind the schema gives it, small enough for the specimens' charts, beside the same chart without. */
export const SPECIMENS_17: readonly Specimen[] = (
  ['line', 'area', 'bar', 'scatter', 'combo', 'histogram', 'boxPlot', 'candlestick', 'heatmap'] as const
).map((kind): Specimen => [
  kind,
  `${kind} loupe`,
  { ...BASES[kind], loupe: { size: [60, 40], place: kind === 'line' ? 'beside' : 'top-left' } },
  BASES[kind],
]);
const parts = { ...shown, data: bars, label: 'c', value: 'a' };
const tree = { ...shown, data: { name: 'root', children: bars.map(r => ({ name: r.c, value: r.a })) } };
/** The kinds BASES leaves out, which take font too. */
const ROUND = {
  pie: parts,
  funnel: parts,
  radialBar: parts,
  sankey: {
    ...shown,
    data: [
      { source: 'p', target: 'q', value: 3 },
      { source: 'p', target: 'r', value: 2 },
    ],
  },
  treemap: tree,
  sunburst: tree,
} as const;
/** font on each kind, bold with smaller ticks and italic data labels, beside the same chart without. */
export const SPECIMENS_18: readonly Specimen[] = Object.entries({ ...BASES, ...ROUND }).map(
  ([kind, base]): Specimen => {
    const p = kind === 'bar' ? { ...base, text: true } : base;
    return [
      kind as keyof typeof CHARTS,
      `${kind} font`,
      { ...p, font: { weight: 700, tick: { size: 10 }, dataLabel: { style: 'italic' } } },
      p,
    ];
  },
);
const ruled = ['line', 'area', 'bar', 'scatter', 'combo'] as const;
/** A rule's dash, width and text object, a zone's hatch and text object, on each kind that takes rules and zones, and a bar's text object, beside the same chart without them; all of it JSON. */
export const SPECIMENS_18_TEXT: readonly Specimen[] = [
  ...ruled.map((kind): Specimen => [
    kind,
    `${kind} rules`,
    {
      ...BASES[kind],
      rules: [{ y: 2, dash: [2, 4], width: 2, text: { value: 'goal', align: 'start', color: '#ff0000' } }],
    },
    { ...BASES[kind], rules: [{ y: 2, text: 'goal' }] },
  ]),
  ...ruled.map((kind): Specimen => [
    kind,
    `${kind} zones`,
    {
      ...BASES[kind],
      zones: [
        {
          y: [1, 3],
          hatch: { angle: -45, gap: 4 },
          text: { value: 'band', align: 'end', verticalAlign: 'bottom', color: '#ff0000' },
        },
      ],
    },
    { ...BASES[kind], zones: [{ y: [1, 3], text: 'band' }] },
  ]),
  [
    'bar',
    'bar text',
    {
      ...BASES.bar,
      data: bars.map(r => ({ ...r, lo: r.a - 1, hi: r.a + 1 })),
      y: 'a',
      errorBars: { low: 'lo', high: 'hi' },
      text: { format: { style: 'percent' }, at: 'cap', rotate: -45 },
    },
    {
      ...BASES.bar,
      data: bars.map(r => ({ ...r, lo: r.a - 1, hi: r.a + 1 })),
      y: 'a',
      errorBars: { low: 'lo', high: 'hi' },
      text: true,
    },
  ],
  [
    'bar',
    'bar text overlap',
    {
      ...BASES.bar,
      text: { format: { style: 'currency', currency: 'EUR', minimumFractionDigits: 4 }, overlap: 'drop' },
    },
    { ...BASES.bar, text: { format: { style: 'currency', currency: 'EUR', minimumFractionDigits: 4 } } },
  ],
  ...(['line', 'combo'] as const).map((kind): Specimen => [
    kind,
    `${kind} dash true`,
    { ...BASES[kind], dash: true },
    BASES[kind],
  ]),
  [
    'pie',
    'pie center font',
    { ...parts, inner: 0.6, center: { value: '7', caption: 'users', font: { weight: 700, size: 30 } } },
    { ...parts, inner: 0.6, center: { value: '7', caption: 'users' } },
  ],
];
const PADDED = [
  ['line', 'line', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  ['area', 'area', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  ['bar', 'bar', { ...counted, x: 'c', y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  ['bar', 'lying bar', { ...counted, x: 'c', horizontal: true }, ['xAxis', 'yAxis']],
  ['scatter', 'scatter', { ...counted, y2: 'w' }, ['xAxis', 'yAxis', 'y2Axis']],
  [
    'combo',
    'combo',
    { ...shown, data: counts, x: 'x', lines: 'v', y2Lines: 'w' },
    ['xAxis', 'yAxis', 'y2Axis'],
  ],
  ['histogram', 'histogram', BASES.histogram, ['xAxis', 'yAxis']],
  ['boxPlot', 'boxPlot', BASES.boxPlot, ['xAxis', 'yAxis']],
  ['candlestick', 'candlestick', BASES.candlestick, ['xAxis', 'yAxis']],
  ['heatmap', 'heatmap', { ...BASES.heatmap, margin: {} }, ['xAxis', 'yAxis']],
] as const;
/** The padding SPECIMENS_20 gives one axis a specimen, 12 px more than the 8 px left out. */
export const PADDING = 20;
const spread = <R extends { a: number }>(list: readonly R[]) =>
  list.map(r => ({ ...r, lo: r.a - 1, hi: r.a + 1 }));
const whiskers = { low: 'lo', high: 'hi' };
const ERRORED = {
  line: { ...shown, data: spread(rows), x: 'x', y: 'a', errorBars: whiskers },
  bar: { ...shown, data: spread(bars), x: 'c', y: 'a', errorBars: whiskers },
  scatter: { ...shown, data: spread(rows), x: 'x', y: 'a', errorBars: whiskers },
} as const;
/** The series a specimen silences, the one under the points answers() points to. */
const silenced = { field: 'b', label: 'B', hit: false };
const single = { ...shown, data: rows, x: 'x' };
/** A series entry with hit: false on each prop of each kind that takes one, beside the same entry without it. */
const ENTRIES = [
  ['line', 'y', { ...single, y: ['a', silenced] }],
  ['line', 'y2', { ...single, y: 'a', y2: silenced }],
  ['area', 'y', { ...single, y: ['a', silenced] }],
  ['area', 'y2', { ...single, y: 'a', y2: silenced }],
  ['bar', 'y', { ...shown, data: bars, x: 'c', y: [silenced, 'a'] }],
  ['bar', 'y2', { ...shown, data: bars, x: 'c', y: 'a', y2: silenced }],
  ['scatter', 'y', { ...single, y: silenced, y2: 'a' }],
  ['scatter', 'y2', { ...single, y: 'a', y2: silenced }],
  ['combo', 'lines', { ...single, lines: silenced, bars: 'a' }],
  ['combo', 'bars', { ...single, lines: 'a', bars: silenced }],
  ['combo', 'y2Lines', { ...single, bars: 'a', y2Lines: silenced }],
  ['combo', 'y2Bars', { ...single, lines: 'a', y2Bars: silenced }],
] as const;
const answering = (p: object): object =>
  JSON.parse(JSON.stringify(p, (k, v: unknown) => (k === 'hit' ? undefined : v))) as object;
/**
 * tickPadding on each axis of each kind, errorBars' colour and a percent cap, 'star4' in each list of shapes and hit:
 * false on each chart and series entry that takes it, beside the same chart without; all of it JSON.
 */
export const SPECIMENS_20: readonly Specimen[] = [
  ...PADDED.flatMap(([kind, name, p, axes]) =>
    axes.map((a): Specimen => [kind, `${name} ${a}.tickPadding`, { ...p, [a]: { tickPadding: PADDING } }, p]),
  ),
  ...(['line', 'bar', 'scatter'] as const).map((kind): Specimen => [
    kind,
    `${kind} errorBars.color`,
    { ...ERRORED[kind], errorBars: { ...whiskers, color: 'rgba(255, 0, 0, 0.6)' } },
    ERRORED[kind],
  ]),
  ['bar', 'bar errorBars.cap', { ...ERRORED.bar, errorBars: { ...whiskers, cap: '50%' } }, ERRORED.bar],
  [
    'scatter',
    'scatter shape star4',
    { ...BASES.scatter, shape: 'star4' },
    { ...BASES.scatter, shape: 'star' },
  ],
  [
    'scatter',
    'scatter shapes list star4',
    { ...BASES.scatter, shapes: ['star4', 'circle'] },
    { ...BASES.scatter, shapes: ['star', 'circle'] },
  ],
  [
    'scatter',
    'scatter shapes object star4',
    { ...BASES.scatter, shapes: { a: 'star4' } },
    { ...BASES.scatter, shapes: { a: 'star' } },
  ],
  ...(['line', 'area', 'combo'] as const).map((kind): Specimen => [
    kind,
    `${kind} points star4`,
    { ...BASES[kind], points: { r: 5, shape: 'star4' } },
    { ...BASES[kind], points: { r: 5, shape: 'star' } },
  ]),
  ...(['line', 'area', 'bar', 'scatter', 'combo'] as const).map((kind): Specimen => [
    kind,
    `${kind} hit`,
    { ...BASES[kind], hit: false },
    BASES[kind],
  ]),
  ...ENTRIES.map(([kind, prop, p]): Specimen => [kind, `${kind} ${prop} entry hit`, p, answering(p)]),
];
/** navigator on each kind the schema gives it, beside the same chart without. */
export const SPECIMENS_24: readonly Specimen[] = (
  ['line', 'area', 'bar', 'scatter', 'combo', 'histogram', 'candlestick'] as const
).map((kind): Specimen => [
  kind,
  `${kind} navigator`,
  { ...BASES[kind], navigator: { height: 32 } },
  BASES[kind],
]);
/** text on the two kinds that write it at the ends, beside the same chart without. */
export const SPECIMENS_25: readonly Specimen[] = (['line', 'area'] as const).flatMap((kind): Specimen[] =>
  [true, 'name', { show: 'value', format: { style: 'percent' } }].map(text => [
    kind,
    `${kind} text ${JSON.stringify(text)}`,
    { ...BASES[kind], text },
    BASES[kind],
  ]),
);
export const ALL_SPECIMENS = [
  ...SPECIMENS,
  ...SPECIMENS_14,
  ...SPECIMENS_15,
  ...SPECIMENS_16,
  ...SPECIMENS_17,
  ...SPECIMENS_18,
  ...SPECIMENS_18_TEXT,
  ...SPECIMENS_20,
  ...SPECIMENS_24,
  ...SPECIMENS_25,
];

/** The chart function of each specimen's kind. */
export const CHARTS = {
  line: lineChart,
  area: areaChart,
  bar: barChart,
  scatter: scatterChart,
  combo: comboChart,
  histogram: histogramChart,
  boxPlot: boxPlotChart,
  candlestick: candlestickChart,
  heatmap: heatmapChart,
  radar: radarChart,
  pie: pieChart,
  funnel: funnelChart,
  radialBar: radialBarChart,
  sankey: sankeyChart,
  treemap: treemapChart,
  sunburst: sunburstChart,
} as const;

type Drew = readonly (readonly [kind: GeometryKind, value: number])[];
const placed = [2, 5, 3].map((v, i) => ({ c: 'pqr'[i]!, x: i, v, w: 7 - v, lo: v - 1, hi: v + 1 }));
const drew = (...of: ((r: (typeof placed)[number]) => Drew[number])[]) => placed.map(r => of.map(f => f(r)));
const errored = { ...shown, data: placed, x: 'x', y: 'v', errorBars: { low: 'lo', high: 'hi' } };
/**
 * A small chart of each kind with what each row of its data drew, in the order of keysOf(), and nothing for a kind that
 * has no geometry; `own` by the rows of its mark, which mount() goes by, where those are others.
 */
export const PLACED: Record<keyof typeof CHARTS, { props: object; drew?: Drew[]; own?: Drew[] }> = {
  line: {
    props: { ...errored, x: 'c' },
    drew: drew(
      r => ['point', r.v],
      r => ['errorBar', r.v],
    ),
  },
  area: {
    props: { ...shown, data: placed, x: 'c', y: ['v', 'w'], stack: true },
    drew: drew(
      r => ['point', r.v],
      r => ['point', r.w],
    ),
  },
  bar: {
    props: { ...errored, x: 'c' },
    drew: drew(
      r => ['bar', r.v],
      r => ['errorBar', r.v],
    ),
  },
  scatter: {
    props: { ...errored, xAxis: { domain: [-1, 3] } },
    drew: drew(
      r => ['dot', r.v],
      r => ['errorBar', r.v],
    ),
  },
  combo: {
    props: { ...shown, data: placed, x: 'c', bars: 'v', lines: 'w' },
    drew: drew(
      r => ['bar', r.v],
      r => ['point', r.w],
    ),
  },
  histogram: {
    props: { ...shown, data: [1, 6, 2, 3], bins: [0, 4, 8] },
    drew: [3, 1, 3, 3].map(n => [['bin', n]]),
    own: [3, 1].map(n => [['bar', n]]),
  },
  boxPlot: {
    props: BASES.boxPlot,
    drew: BASES.boxPlot.data.map(() => [['box', 3]]),
    own: ['p', 'q', 'r'].map(() => [['box', 3]]),
  },
  candlestick: { props: BASES.candlestick, drew: BASES.candlestick.data.map(r => [['candle', r.c]]) },
  heatmap: {
    props: BASES.heatmap,
    drew: BASES.heatmap.data.map(r => [['cell', r.v]]),
    own: [0, 1, 2, 1, 2, 3].map(v => [['cell', v]]),
  },
  radar: { props: BASES.radar },
  pie: { props: ROUND.pie },
  funnel: { props: ROUND.funnel },
  radialBar: { props: ROUND.radialBar },
  sankey: { props: ROUND.sankey },
  treemap: { props: ROUND.treemap },
  sunburst: { props: ROUND.sunburst },
};

/** Fails unless each row of PLACED's chart of a kind drew what it says, inside the plot, or the kind has no geometry. */
export function expectPlaced(kind: keyof typeof CHARTS, geometry: Geometry | undefined, own = false) {
  const { drew, own: marked = drew } = PLACED[kind];
  const want = own ? marked : drew;
  if (!want) return expect(geometry, kind).toBeUndefined();
  const { plot } = geometry!;
  const listed = new Map(geometry!.items().map(i => [i.key, i]));
  want.forEach((parts, row) => {
    const found = geometry!.keysOf(row).map(key => listed.get(key)!);
    expect([kind, row, found.map(i => [i.kind, i.value])]).toEqual([kind, row, parts]);
    for (const { key, box: at } of found) {
      expect(Array.from(geometry!.rowsOf(key)!)).toContain(row);
      expect([at.x1 - plot.x1, plot.x2 - at.x2, at.y1 - plot.y1, plot.y2 - at.y2].every(v => v > -0.51)).toBe(
        true,
      );
    }
    expect(geometry!.box(found[0]!.seriesId!, row)).toEqual(found[0]!.box);
  });
  expect(geometry!.keysOf(want.length)).toEqual([]);
}

/** A specimen's options for plot() and mount(), whose own crosshair a spec without one does not turn off. */
export const specOf = (kind: keyof typeof CHARTS, props: object) => ({
  ...CHARTS[kind].spec(props as never),
  ...('crosshair' in props && { crosshair: props.crosshair as boolean }),
});

/**
 * Every canvas as drawn, the text of every div that has some and the computed font of each that writes it: read in the
 * task that drew it, as a WebGL canvas needs.
 */
export const picture = (root: ParentNode) => {
  const divs = [...root.querySelectorAll('div')];
  return {
    canvases: [...root.querySelectorAll('canvas')].map(c => c.toDataURL()),
    text: divs.flatMap(d => d.textContent || []).join('|'),
    fonts: divs.filter(writes).map(faceOf).join('|'),
  };
};

const writes = (d: HTMLElement) =>
  [...d.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
const faceOf = (d: HTMLElement) => {
  const s = getComputedStyle(d);
  return `${s.fontWeight} ${s.fontSize} ${s.fontStyle}`;
};

/** The computed weight, size and style of each visible text in el. */
export const facesOf = (el: HTMLElement) =>
  new Set(
    [...el.querySelectorAll('div')].filter(d => writes(d) && d.getBoundingClientRect().width > 0).map(faceOf),
  );

export const crosshairs = (root: ParentNode) =>
  [...root.querySelectorAll('div')].filter(
    d => d.style.borderLeftStyle === 'dashed' && d.style.display !== 'none',
  ).length;

const half = () => Array.from({ length: 11 }, (_, x) => ({ x, a: 0.5 }));

/** Props each framework component draws with, by component name. */
export const REACH_KINDS: Record<string, object> = {
  LineChart: { data: half() },
  AreaChart: { data: half() },
  BarChart: { data: half() },
  ScatterChart: { data: half() },
  ComboChart: { data: half(), x: 'x', bars: 'a' },
  PieChart: { data: [{ n: 'a', v: 1 }], label: 'n', value: 'v' },
  FunnelChart: { data: [{ n: 'a', v: 1 }], label: 'n', value: 'v' },
  RadialBarChart: { data: [{ n: 'a', v: 1 }], label: 'n', value: 'v' },
  RadarChart: { data: ['a', 'b', 'c'].map((f, i) => ({ f, y: i + 1 })), x: 'f', y: 'y' },
  HeatmapChart: { data: [{ d: 'a', h: 'b', v: 1 }], x: 'd', y: 'h', value: 'v' },
  HistogramChart: { data: [1, 2, 3] },
  BoxPlotChart: { data: [1, 2, 3] },
  CandlestickChart: {
    data: [{ t: 1, o: 1, h: 2, l: 0, c: 1 }],
    x: 't',
    open: 'o',
    high: 'h',
    low: 'l',
    close: 'c',
  },
  SankeyChart: { data: [{ source: 'a', target: 'b', value: 1 }] },
  TreemapChart: { data: { name: 'r', children: [{ name: 'a', value: 1 }] } },
  SunburstChart: { data: { name: 'r', children: [{ name: 'a', value: 1 }] } },
};

/** Each function of a loupe added, replaced and removed: what it writes over the loupe's own texts, and where it puts it. */
export const LOUPE_STEPS: [loupe: unknown, caption?: string, badge?: string, at?: string][] = [
  [{ caption: () => 'c1' }, 'c1'],
  [{ caption: () => 'c2' }, 'c2'],
  [{ badge: () => 'b1' }, undefined, 'b1'],
  [{ badge: () => 'b2' }, undefined, 'b2'],
  [{ place: () => ({ left: 5, top: 6 }) }, undefined, undefined, 'translate(5px, 6px)'],
  [{ place: () => ({ left: 7, top: 6 }) }, undefined, undefined, 'translate(7px, 6px)'],
  [
    { caption: () => 'c', badge: () => 'b', place: () => ({ left: 8, top: 6 }) },
    'c',
    'b',
    'translate(8px, 6px)',
  ],
  [{ place: 'beside' }],
  [true],
];

/** What holds a point while a wrapper's test goes through LOUPE_STEPS, and its tooltip prop. */
export const LOUPE_HOLDS = [
  ['a pin', 'pin', undefined],
  ['a pin, the tooltip off', 'pin', false],
  ['the keys', 'keys', undefined],
  ['the keys, the tooltip off', 'keys', false],
] as const;

/** Checks the loupe: true held in el, and gives the check of each of LOUPE_STEPS after it, on the same chart and loupe. */
export function heldLoupe(el: HTMLElement, by: 'pin' | 'keys', tip: boolean) {
  const canvas = el.querySelector('canvas');
  const lens = loupeBox(el)!;
  const group = el.querySelector('[role=group]');
  const now = () => ({
    shown: [shows(lens), shows(tipBoxOf(el))],
    paired: tipBoxOf(el)?.parentElement === lens.parentElement,
    texts: loupeTexts(el),
    at: lens.parentElement!.style.transform,
    focused: document.activeElement === group,
  });
  const first = now();
  expect(first).toMatchObject({ shown: [true, tip], paired: tip, focused: by === 'keys' });
  expect(first.texts).toEqual([expect.stringMatching(/./), expect.stringMatching(/./)]);
  return (step: number) => {
    const [, caption, badge, at] = LOUPE_STEPS[step]!;
    expect(now(), `step ${step}`).toEqual({
      ...first,
      paired: tip && !at,
      texts: [caption ?? first.texts[0], badge ?? first.texts[1]],
      at: at ?? first.at,
    });
    expect(loupeBox(el) === lens && el.querySelector('canvas') === canvas).toBe(true);
  };
}

/** The components REACH_KINDS names that have no x axis, so refuse sync. */
export const AXISLESS = [
  'PieChart',
  'FunnelChart',
  'RadialBarChart',
  'RadarChart',
  'SankeyChart',
  'TreemapChart',
  'SunburstChart',
];

export const spies = () => ({ onHover: vi.fn(), onClick: vi.fn(), onLayout: vi.fn() });
export type Calls = ReturnType<typeof spies>;

/**
 * What a chart in el draws, at rest and under the pointer, then what its callbacks are given by a move, a press and a
 * click at two places, and what it sends to the charts synced with it on SPECIMEN_SYNC.
 */
export function answers(el: HTMLElement, calls: Calls) {
  const drawn = picture(el);
  const sent: unknown[] = [];
  const leave = named(SPECIMEN_SYNC).join(m => sent.push(m));
  const lit: (ReturnType<typeof picture> & { crosshairs: number })[] = [];
  const root = el.firstElementChild!;
  const box = root.getBoundingClientRect();
  for (const [x, y] of [
    [150, 100],
    [33, 60],
  ] as const) {
    const where = {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
      pointerId: 1,
      clientX: box.left + x,
      clientY: box.top + y,
    };
    root.dispatchEvent(new PointerEvent('pointermove', where));
    lit.push({ ...picture(el), crosshairs: crosshairs(el) });
    for (const type of ['pointerdown', 'pointerup']) root.dispatchEvent(new PointerEvent(type, where));
    root.dispatchEvent(new MouseEvent('click', where));
  }
  leave();
  return {
    ...drawn,
    lit,
    sent,
    layout: plain(calls.onLayout.mock.calls.at(-1)),
    hover: plain(calls.onHover.mock.calls),
    click: plain(calls.onClick.mock.calls),
  };
}

/** A callback's argument as data: the mark it names and the layout's conversions are left out. */
export const plain = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value ?? null, (k, v: unknown) => (k === 'mark' ? undefined : v)));

/** A chart drawn on a new host with fresh callbacks, and what it shows and answers. */
export function answered(draw: (el: HTMLElement, calls: Calls) => unknown) {
  const el = host();
  const calls = spies();
  draw(el, calls);
  return { calls, seen: answers(el, calls) };
}
