import { co2 } from './data/co2';
import { example } from './define';
import { omit } from './tree';

const points = [
  { x: 1973, series: 'United States', text: 'Oil crisis, 1973', at: 'left' },
  { x: 2009, series: 'United States', text: 'Financial crisis, 2009', at: 'bottom' },
  { x: 2020, series: 'United States', text: 'Pandemic,\n2020', at: 'top' },
  { x: 2022, series: 'China', text: 'China passes\nGermany, 2022' },
];

export default example({
  id: 'line-notes',
  title: 'Notes on a line chart',
  summary:
    'CO2 emissions per person in five countries since 1950, with four moments marked: a ring round the point, and its text beside it.',
  tags: ['time', 'compare'],
  chart: 'lineChart',
  data: { file: 'co2.json', rows: co2 },
  palette: true,
  props: {
    yAxis: { label: 'Tonnes per person', domain: [0, 'nice'], format: { maximumFractionDigits: 1 } },
  },
  switches: [
    {
      prop: 'notes',
      label: 'Notes',
      kind: 'choice',
      values: ['ring and line', 'ring', 'line', 'nothing'],
      value: 'ring and line',
      puts: {
        'ring and line': points.map(p => ({ ...p, ring: true, leader: true })),
        ring: points.map(p => ({ ...p, ring: true })),
        line: points.map(p => ({ ...p, leader: true })),
        nothing: omit,
      },
    },
  ],
  see: ['area-notes', 'candlestick-notes'],
  notes: [
    "notes needs import 'swiftplot/notes' once in the app; the element's swiftplot/element/all and the CDN files with the charts have it. Without it notes throws and names the import.",
    'A note names a point by its x and its series, the id the legend uses, and says something about it: the point is at the value drawn there. A y in place of series gives the height itself. ring draws a ring round the point, leader a line from the point to the text; with neither, the text is centred on the point.',
    'at is the side tried first. Where the text does not fit there, the chart tries the other sides, so the texts stand elsewhere on a phone. They keep clear of each other and of the rings, but not of the lines.',
    'Where a text fits on no side, as on a very small chart, its ring stays and shows the text when it is pointed at, tapped or reached with Tab.',
    'The high of 1973 is the year the oil crisis began; emissions per person in the United States fell in 2009, after the financial crisis, and in 2020, the first year of the pandemic.',
    'The figures count fossil fuels and industry, not land use. Source: Global Carbon Budget, through Our World in Data (ourworldindata.org/co2-emissions).',
  ],
});
