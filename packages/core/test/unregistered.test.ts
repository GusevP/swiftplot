import { afterEach, expect, test, vi } from 'vitest';

import { barChart, lineChart, mount, pieChart } from '../src/charts/index.js';
import { line, loupe, time } from '../src/index.js';
import { host, hover, shows, tipBoxOf } from './helpers.js';
import { groupOf, keys } from './keyboard.js';

// This file never imports '../src/loupe.js', so the easy charts find no loupe registered.

afterEach(() => {
  vi.restoreAllMocks();
});

const loupeBox = (el: ParentNode) =>
  [...el.querySelectorAll('div')].find(
    d => d.style.zIndex === '99' && d.firstElementChild?.tagName === 'CANVAS',
  );
const CORNER = { size: [60, 40], place: 'top-left' } as const;
const ROOMY = { width: 400, height: 300, animate: false };
const data = [
  { x: 'a', v: 2 },
  { x: 'b', v: 8 },
];
const told = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([m]) => String(m).includes("loupe needs import 'swiftplot/loupe'")).length;

test('loupe: true without swiftplot/loupe tells it once a chart and shows the tooltip with no loupe', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const el = host();
  const c = lineChart(el, { data, x: 'x', y: 'v', ...ROOMY, loupe: true });
  expect(error).toHaveBeenCalledTimes(1);
  expect(error.mock.calls[0]![0]).toBe(
    "lineChart: loupe needs import 'swiftplot/loupe' in the app (two copies of swiftplot also cause this); drawn without it",
  );
  c.update({ loupe: CORNER });
  c.update({ loupe: false });
  c.update({ loupe: true });
  expect(error).toHaveBeenCalledTimes(1);
  groupOf(el).focus();
  await keys('{End}');
  expect(shows(tipBoxOf(el))).toBe(true);
  expect(loupeBox(el)).toBeUndefined();
  lineChart(host(), { data, x: 'x', y: 'v', ...ROOMY, loupe: true });
  expect(error).toHaveBeenCalledTimes(2);
  lineChart(host(), { data, x: 'x', y: 'v', ...ROOMY, loupe: false });
  expect(error).toHaveBeenCalledTimes(2);
});

test("without swiftplot/loupe the prop's own checks still throw", () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const props = { data, x: 'x', y: 'v', ...ROOMY };
  expect(() => lineChart(host(), { ...props, loupe: 'x' } as never)).toThrow(
    'lineChart: loupe takes true, false or an object',
  );
  expect(() => lineChart(host(), { ...props, loupe: { mode: 'x' } } as never)).toThrow(
    "lineChart: loupe: mode does not apply, as the tooltip's text gives it",
  );
  expect(() => mount(host(), { ...props, marks: [], loupe: 1 } as never)).toThrow(
    'mount: loupe takes true, false or an object',
  );
  expect(() => lineChart(host(), { ...props, loupe: null } as never)).toThrow(
    'lineChart: loupe takes true, false or an object',
  );
  const c = lineChart(host(), { ...props, loupe: true } as never);
  expect(() => c.update({ loupe: null } as never)).toThrow('lineChart: loupe takes true, false or an object');
});

test('without swiftplot/loupe a loupe the chart refuses throws its own error and tells nothing', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => pieChart(host(), { data, label: 'x', value: 'v', ...ROOMY, loupe: true } as never)).toThrow(
    'pieChart: loupe does not apply, as there are no axes',
  );
  expect(() =>
    barChart(host(), { data, x: 'x', y: 'v', ...ROOMY, horizontal: true, loupe: true } as never),
  ).toThrow('barChart: loupe does not apply to horizontal bars');
  expect(() => mount(host(), { ...explicit(), frame: 'polar', loupe: true } as never)).toThrow(
    "mount: loupe: needs frame 'axes'",
  );
  expect(told(error)).toBe(0);
});

const explicit = () => ({
  ...ROOMY,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: time({ label: '' }),
  y: { domain: [0, 1] as [number, number], label: '' },
  marks: [line({ key: 'a', label: 'a', x: [0, 1, 2], y: [0.5, 0.5, 0.5], color: 'red', width: 4 })],
});

test('mount() tells a loupe without swiftplot/loupe, unless the app brings loupe() in use, which shows', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const brought = host();
  mount(brought, { ...explicit(), loupe: true, use: [loupe(CORNER)] });
  expect(told(error)).toBe(0);
  hover(brought, 200, 150);
  expect(shows(loupeBox(brought))).toBe(true);
  const asked = host();
  mount(asked, { ...explicit(), loupe: CORNER });
  expect(told(error)).toBe(1);
  hover(asked, 200, 150);
  expect(shows(tipBoxOf(asked))).toBe(true);
  expect(loupeBox(asked)).toBeUndefined();
});
