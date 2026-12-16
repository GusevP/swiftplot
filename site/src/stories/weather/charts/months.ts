import { example } from '../../../examples/define';
import { call } from '../../../examples/tree';
import daily from '../data/daily.json';
import { monthAnomalies } from '../derive';

const rows = monthAnomalies(daily, 1961, 1990);
const d = Math.ceil(Math.max(...rows.map(r => Math.abs(r.anomaly))) * 10) / 10;

export default example({
  id: 'weather-months',
  title: 'Every month since 1941',
  summary:
    "Each month in Tokyo from 1941, coloured by how far its mean temperature stood from that month's 1961-1990 mean.",
  group: 'Heatmap',
  tags: ['time', 'gradient'],
  chart: 'heatmapChart',
  palette: true,
  data: { file: 'months.json', rows },
  props: {
    x: 'year',
    y: 'month',
    color: call('sequential', [{ domain: [-d, d], stops: ['#2563eb', '#f5f5f4', '#dc2626'] }]),
    xAxis: { label: '' },
    yAxis: { label: '' },
  },
  switches: [],
  notes: [],
});
