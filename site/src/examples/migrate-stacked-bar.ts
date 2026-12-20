import { channels } from './data/channels';
import { example } from './define';

export default example({
  id: 'migrate-stacked-bar',
  title: 'Stacked bars',
  summary: 'Made-up sales online and in shops, quarter by quarter: the stacked bar of the migration pages.',
  group: 'Bar',
  tags: ['compare', 'stack'],
  chart: 'barChart',
  data: { file: 'channels.json', rows: channels },
  props: {
    x: 'quarter',
    y: [
      { field: 'online', label: 'Online' },
      { field: 'retail', label: 'Retail' },
    ],
    stack: true,
    radius: 0,
  },
  switches: [],
  notes: [
    'radius: 0 keeps the square bars of the other library; left out, a stack is rounded 4 px at its outer ends.',
  ],
});
