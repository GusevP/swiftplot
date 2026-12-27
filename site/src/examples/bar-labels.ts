import { revenue } from './data/revenue';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'bar-labels',
  title: 'Values written on bars',
  summary:
    'A made-up shop’s revenue by channel each quarter, the numbers written over the bars in place of an axis.',
  tags: ['compare', 'stack'],
  chart: 'barChart',
  data: { file: 'revenue.json', rows: revenue },
  props: { y: ['online', 'retail', 'wholesale'], text: true, xAxis: { label: '' } },
  switches: [
    { prop: 'stack', label: 'Stack', kind: 'boolean', value: false },
    {
      prop: 'yAxis',
      label: 'Y axis',
      kind: 'boolean',
      value: false,
      puts: { on: omit, off: false },
    },
    { prop: 'grid', label: 'Grid', kind: 'boolean', value: false },
    {
      prop: 'xAxis.rotate',
      label: 'Rotate',
      kind: 'choice',
      values: ['0', '-45'],
      value: '-45',
      puts: { '0': 0, '-45': -45 },
    },
    {
      prop: 'tooltip',
      label: 'Tooltip',
      kind: 'choice',
      values: ['on', 'nearest', 'off'],
      value: 'on',
      puts: { on: omit, nearest: { mode: 'nearest' }, off: false },
    },
  ],
  notes: [
    'text: true writes each bar’s value over it, in the y axis’s format, else in the locale.',
    'Stacked, a quarter gets one label, the sum of the series shown.',
    'yAxis: false hides the axis and its grid lines; grid: false hides only the lines. The bars keep their heights.',
    'xAxis.rotate: -45 turns the quarter names, each ending at its tick.',
    "The tooltip reads the whole column: anywhere in a quarter it shows the quarter and a row per channel, the bar under the pointer in bold. tooltip: { mode: 'nearest' } shows the one bar nearest the pointer, beside it, and the keys and View data go by bar.",
    'The revenue is made up for this page.',
  ],
});
