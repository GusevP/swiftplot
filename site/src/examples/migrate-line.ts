import { devices } from './data/devices';
import { example } from './define';

export default example({
  id: 'migrate-line',
  title: 'Two lines with a tooltip and a legend',
  summary: 'Made-up visits by device, month by month: the line chart of the migration pages.',
  group: 'Line',
  tags: ['compare'],
  chart: 'lineChart',
  data: { file: 'devices.json', rows: devices },
  props: {
    x: 'month',
    y: [
      { field: 'desktop', label: 'Desktop' },
      { field: 'mobile', label: 'Mobile' },
    ],
    curve: 'smooth',
  },
  switches: [],
  notes: [],
});
