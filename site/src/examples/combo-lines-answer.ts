import { siteColors } from '../codegen/index';
import { weather } from './data/weather';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'combo-lines-answer',
  title: 'A line that answers over bars',
  summary:
    'A made-up town’s rain as bars and its temperature as a line: with the bars silenced, a pointer inside a bar lights the line.',
  group: 'Bar',
  tags: ['compare', 'click'],
  chart: 'comboChart',
  data: { file: 'weather.json', rows: weather },
  props: {
    lines: { field: 'temperature', label: 'Temperature' },
    y2Bars: { field: 'rain', label: 'Rain', hit: false },
    xAxis: { label: '' },
    yAxis: { label: 'Temperature (°C)' },
    y2Axis: { label: 'Rain (mm)', align: 'zero' },
    colors: [siteColors[0]!, siteColors[1]!],
    reach: 20,
  },
  switches: [
    {
      prop: 'y2Bars.hit',
      label: 'Bars answer',
      kind: 'boolean',
      value: false,
      puts: { on: omit, off: false },
    },
    {
      prop: 'reach',
      label: 'Reach',
      kind: 'choice',
      values: ['20 px', 'Infinity'],
      value: '20 px',
      puts: { '20 px': 20, Infinity },
    },
  ],
  notes: [
    "hit: false on a series entry, { field, label, hit: false }, leaves that series out of what answers the pointer: onHover, onClick, the cursor and a nearest tooltip pass it by, and it takes no hoverColor or focus from the pointer. The chart's own hit is the default for every series, an entry's own winning.",
    "Here the bars are silenced, so a pointer inside a bar and within 20 px of the line answers with the line's nearest month. With Bars answer, onHover and onClick get the bar under the pointer away from the line, while the line still answers within 20 px of it, ahead of the bar.",
    'What the chart lights is told apart from what answers: a line within reach above or below the pointer is lit before the bar it is in, so with reach: Infinity the line answers anywhere in the plot with the bars silenced, and stays lit over the bars when they answer.',
    'A silenced series stays in a tooltip that reads by x, in the legend and in the table, and the keys still stop on each of its rows and read it out.',
    'The weather is made up for this page.',
  ],
});
