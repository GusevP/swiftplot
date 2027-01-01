import { createElement as h, type FunctionComponent } from 'react';
import { line } from 'swiftplot';
import { expect, onTestFinished, test, vi, type Mock } from 'vitest';

import { BarePlot } from '../src/bare.js';
import { AreaChart, LineChart, Plot } from '../src/index.js';
import { act, hover, render, shows, tipBoxOf } from './helpers.js';

// '../../core/src/navigator.js', '../../core/src/notes.js' and '../../core/src/endText.js' are never imported; '../../core/src/syncing.js' and '../../core/src/geometry.js' only
// inside their tests, once the charts are refused without them.

const refusal = (name: string, prop: string) => `${name}: ${prop} needs import 'swiftplot/${prop}'`;
const messagesOf = (onError: Mock) => onError.mock.calls.map(([e]) => (e as Error).message);
const marks = [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })];
const box = { width: 300, height: 200, animate: false };

test.each([
  ['navigator', 'lineChart', LineChart, { data: [1, 3, 2] }, true, false],
  ['navigator', 'mount', Plot, { marks }, true, false],
  ['notes', 'lineChart', LineChart, { data: [1, 3, 2] }, [{ x: 1, y: 2, text: 'a' }], null],
  ['notes', 'mount', Plot, { marks }, [{ x: 1, y: 0.5, text: 'a' }], null],
  ['text', 'lineChart', LineChart, { data: [1, 3, 2] }, true, false],
  ['text', 'areaChart', AreaChart, { data: [1, 3, 2] }, true, false],
] as const)(
  '%s without its import goes to onError from %s, which draws once the prop is gone and keeps that chart when it is back',
  (prop, name, C, own, given, none) => {
    const onError = vi.fn();
    const node = (more: object) =>
      h(C as unknown as FunctionComponent<{ onError?: unknown }>, { ...box, ...own, onError, ...more });
    const r = render(node({ [prop]: given }));
    onTestFinished(r.unmount);
    expect(messagesOf(onError)).toEqual([expect.stringContaining(refusal(name, prop))]);
    expect(r.el.childElementCount).toBe(0);
    r.rerender(node({ [prop]: none }));
    const canvas = r.el.querySelector('canvas');
    expect(canvas).not.toBeNull();
    r.rerender(node({ [prop]: given }));
    expect(onError).toHaveBeenCalledTimes(2);
    expect(r.el.querySelector('canvas')).toBe(canvas);
  },
);

test('a prop without its import and with no onError throws from the render', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  expect(() => render(h(LineChart<number[]>, { ...box, data: [1, 3, 2], navigator: true }))).toThrow(
    refusal('lineChart', 'navigator'),
  );
});

test('sync on a Plot and a BarePlot goes to onError without swiftplot/sync, and links the two once it is imported and the prop changes', async () => {
  const onError = vi.fn();
  const props = {
    width: 200,
    height: 100,
    marks,
    x: { label: '', domain: [0, 10] as [number, number] },
    y: { label: '', domain: [0, 1] as [number, number] },
    tooltip: { mode: 'x', title: String, value: String } as const,
    onError,
  };
  const node = (P: typeof Plot | typeof BarePlot, own: object) => h(P as typeof Plot, { ...props, ...own });
  const [a, b] = ([Plot, BarePlot] as const).map(P => {
    const r = render(node(P, { sync: 'early' }));
    onTestFinished(r.unmount);
    return { r, again: (own: object) => r.rerender(node(P, own)) };
  });
  expect(messagesOf(onError)).toEqual(
    ['mount', 'mountBare'].map(name => expect.stringContaining(refusal(name, 'sync'))),
  );
  a!.again({ sync: { key: 1 } });
  expect(messagesOf(onError).at(-1)).toBe('mount: sync takes a string, a link from sync() or { key, view }');

  await import('../../core/src/syncing.js');
  for (const { again } of [a!, b!]) again({ sync: 'late' });
  act(() => void hover(a!.r.el, 100, 50));
  expect(shows(tipBoxOf(b!.r.el))).toBe(true);
  expect(onError).toHaveBeenCalledTimes(3);
});

test('an onGeometry refused beside another wrong prop keeps no other callback from the chart, and is given once it is imported', async () => {
  const onError = vi.fn();
  const onGeometry = vi.fn();
  const onLayout = vi.fn();
  const data = [1, 3, 2];
  const node = (own: object) => h(LineChart<number[]>, { ...box, data, onError, ...own });
  const r = render(node({}));
  onTestFinished(r.unmount);
  const wrong = { lineWidth: -1, onGeometry, onLayout };
  r.rerender(node(wrong));
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(messagesOf(onError)).toEqual([expect.stringContaining('lineWidth takes')]);
  r.rerender(node({ onGeometry, onLayout }));
  expect(messagesOf(onError).slice(1)).toEqual([
    expect.stringContaining('lineChart: onGeometry needs import'),
  ]);

  await import('../../core/src/geometry.js');
  r.rerender(node(wrong));
  expect(onGeometry).toHaveBeenCalledTimes(1);
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledTimes(3);
});
