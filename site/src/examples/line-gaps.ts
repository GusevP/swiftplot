import { siteColors } from '../codegen/index';
import { sensor } from './data/sensor';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'line-gaps',
  title: 'Line across gaps',
  summary: 'A made-up sensor that lost seven readings: the line breaks at each, or is drawn straight across.',
  tags: ['rows'],
  chart: 'lineChart',
  data: { file: 'sensor.json', rows: sensor },
  props: {
    x: 'minute',
    y: 'celsius',
    xAxis: { label: 'Minute' },
    yAxis: { label: '°C' },
    colors: [siteColors[0]!],
  },
  switches: [
    { prop: 'join', label: 'Join across gaps', kind: 'boolean', value: false },
    { prop: 'curve', label: 'Curve', kind: 'choice', values: ['smooth', 'linear', 'step'], value: 'smooth' },
    { prop: 'points', label: 'Points', kind: 'boolean', value: false },
    {
      prop: 'tooltip',
      label: 'Gap in tooltip',
      kind: 'choice',
      values: ['–', 'no reading', 'left out'],
      value: '–',
      puts: { '–': omit, 'no reading': { missing: 'no reading' }, 'left out': { missing: null } },
    },
    {
      prop: 'lineWidth',
      label: 'Line width',
      kind: 'choice',
      values: ['2', '3'],
      value: '2',
      puts: { '2': omit, '3': 3 },
    },
    { prop: 'fill', label: 'Fill', kind: 'boolean', value: true, puts: { on: omit, off: false } },
  ],
  notes: [
    'A reading that is null, missing, an empty string or NaN is a gap: the line stops before it and starts again after it.',
    'join draws straight across each gap, whatever the curve, and the tooltip reads the value on that line there, so missing applies only to the gaps left open.',
    "tooltip: { missing } is what the tooltip and the live region write for a gap, '–' when left out; null leaves the row out, so the box holds the minute alone.",
    'Four readings are lost alone and three more in a row. Minute 8 stands alone between two gaps, so no line reaches it: Points puts a dot on each reading, and it shows.',
    'points takes true, or { r, shape } for the radius in pixels, 3 when left out, and a circle, square, triangle, star or four-point star. The dots answer no pointer: the tooltip reads the line as before.',
    'lineWidth is the width of the line in pixels, 2 when left out; 0 draws no line and keeps the points.',
    'The readings are made up for this page.',
  ],
});
