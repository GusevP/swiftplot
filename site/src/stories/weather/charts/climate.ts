import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import daily from '../data/daily.json';
import { monthClimate } from '../derive';

const before = monthClimate(daily, 1961, 1990);
const after = monthClimate(daily, 1991, 2020);
const rows = before.map((b, m) => ({
  month: b.month,
  temperature1961: b.temperature,
  temperature1991: after[m]!.temperature,
  rain1961: b.rain,
  rain1991: after[m]!.rain,
}));

export default example({
  id: 'weather-climate',
  title: 'Hot months, wet months',
  summary:
    "Tokyo's mean temperature and rain in each month of the year, as lines and bars on two axes, for 1961-1990 and 1991-2020.",
  group: 'Line',
  tags: ['compare'],
  chart: 'comboChart',
  data: { file: 'climate.json', rows },
  props: {
    lines: [
      { field: 'temperature1961', label: 'Temperature, 1961-1990' },
      { field: 'temperature1991', label: 'Temperature, 1991-2020' },
    ],
    y2Bars: [
      { field: 'rain1961', label: 'Rain, 1961-1990' },
      { field: 'rain1991', label: 'Rain, 1991-2020' },
    ],
    xAxis: { label: '' },
    yAxis: { label: 'Mean temperature (C)' },
    y2Axis: { label: 'Rain in the month (mm)' },
    colors: ['#f59e0b', '#dc2626', '#93c5fd', siteColors[1]!],
  },
  switches: [],
  notes: [],
});
