import { usage } from './data/usage';
import { example } from './define';
import { omit } from './tree';

const PARTS = ['line', 'dot', 'grid', 'caption', 'badge', 'window'] as const;
type Part = (typeof PARTS)[number];
const drop =
  (part: Part) =>
  (was: readonly Part[] = PARTS) =>
    was.filter(p => p !== part);

export default example({
  id: 'line-loupe',
  title: 'A closer look',
  summary:
    'A made-up week of three services’ usage every ten minutes: beside the tooltip, a loupe draws the lines again, eight times wider, round the time pointed at.',
  group: 'Line',
  tags: ['time'],
  chart: 'lineChart',
  data: { file: 'usage.json', rows: usage },
  props: { x: 'time', loupe: { size: [240, 200] } },
  switches: [
    {
      prop: 'loupe.place',
      label: 'Place',
      kind: 'choice',
      values: ['beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
      value: 'beside',
      puts: {
        beside: omit,
        'top-left': 'top-left',
        'top-right': 'top-right',
        'bottom-left': 'bottom-left',
        'bottom-right': 'bottom-right',
      },
    },
    ...PARTS.map(part => ({
      id: part,
      label: part[0]!.toUpperCase() + part.slice(1),
      kind: 'boolean' as const,
      value: true,
      sets: { on: [], off: [{ prop: 'loupe.parts', value: drop(part) }] },
    })),
    { prop: 'tooltip', label: 'Tooltip', kind: 'boolean', value: true },
  ],
  notes: [
    'Each pixel column of the chart holds more than one row here: the loupe draws the marks again from the data, zoom times wider, 8 by default, so it shows size[0] / zoom pixels of the plot.',
    'It follows one series at full strength, the one the pointer is nearest, its row bold in the tooltip, and fits y to it round the value read; the others are faint.',
    'parts: a vertical line at the x read, a dot on the point, a grid at the ticks, the x as a caption, the value as a badge, and an outline on the chart of what it shows. place puts it in a corner of the plot in place of beside the tooltip.',
    "The easy charts take loupe once import 'swiftplot/loupe' is in the app; the element's swiftplot/element/all and the CDN files with the charts have it.",
  ],
});
