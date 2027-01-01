import { doses } from './data/doses';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'bar-error-bars',
  title: 'Bars with error bars',
  summary:
    'Made-up mean reaction times at five doses of caffeine as bars, each with its spread drawn over it.',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'doses.json', rows: doses },
  palette: true,
  props: {
    errorBars: { low: 'low', high: 'high' },
    xAxis: { label: 'Caffeine' },
    yAxis: { label: 'Reaction time (ms)' },
  },
  switches: [
    {
      prop: 'errorBars.cap',
      label: 'Caps',
      kind: 'choice',
      values: ['4 px', 'half the bar', 'none'],
      value: '4 px',
      puts: { '4 px': omit, 'half the bar': '50%', none: 0 },
    },
    {
      prop: 'errorBars.color',
      label: 'Colour',
      kind: 'choice',
      values: ['text', 'grey'],
      value: 'text',
      puts: { text: omit, grey: 'rgba(100, 116, 139, 0.8)' },
    },
    {
      id: 'horizontal',
      label: 'Horizontal',
      kind: 'boolean',
      value: false,
      sets: {
        on: [
          { prop: 'horizontal', value: true },
          { prop: 'xAxis.label', value: 'Reaction time (ms)' },
          { prop: 'yAxis.label', value: 'Caffeine' },
        ],
        off: [],
      },
    },
  ],
  notes: [
    'errorBars names the columns each bar’s spread runs between, as values on the value axis and not distances from the bar.',
    'The columns of the spread are not taken for bars, so neither x nor y has to be named.',
    'Over bars the error bars are drawn in the text colour, so they show against the fill; color takes any CSS colour, its alpha included.',
    "cap is half the length of the line across each end, 4 px when left out; on bars it also takes a share of the bar's width as drawn, '50%' a cap half as wide as its bar, from '0%' to '100%'. 0 draws none.",
    'The times are made up for this page.',
  ],
});
