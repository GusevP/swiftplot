import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import daily from '../data/daily.json';
import { decadeHighs } from '../derive';

export default example({
  id: 'weather-decades',
  title: 'The year by decade',
  summary: 'The high of every July and August day in Tokyo, one box a decade from 1941 to 2025.',
  group: 'Distribution',
  tags: ['compare'],
  chart: 'boxPlotChart',
  data: { file: 'decades.json', rows: decadeHighs(daily) },
  props: {
    x: 'decade',
    y: 'high',
    xAxis: { label: '' },
    yAxis: { label: 'Daily high in July and August (C)' },
    colors: [siteColors[1]!],
  },
  switches: [],
  notes: [],
});
