import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ChartRef, Gradient, Theme } from 'swiftplot';
import { BarChart, LineChart } from '@swiftplot/react';

const months = [
  { month: '2026-01-01', visits: 120, signups: 64, orders: 31 },
  { month: '2026-02-01', visits: 134, signups: 70, orders: 36 },
  { month: '2026-03-01', visits: 128, signups: 81, orders: 40 },
  { month: '2026-04-01', visits: 152, signups: 77, orders: 38 },
  { month: '2026-05-01', visits: 171, signups: 92, orders: 47 },
  { month: '2026-06-01', visits: 163, signups: 99, orders: 52 },
  { month: '2026-07-01', visits: 188, signups: 95, orders: 49 },
  { month: '2026-08-01', visits: 204, signups: 108, orders: 58 },
];

type Design = {
  theme?: Theme;
  colors?: string[];
  curve?: 'linear' | 'step' | 'smooth';
  lineWidth?: number;
  fill?: boolean | Gradient;
  points?: boolean;
  radius?: number;
  maxBarWidth?: number;
  grid?: boolean | 'x' | 'y' | 'both';
  dim?: number;
  sparkline?: boolean;
  legend?: boolean;
  box?: Record<string, string>;
};

const designs: Record<string, Design> = {
  Default: {},
  '0.18': { curve: 'linear', lineWidth: 1.5, fill: false, radius: 0 },
  Tile: { sparkline: true, legend: true },
  Night: {
    theme: { text: '#d6dbe4', muted: '#9aa3b2', grid: '#1d2330', surface: '#0d1117', border: '#2a3242' },
    colors: ['#38bdf8', '#f472b6', '#a3e635'],
    lineWidth: 2.5,
    points: true,
    radius: 6,
    maxBarWidth: 28,
    dim: 0.2,
  },
  Print: {
    theme: { text: '#111111', muted: '#444444', grid: '#d4d4d4', surface: '#ffffff', border: '#8a8a8a' },
    colors: ['#111111', '#555555', '#777777'],
    curve: 'step',
    lineWidth: 1,
    fill: false,
    radius: 0,
    grid: 'both',
    box: { 'font-family': 'Georgia, serif', '--swiftplot-font-size': '13px' },
  },
};

const keys = {
  line: ['theme', 'colors', 'grid', 'dim', 'curve', 'lineWidth', 'fill', 'points', 'sparkline', 'legend'],
  bar: ['theme', 'colors', 'grid', 'dim', 'radius', 'maxBarWidth'],
} as const;

const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const hsl = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
};
/** The colour of hue h and saturation s nearest lightness l, stepping away from the surface, that keeps ratio on it. */
const against = (surface: string, dark: boolean, h: number, s: number, l: number, ratio: number) => {
  for (let step = 0; ; step++) {
    const color = hsl(h, s, Math.min(1, Math.max(0, l + (dark ? step : -step) / 100)));
    if (contrast(color, surface) >= ratio || step > 100) return color;
  }
};

/** A design drawn at random from bounded choices, so that every draw stays readable. */
function randomDesign(random: () => number): Design {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const between = (from: number, to: number, step: number) =>
    +(from + Math.round((random() * (to - from)) / step) * step).toFixed(2);
  const dark = random() < 0.5;
  const hue = Math.floor(random() * 360);
  const lightness = dark ? between(0.06, 0.16, 0.01) : between(0.94, 1, 0.01);
  const surface = hsl(hue, 0.25, lightness);
  const grey = (ratio: number) => against(surface, dark, hue, 0.12, lightness, ratio);
  const first = Math.floor(random() * 360);
  const saturation = between(0.7, 0.95, 0.05);
  const tint = between(0, 0.4, 0.05);
  return {
    theme: {
      text: grey(7),
      muted: grey(4.5),
      grid: hsl(hue, 0.12, lightness + (dark ? 0.06 : -0.06)),
      surface,
      border: hsl(hue, 0.12, lightness + (dark ? 0.12 : -0.12)),
    },
    colors: [0, 1, 2].map(i => against(surface, dark, (first + i * 120) % 360, saturation, 0.5, 3)),
    curve: pick(['linear', 'step', 'smooth'] as const),
    lineWidth: between(1, 4, 0.5),
    fill: tint ? { from: tint, to: 0, toward: 'down' } : false,
    points: random() < 0.3,
    radius: between(0, 12, 1),
    maxBarWidth: between(16, 64, 4),
    grid: pick([false, 'x', 'y', 'both'] as const),
    dim: between(0.15, 0.5, 0.05),
    box: {
      'font-family': pick(['system-ui, sans-serif', 'Georgia, serif', 'ui-monospace, monospace']),
      '--swiftplot-font-size': `${between(11, 14, 1)}px`,
    },
  };
}

const propsOf = <K extends keyof Design>(design: Design, of: readonly K[]) =>
  Object.fromEntries(of.flatMap(k => (design[k] === undefined ? [] : [[k, design[k]]]))) as Pick<Design, K>;

const style = (box: Record<string, string> = {}) =>
  Object.fromEntries(
    Object.entries(box).map(([k, v]) => [
      k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
      v,
    ]),
  ) as CSSProperties;

export function Chart() {
  const [design, setDesign] = useState<Design>({});
  const one = useRef<ChartRef>(null);
  const three = useRef<ChartRef>(null);
  const bars = useRef<ChartRef>(null);
  useEffect(() => {
    for (const chart of [one, three, bars]) chart.current?.refresh();
  }, [design]);
  const line = propsOf(design, keys.line);
  const bar = propsOf(design, keys.bar);
  return (
    <div
      style={{
        ...style(design.box),
        padding: 12,
        background: design.theme?.surface,
        color: design.theme?.text,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 8px' }}>
        {Object.entries(designs).map(([name, next]) => (
          <button key={name} onClick={() => setDesign(next)}>
            {name}
          </button>
        ))}
        <button onClick={() => setDesign(randomDesign(Math.random))}>Random</button>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <LineChart ref={one} data={months} x="month" y="visits" height={180} {...line} />
        </div>
        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <LineChart
            ref={three}
            data={months}
            x="month"
            y={['visits', 'signups', 'orders']}
            height={180}
            {...line}
          />
        </div>
        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <BarChart ref={bars} data={months} x="month" y="orders" height={180} {...bar} />
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 24px', fontSize: 12 }}>
        <figure style={{ margin: 0 }}>
          <figcaption>lineChart</figcaption>
          <pre>{JSON.stringify(line, null, 2)}</pre>
        </figure>
        <figure style={{ margin: 0 }}>
          <figcaption>barChart</figcaption>
          <pre>{JSON.stringify(bar, null, 2)}</pre>
        </figure>
        <figure style={{ margin: 0 }}>
          <figcaption>CSS on the box</figcaption>
          <pre>
            {Object.entries(design.box ?? {})
              .map(([name, value]) => `${name}: ${value};`)
              .join('\n')}
          </pre>
        </figure>
      </div>
    </div>
  );
}
