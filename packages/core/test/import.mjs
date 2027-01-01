// Runs in Node, which has no DOM, against the built library that ships.
import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInThisContext } from 'node:vm';
import * as charts from '../dist/charts/index.js';
import * as lib from '../dist/index.js';

deepStrictEqual(
  Object.keys(lib).sort(),
  [
    'a11y',
    'above',
    'animate',
    'annotate',
    'arcs',
    'area',
    'arranger',
    'band',
    'bands',
    'bar',
    'bare',
    'beside',
    'bin',
    'box',
    'candlestick',
    'brand',
    'cumulate',
    'brush',
    'crosshair',
    'dark',
    'dashed',
    'dots',
    'errorBars',
    'fiveNumbers',
    'focusing',
    'follow',
    'fonts',
    'fromLinks',
    'fromTree',
    'funnel',
    'gradient',
    'heatmap',
    'hover',
    'hoverFocus',
    'legend',
    'light',
    'lastDot',
    'line',
    'linked',
    'log',
    'loupe',
    'monotoneX',
    'navigator',
    'nearestOnLine',
    'noHit',
    'notes',
    'onClick',
    'onHover',
    'onLayout',
    'onPointerChange',
    'palette',
    'paletteDark',
    'place',
    'plot',
    'radar',
    'radialBars',
    'rule',
    'sankey',
    'sequential',
    'sharedZero',
    'stack',
    'sunburst',
    'sync',
    'table',
    'ticked',
    'ticks',
    'time',
    'toBlob',
    'tooltip',
    'treemap',
    'webgl',
    'whenSettled',
    'zone',
    'zoom',
  ].sort(),
  'exports',
);

const binned = lib.bin([1, 2, 3, 4, 5, 6, 7, 8]);
deepStrictEqual([...binned.y2], [2, 2, 2, 2], 'bin');
const [low, high] = lib.stack([
  [1, -2],
  [3, 4],
]);
deepStrictEqual(
  [[...low.y1], [...low.y2], [...high.y1], [...high.y2]],
  [
    [0, 0],
    [1, -2],
    [1, 0],
    [4, 4],
  ],
  'stack',
);
const stats = lib.fiveNumbers([[5, 1, 3, 2, 4, NaN]]);
deepStrictEqual(
  [stats.min[0], stats.q1[0], stats.median[0], stats.q3[0], stats.max[0]],
  [1, 2, 3, 4, 5],
  'fiveNumbers',
);
const tree = lib.fromTree({
  name: 'all',
  children: [
    { name: 'a', value: 2 },
    { name: 'b', value: 3 },
  ],
});
deepStrictEqual(tree, { nodes: ['all', 'a', 'b'], parent: [-1, 0, 0], value: [0, 2, 3] }, 'fromTree');
const flows = lib.fromLinks([
  { source: 'a', target: 'b', value: 2 },
  { source: 'b', target: 'c', value: 1 },
]);
deepStrictEqual(
  flows,
  { nodes: ['a', 'b', 'c'], source: [0, 1], target: [1, 2], value: [2, 1] },
  'fromLinks',
);

const ly = lib.log({ label: 'y' });
const logged = ly.col(new Float64Array([1, 100, 0, -1, NaN]));
deepStrictEqual([logged instanceof Float64Array, ...logged], [true, 0, 2, NaN, NaN, NaN], 'log col typed');
deepStrictEqual(ly.col([1000, 0]), [3, NaN], 'log col plain');
deepStrictEqual(+ly.from(ly.to(123.456, ly), ly).toPrecision(12), 123.456, 'log round trip');

const [x, y, colors, color] = [[0, 1, 2], [1, 3, 2], ['#e15759', '#4e79a7'], '#4e79a7'];
const marks = [
  lib.line({ x, y, color, fill: lib.gradient(0.4, 0) }),
  lib.area({ x: [0, 1], ...low, color }),
  lib.bar({ ...binned, color }),
  lib.dots({ x, y, color, r: [2, 3, 4] }),
  lib.lastDot({ x, y, color }),
  lib.ticks({ x, y, color, size: 4 }),
  lib.zone({ y1: 1, y2: 2, color }),
  lib.rule({ y: [1, 2], color, text: 'goal' }),
  lib.errorBars({ x: [0, 1], y1: low.y1, y2: low.y2, color }),
  lib.box({ x: [0], ...stats, color }),
  lib.heatmap({ values: [1, 2, 3, 4], columns: 2 }),
  lib.arcs({ values: [1, 2], colors }),
  lib.funnel({ values: [3, 1], colors }),
  lib.radialBars({ values: [1, 2], colors }),
  ...lib.radar({ axes: ['a', 'b', 'c'], series: [{ values: y, color: colors[0] }] }),
  lib.sankey({ ...flows, colors }),
  lib.treemap({ ...tree, colors }),
  lib.sunburst({ ...tree, colors }),
];
for (const [i, mark] of marks.entries()) {
  deepStrictEqual(typeof mark.prepare, 'function', `marks[${i}].prepare`);
}

deepStrictEqual(
  Object.keys(charts).sort(),
  [
    'areaChart',
    'barChart',
    'boxPlotChart',
    'candlestickChart',
    'comboChart',
    'equal',
    'fallback',
    'funnelChart',
    'heatmapChart',
    'histogramChart',
    'lineChart',
    'mount',
    'mountBare',
    'pieChart',
    'plain',
    'radarChart',
    'radialBarChart',
    'sankeyChart',
    'scatterChart',
    'sunburstChart',
    'treemapChart',
  ],
  'charts exports',
);
strictEqual(await import('swiftplot/charts'), charts, 'swiftplot/charts');
const refusal = (props, chart = charts.lineChart) => {
  try {
    chart.spec({ data: [1, 2], ...props });
  } catch (e) {
    return e.message;
  }
};
const missing = (prop, entry) =>
  `lineChart: ${prop} needs import '${entry}' in the app (two copies of swiftplot also cause this)`;
strictEqual(
  refusal({ onGeometry() {} }),
  missing('onGeometry', 'swiftplot/geometry'),
  'onGeometry without swiftplot/geometry',
);
for (const [entry, props] of Object.entries({
  'swiftplot/loupe': { loupe: true },
  'swiftplot/navigator': { navigator: true },
  'swiftplot/notes': { notes: [{ x: 1, y: 1, text: 'a' }] },
  'swiftplot/sync': { sync: 'a' },
  'swiftplot/text': { text: true },
})) {
  strictEqual(refusal(props), missing(Object.keys(props)[0], entry), `the prop without ${entry}`);
  deepStrictEqual(Object.keys(await import(entry)), [], `${entry} exports`);
  strictEqual(refusal(props), undefined, `the prop with ${entry}, in the registry the charts read`);
}
const geometry = await import('swiftplot/geometry');
strictEqual(geometry, await import('../dist/geometry.js'), 'swiftplot/geometry');
deepStrictEqual(Object.keys(geometry).sort(), ['geometry', 'geometryOf'], 'swiftplot/geometry exports');
strictEqual(
  refusal({ onGeometry() {} }),
  undefined,
  'onGeometry with swiftplot/geometry, in the registry the charts read',
);
// In a process of its own, as the imports above have registered every feature here.
execFileSync(
  process.execPath,
  [
    '--input-type=module',
    '--eval',
    `import { lineChart } from 'swiftplot/charts';
import * as all from 'swiftplot/all';
if (Object.keys(all).length) throw new Error('swiftplot/all exports something');
lineChart.spec({ data: [1, 2], loupe: true, navigator: true, notes: [], sync: 'a', text: true, onGeometry() {} });`,
  ],
  { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: ['ignore', 'inherit', 'inherit'] },
);
const element = await import('../dist/element/index.js');
deepStrictEqual(Object.keys(element), ['define'], 'element exports');
strictEqual(await import('swiftplot/element'), element, 'swiftplot/element');
element.define({ line: charts.lineChart });
strictEqual(
  await import('swiftplot/element/all'),
  await import('../dist/element/all.js'),
  'swiftplot/element/all',
);
const json = { with: { type: 'json' } };
const { default: schema } = await import('swiftplot/schema.json', json);
strictEqual(schema, (await import('../dist/schema.json', json)).default, 'swiftplot/schema.json');
strictEqual(
  readFileSync(new URL('../dist/schema.json', import.meta.url), 'utf8'),
  JSON.stringify(schema),
  'dist/schema.json has no whitespace',
);
deepStrictEqual(
  Object.keys(schema.$defs)
    .map(kind => `${kind}Chart`)
    .sort(),
  Object.keys(charts)
    .filter(name => name.endsWith('Chart'))
    .sort(),
  'schema.json kinds',
);
const rows = [
  { date: '2026-11-01', api: 1, web: 2 },
  { date: '2026-11-02', api: 3, web: 4 },
];
strictEqual(charts.lineChart.spec({ data: rows }).marks.length, 2, 'lineChart.spec');
const parts = [
  { page: '/', visits: 3 },
  { page: '/docs', visits: 2 },
];
const ratings = [
  { feature: 'screen', a: 4, b: 2 },
  { feature: 'camera', a: 3, b: 5 },
  { feature: 'battery', a: 2, b: 4 },
];
const grid = [
  { day: 'Mon', hour: '08', requests: 4 },
  { day: 'Mon', hour: '12', requests: 7 },
  { day: 'Tue', hour: '08', requests: 1 },
];
const waits = [
  { day: 'Mon', minutes: 4 },
  { day: 'Mon', minutes: 7 },
  { day: 'Tue', minutes: 5 },
];
const prices = [
  { date: '2026-11-02', open: 1, high: 4, low: 1, close: 3 },
  { date: '2026-11-03', open: 3, high: 5, low: 2, close: 2 },
];
const links = [
  { from: 'salary', to: 'budget', amount: 5 },
  { from: 'budget', to: 'rent', amount: 3 },
];
const nested = {
  name: 'all',
  children: [
    { name: 'src', value: 3 },
    { name: 'test', value: 2 },
  ],
};
const specs = {
  pieChart: charts.pieChart.spec({ data: parts }),
  funnelChart: charts.funnelChart.spec({ data: parts }),
  radialBarChart: charts.radialBarChart.spec({ data: parts }),
  radarChart: charts.radarChart.spec({ data: ratings }),
  heatmapChart: charts.heatmapChart.spec({ data: grid }),
  histogramChart: charts.histogramChart.spec({ data: [1, 2, 2, 5] }),
  boxPlotChart: charts.boxPlotChart.spec({ data: waits }),
  candlestickChart: charts.candlestickChart.spec({ data: prices }),
  sankeyChart: charts.sankeyChart.spec({ data: links }),
  treemapChart: charts.treemapChart.spec({ data: nested }),
  sunburstChart: charts.sunburstChart.spec({ data: nested }),
  comboChart: charts.comboChart.spec({ data: rows, bars: 'api', lines: 'web' }),
};
deepStrictEqual(
  Object.fromEntries(Object.entries(specs).map(([name, { marks }]) => [name, marks.length])),
  {
    pieChart: 1,
    funnelChart: 1,
    radialBarChart: 1,
    radarChart: 3,
    heatmapChart: 1,
    histogramChart: 1,
    boxPlotChart: 1,
    candlestickChart: 1,
    sankeyChart: 1,
    treemapChart: 1,
    sunburstChart: 1,
    comboChart: 2,
  },
  'specs',
);

const small = await import('../dist/cdn/swiftplot.js');
deepStrictEqual(Object.keys(small).sort(), Object.keys(lib).sort(), 'cdn/swiftplot.js exports');
const full = await import('../dist/cdn/swiftplot.charts.js');
strictEqual(
  refusal(
    { loupe: true, navigator: true, notes: [], sync: 'a', text: true, onGeometry() {} },
    full.lineChart,
  ),
  undefined,
  'cdn/swiftplot.charts.js registers the loupe, the navigator, notes, sync, text and geometry',
);
deepStrictEqual(
  Object.keys(full).sort(),
  [...Object.keys(lib), ...Object.keys(charts), 'define', 'geometry', 'geometryOf'].sort(),
  'cdn/swiftplot.charts.js exports',
);
const script = readFileSync(new URL('../dist/cdn/swiftplot.charts.global.js', import.meta.url), 'utf8');
const { geometry: made, geometryOf } = runInThisContext(`${script};swiftplot`);
deepStrictEqual([typeof made, typeof geometryOf], ['function', 'function'], 'the CDN global has geometryOf');
const { jsdelivr, unpkg } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
for (const path of [jsdelivr, unpkg]) readFileSync(new URL(`../${path}`, import.meta.url));

const reached = new Set();
const walk = url => {
  if (reached.has(url.href)) return;
  reached.add(url.href);
  for (const [, path] of readFileSync(url, 'utf8').matchAll(/(?:from|import) '(\.[^']+)'/g))
    walk(new URL(path, url));
};
walk(new URL('../dist/index.js', import.meta.url));
const chartsDir = new URL('../dist/charts/', import.meta.url).href;
deepStrictEqual(
  [...reached].filter(href => href.startsWith(chartsDir)),
  [],
  'core entry imports no charts',
);
const imports = path => reached.has(new URL(`../dist/features/${path}`, import.meta.url).href);
strictEqual(imports('geometry.js'), false, 'core entry imports no geometry');
reached.clear();
walk(new URL('../dist/charts/index.js', import.meta.url));
strictEqual(imports('loupe.js'), false, 'charts entry imports no loupe');
strictEqual(imports('navigator.js'), false, 'charts entry imports no navigator');
strictEqual(imports('geometry.js'), false, 'charts entry imports no geometry');
strictEqual(imports('linked.js'), false, 'charts entry imports no linked charts');
strictEqual(imports('endNames.js'), false, 'charts entry imports no names at the ends');
strictEqual(imports('notes.js'), false, 'charts entry imports no notes');
reached.clear();
walk(new URL('../dist/loupe.js', import.meta.url));
strictEqual(imports('loupe.js'), true, 'loupe entry imports the loupe');
strictEqual(imports('linked.js'), false, 'loupe entry imports no linked charts');
