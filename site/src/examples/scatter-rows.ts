import { siteColors } from '../codegen/index';
import { plants } from './data/plants';
import { example } from './define';
import { fn, omit } from './tree';

export default example({
  id: 'scatter-rows',
  title: 'A tooltip of a title and rows',
  summary:
    'The made-up plants of Scatter by group, each named in bold over its height and leaf length in two columns.',
  group: 'Scatter',
  tags: ['compare'],
  chart: 'scatterChart',
  data: { file: 'plants.json', rows: plants },
  props: {
    x: 'height',
    y: 'leaf',
    series: 'kind',
    colors: { fern: siteColors[0]!, ivy: siteColors[1]!, palm: siteColors[2]! },
    xAxis: { label: 'Height (cm)' },
    yAxis: { label: 'Leaf length (cm)' },
  },
  switches: [
    {
      prop: 'tooltip',
      label: 'Tooltip',
      kind: 'choice',
      values: ['title and rows', 'one line'],
      value: 'title and rows',
      puts: {
        'title and rows': {
          text: fn(
            "(label, x, y) => ({ title: label, rows: [{ label: 'Height', value: `${x} cm` }, { label: 'Leaf', value: `${y} cm` }] })",
            (label: string, x: number, y: number) => ({
              title: label,
              rows: [
                { label: 'Height', value: `${x} cm` },
                { label: 'Leaf', value: `${y} cm` },
              ],
            }),
          ),
        },
        'one line': omit,
      },
    },
  ],
  notes: [
    "tooltip's text gets the label of the dot under the pointer, its x and y and its row, and returns a string, one line, or { title, rows }: the title in bold, then each row's label on the left and its value on the right.",
    "One line is the chart's own text, the series and its two values.",
    'The live region the keys move reads the title, then label: value a line each. View data keeps a column per value of the data, whatever the text.',
    'Each string goes in as text, so markup in it shows as typed.',
    'The plants are made up for this page.',
  ],
});
