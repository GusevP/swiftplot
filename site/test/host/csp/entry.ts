import { LineChart as ReactLine } from '@swiftplot/react';
import { LineChart as VueLine } from '@swiftplot/vue';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { lineChart, type LineChartProps } from 'swiftplot/charts';
import { line, loupe, plot, tooltip } from 'swiftplot';
import 'swiftplot/navigator';
import 'swiftplot/text';
import { createApp, h, type Component } from 'vue';

type Row = { x: number; a: number; b: number | null };
const data: Row[] = Array.from({ length: 40 }, (_, i) => ({
  x: i,
  a: Math.sin(i / 5) * 10 + 20,
  // Ends early, so that its name has a dashed line to it.
  b: i < 30 ? Math.cos(i / 7) * 8 + 15 : null,
}));
const props: LineChartProps<Row[]> = {
  data,
  x: 'x',
  y: ['a', 'b'],
  zoom: true,
  navigator: true,
  brush: true,
  text: true,
};
const box = (id: string) => document.getElementById(id)!;

lineChart(box('core'), props);
createRoot(box('react')).render(createElement(ReactLine<Row[]>, props));
createApp({ render: () => h(VueLine as Component, props) }).mount(box('vue'));
plot(box('loupe'), {
  x: { domain: [0, 39], label: 'x' },
  y: { domain: [0, 30], label: 'y' },
  marks: [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#1f77b4', label: 'a' })],
  use: [tooltip({ mode: 'x', title: String, value: v => v.toFixed(1) }), loupe()],
});
