import { revenue } from './data/revenue';
import { example } from './define';
import { omit } from './tree';

const role = (prop: string, label: string) =>
  ({
    prop: `font.${prop}`,
    label,
    kind: 'choice',
    values: ['as the chart', 'bold', 'larger'],
    value: 'as the chart',
    puts: { 'as the chart': omit, bold: { weight: 700 }, larger: { size: 15 } },
  }) as const;

export default example({
  id: 'text-fonts',
  title: 'Fonts by role',
  summary:
    'A made-up shop’s revenue by channel each quarter, with switches that give the ticks, the axis titles, the values on the bars, the legend and the target line’s text a weight or a size of their own.',
  group: 'Bar',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'revenue.json', rows: revenue },
  props: {
    y: ['online', 'retail'],
    text: true,
    rules: [{ y: 60, text: 'Target', dash: true }],
    xAxis: { label: 'Quarter' },
    yAxis: { label: 'Revenue (k)' },
  },
  switches: [
    {
      prop: 'font.weight',
      label: 'Whole chart',
      kind: 'choice',
      values: ['normal', 'bold'],
      value: 'normal',
      puts: { normal: omit, bold: 700 },
    },
    role('tick', 'Ticks'),
    role('axisTitle', 'Axis titles'),
    role('dataLabel', 'Values on bars'),
    role('legend', 'Legend'),
    role('annotation', 'Rule text'),
  ],
  notes: [
    'font takes the chart’s weight, size and style, and each kind of text’s own: tick, axisTitle, dataLabel, legend and annotation. A role’s own wins over the chart’s.',
    'The chart lays its text out in these fonts: a bold tick widens the margin it needs, and a larger value label takes more room over its bar.',
    'The same can come from CSS: --swiftplot-font-weight for the chart, --swiftplot-tick-font-weight and the like for a role, and a role’s prop wins over its variable. Colours and a font set once in CSS sets them by a class.',
    'The family is the page’s, inherited as any text’s; font sets no family.',
    'The revenue is made up for this page.',
  ],
});
