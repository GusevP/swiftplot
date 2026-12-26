// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hover, line, plot, type TooltipOptions } from 'swiftplot';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.hoisted(() => {
  class Path {
    moveTo() {}
    lineTo() {}
  }
  Object.assign(globalThis, { Path2D: Path });
});

let alphas: number[];
beforeEach(() => {
  alphas = [];
  const state: Record<string | symbol, unknown> = {
    measureText: (s: string) => ({
      width: s.length * 6,
      actualBoundingBoxAscent: 9,
      actualBoundingBoxDescent: 3,
    }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
  const handler: ProxyHandler<object> = {
    get: (_, k) => (k in state ? state[k] : () => {}),
    set(_, k, v) {
      state[k] = v;
      if (k === 'globalAlpha') alphas.push(v as number);
      return true;
    },
  };
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => new Proxy({}, handler) as never,
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

test('hover() dims the other lines of a plot() given the dim its row in the guide names, and not without it', () => {
  const guide = readFileSync(join(import.meta.dirname, '../src/content/guides/small-charts.mdx'), 'utf8');
  const row = guide.split('\n').find(l => l.startsWith('| `hover()` for `tooltip()`'))!;
  expect(row).toContain('with `dim: 0.3`');

  const tip: TooltipOptions = { mode: 'x', title: String, value: String };
  const dims = (dim?: number) => {
    const el = document.body.appendChild(document.createElement('div'));
    const of = (label: string, y: number) => line({ x: [0, 1, 2], y: [y, y, y], color: '#0891b2', label });
    const chart = plot(el, {
      x: { domain: [0, 2], label: '' },
      y: { domain: [0, 10], label: '' },
      dim,
      marks: [of('A', 5), of('B', 9)],
      use: [hover(tip)],
    });
    alphas = [];
    el.firstElementChild!.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 150, clientY: 95, bubbles: true }),
    );
    const boxed = el.textContent!.includes('A');
    chart.destroy();
    return { boxed, dimmed: alphas.includes(0.3) };
  };
  expect(dims(0.3)).toEqual({ boxed: true, dimmed: true });
  expect(dims()).toEqual({ boxed: true, dimmed: false });
});
