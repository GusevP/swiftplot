import { siteColors } from '../codegen/index';
import { crashes } from './data/crashes';
import { example } from './define';

export default example({
  id: 'bar-counts',
  title: 'Counts',
  summary:
    'A made-up app’s crashes a day, up to 3, or its visits, up to 175, on an axis whose ticks suit a count.',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'crashes.json', rows: crashes },
  props: { x: 'day', y: 'crashes', colors: [siteColors[0]!] },
  switches: [
    {
      id: 'counts',
      label: 'Counts',
      kind: 'choice',
      values: ['small', 'large'],
      value: 'small',
      sets: { small: [], large: [{ prop: 'y', value: 'visits' }] },
    },
    {
      id: 'ticks',
      label: 'Ticks for a count',
      kind: 'boolean',
      value: true,
      sets: {
        on: [{ prop: 'yAxis.maxTicks', value: 7 }],
        off: [{ prop: 'yAxis.integer', value: false }],
      },
    },
  ],
  notes: [
    'Every count is a whole number, so the chart ticks a count of up to 3 at 0, 1, 2 and 3 and never at a half. Ticks for a count turned off sets integer: false, which allows the halves; turned on it sets maxTicks.',
    'maxTicks is the most ticks the axis may have, at any size. The end moves to the step that gives no more: visits up to 175 are ticked at 0, 50, 100, 150 and 200.',
    'Without maxTicks the end stays at 180, and an axis too short for every label still labels its end: 0, 60, 120, 180.',
    'The counts are made up for this page.',
  ],
});
