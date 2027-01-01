import { browsers } from './data/browsers';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'pie-outside-labels',
  title: 'Pie labels outside the slices',
  summary:
    'Made-up visits by browser, where the narrow slices write their shares outside the pie on leader lines.',
  tags: ['share'],
  chart: 'pieChart',
  palette: true,
  data: { file: 'browsers.json', rows: browsers },
  props: {},
  switches: [
    {
      prop: 'text',
      label: 'Text',
      kind: 'choice',
      values: ['shares', 'names outside', 'none'],
      value: 'names outside',
      puts: { shares: omit, 'names outside': 'outside', none: false },
    },
    {
      prop: 'inner',
      label: 'Hole',
      kind: 'choice',
      values: ['none', '0.6'],
      value: 'none',
      puts: { none: omit, '0.6': 0.6 },
    },
  ],
  notes: [
    'A share with no room on its slice is written outside it, at the end of a leader line, and the circle gives up the room the labels outside take; a pie whose shares all fit is drawn as before.',
    "text: 'outside' writes each slice's name outside it too, and the chart then has no legend while every name fits; the share stays on the slice where it fits. legend: true always shows it.",
    'A name wider than a third of the plot is left out. The leaders show with their labels in the entrance and print with toBlob.',
  ],
});
