import { line } from 'swiftplot';
import { expect, onTestFinished, test, vi } from 'vitest';
import { nextTick, ref, type Component } from 'vue';

import { BarePlot } from '../src/bare.js';
import { Plot } from '../src/index.js';
import { h, hover, render, shows, tipBoxOf } from './helpers.js';

// '../../core/src/syncing.js' is imported only inside the test, once the charts are drawn without it.

test('sync on a Plot and a BarePlot without swiftplot/sync is told once each and links nothing until the import and an update; a wrong one goes to @error', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const onError = vi.fn();
  const props = {
    width: 200,
    height: 100,
    marks: [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })],
    x: { label: '', domain: [0, 10] },
    y: { label: '', domain: [0, 1] },
    tooltip: { mode: 'x', title: String, value: String },
    onError,
  };
  const [a, b] = [Plot, BarePlot].map(P => {
    const own = ref<object>({ sync: 'late' });
    const r = render(() => h(P as Component, { ...props, ...own.value }));
    onTestFinished(r.unmount);
    return { el: r.el, own };
  });
  const told = ['mount', 'mountBare'].map(name => [
    expect.stringContaining(`${name}: sync needs import 'swiftplot/sync'`),
  ]);
  expect(error.mock.calls).toEqual(told);
  const point = () => (hover(a!.el, 100, 50), nextTick());
  await point();
  expect([a!, b!].map(({ el }) => shows(tipBoxOf(el)))).toEqual([true, false]);

  a!.own.value = { sync: { key: 1 } };
  await nextTick();
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    'mount: sync takes a string, a link from sync() or { key, view }',
  ]);

  await import('../../core/src/syncing.js');
  for (const { own } of [a!, b!]) own.value = { sync: 'late', height: 110 };
  await nextTick();
  a!.el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave'));
  await point();
  expect(shows(tipBoxOf(b!.el))).toBe(true);
  expect(error.mock.calls).toEqual(told);
});
