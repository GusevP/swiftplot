import { createElement as h } from 'react';
import { line } from 'swiftplot';
import { expect, onTestFinished, test, vi } from 'vitest';

import { BarePlot } from '../src/bare.js';
import { Plot } from '../src/index.js';
import { act, hover, render, shows, tipBoxOf } from './helpers.js';

// '../../core/src/syncing.js' is imported only inside the test, once the charts are drawn without it.

test('sync on a Plot and a BarePlot without swiftplot/sync is told once each and links nothing until the import and a rerender; a wrong one goes to onError', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const onError = vi.fn();
  const marks = [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })];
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
    const r = render(node(P, { sync: 'late' }));
    onTestFinished(r.unmount);
    return { ...r, el: r.el, again: (own: object) => r.rerender(node(P, own)) };
  });
  const told = ['mount', 'mountBare'].map(name => [
    expect.stringContaining(`${name}: sync needs import 'swiftplot/sync'`),
  ]);
  expect(error.mock.calls).toEqual(told);
  const point = () => act(() => void hover(a!.el, 100, 50));
  point();
  expect([a!, b!].map(({ el }) => shows(tipBoxOf(el)))).toEqual([true, false]);

  a!.again({ sync: { key: 1 } });
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    'mount: sync takes a string, a link from sync() or { key, view }',
  ]);

  await import('../../core/src/syncing.js');
  for (const { again } of [a!, b!]) again({ sync: 'late', height: 110 });
  act(() => void a!.el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave')));
  point();
  expect(shows(tipBoxOf(b!.el))).toBe(true);
  expect(error.mock.calls).toEqual(told);
});
