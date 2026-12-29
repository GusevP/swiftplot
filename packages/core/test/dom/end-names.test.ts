import { afterEach, expect, test, vi } from 'vitest';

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
