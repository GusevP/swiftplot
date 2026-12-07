import { vi } from 'vitest';

import { barChart, lineChart, scatterChart } from '../src/charts/index.js';
import { host } from './helpers.js';

/** Rows for the line specimens: a dips below zero, so y2Axis.align 'zero' moves the right axis. */
const rows = Array.from({ length: 11 }, (_, x) => ({
  x,
  a: Math.round(Math.sin(x) * 40) / 10 + 1,
  b: x * 3 - 6,
}));
const bars = ['north', 'south', 'east'].map((c, i) => ({ c, a: i + 2, b: 4 - i }));
const many = Array.from({ length: 20_000 }, (_, i) => ({ x: i % 200, y: Math.floor(i / 200) }));
const shown = { width: 300, height: 200, animate: false };
const lines = { ...shown, data: rows, x: 'x', y: ['a', 'b'] };

/**
 * Each moved piece reached through an easy chart's props, spelled as on 0.12.0, beside the same chart without it.
 * All of it is JSON, so the element takes it as an attribute.
 */
export const SPECIMENS = [
  ['line', "curve: 'smooth'", { ...lines, curve: 'smooth' }, lines],
  ['line', 'dash', { ...lines, dash: [6, 6] }, lines],
  ['line', 'dashFrom', { ...lines, dash: [6, 6], dashFrom: 4 }, { ...lines, dash: [6, 6] }],
  ['line', 'hit: true', { ...lines, hit: true }, lines],
  ['line', 'fill: true', { ...lines, fill: true }, lines],
  [
    'line',
    'a plain gradient',
    { ...lines, fill: { from: '#ff0000', to: '#0000ff', toward: 'right' } },
    lines,
  ],
  ['line', 'xAxis.step', { ...lines, xAxis: { step: 2.5 } }, lines],
  [
    'line',
    "y2Axis.align: 'zero'",
    { ...lines, y: 'a', y2: 'b', y2Axis: { align: 'zero' } },
    { ...lines, y: 'a', y2: 'b' },
  ],
  [
    'bar',
    'a stacked bar with labels',
    { ...shown, data: bars, x: 'c', y: ['a', 'b'], stack: true, text: true },
    { ...shown, data: bars, x: 'c', y: ['a', 'b'], stack: true },
  ],
  [
    'line',
    'a rule with text',
    { ...lines, rules: [{ y: 2, text: 'goal' }] },
    { ...lines, rules: [{ y: 2 }] },
  ],
  [
    'scatter',
    'a WebGL scatter',
    { ...shown, data: many, x: 'x', y: 'y' },
    { ...shown, data: many.slice(0, 100), x: 'x', y: 'y' },
  ],
] as const;

/** The chart function of each specimen's kind. */
export const CHARTS = { line: lineChart, bar: barChart, scatter: scatterChart } as const;

/** Every canvas as drawn and the text of every div that has some: read in the task that drew it, as a WebGL canvas needs. */
export const picture = (root: ParentNode) => ({
  canvases: [...root.querySelectorAll('canvas')].map(c => c.toDataURL()),
  text: [...root.querySelectorAll('div')].flatMap(d => d.textContent || []).join('|'),
});

export const spies = () => ({ onHover: vi.fn(), onClick: vi.fn(), onLayout: vi.fn() });
export type Calls = ReturnType<typeof spies>;

/** What a chart in el draws, then what its callbacks are given by a move, a press and a click at two places. */
export function answers(el: HTMLElement, calls: Calls) {
  const drawn = picture(el);
  const root = el.firstElementChild!;
  const box = root.getBoundingClientRect();
  for (const [x, y] of [
    [150, 100],
    [33, 60],
  ] as const) {
    const where = {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
      pointerId: 1,
      clientX: box.left + x,
      clientY: box.top + y,
    };
    for (const type of ['pointermove', 'pointerdown', 'pointerup'])
      root.dispatchEvent(new PointerEvent(type, where));
    root.dispatchEvent(new MouseEvent('click', where));
  }
  return {
    ...drawn,
    layout: plain(calls.onLayout.mock.calls.at(-1)),
    hover: plain(calls.onHover.mock.calls),
    click: plain(calls.onClick.mock.calls),
  };
}

/** A callback's argument as data: the mark it names and the layout's conversions are left out. */
export const plain = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value ?? null, (k, v: unknown) => (k === 'mark' ? undefined : v)));

/** A chart drawn on a new host with fresh callbacks, and what it shows and answers. */
export function answered(draw: (el: HTMLElement, calls: Calls) => unknown) {
  const el = host();
  const calls = spies();
  draw(el, calls);
  return { calls, seen: answers(el, calls) };
}
