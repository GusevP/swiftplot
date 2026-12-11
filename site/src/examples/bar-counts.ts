import { siteColors } from '../codegen/index';
import { crashes } from './data/crashes';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'bar-counts',
  title: 'Counts',
  summary:
    'A made-up app’s crashes a day, up to 3, or its visits, up to 175, on an axis whose ticks suit a count.',
  group: 'Bar',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'crashes.json', rows: crashes },
  props: { x: 'day', y: 'crashes', yAxis: { integer: true }, colors: [siteColors[0]!] },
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
      prop: 'yAxis.integer',
      label: 'Whole numbers',
      kind: 'boolean',
      value: true,
      puts: { on: true, off: omit },
    },
    {
      prop: 'yAxis.maxTicks',
      label: 'At most 5 ticks',
      kind: 'boolean',
      value: false,
      puts: { on: 5, off: omit },
    },
  ],
  notes: [
    'integer keeps the step between ticks at 1 or more, so a count of up to 3 is ticked at 0, 1, 2 and 3 and never at a half.',
    'maxTicks is the most ticks the axis may have, at any size. The end moves to the step that gives no more: visits up to 175 are ticked at 0, 50, 100, 150 and 200.',
    'Without maxTicks the end stays at 180, and an axis too short for every label still labels its end: 0, 60, 120, 180.',
    'The counts are made up for this page.',
  ],
});
