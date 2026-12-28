import { beforeEach, expect, onTestFinished, test, vi } from 'vitest';

import { bar, brush, follow, line, navigator, onClick, onHover, plot, tooltip, zoom } from '../src/index.js';
import type { BrushOptions } from '../src/features/brush.js';
import type { Feature, Internals, Options } from '../src/index.js';
import { at, clickUnder, host, press, shows, tipBoxOf } from './helpers.js';

const RED = '#ff0000';
const HOLD = 500;
const FIRST: PointerEventInit = { pointerType: 'touch', pointerId: 1, isPrimary: true };
const SECOND: PointerEventInit = { pointerType: 'touch', pointerId: 2 };
const upTo = (n: number) => {
  const x = Array.from({ length: n + 1 }, (_, i) => i);
  return line({ key: 'l', x, y: x.map(() => 0.5), color: RED, label: 'named' });
};
const tip = () => tooltip({ mode: 'x', title: String, value: String });

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  onTestFinished(() => void vi.useRealTimers());
});

/** A plot of 100 by 100 px whose x is 0 to 10, so a tenth of a value is a pixel, 10 px in from the corner. */
const made = (
  options: Partial<Options> = {},
  own: BrushOptions = {},
  use: (brush: Feature) => Feature[] = b => [b],
) => {
  const onSelect = vi.fn();
  const el = host();
  let c!: Internals;
  const chart = plot(el, {
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [upTo(10)],
    ...options,
    use: [...use(brush({ onSelect, ...own })), x => ((c = x), { destroy() {} })],
  });
  const root = el.firstElementChild as HTMLElement;
  const shade = () => [...root.children].some(e => (e as HTMLElement).style.opacity === '0.2' && shows(e));
  const send = (type: string) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    root.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const x = () => (onSelect.mock.calls.at(-1)![0] as { x: number[] }).x.map(v => +v.toFixed(6));
  return { el, c, chart, root, onSelect, shade, send, x };
};
type Made = ReturnType<typeof made>;
const hold = ({ el }: Made, px = 30, py = 50) => {
  press(el, 'pointerdown', px, py, FIRST);
  vi.advanceTimersByTime(HOLD);
};
const select = (m: Made, from = 30, to = 70) => {
  hold(m, from);
  press(m.el, 'pointermove', to, 50, FIRST);
  press(m.el, 'pointerup', to, 50, FIRST);
  vi.advanceTimersByTime(1);
};

test('a finger held still for half a second and dragged selects from where it then is, and only from there keeps the page from scrolling', () => {
  const m = made({}, {}, b => [tip(), b]);
  const { el, send, shade, onSelect, x } = m;
  press(el, 'pointerdown', 30, 50, FIRST);
  press(el, 'pointermove', 36, 50, FIRST);
  vi.advanceTimersByTime(HOLD - 1);
  expect(send('touchmove')).toBe(false);
  vi.advanceTimersByTime(1);
  expect(send('touchmove')).toBe(true);
  press(el, 'pointermove', 39, 50, FIRST);
  expect(shade()).toBe(false);
  expect(shows(tipBoxOf(el))).toBe(true);
  press(el, 'pointermove', 80, 90, FIRST);
  expect(shade()).toBe(true);
  expect(shows(tipBoxOf(el))).toBe(false);
  expect(onSelect).not.toHaveBeenCalled();
  press(el, 'pointerup', 80, 90, FIRST);
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(x()).toEqual([2.6, 7]);
  expect(shade()).toBe(true);
  expect(send('touchmove')).toBe(false);
});

test('a swipe, a tap and a scroll the browser takes select nothing and keep the selection shown before them', () => {
  const m = made();
  const { el, send, shade, onSelect } = m;
  select(m);
  onSelect.mockClear();
  press(el, 'pointerdown', 50, 50, FIRST);
  press(el, 'pointermove', 50, 61, FIRST);
  vi.advanceTimersByTime(HOLD);
  press(el, 'pointermove', 90, 61, FIRST);
  expect(send('touchmove')).toBe(false);
  press(el, 'pointerup', 90, 61, FIRST);
  press(el, 'pointerdown', 50, 50, FIRST);
  press(el, 'pointerup', 50, 50, FIRST);
  press(el, 'pointerdown', 50, 50, FIRST);
  press(el, 'pointercancel', 50, 50, FIRST);
  vi.advanceTimersByTime(HOLD);
  press(el, 'pointermove', 90, 50, FIRST);
  expect(onSelect).not.toHaveBeenCalled();
  expect(shade()).toBe(true);
  select(m, 40, 60);
  expect(onSelect.mock.calls.map(([v]) => v && v.x)).toEqual([null, [3, 5]]);
});

test('a hold lifted without a drag clears the selection, and a cancel or Escape ends a drag without one', () => {
  const m = made();
  const { el, shade, onSelect } = m;
  select(m);
  hold(m);
  press(el, 'pointerup', 30, 50, FIRST);
  expect(onSelect).toHaveBeenCalledTimes(2);
  expect(onSelect).toHaveBeenLastCalledWith(null);
  expect(shade()).toBe(false);
  onSelect.mockClear();
  for (const stop of [
    () => press(el, 'pointercancel', 70, 50, FIRST),
    () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
  ]) {
    hold(m);
    press(el, 'pointermove', 70, 50, FIRST);
    expect(shade()).toBe(true);
    stop();
    press(el, 'pointermove', 80, 50, FIRST);
    expect(shade()).toBe(false);
    press(el, 'pointerup', 80, 50, FIRST);
  }
  expect(onSelect).not.toHaveBeenCalled();
  select(m);
  press(el, 'pointerdown', 30, 50, FIRST);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  vi.advanceTimersByTime(HOLD);
  press(el, 'pointermove', 80, 50, FIRST);
  press(el, 'pointerup', 80, 50, FIRST);
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(shade()).toBe(true);
});

test('new data ends a drag under way, but neither the hold nor what the app does as the old selection clears', () => {
  const m = made();
  const { el, chart, shade, onSelect, x } = m;
  press(el, 'pointerdown', 30, 50, FIRST);
  chart.update({ marks: [upTo(9)] });
  vi.advanceTimersByTime(HOLD);
  chart.update({ marks: [upTo(8)] });
  press(el, 'pointermove', 70, 50, FIRST);
  expect(shade()).toBe(true);
  chart.update({ marks: [upTo(7)] });
  expect(shade()).toBe(false);
  press(el, 'pointermove', 80, 50, FIRST);
  press(el, 'pointerup', 80, 50, FIRST);
  expect(onSelect).not.toHaveBeenCalled();
  onSelect.mockImplementation(v => v || chart.update({ marks: [upTo(6)] }));
  select(m);
  select(m, 40, 60);
  expect(onSelect).toHaveBeenCalledTimes(3);
  expect(x()).toEqual([3, 5]);
});

test('a context menu is kept away while a finger may select, and from nothing else', () => {
  const m = made();
  const { el, send } = m;
  press(el, 'pointerdown', 30, 50, FIRST);
  expect(send('contextmenu')).toBe(true);
  vi.advanceTimersByTime(HOLD);
  expect(send('contextmenu')).toBe(true);
  press(el, 'pointerup', 30, 50, FIRST);
  expect(send('contextmenu')).toBe(false);
  press(el, 'pointerdown', 30, 50, FIRST);
  press(el, 'pointermove', 50, 50, FIRST);
  expect(send('contextmenu')).toBe(false);
  press(el, 'pointerup', 50, 50, FIRST);
  press(el, 'pointerdown', 30, 50);
  expect(send('contextmenu')).toBe(false);
  press(el, 'pointerup', 30, 50);
});

test('follow() holds the window through a context menu just before and after the hold, and catches up on the lift', () => {
  for (const early of [true, false]) {
    const m = made({ x: { domain: 'data', label: '' }, view: { x: [5, 10] } }, {}, b => [b, follow()]);
    const { el, c, chart, send } = m;
    press(el, 'pointerdown', 30, 50, FIRST);
    if (early) send('contextmenu');
    vi.advanceTimersByTime(HOLD);
    if (!early) send('contextmenu');
    chart.update({ marks: [upTo(12)] });
    vi.advanceTimersByTime(50);
    expect(c.view().x).toEqual([5, 10]);
    press(el, 'pointerup', 30, 50, FIRST);
    vi.advanceTimersByTime(50);
    expect(c.view().x).toEqual([7, 12]);
  }
});

test('follow() lets a finger that moved too early to select go at a context menu, as without a brush', () => {
  const m = made({ x: { domain: 'data', label: '' }, view: { x: [5, 10] } }, {}, b => [b, follow()]);
  press(m.el, 'pointerdown', 30, 50, FIRST);
  press(m.el, 'pointermove', 30, 65, FIRST);
  m.send('contextmenu');
  m.chart.update({ marks: [upTo(12)] });
  vi.advanceTimersByTime(50);
  expect(m.c.view().x).toEqual([7, 12]);
});

test('a second finger ends the brush for the pinch, before and after the selection shows, and the tooltip waits for its end', () => {
  for (const order of [(b: Feature) => [tip(), b, zoom()], (b: Feature) => [zoom(), b, tip()]])
    for (const drawn of [undefined, false, true]) {
      const m = made({}, {}, order);
      const { el, c, shade, onSelect } = m;
      if (drawn === undefined) press(el, 'pointerdown', 40, 50, FIRST);
      else hold(m, 40);
      if (drawn) press(el, 'pointermove', 50, 50, FIRST);
      const start = drawn ? 50 : 40;
      expect(shade()).toBe(!!drawn);
      press(el, 'pointerdown', 80, 50, SECOND);
      expect(shade()).toBe(false);
      vi.advanceTimersByTime(HOLD);
      press(el, 'pointermove', start - 20, 50, FIRST);
      press(el, 'pointermove', 100, 50, SECOND);
      vi.advanceTimersByTime(50);
      expect(c.windowed('x')).toBe(true);
      expect(c.drag.active).toBe(true);
      expect(shows(tipBoxOf(el))).toBe(false);
      expect(shade()).toBe(false);
      press(el, 'pointerup', start - 20, 50, FIRST);
      press(el, 'pointerup', 100, 50, SECOND);
      vi.advanceTimersByTime(HOLD);
      expect(c.drag.active).toBe(false);
      expect(onSelect).not.toHaveBeenCalled();
    }
});

test('a second finger with no pinch to take over ends the brush too, and the next hover and click are heard', () => {
  for (const [use, y] of [
    [[] as Feature[], 50],
    [[zoom()], 115],
  ] as const) {
    const [hovered, clicked] = [vi.fn(), vi.fn()];
    const m = made({}, {}, b => [b, ...use, onHover(hovered), onClick(clicked)]);
    const { el, c, shade, onSelect } = m;
    hold(m);
    press(el, 'pointermove', 60, 50, FIRST);
    press(el, 'pointerdown', 80, y, SECOND);
    expect(shade()).toBe(false);
    vi.advanceTimersByTime(HOLD);
    press(el, 'pointermove', 50, y, SECOND);
    expect(shade()).toBe(false);
    press(el, 'pointerup', 50, y, SECOND);
    press(el, 'pointerup', 60, 50, FIRST);
    vi.advanceTimersByTime(1);
    expect(c.drag.active).toBe(false);
    hovered.mockClear();
    press(el, 'pointermove', 60, 60);
    expect(hovered).toHaveBeenCalled();
    clickUnder(el, 60, 60);
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  }
});

test('a finger selects beside zoom({ drag: "pan" }), along y, with zoom, and not from outside the plot or the strip', () => {
  const panned = made({}, {}, b => [b, zoom({ drag: 'pan' })]);
  select(panned);
  expect(panned.x()).toEqual([2, 6]);

  const lying = made(
    {
      x: { domain: [0, 1], label: '' },
      y: { domain: [0, 10], label: '' },
      valueAxis: 'x',
      marks: [bar({ x: [0.5, 0.8], y: [2, 7], color: RED, horizontal: true } as never)],
    },
    { axes: 'y' },
  );
  hold(lying, 50, 30);
  press(lying.el, 'pointermove', 50, 70, FIRST);
  press(lying.el, 'pointerup', 50, 70, FIRST);
  expect(lying.onSelect.mock.calls[0]![0].y.map((v: number) => +v.toFixed(6))).toEqual([4, 8]);

  const zoomed = made({}, { zoom: true });
  select(zoomed);
  expect(zoomed.c.view().x.map(v => +v.toFixed(6))).toEqual([2, 6]);
  expect(zoomed.shade()).toBe(false);

  const outside = made({ height: 300 }, {}, b => [b, navigator()]);
  for (const y of [5, 280]) {
    hold(outside, 30, y);
    press(outside.el, 'pointermove', 70, y, FIRST);
    press(outside.el, 'pointerup', 70, y, FIRST);
  }
  expect(outside.onSelect).not.toHaveBeenCalled();
});

test('a finger on the plot selects no text, a mouse still can, and destroy() ends a hold', () => {
  const m = made();
  const { el, root, chart, send } = m;
  const quiet = () => root.style.getPropertyValue('-webkit-user-select') || root.style.userSelect;
  press(el, 'pointerdown', 30, 50, FIRST);
  expect(quiet()).toBe('none');
  press(el, 'pointerup', 30, 50, FIRST);
  expect(quiet()).toBe('');
  press(el, 'pointerdown', 30, 50, FIRST);
  press(el, 'pointermove', 30, 70, FIRST);
  expect(quiet()).toBe('');
  press(el, 'pointerup', 30, 70, FIRST);
  press(el, 'pointerdown', 30, 50);
  expect(quiet()).toBe('');
  press(el, 'pointerup', 30, 50);
  const spot = at(el, 60, 50);
  hold(m);
  chart.destroy();
  document.dispatchEvent(new PointerEvent('pointermove', { ...spot, ...FIRST }));
  document.dispatchEvent(new PointerEvent('pointerup', { ...spot, ...FIRST }));
  expect(send('touchmove')).toBe(false);
  expect(m.onSelect).not.toHaveBeenCalled();
});

test('a range starts on the plot, wherever the finger or an update moved while it waited', () => {
  const m = made();
  const { el, chart, onSelect, x } = m;
  const from = (px: number, to: number) => {
    press(el, 'pointerdown', 12, 50, FIRST);
    press(el, 'pointermove', px, 50, FIRST);
    vi.advanceTimersByTime(HOLD);
    press(el, 'pointermove', to, 50, FIRST);
    press(el, 'pointerup', to, 50, FIRST);
  };
  from(3, 3);
  expect(onSelect).not.toHaveBeenCalled();
  from(6, 60);
  expect(x()).toEqual([0, 5]);
  onSelect.mockClear();
  press(el, 'pointerdown', 100, 50, FIRST);
  chart.update({ width: 80 });
  vi.advanceTimersByTime(HOLD);
  press(el, 'pointermove', 40, 50, FIRST);
  press(el, 'pointerup', 40, 50, FIRST);
  expect(x()).toEqual([5, 10]);
});

test('a hold on a chart that loses its axes or its room selects nothing', () => {
  for (const change of [{ frame: 'blank' }, { height: 0 }] as Partial<Options>[]) {
    const m = made();
    hold(m);
    m.chart.update(change);
    press(m.el, 'pointermove', 70, 50, FIRST);
    press(m.el, 'pointerup', 70, 50, FIRST);
    vi.advanceTimersByTime(1);
    expect(m.onSelect).not.toHaveBeenCalled();
    expect(m.c.drag.active).toBe(false);
  }
});

test('what the app does as the old range clears holds for the new one: a moved plot, no axes, no chart', () => {
  for (const change of [
    (chart: Made['chart']) => chart.update({ margin: { top: 10, right: 10, bottom: 10, left: 80 } }),
    (chart: Made['chart']) => chart.update({ frame: 'blank' }),
    (chart: Made['chart']) => chart.destroy(),
  ]) {
    const m = made();
    const { el, chart, onSelect } = m;
    select(m);
    onSelect.mockClear();
    onSelect.mockImplementation(v => v || change(chart));
    const spot = (px: number) => ({ ...at(el, px, 50), ...FIRST });
    const [near, far] = [spot(35), spot(70)];
    hold(m);
    for (const [type, e] of [
      ['pointermove', near],
      ['pointermove', far],
      ['pointerup', far],
    ] as const)
      document.dispatchEvent(new PointerEvent(type, e));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(null);
  }
});

test('an app that throws as a lift clears the range shown leaves no finger held', () => {
  const m = made();
  select(m);
  hold(m);
  expect(m.send('contextmenu')).toBe(true);
  m.onSelect.mockImplementationOnce(() => {
    throw new Error('app');
  });
  const caught = vi.fn((e: ErrorEvent) => e.preventDefault());
  window.addEventListener('error', caught);
  try {
    press(m.el, 'pointerup', 36, 50, FIRST);
  } finally {
    window.removeEventListener('error', caught);
  }
  expect(caught).toHaveBeenCalledTimes(1);
  expect(m.onSelect).toHaveBeenLastCalledWith(null);
  expect(m.send('contextmenu')).toBe(false);
  expect(m.send('touchmove')).toBe(false);
  select(m, 40, 80);
  expect(m.x()).toEqual([3, 7]);
});

test('a lost focus ends a touch at once, and Escape keeps the page still until its lift', () => {
  const m = made();
  const { el, c, send, shade, onSelect } = m;
  hold(m);
  press(el, 'pointermove', 70, 50, FIRST);
  window.dispatchEvent(new Event('blur'));
  vi.advanceTimersByTime(1);
  expect(shade()).toBe(false);
  expect(c.drag.active).toBe(false);
  expect(send('contextmenu')).toBe(false);
  expect(send('touchmove')).toBe(false);
  expect(onSelect).not.toHaveBeenCalled();
  select(m);
  hold(m);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  press(el, 'pointermove', 90, 50, FIRST);
  expect(send('touchmove')).toBe(true);
  press(el, 'pointerup', 90, 50, FIRST);
  expect(send('touchmove')).toBe(false);
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(shade()).toBe(true);
});

test('a second finger after the hold leaves the range shown before it', () => {
  const m = made();
  select(m);
  hold(m);
  press(m.el, 'pointerdown', 80, 50, SECOND);
  press(m.el, 'pointerup', 80, 50, SECOND);
  press(m.el, 'pointerup', 30, 50, FIRST);
  expect(m.onSelect).toHaveBeenCalledTimes(1);
  expect(m.shade()).toBe(true);
});

test('after a lost focus that swallowed the lift, the next finger alone is no pinch for zoom()', () => {
  for (const use of [(b: Feature) => [b, zoom()], (b: Feature) => [zoom(), b], () => [zoom()]]) {
    const m = made({}, {}, use);
    const { el, c } = m;
    hold(m);
    press(el, 'pointermove', 50, 50, FIRST);
    window.dispatchEvent(new Event('blur'));
    const next = { ...FIRST, pointerId: 3 };
    press(el, 'pointerdown', 70, 50, next);
    press(el, 'pointermove', 100, 50, next);
    press(el, 'pointerup', 100, 50, next);
    vi.advanceTimersByTime(50);
    expect(c.windowed('x')).toBe(false);
    expect(c.drag.active).toBe(false);
  }
});

test('a y range starts on the plot too, and a mouse drag outlives a lost focus', () => {
  const m = made({}, { axes: 'y' });
  const { el, onSelect } = m;
  const y = () => onSelect.mock.calls.at(-1)![0].y.map((v: number) => +v.toFixed(6));
  press(el, 'pointerdown', 50, 12, FIRST);
  press(el, 'pointermove', 50, 4, FIRST);
  vi.advanceTimersByTime(HOLD);
  press(el, 'pointermove', 50, 60, FIRST);
  press(el, 'pointerup', 50, 60, FIRST);
  expect(y()).toEqual([0.5, 1]);
  press(el, 'pointerdown', 50, 30);
  press(el, 'pointermove', 50, 40);
  window.dispatchEvent(new Event('blur'));
  press(el, 'pointermove', 50, 70);
  press(el, 'pointerup', 50, 70);
  expect(y()).toEqual([0.4, 0.8]);
});

test('a drag started right after another holds the chart to its own end, and destroy() leaves no timer', () => {
  const synced = vi.fn();
  const spy: Feature = () => ({ update: synced, destroy() {} });
  for (const use of [(b: Feature) => [b, spy], () => [zoom({ drag: 'pan' }), spy]]) {
    const { el, c, chart } = made({}, {}, use);
    const drag = () => {
      press(el, 'pointerdown', 25, 50);
      press(el, 'pointermove', 65, 50);
    };
    drag();
    press(el, 'pointerup', 65, 50);
    drag();
    vi.advanceTimersByTime(1);
    expect(c.drag.active).toBe(true);
    press(el, 'pointerup', 65, 50);
    press(el, 'pointerdown', 25, 50);
    chart.destroy();
    synced.mockClear();
    vi.advanceTimersByTime(50);
    expect(synced).not.toHaveBeenCalled();
    expect(c.drag.active).toBe(false);
  }
});

test('a pan by pen and a pinch each hold the chart to their own end', () => {
  const PEN = { pointerType: 'pen', pointerId: 9 };
  const { el, c } = made({}, {}, () => [zoom({ drag: 'pan' })]);
  press(el, 'pointerdown', 25, 50, PEN);
  press(el, 'pointermove', 65, 50, PEN);
  press(el, 'pointerdown', 70, 50, FIRST);
  press(el, 'pointerup', 70, 50, FIRST);
  vi.advanceTimersByTime(1);
  expect(c.drag.active).toBe(true);
  press(el, 'pointerup', 65, 50, PEN);
  vi.advanceTimersByTime(1);
  expect(c.drag.active).toBe(false);
  press(el, 'pointerdown', 25, 50, PEN);
  press(el, 'pointerdown', 40, 50, FIRST);
  press(el, 'pointerdown', 80, 50, SECOND);
  press(el, 'pointerup', 25, 50, PEN);
  vi.advanceTimersByTime(1);
  expect(c.drag.active).toBe(true);
  press(el, 'pointerup', 40, 50, FIRST);
  press(el, 'pointerup', 80, 50, SECOND);
  vi.advanceTimersByTime(1);
  expect(c.drag.active).toBe(false);
});

test('a pen that rests while two fingers pinch pans only once it has moved far enough itself', () => {
  const PEN = { pointerType: 'pen', pointerId: 9 };
  const { el, c } = made({}, {}, () => [zoom({ drag: 'pan' })]);
  press(el, 'pointerdown', 25, 50, PEN);
  press(el, 'pointerdown', 40, 50, FIRST);
  press(el, 'pointerdown', 80, 50, SECOND);
  press(el, 'pointermove', 100, 50, SECOND);
  vi.advanceTimersByTime(50);
  const pinched = c.view().x;
  expect(pinched).not.toEqual([0, 10]);
  press(el, 'pointermove', 26, 50, PEN);
  vi.advanceTimersByTime(50);
  expect(c.view().x).toEqual(pinched);
});

test('a pan starts from the window shown when it starts, not from the one at its press', () => {
  const { el, c, root } = made({}, {}, () => [zoom()]);
  press(el, 'pointerdown', 60, 50);
  root.dispatchEvent(
    new WheelEvent('wheel', {
      ...at(el, 60, 50),
      deltaY: -300,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  vi.advanceTimersByTime(50);
  const [lo, hi] = c.view().x;
  expect(hi - lo).toBeLessThan(9);
  press(el, 'pointermove', 50, 50);
  vi.advanceTimersByTime(50);
  const [from, to] = c.view().x;
  expect(to - from).toBeCloseTo(hi - lo);
  expect(from).toBeCloseTo(lo + (hi - lo) / 10);
  press(el, 'pointerup', 50, 50);
});
