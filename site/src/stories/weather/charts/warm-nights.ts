import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import daily from '../data/daily.json';
import { perYear, warmNights } from '../derive';

const rows = warmNights(daily);
const period = (from: number, to: number, color: string) => ({
  x: [String(from), String(to)] as const,
  color,
  text: `${from}-${to}: ${perYear(rows, 'nights', from, to)} a year`,
});

export default example({
  id: 'weather-warm-nights',
  title: 'Warm nights, year by year',
  summary:
    'Nights in Tokyo whose low stayed at 25 C or above, each year from 1941, with the two 30-year periods shaded.',
  group: 'Bar',
  tags: ['time'],
  chart: 'barChart',
  data: { file: 'warm-nights.json', rows },
  props: {
    x: 'year',
    y: 'nights',
    zones: [period(1961, 1990, siteColors[1]!), period(1991, 2020, siteColors[2]!)],
    xAxis: { label: '' },
    yAxis: { label: 'Nights at 25 C or above', integer: true },
    colors: [siteColors[0]!],
  },
  switches: [],
  notes: [],
});
