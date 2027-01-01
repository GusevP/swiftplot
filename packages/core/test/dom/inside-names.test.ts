import { afterEach, expect, test, vi } from 'vitest';

import { areaChart } from '../../src/charts/index.js';
import '../../src/endText.js';
import '../../src/notes.js';
import { contextMock, errors, KeptContext, MockContext } from './errors.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const standIn = (Context?: typeof MockContext) => {
  const rest = contextMock();
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole 2D context, as vitest-canvas-mock does
  const mock: any = Context
    ? new Proxy(new Context(), {
        get: (target, k, me) => (k in target ? Reflect.get(target, k, me) : rest[k]),
      })
    : rest;
  vi.stubGlobal('CanvasRenderingContext2D', Context ?? MockContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
};

test.each([
  ['no canvas', () => {}],
  ['a canvas mock that answers everything', () => standIn()],
  ['a canvas mock that reads back no colour', () => standIn(MockContext)],
  ['a canvas mock that keeps the colours it is given', () => standIn(KeptContext)],
] as const)(
  'with %s, names stand in their layers, and go with a hidden one and with the chart',
  (_, given) => {
    given();
    const seen = errors();
    const el = document.body.appendChild(document.createElement('div'));
    const data = [0, 1, 2].map(x => ({ x, Wind: 9, Coal: 9 }));
    const props = { data, x: 'x', y: ['Wind', 'Coal'], stack: true, width: 400, height: 300, animate: false };
    const text = { show: 'name', at: 'inside' } as const;
    const chart = areaChart(el, { ...props, text } as never);
    const names = () =>
      [...el.querySelectorAll<HTMLElement>('[aria-hidden=true] > div')]
        .filter(e => e.style.textAlign === 'center')
        .map(e => e.textContent);
    expect(names()).toEqual(['Wind', 'Coal']);
    chart.update({ theme: 'dark', focused: 'Coal' } as never);
    expect(names()).toEqual(['Wind', 'Coal']);
    chart.update({ hidden: ['Wind'] } as never);
    expect(names()).toEqual(['Coal']);
    chart.update({ text: undefined } as never);
    expect(names()).toEqual([]);
    chart.update({ text, hidden: [] } as never);
    expect(names()).toEqual(['Wind', 'Coal']);
    chart.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);
