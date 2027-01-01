import { afterEach, expect, test, vi } from 'vitest';

import { captures } from '../../src/chart.js';
import { groundAt } from '../../src/features/ground.js';
import { area, bar, box, candlestick, gradient, heatmap, light, line, plot, zone } from '../../src/index.js';
import type { Internals, Mark } from '../../src/index.js';
import { contextMock, errors, KeptContext, MockContext } from './errors.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const BLUE = '#0891b2';
const x = [2, 8];
const marks = (color: string): Record<string, Mark> => ({
  zone: zone({ y1: 0, y2: 10, color, alpha: 1 }),
  area: area({ x, y: [9, 9], color }),
  line: line({ x, y: [9, 9], color: 'red', fill: color }),
  bar: bar({ x1: [2], x2: [8], y: [9], color }),
  blend: bar({ x1: [2], x2: [8], y: [9], color, fill: gradient(1, 0.5) }),
  box: box({
    x: [5],
    min: [0],
    q1: [1],
    median: [5],
    q3: [9],
    max: [10],
    color,
    fill: gradient(1, 1),
    width: 6,
  }),
  candlestick: candlestick({ x: [5], open: [1], close: [9], low: [0], high: [10], color, width: 6 }),
});

const groundOf = (mark: Mark, theme = light) => {
  const el = document.body.appendChild(document.createElement('div'));
  const chart = plot(el, {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 10], label: '' },
    marks: [mark],
    theme,
  });
  const c = captures.get(chart)!(true) as Internals;
  const got = groundAt(c, c.xPx(4), c.yPx(3));
  chart.destroy();
  return got;
};

/** A stand-in that keeps the colours of its own class and answers everything else. */
const standIn = (Context: typeof MockContext) => {
  const rest = contextMock();
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole 2D context, as vitest-canvas-mock does
  const mock: any = new Proxy(new Context(), {
    get: (target, k, me) => (k in target ? Reflect.get(target, k, me) : rest[k]),
  });
  vi.stubGlobal('CanvasRenderingContext2D', Context);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
};

test.each([
  ['no canvas', () => {}],
  [
    'no context from getContext',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    },
  ],
  [
    'a canvas mock that answers everything',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
  ['a canvas mock that reads back no colour', () => standIn(MockContext)],
] as const)('with %s nothing has a ground, and nothing throws', (_, given) => {
  given();
  const seen = errors();
  for (const [kind, mark] of Object.entries(marks(BLUE))) expect(groundOf(mark), kind).toBeUndefined();
  if (_.startsWith('no '))
    expect(groundOf(heatmap({ values: [1, 2, 3, 4], columns: 2, x: [0, 10], y: [0, 10] }))).toBeUndefined();
  expect(seen).toEqual([]);
});

test('with a canvas mock that keeps the colours it is given, those written as #rrggbb and rgb() are read', () => {
  standIn(KeptContext);
  for (const [kind, mark] of Object.entries(marks(BLUE)))
    if (kind !== 'blend') expect(groundOf(mark), kind).toBe(BLUE);
  const { zone: faint } = marks('rgba(255, 0, 0, 0.5)');
  expect(groundOf(faint!)).toBe('#ff8080');
  expect(groundOf(faint!, { ...light, surface: '#000000' })).toBe('#800000');
  for (const color of ['none', 'red', '', 'rgb(1 2 3)'])
    expect(groundOf(marks(color)['zone']!), color).toBeUndefined();
});
