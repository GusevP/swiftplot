// @vitest-environment jsdom
import { whenSettled, type Theme } from 'swiftplot';
import { barChart, lineChart } from 'swiftplot/charts';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// The marks read Path2D once, as they load: a path that keeps its calls puts each curve and corner in the log.
vi.hoisted(() => {
  class Path {
    ops: unknown[] = [];
    toJSON() {
      return this.ops;
    }
  }
  for (const name of [
    'moveTo',
    'lineTo',
    'bezierCurveTo',
    'quadraticCurveTo',
    'arc',
    'arcTo',
    'rect',
    'roundRect',
    'ellipse',
    'closePath',
  ])
    Object.defineProperty(Path.prototype, name, {
      value(this: Path, ...args: unknown[]) {
        this.ops.push([name, ...args]);
      },
    });
  Object.assign(globalThis, { Path2D: Path });
});

type Design = { theme?: Theme; colors?: string[]; lineWidth?: number; radius?: number; fill?: unknown };
type Row = { month: string; visits: number; signups: number; orders: number };
type Page = {
  designs: Record<string, Design>;
  keys: { line: readonly string[]; bar: readonly string[] };
  months: Row[];
  mount: (el: HTMLElement) => { destroy(): void };
  propsOf: (design: Design, of: readonly string[]) => object;
  randomDesign: (random: () => number) => Design;
};
// Not a static import: on a case-insensitive disk TypeScript resolves chart.js to its sibling Chart.tsx.
const at = '../src/examples/scripted/own-design/chart.js';
const { designs, keys, months, mount, propsOf, randomDesign } = (await import(/* @vite-ignore */ at)) as Page;

const given = new Map<string, Record<string, unknown>>();
vi.mock('swiftplot/charts', async original => {
  const charts = await original<typeof import('swiftplot/charts')>();
  const kept =
    <F extends (el: HTMLElement, props: never) => { update(p: object): void }>(make: F) =>
    (el: HTMLElement, props: Parameters<F>[1]) => {
      const chart = make(el, props);
      const name = el.dataset.chart;
      if (!name) return chart;
      const now: Record<string, unknown> = { ...(props as object) };
      given.set(name, now);
      const update = chart.update.bind(chart);
      chart.update = patch => {
        Object.assign(now, patch);
        update(patch);
      };
      return chart;
    };
  return { ...charts, lineChart: kept(charts.lineChart), barChart: kept(charts.barChart) };
});

const logs = new WeakMap<HTMLCanvasElement, string[]>();
const contexts = new WeakMap<HTMLCanvasElement, unknown>();
function recorder(canvas: HTMLCanvasElement) {
  if (contexts.has(canvas)) return contexts.get(canvas);
  const log: string[] = [];
  const state: Record<string | symbol, unknown> = {};
  const call =
    (name: string) =>
    (...args: unknown[]) =>
      void log.push(name + JSON.stringify(args));
  const context: unknown = new Proxy(
    {},
    {
      get: (_, k) => {
        if (k === 'canvas') return canvas;
        if (k in state) return state[k];
        if (k === 'measureText')
          return (s: string) => ({
            width: s.length * 6,
            actualBoundingBoxAscent: 9,
            actualBoundingBoxDescent: 3,
          });
        if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
        if (k === 'createLinearGradient' || k === 'createRadialGradient')
          return (...args: unknown[]) => ({ addColorStop: call(`gradient${JSON.stringify(args)} stop`) });
        return call(String(k));
      },
      set: (_, k, v) => {
        state[k] = v;
        log.push(`${String(k)}=${String(v)}`);
        return true;
      },
    },
  );
  logs.set(canvas, log);
  contexts.set(canvas, context);
  return context;
}

/** What each canvas of a chart drew in its last paint, without the colours a theme change probes after it, and its DOM. */
function picture(chart: Element) {
  const canvases = [...chart.querySelectorAll('canvas')].map(c => {
    const log = logs.get(c) ?? [];
    const paint = log.slice(log.lastIndexOf(`clearRect[0,0,${c.width},${c.height}]`));
    while (paint.at(-1)?.includes('=')) paint.pop();
    return paint;
  });
  return { canvases, dom: chart.innerHTML.replace(/"swiftplot-[a-z0-9]+"/g, '"swiftplot-id"') };
}

beforeEach(() => {
  given.clear();
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return recorder(this);
  } as never);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  vi.spyOn(Math, 'random').mockImplementation(seeded(1));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** mulberry32: the same draws for a seed, so a failing design can be drawn again. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const page = () => {
  const el = document.body.appendChild(document.createElement('div'));
  const made = mount(el);
  const box = el.firstElementChild as HTMLElement;
  const click = (name: string) =>
    [...el.querySelectorAll('button')].find(b => b.textContent === name)!.click();
  const chart = (name: string) => el.querySelector(`[data-chart="${name}"]`)!;
  return { el, made, box, click, chart };
};
const names = ['one', 'three', 'bars'] as const;

test('200 seeded designs, and the generators at both ends, build all three charts and keep text at 4.5:1 and series at 3:1', () => {
  const generators = [...Array.from({ length: 200 }, (_, i) => seeded(i)), () => 0, () => 1 - Number.EPSILON];
  for (const random of generators) {
    const design = randomDesign(random);
    const { surface, text, muted } = design.theme!;
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(muted, surface)).toBeGreaterThanOrEqual(4.5);
    expect(design.colors).toHaveLength(3);
    for (const c of design.colors!) expect(contrast(c, surface)).toBeGreaterThanOrEqual(3);
    expect(design.lineWidth).toBeGreaterThanOrEqual(1);
    expect(design.lineWidth).toBeLessThanOrEqual(4);
    expect(design.radius).toBeGreaterThanOrEqual(0);
    expect(design.radius).toBeLessThanOrEqual(12);
    const el = document.body.appendChild(document.createElement('div'));
    const line = propsOf(design, keys.line);
    lineChart(el, { data: months, x: 'month', y: 'visits', ...line }).destroy();
    lineChart(el, { data: months, x: 'month', y: ['visits', 'signups', 'orders'], ...line }).destroy();
    barChart(el, { data: months, x: 'month', y: 'orders', ...propsOf(design, keys.bar) }).destroy();
    el.remove();
  }
  expect(randomDesign(() => 0).fill).toBe(false);
  expect([randomDesign(() => 0).lineWidth, randomDesign(() => 1 - Number.EPSILON).lineWidth]).toEqual([1, 4]);
  expect([randomDesign(() => 0).radius, randomDesign(() => 1 - Number.EPSILON).radius]).toEqual([0, 12]);
  expect(randomDesign(() => 1 - Number.EPSILON).fill).toEqual({ from: 0.4, to: 0, toward: 'down' });
}, 60_000);

test('each named design and Random apply to the page without a throw, and the options shown are the ones the charts were given', async () => {
  const { el, click, box } = page();
  for (const name of [...Object.keys(designs), 'Random', 'Random', 'Default']) {
    click(name);
    await whenSettled(el);
    const shown = (k: string) => JSON.parse(el.querySelector(`pre[data-props="${k}"]`)!.textContent!);
    const passed = (chart: string) =>
      Object.fromEntries(
        Object.entries(given.get(chart)!).filter(
          ([k, v]) => v !== undefined && !['data', 'x', 'y'].includes(k),
        ),
      );
    expect(passed('one')).toEqual(shown('line'));
    expect(passed('three')).toEqual(shown('line'));
    expect(passed('bars')).toEqual(shown('bar'));
    const css = el.querySelector('pre[data-props="box"]')!.textContent!;
    const set = [...box.style].filter(p => p === 'font-family' || p.startsWith('--'));
    expect(css).toBe(set.map(p => `${p}: ${box.style.getPropertyValue(p)};`).join('\n'));
    const text = shown('line').theme?.text;
    const ink = document.createElement('div').style;
    ink.color = text ?? '';
    expect(box.style.color, name).toBe(ink.color);
    expect(box.style.background === '', name).toBe(text === undefined);
  }
});

test('Tile and Default move the charts by update() alone, the three-series legend kept', async () => {
  const { el, click, chart } = page();
  await whenSettled(el);
  const canvases = () => names.flatMap(n => [...chart(n).querySelectorAll('canvas')]);
  const pressed = () =>
    [...chart('three').querySelectorAll('[aria-pressed]')].map(i => i.getAttribute('aria-pressed'));
  const first = canvases();
  (chart('three').querySelector('[aria-pressed]') as HTMLElement).click();
  await whenSettled(el);
  expect(pressed()).toEqual(['false', 'true', 'true']);
  for (const name of ['Tile', 'Default', 'Tile']) {
    click(name);
    await whenSettled(el);
    expect(canvases().length, name).toBe(first.length);
    canvases().forEach((c, i) => expect(c === first[i], `${name}: canvas ${i}`).toBe(true));
    expect(pressed(), name).toEqual(['false', 'true', 'true']);
  }
});

test('Tile, Print, 0.18 and a random design, each then Default, draw what a page built fresh draws, with no variable left on the box', async () => {
  const fresh = page();
  await whenSettled(fresh.el);
  for (const name of ['Tile', 'Print', '0.18', 'Random']) {
    const { el, click, chart, box } = page();
    await whenSettled(el);
    click(name);
    await whenSettled(el);
    const moved = names.filter(
      n => JSON.stringify(picture(chart(n))) !== JSON.stringify(picture(fresh.chart(n))),
    );
    expect(moved, name).toEqual(name === 'Tile' ? ['one', 'three'] : names);
    click('Default');
    await whenSettled(el);
    for (const n of names)
      expect(picture(chart(n)), `${name} then Default: ${n}`).toEqual(picture(fresh.chart(n)));
    expect(box.style.cssText).toBe(fresh.box.style.cssText);
  }
});
