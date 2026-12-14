import { sales } from './data/sales';
import { example } from './define';
import { fn, omit } from './tree';

const regions = { north: 'North', south: 'South', west: 'West' } as const;
const byRegion = sales.flatMap(({ quarter, ...by }) =>
  (['north', 'south', 'west'] as const).map(key => ({ quarter, region: regions[key], sales: by[key] })),
);

export default example({
  id: 'bar-grouped',
  title: 'Grouped and stacked bars',
  summary: 'Sales by region for each quarter, side by side or stacked into one bar a quarter.',
  group: 'Bar',
  tags: ['compare', 'stack'],
  chart: 'barChart',
  data: { file: 'sales.json', rows: sales },
  props: {},
  switches: [
    { prop: 'stack', label: 'Stack', kind: 'boolean', value: false },
    { prop: 'text', label: 'Values', kind: 'boolean', value: false },
    { prop: 'legend', label: 'Legend', kind: 'boolean', value: true },
    {
      prop: 'tooltip',
      label: 'Tooltip',
      kind: 'choice',
      values: ['column', 'nearest', 'off'],
      value: 'column',
      puts: { column: omit, nearest: { mode: 'nearest' }, off: false },
    },
    {
      id: 'color',
      label: 'Colour by category',
      kind: 'boolean',
      value: false,
      sets: {
        on: [
          { prop: 'data', value: byRegion },
          { prop: 'x', value: 'quarter' },
          { prop: 'y', value: 'sales' },
          { prop: 'series', value: 'region' },
          {
            prop: 'color',
            value: fn("r => (r.quarter === 'Q4' ? '#d97706' : null)", (r: { quarter: string }) =>
              r.quarter === 'Q4' ? '#d97706' : null,
            ),
          },
        ],
        off: [],
      },
    },
    {
      prop: 'maxBarWidth',
      label: 'Max width',
      kind: 'boolean',
      value: false,
      puts: { on: 24, off: omit },
    },
  ],
  notes: [
    'The text column becomes the categories, one per row, and every number column a series.',
    'Unstacked bars stand side by side; Stack piles them into one bar per quarter.',
    "The tooltip reads the whole column: anywhere in a quarter it shows the quarter and a row per region, the bar under the pointer in bold. tooltip: { mode: 'nearest' } shows the one bar nearest the pointer, beside it, and the keys and View data go by bar.",
    "Colour by category gives the rows one per quarter and region, with x, y and series naming their fields, and color a function of the row: each bar of Q4 is amber, and a row it gives null keeps its series' colour. A series' legend swatch is the colour more than half of its bars show, so each region keeps its own here; where no colour has more than half, the swatch is a neutral outline.",
    'maxBarWidth is the most a bar may be across, in pixels: wider bars shrink about the middle of their quarter, side by side ones together, and a stack is one bar.',
  ],
});
