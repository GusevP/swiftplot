import { siteColors } from '../codegen/index';
import { example } from './define';
import { omit } from './tree';

const months = [
  { month: 'Jan', mean: 380, low: 362, high: 398 },
  { month: 'Feb', mean: 406, low: 383, high: 429 },
  { month: 'Mar', mean: 428, low: 400, high: 456 },
  { month: 'Apr', mean: 420, low: 401, high: 439 },
  { month: 'May', mean: 423, low: 399, high: 447 },
  { month: 'Jun', mean: 418, low: 389, high: 447 },
  { month: 'Jul', mean: 386, low: 366, high: 406 },
  { month: 'Aug', mean: 373, low: 348, high: 398 },
  { month: 'Sep', mean: 364, low: 334, high: 394 },
  { month: 'Oct', mean: 341, low: 320, high: 362 },
  { month: 'Nov', mean: 349, low: 323, high: 375 },
  { month: 'Dec', mean: 366, low: 335, high: 397 },
];

export default example({
  id: 'bar-turned-labels',
  title: 'Turned labels over error bars',
  summary:
    'A made-up mean response time each month with its spread, the value of each bar written at the top of its error bar, level, turned or not at all as the room allows.',
  group: 'Bar',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'response-times.json', rows: months },
  props: {
    x: 'month',
    y: 'mean',
    errorBars: { low: 'low', high: 'high' },
    text: { format: { style: 'unit', unit: 'millisecond' }, at: 'cap' },
    width: 560,
    xAxis: { label: '' },
    yAxis: { label: 'Response time' },
    colors: [siteColors[0]!],
  },
  switches: [
    {
      prop: 'text.at',
      label: 'At',
      kind: 'choice',
      values: ['cap', 'end'],
      value: 'cap',
    },
    {
      prop: 'width',
      label: 'Width',
      kind: 'choice',
      values: ['560', '360', '240'],
      value: '560',
      puts: { '560': 560, '360': 360, '240': 240 },
    },
    {
      prop: 'text.rotate',
      label: 'Angle',
      kind: 'choice',
      values: ['as it fits', '-45', '-90'],
      value: 'as it fits',
      puts: { 'as it fits': omit, '-45': -45, '-90': -90 },
    },
  ],
  notes: [
    "text: { at: 'cap' } writes each label beyond the end of its error bar farther from zero; 'end' writes it at the bar's end, over the error bar.",
    'text.format takes a function of the value or number-format options, as an axis’s format does: here the value in milliseconds.',
    'Crowded labels are all level, else all turned -90, else none, never one left out for a neighbour: Width steps through the three. With a built-in format the widest label is the wider of the axis’s two ends and the labels written, so the step follows the size and the domain, and the data only where a label written is wider than both ends.',
    'text.rotate fixes the angle, from -90 to 90: every label at it, or none where two would meet. A label at another angle than a quarter turn starts at the cap and runs away from the bar.',
    "text: { overlap: 'drop' } leaves out the smaller value of two labels that meet, as 0.17 did.",
    'The times are made up for this page.',
  ],
});
