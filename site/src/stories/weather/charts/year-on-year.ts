import { example } from '../../../examples/define';
import daily from '../data/daily.json';
import { newestDays } from '../derive';

export default example({
  id: 'weather-year-on-year',
  title: 'The newest 365 days against the 365 before',
  summary:
    "Each day's mean temperature in Tokyo over the snapshot's newest 365 days, and under it the 365 days before, moved forward onto them.",
  group: 'Line',
  tags: ['time'],
  chart: 'lineChart',
  data: { file: 'year-on-year.json', rows: newestDays(daily, 2 * 365) },
  props: {
    x: 'date',
    y: { field: 'mean', label: 'The newest 365 days' },
    compare: { days: 365, label: 'The 365 days before' },
    xAxis: { label: '' },
    yAxis: { label: 'Mean temperature of the day (C)' },
  },
  switches: [],
  notes: [],
});
