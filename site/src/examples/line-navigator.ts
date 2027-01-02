import { dailyVisits } from './data/daily-visits';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'line-navigator',
  title: 'A navigator under the chart',
  summary:
    'Two years of made-up daily visits with the last three months shown: the strip below draws all of it, with a window to drag and resize.',
  tags: ['time', 'zoom'],
  chart: 'lineChart',
  data: { file: 'daily-visits.json', rows: dailyVisits },
  props: {
    yAxis: { label: 'Visits' },
    view: { x: ['2026-09-01', '2026-11-30'] },
  },
  switches: [
    { prop: 'navigator', label: 'Navigator', kind: 'boolean', value: true, puts: { on: true, off: omit } },
    { prop: 'zoom', label: 'Zoom', kind: 'boolean', value: true },
  ],
  notes: [
    'Drag the window to move it, drag an end to resize it, or press beside it to bring it there. With the keyboard, Tab reaches the window and its two ends, and the arrows, Page Up and Down, Home and End move them.',
    'view is the part shown at first, its dates written as in the rows; without it the window spans the whole data.',
    'The navigator needs no zoom. With it, the wheel, a pinch and a drag on the plot move the same window.',
    "The easy charts take navigator once import 'swiftplot/navigator' is in the app; the element's swiftplot/element/all and the CDN files with the charts have it.",
    'The visits are made up for this page.',
  ],
});
