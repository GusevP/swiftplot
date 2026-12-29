import { afterEach, expect, test, vi } from 'vitest';

import { areaChart, lineChart } from '../../src/charts/index.js';
import '../../src/endText.js';
import { dark, line, plot } from '../../src/index.js';
import { endNames, type EndNames } from '../../src/features/endNames.js';
import { contextMock, errors } from './errors.js';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

test.each([
  ['no canvas', false],
  ['a 2D context from a canvas mock', true],
] as const)('with %s, names are written, clicked, updated and destroyed with their chart', (_, mocked) => {
  if (mocked) vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
  const seen = errors();
  const el = document.body.appendChild(document.createElement('div'));
  const x = [0, 5, 10];
  const now: EndNames = { series: new Map(), name: true, value: true };
  const { mark, feature } = endNames(() => now);
  const marksOf = (ys: Record<string, number[]>) => {
    now.series = new Map(Object.entries(ys).map(([id, y]) => [id, { ys: y, totals: y, format: String }]));
    const marks = Object.entries(ys).map(([label, y]) => line({ x, y, label, color: 'red' }));
    return [...marks, mark];
  };
  const chart = plot(el, {
    width: 300,
    height: 200,
    marks: marksOf({ a: [1, 2, 3], b: [3, 2, NaN] }),
    use: [feature],
  });
  const names = () => [...el.querySelectorAll<HTMLElement>('[role=button]')];
  expect(names().map(e => e.textContent)).toEqual(['a 3', 'b 2']);
  const [a] = names();
  const top = a!.style.top;
  expect(parseFloat(top)).toBeGreaterThanOrEqual(0);
  a!.focus();
  a!.click();
  expect([a!.getAttribute('aria-pressed'), a!.style.top]).toEqual(['false', top]);
  a!.click();
  expect([a!.getAttribute('aria-pressed'), a!.style.top]).toEqual(['true', top]);
  chart.update({ theme: dark, marks: marksOf({ a: [1, 2, 9], b: [3, 2, 1] }) });
  expect(names().map(e => e.textContent)).toEqual(['a 9', 'b 1']);
  expect(document.activeElement).toBe(names()[0]);
  chart.destroy();
  expect(el.childElementCount).toBe(0);
  expect(seen).toEqual([]);
});

test.each([
  ['no canvas', false],
  ['a 2D context from a canvas mock', true],
] as const)(
  'with %s, text on a line and an area chart is written, updated, refused and taken away',
  (_, mocked) => {
    if (mocked) vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    const seen = errors();
    const data = [1950, 1986, 2022].map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
    const props = { data, x: 'x', y: ['a', 'b'], width: 600, height: 300, animate: false } as const;
    for (const draw of [lineChart, areaChart] as (typeof lineChart)[]) {
      const el = document.body.appendChild(document.createElement('div'));
      const chart = draw(el, { ...props, text: true });
      const names = () => [...el.querySelectorAll('[role=button]')].map(e => e.textContent);
      expect(names()).toEqual(['a 3', 'b 7']);
      chart.update({ text: { format: v => `a longer text ${v}` } });
      expect(names()).toEqual(['a a longer text 3', 'b a longer text 7']);
      expect(() => chart.update({ text: 'Germany' as 'name' })).toThrow('text takes');
      expect(names()).toEqual(['a a longer text 3', 'b a longer text 7']);
      chart.update({ text: undefined });
      expect(names()).toEqual(['a', 'b']);
      chart.destroy();
      expect(el.childElementCount).toBe(0);
    }
    expect(seen).toEqual([]);
  },
);
