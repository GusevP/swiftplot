import { compose, exampleHref, type ChartPage, type Composed, type Example, type Switch } from './define';
import { omit } from './tree';

const stack: Switch = { prop: 'stack', label: 'Stack', kind: 'boolean', value: false };
const curve: Switch = {
  prop: 'curve',
  label: 'Curve',
  kind: 'choice',
  values: ['linear', 'smooth', 'step'],
  value: 'smooth',
};
const points: Switch = { prop: 'points', label: 'Points', kind: 'boolean', value: false };
const lineWidth: Switch = {
  prop: 'lineWidth',
  label: 'Line width',
  kind: 'choice',
  values: ['2', '3'],
  value: '2',
  puts: { '2': omit, '3': 3 },
};
const legend: Switch = { prop: 'legend', label: 'Legend', kind: 'boolean', value: true };
const grid: Switch = {
  prop: 'grid',
  label: 'Grid',
  kind: 'boolean',
  value: true,
  puts: { on: omit, off: false },
};
const turned: Switch = {
  prop: 'xAxis.rotate',
  label: 'Turned labels',
  kind: 'boolean',
  value: false,
  puts: { on: -45, off: omit },
};
const text: Switch = { prop: 'text', label: 'Text', kind: 'boolean', value: true };
const tooltip: Switch = {
  prop: 'tooltip',
  label: 'Tooltip',
  kind: 'boolean',
  value: true,
  puts: { on: omit, off: false },
};
const crosshair: Switch = { prop: 'crosshair', label: 'Crosshair', kind: 'boolean', value: true };
const zoom: Switch = { prop: 'zoom', label: 'Zoom', kind: 'boolean', value: false };

const oneLegend = { legend: 'Needs several series' };
const named = { legend: 'Shows by itself where the chart does not write every name' };
const oneSeries = { ...oneLegend, stack: 'Needs several series' };

/** The main page of each chart type. The browser loads this module, so it imports no example and no data. */
export const chartPages: readonly ChartPage[] = [
  {
    slug: 'line',
    chart: 'lineChart',
    members: [
      { id: 'line-zoom', tab: 'Several series' },
      { id: 'line-from-rows', under: 'line-zoom' },
      { id: 'line-long-data', tab: 'Long data' },
      { id: 'line-annotated', tab: 'Annotated', unavailable: oneLegend },
      { id: 'line-gaps', tab: 'With gaps', unavailable: oneLegend },
      { id: 'line-log', tab: 'Log scale', unavailable: oneLegend },
      { id: 'running-total', tab: 'Running total', unavailable: oneLegend },
      {
        id: 'line-compare',
        tab: 'Two periods',
        unavailable: { fill: 'The two fills would overlap' },
      },
    ],
    groups: [
      {
        label: 'Lines',
        switches: [
          'compare',
          'cumulative',
          curve,
          lineWidth,
          points,
          { prop: 'fill', label: 'Fill', kind: 'boolean', value: false, puts: { on: true, off: omit } },
          'join',
        ],
      },
      { label: 'Labels', switches: ['yAxis.scale', legend, grid] },
      { label: 'Pointer', switches: [tooltip, crosshair, zoom] },
    ],
    recipes: [
      'zone-hatched',
      'line-rows',
      'axis-ticks',
      'legend-rows',
      'line-labels',
      'line-names',
      'line-notes',
      'keyboard-table',
      'line-brush',
      'line-navigator',
      'line-live',
      'line-loupe',
      'sparkline',
      'plot-last-dot',
      'time-zone',
      'line-dashed',
      'line-million',
      'line-hit',
      'small-line',
      'loupe-own-badge',
      'card-and-loupe',
      'own-design',
    ],
  },
  {
    slug: 'area',
    chart: 'areaChart',
    members: [
      { id: 'area-stacked', tab: 'Several series' },
      { id: 'area-long-data', tab: 'Long data' },
      { id: 'area-curves', tab: 'With gaps', unavailable: oneSeries },
    ],
    groups: [
      { label: 'Areas', switches: [stack, curve, points, 'join'] },
      { label: 'Labels', switches: [legend, grid] },
      { label: 'Pointer', switches: [tooltip, crosshair, zoom] },
      { label: 'Drawn on top', switches: ['zones'] },
    ],
    recipes: ['area-names', 'area-notes', 'line-band'],
  },
  {
    slug: 'bar',
    chart: 'barChart',
    members: [
      { id: 'bar-grouped', tab: 'Several series' },
      {
        id: 'bar-horizontal',
        under: 'bar-grouped',
        unavailable: { horizontal: 'Reversed needs the bars lying down' },
      },
      { id: 'bar-from-rows', tab: 'One series', unavailable: oneSeries },
      { id: 'bar-grouped-stacked', tab: 'Stacks in groups', unavailable: { stack: 'Always stacked here' } },
      {
        id: 'bar-time-target',
        tab: 'Over time',
        unavailable: {
          ...oneSeries,
          horizontal: 'Not with a line on y',
          maxBarWidth: 'A bar a day is thinner already, until you zoom in',
        },
      },
      {
        id: 'bar-negative',
        tab: 'Below zero',
        unavailable: { ...oneSeries, horizontal: 'Not with a line on y' },
      },
      {
        id: 'bar-error-bars',
        tab: 'With a spread',
        unavailable: { ...oneSeries, text: 'The error bars would cross the numbers' },
      },
      {
        id: 'bar-labels',
        tab: 'Written values',
        unavailable: {
          horizontal: 'Lying bars lose their names with the y axis off',
          grid: 'Comes and goes with the y axis here',
        },
      },
      {
        id: 'bar-rotated',
        tab: 'Long names',
        unavailable: { ...oneSeries, horizontal: 'Rotate turns the names under standing bars' },
      },
    ],
    groups: [
      {
        label: 'Bars',
        switches: [
          stack,
          'group',
          { prop: 'horizontal', label: 'Horizontal', kind: 'boolean', value: false },
          'yAxis.reverse',
          {
            prop: 'maxBarWidth',
            label: 'Max width',
            kind: 'boolean',
            value: false,
            puts: { on: 24, off: omit },
          },
          'color',
        ],
      },
      {
        label: 'Labels',
        switches: [
          { prop: 'text', label: 'Values', kind: 'boolean', value: false },
          legend,
          'yAxis',
          grid,
          turned,
        ],
      },
      { label: 'Pointer', switches: [tooltip, 'zoom'] },
      { label: 'Drawn on top', switches: ['rules', 'errorBars.cap', 'errorBars.color'] },
    ],
    recipes: [
      'bar-empty',
      'bar-locale',
      'bar-turned-labels',
      'bar-colours',
      'bar-counts',
      'bar-new-data',
      'bar-geometry',
      'css-variables',
      'css-defaults',
      'text-fonts',
      'axis-tick-padding',
    ],
  },
  {
    slug: 'scatter',
    chart: 'scatterChart',
    members: [
      { id: 'scatter-groups', tab: 'Groups' },
      { id: 'bubbles', tab: 'Bubbles', unavailable: oneLegend },
      {
        id: 'scatter-large',
        tab: '40,000 points',
        unavailable: { ...oneLegend, ring: 'The dots are too small to be rings' },
      },
      { id: 'scatter-shapes', tab: 'Shapes' },
    ],
    groups: [
      {
        label: 'Dots',
        switches: [
          { prop: 'ring', label: 'Rings', kind: 'boolean', value: false, puts: { on: 2, off: omit } },
          'glyph',
        ],
      },
      { label: 'Labels', switches: [legend, grid] },
      { label: 'Pointer', switches: [tooltip, zoom] },
    ],
    recipes: ['scatter-rows', 'strip-plot', 'error-bars', 'forest-plot'],
  },
  {
    slug: 'pie',
    chart: 'pieChart',
    members: [
      { id: 'pie-donut', tab: 'Several slices' },
      { id: 'pie-sweep', under: 'pie-donut' },
      { id: 'pie-binary', tab: 'Two slices', unavailable: named },
      { id: 'pie-outside-labels', tab: 'Labels outside', unavailable: named },
    ],
    groups: [
      {
        label: 'Slices',
        switches: [
          {
            prop: 'inner',
            label: 'Hole',
            kind: 'choice',
            values: ['none', '0.6'],
            value: 'none',
            puts: { none: omit, '0.6': 0.6 },
          },
          {
            prop: 'sweep',
            label: 'Sweep',
            kind: 'choice',
            values: ['none', '0.35', '0.6'],
            value: 'none',
            puts: { none: omit, '0.35': 0.35, '0.6': 0.6 },
          },
          'outline',
        ],
      },
      { label: 'Labels', switches: ['text', 'center', legend] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: ['pie-center'],
  },
  {
    slug: 'heatmap',
    chart: 'heatmapChart',
    members: [
      { id: 'heatmap', tab: 'Week by hour' },
      { id: 'heatmap-colours', tab: 'Your own colours' },
    ],
    groups: [
      { label: 'Cells', switches: ['color'] },
      {
        label: 'Labels',
        switches: [
          {
            prop: 'locale',
            label: 'Locale',
            kind: 'choice',
            values: ['en-US', 'en-GB', 'ar-EG'],
            value: 'en-US',
          },
          {
            prop: 'yAxis.reverse',
            label: 'Reversed',
            kind: 'boolean',
            value: false,
            puts: { on: true, off: omit },
          },
          legend,
        ],
      },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'candlesticks',
    chart: 'candlestickChart',
    members: [
      { id: 'candlesticks', tab: 'Daily prices' },
      { id: 'candlesticks-zoom', tab: 'With zoom' },
    ],
    groups: [
      { label: 'Candles', switches: ['down'] },
      { label: 'Labels', switches: [grid] },
      { label: 'Pointer', switches: [tooltip, zoom] },
    ],
    recipes: ['candlesticks-navigator', 'candlestick-notes'],
  },
  {
    slug: 'combo',
    chart: 'comboChart',
    members: [
      { id: 'combo-stacked', tab: 'Bars and a line' },
      { id: 'two-y-axes', tab: 'Two y axes', unavailable: { stack: 'Needs several series of bars' } },
    ],
    groups: [
      { label: 'Bars', switches: [stack] },
      {
        label: 'Line',
        switches: [
          { prop: 'curve', label: 'Smooth', kind: 'boolean', value: true, puts: { on: omit, off: 'linear' } },
          lineWidth,
          points,
        ],
      },
      { label: 'Axes', switches: ['y2Axis.align', 'rules'] },
      { label: 'Labels', switches: [legend, grid] },
      { label: 'Pointer', switches: [tooltip, crosshair] },
    ],
    recipes: ['combo-lines-answer'],
  },
  {
    slug: 'sankey',
    chart: 'sankeyChart',
    members: [{ id: 'sankey', tab: 'Budget' }],
    groups: [
      { label: 'Flows', switches: ['blend', 'colors'] },
      { label: 'Labels', switches: ['text'] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: ['sankey-funnel'],
  },
  {
    slug: 'radar',
    chart: 'radarChart',
    members: [{ id: 'radar', tab: 'Ratings' }],
    groups: [
      { label: 'Shapes', switches: ['fill'] },
      { label: 'Labels', switches: ['legend'] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'radial-bars',
    chart: 'radialBarChart',
    members: [{ id: 'radial-bars', tab: 'Goals' }],
    groups: [
      {
        label: 'Bars',
        switches: [
          'sweep',
          {
            prop: 'inner',
            label: 'Hole',
            kind: 'choice',
            values: ['0.3', '0.6'],
            value: '0.3',
            puts: { '0.3': omit, '0.6': 0.6 },
          },
        ],
      },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'funnel',
    chart: 'funnelChart',
    members: [{ id: 'funnel', tab: 'Sign-ups' }],
    groups: [
      { label: 'Stages', switches: ['fill'] },
      { label: 'Labels', switches: [text] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'treemap',
    chart: 'treemapChart',
    members: [{ id: 'treemap', tab: 'Disk space' }],
    groups: [
      { label: 'Nodes', switches: ['colors', 'shade'] },
      { label: 'Labels', switches: [text] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'sunburst',
    chart: 'sunburstChart',
    members: [{ id: 'sunburst', tab: 'Disk space' }],
    groups: [
      { label: 'Nodes', switches: ['colors', 'shade'] },
      { label: 'Labels', switches: [text] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
  {
    slug: 'histogram',
    chart: 'histogramChart',
    members: [{ id: 'histogram', tab: 'Load times' }],
    groups: [
      { label: 'Bars', switches: ['bins', 'cumulative'] },
      { label: 'Labels', switches: [grid] },
      { label: 'Pointer', switches: [tooltip, zoom] },
    ],
    recipes: [],
  },
  {
    slug: 'box-plot',
    chart: 'boxPlotChart',
    members: [{ id: 'box-plot', tab: 'Commutes' }],
    groups: [
      { label: 'Boxes', switches: ['fill'] },
      { label: 'Labels', switches: [grid, turned] },
      { label: 'Pointer', switches: [tooltip] },
    ],
    recipes: [],
  },
];

/** The recipes that belong to no chart page. */
export const loneRecipes: readonly string[] = [
  'click-pin',
  'bar-drill-down',
  'linked-crosshairs',
  'linked-line-bars',
  'series-hidden',
  'overlay-tooltip',
  'hover-own-tooltip',
  'download-png',
  'custom-element',
];

/** The chart page an example is on, as a member or a recipe. */
export const chartPageOf = (id: string) =>
  chartPages.find(p => p.members.some(m => m.id === id) || p.recipes.includes(id));

export const chartPageHref = (page: ChartPage) => exampleHref(page.slug);

/** The address search engines are to list for an example: its chart page's, for the tab that page opens on. */
export const canonicalHref = (id: string) => {
  const opened = chartPages.find(p => p.members[0]!.id === id);
  return opened ? chartPageHref(opened) : exampleHref(id);
};

/** The definition an example's page draws, prints and lists the options of, on the server and in the browser alike. */
export function composed(definition: Example): Composed {
  const page = chartPages.find(p => p.members.some(m => m.id === definition.id));
  if (!page || definition.kind === 'plot') return { definition, groups: [], rest: definition.switches };
  return compose(page, definition);
}
