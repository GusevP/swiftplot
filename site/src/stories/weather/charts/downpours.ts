import { siteColors } from '../../../codegen/index';
import { example } from '../../../examples/define';
import { fn } from '../../../examples/tree';
import daily from '../data/daily.json';
import { downpours } from '../derive';

type Series = { label: string; y: number | null; visible: boolean };

const { rows, days } = downpours(daily, { early: [1961, 1990], late: [1991, 2020] });
const of = { '1961-1990': days.early, '1991-2020': days.late };

/** One row per period read, its line or its tail, as the two share a point: how many of its days had that much rain. */
const counted = (_: number, series: readonly Series[]) =>
  Object.entries(of).flatMap(([period, n]) => {
    const y = series.find(s => s.visible && s.y !== null && s.label.startsWith(period))?.y;
    return y == null
      ? []
      : [
          {
            label: period,
            value: `${Math.round((y * n) / 100).toLocaleString('en')} of ${n.toLocaleString('en')} days`,
          },
        ];
  });

export default example({
  id: 'weather-downpours',
  title: 'How often it pours',
  summary:
    "The share of Tokyo's days with at least each amount of rain, on a log axis, for 1961-1990 and 1991-2020.",
  group: 'Line',
  tags: ['compare'],
  chart: 'lineChart',
  data: { file: 'downpours.json', rows },
  props: {
    x: 'mm',
    y: [
      { field: 'early', label: '1961-1990' },
      { field: 'earlyTail', label: '1961-1990, under 10 days' },
      { field: 'late', label: '1991-2020' },
      { field: 'lateTail', label: '1991-2020, under 10 days' },
    ],
    curve: 'step',
    xAxis: { label: 'Rain in the day, at least (mm)' },
    yAxis: {
      label: 'Share of days (%)',
      scale: 'log',
      format: fn('v => `${v}%`', (v: number) => `${v}%`),
    },
    colors: {
      early: siteColors[0]!,
      earlyTail: siteColors[0]!,
      late: siteColors[2]!,
      lateTail: siteColors[2]!,
    },
    dashes: { earlyTail: [4, 4], lateTail: [4, 4] },
    tooltip: {
      snap: fn('Math.floor', Math.floor),
      title: fn('x => `${x} mm or more`', (x: number) => `${x} mm or more`),
      value: fn('v => `${+v.toPrecision(2)}%`', (v: number) => `${+v.toPrecision(2)}%`),
      missing: null,
      after: fn(
        `(x, series) =>
  Object.entries({ ${Object.entries(of)
    .map(([k, n]) => `'${k}': ${n}`)
    .join(', ')} }).flatMap(([period, n]) => {
    const y = series.find(s => s.visible && s.y !== null && s.label.startsWith(period))?.y;
    return y == null
      ? []
      : [{ label: period, value: \`\${Math.round((y * n) / 100).toLocaleString('en')} of \${n.toLocaleString('en')} days\` }];
  })`,
        counted,
      ),
    },
  },
  switches: [],
  notes: [],
});
