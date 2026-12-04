import { siteColors } from '../codegen/index';
import { studies } from './data/studies';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'forest-plot',
  title: 'A forest plot',
  summary: 'Made-up hazard ratios of five studies and their pooled estimate, each with its 95% interval.',
  group: 'Distribution',
  tags: ['compare'],
  chart: 'scatterChart',
  data: { file: 'studies.json', rows: studies },
  props: {
    x: 'ratio',
    y: 'study',
    errorBars: { low: 'low', high: 'high' },
    xAxis: { label: 'Hazard ratio' },
    colors: [siteColors[0]!],
  },
  switches: [
    {
      prop: 'shape',
      label: 'Marker',
      kind: 'choice',
      values: ['square', 'tick', 'dot'],
      value: 'square',
      puts: { square: 'square', tick: 'tick', dot: omit },
    },
    {
      prop: 'r',
      label: 'Large markers',
      kind: 'boolean',
      value: false,
      puts: { on: 7, off: omit },
    },
  ],
  notes: [
    'y is a column of text, so the error bars lie down and low and high are values on the x axis.',
    'The tooltip, onHover and onClick answer on a marker and within 4 px of an error bar, with the row it stands for, so the interval of a study can be read from either.',
    "shape: 'tick' draws an upright tick at the estimate, which answers within 20 px, as a dot does; a number r is its reach up and down.",
  ],
});
