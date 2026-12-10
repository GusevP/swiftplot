import { sites } from './data/sites';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'bar-colours',
  title: 'A colour per bar',
  summary:
    'The made-up response at eight sites of a trial, each bar in the colour of the arm the site ran: blue treated, teal control.',
  group: 'Bar',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'sites.json', rows: sites },
  props: { x: 'site', y: 'response', color: 'colour', yAxis: { label: 'Response (%)' } },
  switches: [
    { prop: 'horizontal', label: 'Lying', kind: 'boolean', value: false },
    { prop: 'text', label: 'Values', kind: 'boolean', value: true },
    {
      prop: 'hoverColor',
      label: 'Hover colour',
      kind: 'boolean',
      value: false,
      puts: { on: '#d97706', off: omit },
    },
  ],
  notes: [
    'color gives each bar its own colour: here the name of a field of CSS colours, or else a function (row, index) => string.',
    'Here there is one y and no legend: say what the colours mean beside the chart. With series or several y each bar still takes its row’s colour, and a series’ legend swatch is the colour more than half of its bars show, else a neutral outline; only several y stacked throw.',
    'The tooltip marks a bar with a swatch of its own colour, and a value written inside a bar takes dark ink on a light colour and white on a dark one.',
    'hoverColor is one colour for the bar under the pointer, in place of its own; the other bars dim as without it.',
    'The sites and their responses are made up for this page.',
  ],
});
