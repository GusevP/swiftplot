import { sessions } from './data/sessions';
import { example } from './define';

export default example({
  id: 'migrate-area',
  title: 'An area over time',
  summary: 'Made-up weekly sessions on a time axis: the area chart of the migration pages.',
  group: 'Area',
  tags: ['time'],
  chart: 'areaChart',
  data: { file: 'sessions.json', rows: sessions },
  props: { x: 'date', y: { field: 'sessions', label: 'Sessions' }, curve: 'smooth' },
  switches: [],
  notes: [
    'The other library fills the area flat in a second colour; areaChart takes one colour per series and fills one area with a blend of it, from its line down to zero, and has no flat fill.',
  ],
});
