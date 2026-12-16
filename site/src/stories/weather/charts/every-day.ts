import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import { axis, col, feature, fn, mark, type Tree } from '../../../examples/tree';
import daily from '../data/daily.json';
import { everyDay } from '../derive';

const rows = everyDay(daily);

const text = {
  mode: 'x' as const,
  snap: fn(
    "x => Math.min(Math.max(Math.round(x / 86400000) * 86400000, Date.parse(rows[0]?.date ?? '')), Date.parse(rows.at(-1)?.date ?? ''))",
    (x: number) =>
      Math.min(
        Math.max(Math.round(x / 86400000) * 86400000, Date.parse(rows[0]?.date ?? '')),
        Date.parse(rows.at(-1)?.date ?? ''),
      ),
  ),
  title: fn('x => new Date(x).toISOString().slice(0, 10)', (x: number) =>
    new Date(x).toISOString().slice(0, 10),
  ),
  value: fn('v => `${+v.toFixed(1)} C`', (v: number) => `${+v.toFixed(1)} C`),
  after: fn(
    "x => [rows[(x - Date.parse(rows[0]?.date ?? '')) / 86400000]].flatMap(r => r ? [{ label: 'Low', value: `${r.low} C` }, { label: 'High', value: `${r.high} C` }] : [])",
    (x: number) =>
      [rows[(x - Date.parse(rows[0]?.date ?? '')) / 86400000]].flatMap(r =>
        r
          ? [
              { label: 'Low', value: `${r.low} C` },
              { label: 'High', value: `${r.high} C` },
            ]
          : [],
      ),
  ),
};

const tree = {
  frame: {
    x: axis('x', 'time', { label: '' }),
    y: axis('y', 'linear', { label: 'From the low to the high (C)', domain: 'nice' }),
  },
  marks: [
    mark('band', 'area', {
      x: col('date', 'time'),
      y1: col('low'),
      y2: col('high'),
      color: siteColors[0]!,
      alpha: 0.5,
      label: 'Low to high',
    }),
  ],
  use: [feature('zoom', 'zoom'), feature('hover', 'hover', text), feature('a11y', 'a11y', text)],
} satisfies Tree;

export default example({
  id: 'weather-every-day',
  title: 'Every day',
  summary:
    'Each day in Tokyo since 2 January 1940 as a band from its low to its high, to zoom in on any stretch.',
  group: 'Area',
  tags: ['time', 'zoom', 'large'],
  kind: 'plot',
  tree,
  data: { file: 'every-day.json', rows },
  switches: [],
  notes: [],
});
