import {
  area,
  band,
  bands,
  bar,
  bare,
  dark,
  gradient,
  hover,
  legend,
  light,
  line,
  monotoneX,
  plot,
  rule,
  tooltip,
  zoom,
  type Chart,
  type Options,
} from 'swiftplot';
import {
  boxPlotChart,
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
} from 'swiftplot/charts';
import { firstDraw } from '../data/measured';
import { seeded } from '../examples/data/seeded';
import type { State } from '../examples/define';
import { load, mountExample } from './mount';

type Look = { c: string[]; dark: boolean };
type Build = (look: Look) => Partial<Options> & Pick<Options, 'marks'>;

const root = document.documentElement;
const random = seeded(7);
const seq = (n: number, f: (i: number) => number) => Float64Array.from({ length: n }, (_, i) => f(i));
const whole = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });

export const look = (): Look => {
  const style = getComputedStyle(root);
  return {
    c: ['--c1', '--c2', '--c3', '--c4', '--c5'].map(name => style.getPropertyValue(name).trim()),
    dark: root.dataset.theme === 'dark',
  };
};

const redraws: (() => void)[] = [];
new MutationObserver(() => {
  for (const redraw of redraws) redraw();
}).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

function draw(el: HTMLElement, build: Build, fixed: Omit<Options, 'marks'> = {}): Chart {
  const options = () => {
    const now = look();
    return { ...fixed, ...build(now), theme: now.dark ? dark : light };
  };
  const chart = plot(el, options());
  redraws.push(() => chart.update(options()));
  return chart;
}

type Walk = { x: Float64Array; y: Float64Array };
const lineMillion = Object.values(
  import.meta.glob<{ walk: (n: number) => Walk }>('../examples/scripted/line-million/chart.js'),
)[0]!;
let millionWalk: Promise<Walk> | undefined;
const aMillion = () => (millionWalk ??= lineMillion().then(m => m.walk(1_000_000)));

const t = seq(40, i => i);
const columns = 10;
const grid = Array.from({ length: columns * 7 }, (_, i) => ({
  column: i % columns,
  row: Math.floor(i / columns),
  value: Math.sin((i % columns) / 1.9) + Math.cos(Math.floor(i / columns) / 1.5),
}));
const links = [
  { source: 'Visits', target: 'Sign-ups', value: 6 },
  { source: 'Visits', target: 'Left', value: 4 },
  { source: 'Sign-ups', target: 'Paid', value: 2 },
  { source: 'Sign-ups', target: 'Free', value: 4 },
];
const boxes = Array.from({ length: 6 }, (_, g) =>
  Array.from({ length: 40 }, () => [g, 4 + g * 0.5 + (random() - 0.5) * (3 + g)] as const),
).flat();
const branches = [
  {
    name: 'A',
    children: [
      { name: 'A1', value: 6 },
      { name: 'A2', value: 3 },
      { name: 'A3', value: 2 },
    ],
  },
  {
    name: 'B',
    children: [
      { name: 'B1', value: 4 },
      { name: 'B2', value: 4 },
    ],
  },
  {
    name: 'C',
    children: [
      { name: 'C1', value: 3 },
      { name: 'C2', value: 1 },
      { name: 'C3', value: 1 },
    ],
  },
];
const loads = seq(2000, () => (random() + random() + random() + random()) / 4);
const mid = seq(40, i => 5 + 2 * Math.sin(i / 6));
const doses = Array.from({ length: 10 }, (_, i) => {
  const y = 3 + Math.sin(i / 2) * 2 + i * 0.2;
  return { x: i, y, low: y - 0.6 - random(), high: y + 0.6 + random() };
});

type Easy = { update(props: object): void };
type Shared = { theme: 'dark' | 'light'; legend: false; dim: number };
const flat = { xAxis: false, yAxis: false } as const;

function easy<P>(props: (look: Look) => P, make: (props: P & Shared) => Easy) {
  const all = (): P & Shared => {
    const now = look();
    return { ...props(now), theme: now.dark ? 'dark' : 'light', legend: false, dim: 0.35 };
  };
  const chart = make(all());
  redraws.push(() => chart.update(all()));
}

const tiles: Record<string, (el: HTMLElement) => void> = {
  heat: el =>
    easy(
      () => ({
        data: grid,
        x: 'column' as const,
        y: 'row' as const,
        ...flat,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
      }),
      p => heatmapChart(el, p),
    ),
  radar: el =>
    easy(
      ({ c }) => ({
        data: ['A', 'B', 'C', 'D', 'E', 'F'].map((axis, i) => ({
          axis,
          One: [5, 3, 4, 2, 4, 3][i]!,
          Two: [2, 4, 3, 5, 2, 4][i]!,
        })),
        colors: [c[0]!, c[2]!],
      }),
      p => radarChart(el, p),
    ),
  donut: el =>
    easy(
      ({ c }) => ({
        data: [5, 3, 2, 1.5, 1],
        inner: 0.62,
        text: false,
        colors: c,
      }),
      p => pieChart(el, p),
    ),
  box: el =>
    easy(
      ({ c }) => ({ data: boxes, colors: [c[1]!], ...flat }),
      p => boxPlotChart(el, p),
    ),
  sankey: el =>
    easy(
      ({ c }) => ({ data: links, colors: c }),
      p => sankeyChart(el, p),
    ),
  treemap: el =>
    easy(
      ({ c }) => ({
        data: branches,
        colors: c,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
      }),
      p => treemapChart(el, p),
    ),
  sunburst: el =>
    easy(
      ({ c }) => ({ data: branches, colors: c }),
      p => sunburstChart(el, p),
    ),
  hist: el =>
    easy(
      ({ c }) => ({ data: loads, bins: 22, colors: [c[1]!], ...flat }),
      p => histogramChart(el, p),
    ),
  radial: el =>
    easy(
      ({ c }) => ({
        data: [82, 64, 47, 30],
        max: 100,
        colors: c,
      }),
      p => radialBarChart(el, p),
    ),
  band: el =>
    draw(
      el,
      ({ c }) => ({
        marks: [
          area({
            x: t,
            y1: seq(40, i => mid[i]! - 1.2 - i * 0.03),
            y2: seq(40, i => mid[i]! + 1.2 + i * 0.03),
            color: c[0]!,
            curve: monotoneX,
            fill: gradient(0.5, 0.12),
          }),
          line({ x: t, y: mid, color: c[0]!, width: 2, curve: monotoneX }),
        ],
      }),
      { x: bare(), y: bare(), dim: 0.35 },
    ),
  funnel: el =>
    easy(
      ({ c }) => ({
        data: [100, 72, 45, 24, 12],
        text: false,
        colors: c,
      }),
      p => funnelChart(el, p),
    ),
  error: el =>
    easy(
      ({ c }) => ({
        data: doses,
        x: 'x' as const,
        y: 'y' as const,
        errorBars: { low: 'low' as const, high: 'high' as const },
        colors: [c[0]!],
        ...flat,
      }),
      p => scatterChart(el, p),
    ),
  big: el =>
    void aMillion().then(data =>
      easy(
        ({ c }) => ({ data, sparkline: true, colors: [c[0]!] }),
        p => lineChart(el, p),
      ),
    ),
};

export function tile(el: HTMLElement): void {
  const { example, state, props, tile: id } = el.dataset;
  if (example) {
    void load(example).then(definition =>
      mountExample(el, definition, JSON.parse(state ?? '{}') as State, {
        legend: false,
        props: props ? (JSON.parse(props) as Record<string, unknown>) : undefined,
      }),
    );
    return;
  }
  tiles[id!]!(el);
}

export async function million(
  el: HTMLElement,
  count: HTMLElement,
  sizes: readonly HTMLButtonElement[],
): Promise<void> {
  const { walk } = await lineMillion();
  let shown = await aMillion();
  const build: Build = ({ c }) => ({
    marks: [line({ ...shown, color: c[0]!, label: 'Walk', width: 2, fill: gradient(0.18, 0) })],
    description: `A random walk of ${whole(shown.x.length)} points`,
  });
  const chart = draw(el, build, {
    x: { domain: 'data', label: 'Step', format: whole },
    y: { domain: 'nice', label: 'Value', fit: 'window' },
    use: [zoom({ wheel: 'plain' }), hover({ mode: 'x', title: whole, value: v => v.toFixed(2) })],
  });
  for (const button of sizes)
    button.addEventListener('click', async () => {
      const n = Number(button.dataset.n);
      shown = n === 1_000_000 ? await aMillion() : walk(n);
      chart.update({ ...build(look()), view: {} });
      count.textContent = `${whole(n)} points`;
      for (const other of sizes) other.setAttribute('aria-pressed', String(other === button));
    });
}

export function firstDrawChart(el: HTMLElement): void {
  const { cases } = firstDraw;
  const [x1, x2] = bands(cases.length);
  const frame = 1000 / 60;
  const top = Math.ceil(Math.max(frame, ...cases.map(c => c.ms)) / 5) * 5;
  const series = (chart: string, colour: string, label: string) =>
    bar({
      x1: x1.filter((_, i) => cases[i]!.chart === chart),
      x2: x2.filter((_, i) => cases[i]!.chart === chart),
      y: cases.filter(c => c.chart === chart).map(c => c.ms),
      color: colour,
      radius: 4,
      label,
    });
  draw(
    el,
    ({ c }) => ({
      marks: [
        series('line', c[0]!, 'Line'),
        series('scatter', c[2]!, 'Scatter'),
        rule({ y: frame, color: c[4]!, dash: true, text: 'One frame at 60 Hz' }),
      ],
    }),
    {
      x: band({ label: 'First draw, by chart and total points', categories: cases.map(c => c.label) }),
      y: { domain: [0, top], label: 'Milliseconds' },
      use: [
        legend(),
        tooltip({
          mode: 'nearest',
          text: (label, x, y) => `${cases[Math.round(x)]?.row ?? label}: ${y.toFixed(1)} ms`,
        }),
      ],
    },
  );
}
