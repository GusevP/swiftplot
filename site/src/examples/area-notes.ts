import { electricity } from './data/electricity';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'area-notes',
  title: 'Names and a note on stacked areas',
  summary:
    "Where Germany's electricity came from, 1985 to 2025, with four sources named inside their layers and one event marked by a ring and a line.",
  tags: ['time', 'stack', 'share'],
  chart: 'areaChart',
  data: { file: 'electricity.json', rows: electricity },
  palette: true,
  props: {
    y: ['Nuclear', 'Coal', 'Gas', 'Oil and other', 'Hydro', 'Biomass', 'Wind', 'Solar'],
    stack: true,
    yAxis: {
      domain: [0, 100],
      format: { style: 'unit', unit: 'percent', maximumFractionDigits: 0 },
      valueFormat: { style: 'unit', unit: 'percent', maximumFractionDigits: 1 },
    },
  },
  switches: [
    {
      prop: 'notes',
      label: 'Notes',
      kind: 'boolean',
      value: true,
      puts: {
        on: [
          { x: '1995-01-01', y: 14, text: 'Nuclear' },
          { x: '1995-01-01', y: 56, text: 'Coal' },
          { x: '2016-01-01', y: 60, text: 'Gas' },
          { x: '2021-01-01', y: 81, text: 'Wind' },
          { x: '2011-01-01', y: 17.85, text: 'Eight reactors\nshut, 2011', ring: true, leader: true },
        ],
        off: omit,
      },
    },
  ],
  see: ['line-notes', 'candlestick-notes'],
  notes: [
    "notes needs import 'swiftplot/notes' once in the app; the element's swiftplot/element/all and the CDN files with the charts have it. Without it notes throws and names the import.",
    'A note with neither a ring nor a line is free text, centred on its x and y: here four names, each at a height inside its layer. On stacked areas y is a height in the stack, not the value of one series.',
    'The text is white or dark by the colour under it, with an outline in that same colour, so it can be read on every layer and across an edge between two.',
    'A free text that does not fit is left out, and a screen reader still reads it.',
    'The notes stay where they are when a click in the legend takes a layer out of the stack.',
    'Germany shut eight reactors in 2011, after the accident at Fukushima, and the last three in April 2023.',
    'The data has no figures for solar and biomass before 1990, so the first five years add up to about 97%. Source: Ember and the Energy Institute, through Our World in Data (ourworldindata.org/electricity-mix).',
  ],
});
