import { siteColors } from '../codegen/index';
import { orders } from './data/orders';
import { example } from './define';
import { axis, call, col, feature, fn, mark, omit, ref, type Tree } from './tree';

const color = siteColors[0]!;
const tree = {
  frame: {
    x: axis('x', 'linear', { label: '', hidden: true, domain: 'data' }),
    y: axis('y', 'linear', { label: '', hidden: true, domain: 'data' }),
    compact: true,
    grid: false,
  },
  marks: [
    mark('line', 'line', {
      x: col('date', 'time'),
      y: col('orders'),
      color,
      label: 'Orders',
      width: 2,
      curve: ref('monotoneX'),
      hit: ref('nearestOnLine'),
    }),
    mark('last', 'lastDot', { x: col('date', 'time'), y: col('orders'), color, group: 'Orders' }),
  ],
  use: [
    feature('tip', 'hover', {
      mode: 'x',
      title: fn('ms => new Date(ms).toISOString().slice(0, 10)', (ms: number) =>
        new Date(ms).toISOString().slice(0, 10),
      ),
      value: fn('v => String(v)', (v: number) => String(v)),
    }),
  ],
} satisfies Tree;

export default example({
  id: 'plot-last-dot',
  title: 'A dot on the last value, through plot()',
  summary:
    'The thirty made-up days of orders of A sparkline, drawn by plot() with a line and lastDot(), the dot that answers no pointer.',
  group: 'Line',
  tags: ['time'],
  kind: 'plot',
  tree,
  data: { file: 'orders.json', rows: orders },
  switches: [
    {
      id: 'fill',
      label: 'Fill',
      target: 'line.fill',
      kind: 'boolean',
      value: false,
      puts: { on: call('gradient', [0.18, 0]), off: omit },
    },
    { id: 'tip', label: 'Tooltip', target: 'tip.on', kind: 'boolean', value: true },
  ],
  notes: [
    "lastDot({ x, y, color }) is a dot on the last row whose y is a number, the dot the easy chart's sparkline: { last: true } draws.",
    "It answers no pointer and is no row of a series: the tooltip, onHover and the keys read the line. group: 'Orders', the line's label, dims and hides the dot with its line.",
    "The line is the easy chart's: curve: monotoneX and width: 2, as plot() draws a line 1.5 px and straight, and hit: nearestOnLine, as a line() answers no pointer without it. Fill gives it the tint fill: true draws, gradient(0.18, 0).",
    'The axes are hidden and fitted to the data, x in milliseconds as a hidden axis needs no dates, and compact: true runs the plot to the edges; the tooltip of plot() is given its title and value. The orders are made up for this page.',
  ],
  see: ['sparkline'],
});
