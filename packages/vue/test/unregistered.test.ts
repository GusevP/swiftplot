import { line } from 'swiftplot';
import { expect, onTestFinished, test, vi, type Mock } from 'vitest';
import { nextTick, ref, type Component } from 'vue';

import { BarePlot } from '../src/bare.js';
import { AreaChart, LineChart, Plot } from '../src/index.js';
import { h, hover, render, shows, tipBoxOf } from './helpers.js';

// '../../core/src/navigator.js' and '../../core/src/endText.js' are never imported, and '../../core/src/syncing.js' only inside its test, once the charts
// are refused without it.

const refusal = (name: string, prop: string) => `${name}: ${prop} needs import 'swiftplot/${prop}'`;
const messagesOf = (onError: Mock) => onError.mock.calls.map(([e]) => (e as Error).message);
const marks = [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })];
const box = { width: 300, height: 200, animate: false };

test.each([
  ['navigator', 'lineChart', LineChart, { data: [1, 3, 2] }],
  ['navigator', 'mount', Plot, { marks }],
  ['text', 'lineChart', LineChart, { data: [1, 3, 2] }],
  ['text', 'areaChart', AreaChart, { data: [1, 3, 2] }],
])(
  '%s without its import goes to @error from %s, which draws once the prop is gone and keeps that chart when it is back',
  async (prop, name, C, own) => {
    const onError = vi.fn();
    const on = ref(true);
    const r = render(() => h(C as Component, { ...box, ...own, onError, [prop]: on.value }));
    onTestFinished(r.unmount);
    expect(messagesOf(onError)).toEqual([expect.stringContaining(refusal(name, prop))]);
    expect(r.el.childElementCount).toBe(0);
    on.value = false;
    await nextTick();
    const canvas = r.el.querySelector('canvas');
    expect(canvas).not.toBeNull();
    on.value = true;
    await nextTick();
    expect(onError).toHaveBeenCalledTimes(2);
    expect(r.el.querySelector('canvas')).toBe(canvas);
  },
);

test('sync on a Plot and a BarePlot goes to @error without swiftplot/sync, and links the two once it is imported and the prop changes', async () => {
  const onError = vi.fn();
  const props = {
    width: 200,
    height: 100,
    marks,
    x: { label: '', domain: [0, 10] },
    y: { label: '', domain: [0, 1] },
    tooltip: { mode: 'x', title: String, value: String },
    onError,
  };
  const [a, b] = [Plot, BarePlot].map(P => {
    const own = ref<object>({ sync: 'early' });
    const r = render(() => h(P as Component, { ...props, ...own.value }));
    onTestFinished(r.unmount);
    return { r, own };
  });
  expect(messagesOf(onError)).toEqual(
    ['mount', 'mountBare'].map(name => expect.stringContaining(refusal(name, 'sync'))),
  );
  a!.own.value = { sync: { key: 1 } };
  await nextTick();
  expect(messagesOf(onError).at(-1)).toBe('mount: sync takes a string, a link from sync() or { key, view }');

  await import('../../core/src/syncing.js');
  for (const { own } of [a!, b!]) own.value = { sync: 'late' };
  await nextTick();
  hover(a!.r.el, 100, 50);
  await nextTick();
  expect(shows(tipBoxOf(b!.r.el))).toBe(true);
  expect(onError).toHaveBeenCalledTimes(3);
});
