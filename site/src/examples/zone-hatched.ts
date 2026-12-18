import { siteColors } from '../codegen/index';
import { example } from './define';

const days = [
  { day: 1, visits: 1200 },
  { day: 2, visits: 1338 },
  { day: 3, visits: 1466 },
  { day: 4, visits: 1572 },
  { day: 5, visits: 1652 },
  { day: 6, visits: 1499 },
  { day: 7, visits: 1513 },
  { day: 8, visits: 1497 },
  { day: 9, visits: null },
  { day: 10, visits: null },
  { day: 11, visits: null },
  { day: 12, visits: null },
  { day: 13, visits: 1053 },
  { day: 14, visits: 1041 },
  { day: 15, visits: 1060 },
  { day: 16, visits: 912 },
  { day: 17, visits: 996 },
  { day: 18, visits: 1107 },
  { day: 19, visits: 1236 },
  { day: 20, visits: 1375 },
  { day: 21, visits: null },
  { day: 22, visits: null },
  { day: 23, visits: null },
  { day: 24, visits: 1615 },
  { day: 25, visits: 1657 },
  { day: 26, visits: 1466 },
  { day: 27, visits: 1446 },
  { day: 28, visits: 1404 },
  { day: 29, visits: 1347 },
  { day: 30, visits: 1288 },
];

const down = { value: 'Tracker down', verticalAlign: 'bottom' } as const;
const moved = { value: 'Migration', verticalAlign: 'bottom' } as const;
const hatched = [
  { x: [8.5, 12.5], hatch: true, text: down },
  { x: [20.5, 23.5], hatch: { angle: -45 }, text: moved },
];

export default example({
  id: 'zone-hatched',
  title: 'Days without data',
  summary:
    'A made-up month of daily visits with two runs of days that recorded nothing, each marked by a hatched band and named in it.',
  group: 'Line',
  tags: ['time'],
  chart: 'lineChart',
  data: { file: 'visits.json', rows: days },
  props: {
    x: 'day',
    y: 'visits',
    zones: hatched,
    xAxis: { label: 'Day' },
    yAxis: { label: 'Visits' },
    colors: [siteColors[0]!],
  },
  switches: [
    {
      prop: 'zones',
      label: 'Hatch',
      kind: 'boolean',
      value: true,
      puts: {
        on: hatched,
        off: [
          { x: [8.5, 12.5], text: down },
          { x: [20.5, 23.5], text: moved },
        ],
      },
    },
  ],
  notes: [
    'hatch: true draws lines across a zone, 45° from level, 1 px wide and 6 px apart, over its faint fill; { angle, gap, width } sets them, the angle from -90 to 90. The second band is at -45°, so the two read as different.',
    'The lines are anchored to the plot, not the band: two hatched zones side by side meet line for line, and a pan slides the band over still lines.',
    "text: { value, align, verticalAlign, color } places a zone's text across and down its band: align 'start', 'center' or 'end', verticalAlign 'top', 'middle' or 'bottom', top left when left out. A band too narrow for its text has it beside, on the side with more room.",
    'A null visit is a gap in the line, and the zone says why.',
    'The visits are made up for this page.',
  ],
});
