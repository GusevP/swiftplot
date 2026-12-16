import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import { fn } from '../../../examples/tree';
import daily from '../data/daily.json';
import { perYear, yearlyMeans } from '../derive';

const rows = yearlyMeans(daily);
const [first, last] = [rows[0]!.year, rows.at(-1)!.year];
const period = (from: number, to: number, color: string) => ({
  from,
  to,
  color,
  high: perYear(rows, 'high', from, to),
  low: perYear(rows, 'low', from, to),
});
/** The two periods' means, ruled across the chart and named in the key line the story writes above it. */
export const periods = [period(1961, 1990, siteColors[1]!), period(1991, 2020, siteColors[2]!)];

export default example({
  id: 'weather-long-view',
  title: 'The long view',
  summary:
    "The mean of Tokyo's daily highs and lows each year from 1941, ruled across at their means for the two 30-year periods.",
  group: 'Line',
  tags: ['time'],
  chart: 'lineChart',
  data: { file: 'long-view.json', rows },
  props: {
    x: 'year',
    // No text: core writes it at the right edge, where the recent years run above both means.
    rules: periods.flatMap(({ high, low, color }) => [high, low].map(y => ({ y, color, dashed: true }))),
    xAxis: { label: '', format: { useGrouping: false }, valueFormat: { useGrouping: false } },
    yAxis: { label: 'Mean of the daily values (C)' },
    colors: ['#dc2626', siteColors[0]!],
    tooltip: {
      snap: fn(`x => Math.min(Math.max(Math.round(x), ${first}), ${last})`, (x: number) =>
        Math.min(Math.max(Math.round(x), first), last),
      ),
    },
  },
  switches: [],
  notes: [],
});
