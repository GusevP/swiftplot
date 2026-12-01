import { expect, test, vi } from 'vitest';
import { createElement as h } from 'react';

import { errors } from '../../../core/test/dom/errors.js';
import { BarChart } from '../../src/index.js';
import { render } from '../helpers.js';

type Fruit = { name: string; visits: number };
const fruit = (): Fruit[] => [
  { name: 'apples', visits: 3 },
  { name: 'pears', visits: 1 },
];

test('a chart given a numeric width and height shows its data and reports that size', () => {
  const seen = errors();
  const onLayout = vi.fn();
  const r = render(
    h(BarChart<Fruit[]>, { data: fruit(), x: 'name', y: 'visits', width: 300, height: 200, onLayout }),
  );
  expect(r.el.textContent).toContain('apples');
  expect(onLayout).toHaveBeenCalled();
  expect(onLayout.mock.lastCall![0]).toMatchObject({ width: 300, height: 200 });
  r.unmount();
  expect(seen).toEqual([]);
});

test('a chart mounted into a detached container without a height mounts', () => {
  const seen = errors();
  const r = render(
    h(BarChart<Fruit[]>, { data: fruit(), x: 'name', y: 'visits' }),
    document.createElement('div'),
  );
  expect(r.el.textContent).toContain('apples');
  r.unmount();
  expect(seen).toEqual([]);
});

test('with CanvasRenderingContext2D but no context from getContext the chart still takes its numeric size', () => {
  const seen = errors();
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const onLayout = vi.fn();
  const r = render(
    h(BarChart<Fruit[]>, { data: fruit(), x: 'name', y: 'visits', width: 300, height: 200, onLayout }),
  );
  expect(r.el.textContent).toContain('apples');
  expect(onLayout.mock.lastCall![0]).toMatchObject({ width: 300, height: 200 });
  r.unmount();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  expect(seen).toEqual([]);
});
