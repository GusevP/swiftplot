import { sales } from './data/sales';
import { example } from './define';
import { fn, omit } from './tree';

const regions = { north: 'North', south: 'South', west: 'West' } as const;
const rows = sales.flatMap(({ quarter, ...by }) =>
  Object.entries(regions).map(([key, region]) => ({ quarter, region, sales: by[key as keyof typeof by] })),
);

export default example({
  id: 'bar-grouped',
  title: 'Grouped and stacked bars',
  summary: 'Sales by region for each quarter, side by side or stacked into one bar a quarter.',
  group: 'Bar',
  tags: ['compare', 'stack'],
  chart: 'barChart',
  data: { file: 'sales-by-region.json', rows },
  props: { x: 'quarter', y: 'sales', series: 'region' },
  switches: [
    { prop: 'stack', label: 'Stack', kind: 'boolean', value: false },
    { prop: 'text', label: 'Values', kind: 'boolean', value: false },
    { prop: 'legend', label: 'Legend', kind: 'boolean', value: true },
    { prop: 'tooltip', label: 'Tooltip', kind: 'boolean', value: true },
    {
      prop: 'color',
      label: 'Colour by category',
      kind: 'boolean',
      value: false,
      puts: {
        on: fn("r => (r.quarter === 'Q4' ? '#d97706' : null)", (r: { quarter: string }) =>
          r.quarter === 'Q4' ? '#d97706' : null,
        ),
        off: omit,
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
    'One row per quarter and region: x names the categories, y the values and series the field that splits them into series.',
    'Unstacked bars stand side by side; Stack piles them into one bar per quarter.',
    "Colour by category gives color a function of the row: each bar of Q4 is amber, and a row it gives null keeps its series' colour. A series' legend swatch is the colour more than half of its bars show, so each region keeps its own here; where no colour has more than half, the swatch is a neutral outline.",
    'maxBarWidth is the most a bar may be across, in pixels: wider bars shrink about the middle of their quarter, side by side ones together, and a stack is one bar.',
  ],
});
