import { electricity } from './data/electricity';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'area-notes',
  title: 'Names and a note on stacked areas',
  summary:
    "Where Germany's electricity came from, 1985 to 2025, with the sources named inside their layers and one event marked by a ring and a line.",
  tags: ['time', 'stack', 'share'],
  chart: 'areaChart',
  data: { file: 'electricity.json', rows: electricity },
  palette: true,
  props: {
    y: ['Nuclear', 'Coal', 'Gas', 'Oil and other', 'Hydro', 'Biomass', 'Wind', 'Solar'],
    stack: true,
    text: { show: 'name', at: 'inside' },
    yAxis: {
      domain: [0, 100],
      format: { style: 'unit', unit: 'percent', maximumFractionDigits: 0 },
      valueFormat: { style: 'unit', unit: 'percent', maximumFractionDigits: 1 },
    },
  },
  switches: [
    {
      prop: 'notes',
      label: 'Note',
      kind: 'boolean',
      value: true,
      puts: {
        on: [
          {
            x: '2011-01-01',
            series: 'Nuclear',
            text: 'Eight reactors\nshut, 2011',
            ring: true,
            leader: true,
          },
        ],
        off: omit,
      },
    },
  ],
  see: ['line-notes', 'candlestick-notes'],
  notes: [
    "text needs import 'swiftplot/text' and notes import 'swiftplot/notes', each once in the app; the element's swiftplot/element/all and the CDN files with the charts have both. Without its import either throws and names the line to add.",
    "text: { show: 'name', at: 'inside' } writes each name inside its layer, where that is thickest. A layer with no room for its name has none, so the legend stays and names them all.",
    'A name is white or dark, by the colour of its layer.',
    'The note names a series in place of a height, so it stands at the top of that layer. It follows new data, and goes while a click in the legend hides the layer.',
    'Germany shut eight reactors in 2011, after the accident at Fukushima, and the last three in April 2023.',
    'The data has no figures for solar and biomass before 1990, so the first five years add up to about 97%. Source: Ember and the Energy Institute, through Our World in Data (ourworldindata.org/electricity-mix).',
  ],
});
