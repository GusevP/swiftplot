import { siteColors } from '../codegen/index';
import { stations } from './data/stations';
import { example } from './define';
import { fn, omit } from './tree';

type Series = { label: string; y: number | null };

export default example({
  id: 'line-rows',
  title: 'Rows left out and a total',
  summary:
    'Made-up daily rain at three stations, one of them offline for three days, with a total under the rows.',
  group: 'Line',
  tags: ['compare'],
  chart: 'lineChart',
  data: { file: 'stations.json', rows: stations },
  props: {
    x: 'day',
    y: ['north', 'south', 'east'],
    xAxis: { label: 'Day' },
    yAxis: { label: 'Rain (mm)' },
    colors: [siteColors[0]!, siteColors[1]!, siteColors[2]!],
    tooltip: {
      title: { prefix: 'Day ' },
      snap: fn('Math.round', Math.round),
      value: fn('v => `${v} mm`', (v: number) => `${v} mm`),
      after: fn(
        "(x, series) => [{ label: 'Total', value: `${series.reduce((sum, s) => sum + (s.y ?? 0), 0).toFixed(1)} mm` }]",
        (_: number, series: readonly Series[]) => [
          { label: 'Total', value: `${series.reduce((sum, s) => sum + (s.y ?? 0), 0).toFixed(1)} mm` },
        ],
      ),
    },
  },
  switches: [
    {
      prop: 'tooltip.missing',
      label: 'Missing',
      kind: 'choice',
      values: ['dash', 'offline', 'left out'],
      value: 'offline',
      puts: { dash: omit, offline: 'offline', 'left out': null },
    },
  ],
  notes: [
    "The tooltip reads every series at the day nearest the pointer, as snap rounds x to a whole day, so each value is a day's reading, never a point drawn between two: title writes the first line, here after the prefix 'Day ', and value each series' value.",
    "missing is the value of a series with none at that day, '–' when left out; null leaves its row out.",
    'after returns rows to put under the series, with no swatch: here a total of the rain the stations measured. It is given each series read there as { label, y, axis, visible }, y null for a gap.',
    'The live region the keys move reads the same rows. The table keeps the data: View data writes a gap as it is, and no total.',
    'The rain is made up for this page.',
  ],
});
