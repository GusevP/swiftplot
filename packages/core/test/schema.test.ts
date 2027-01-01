import { expect, test } from 'vitest';

import type { Kinds } from '../src/charts/build.js';
import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  funnelChart,
  heatmapChart,
  histogramChart,
  lineChart,
  pieChart,
  radarChart,
  radialBarChart,
  sankeyChart,
  scatterChart,
  sunburstChart,
  treemapChart,
} from '../src/charts/index.js';
import '../src/endText.js';
import '../src/loupe.js';
import '../src/navigator.js';
import '../src/notes.js';
import '../src/syncing.js';
import { PERCENT } from '../src/marks/errorBars.js';
import { dark, light } from '../src/theme.js';
import { host, nextFrame } from './helpers.js';
import fixtures from './schema-fixtures.json';
import schema from '../schema.json';

type Drawn = {
  (el: HTMLElement, props: object): { destroy(): void };
  spec(props: object): { marks: { type: string }[] };
};
const charts = {
  line: lineChart,
  area: areaChart,
  bar: barChart,
  scatter: scatterChart,
  pie: pieChart,
  funnel: funnelChart,
  radialBar: radialBarChart,
  radar: radarChart,
  heatmap: heatmapChart,
  histogram: histogramChart,
  boxPlot: boxPlotChart,
  candlestick: candlestickChart,
  combo: comboChart,
  sankey: sankeyChart,
  treemap: treemapChart,
  sunburst: sunburstChart,
} satisfies Record<keyof Kinds<never>, unknown>;

const chrome = new Set(
  [light, dark]
    .flatMap(t => Object.values(t))
    .map(c => {
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.fillStyle = c;
      return pen.fillStyle;
    }),
);
/** Whether the chart's canvas has a mostly opaque pixel in a colour other than the theme's own. */
const painted = (el: HTMLElement) => {
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const hex = (i: number) => '#' + [0, 1, 2].map(k => d[i + k]!.toString(16).padStart(2, '0')).join('');
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 128 && !chrome.has(hex(i))) return true;
  return false;
};

test.each(fixtures.limits.valid.map(f => [JSON.stringify(f.props).slice(0, 80), f] as const))(
  'a schema fixture at the limits it takes draws: %s',
  (_, { chart, props }) => {
    const el = host();
    expect(() =>
      (charts[chart as keyof Kinds<never>] as Drawn)(el, { ...props, animate: false }).destroy(),
    ).not.toThrow();
    el.remove();
  },
);

test.each(Object.entries(fixtures.limits.invalid))(
  'a chart throws for what the schema refuses: %s',
  (_, { chart, props }) => {
    const el = host();
    expect(() => (charts[chart as keyof Kinds<never>] as Drawn)(el, { ...props, animate: false })).toThrow();
    el.remove();
  },
);

test.each(fixtures.valid.map(f => [`${f.chart} ${JSON.stringify(f.props).slice(0, 60)}`, f] as const))(
  'a schema fixture draws: %s',
  async (_, { chart, props }) => {
    const draw = charts[chart as keyof Kinds<never>] as Drawn;
    const still = { ...props, animate: false };
    const marks = draw.spec(still).marks.filter(m => m.type !== 'empty');
    expect(marks.length).toBeGreaterThan(0);
    const el = host();
    el.style.cssText = 'width:300px;height:200px';
    const drawn = draw(el, still);
    await nextFrame();
    expect(painted(el)).toBe(true);
    drawn.destroy();
    el.remove();
  },
);

test("the schema's percent cap is the grammar the bar chart reads", () => {
  type Cap = { anyOf: { type: string; pattern?: string }[] };
  const branches = (
    schema.$defs.bar as unknown as { anyOf: { properties: { errorBars?: { properties: { cap: Cap } } } }[] }
  ).anyOf.flatMap(b => b.properties.errorBars ?? []);
  const strings = branches.flatMap(b => b.properties.cap.anyOf.filter(c => c.type === 'string'));
  expect(branches.length).toBeGreaterThan(0);
  expect(strings).toHaveLength(branches.length);
  for (const s of strings) expect(s.pattern).toBe(PERCENT.source);
  const taken = ['0%', '50%', '12.5%', '100%', '100.0%', '05%'];
  const refused = [' 50%', '+50%', '50 %', '1e1%', '150%', '100.5%', '.5%', '50.%', '50', '-0%', '%'];
  for (const s of taken) expect(PERCENT.test(s), s).toBe(true);
  for (const s of refused) expect(PERCENT.test(s), s).toBe(false);
});

test('the schema has no onGeometry, as JSON gives no function', () => {
  expect(JSON.stringify(schema)).not.toMatch(/on(Overlay)?Geometry/);
});
