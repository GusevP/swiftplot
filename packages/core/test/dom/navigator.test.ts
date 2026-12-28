import { expect, test } from 'vitest';

import { bar, dots, line, plot } from '../../src/index.js';
import { navigator } from '../../src/features/navigator.js';

test('navigator() lays out, updates and leaves in a window without a canvas', () => {
  const el = document.body.appendChild(document.createElement('div'));
  const x = Array.from({ length: 3000 }, (_, i) => i);
  const chart = plot(el, {
    width: 300,
    height: 300,
    marks: [
      line({ x, y: x, color: 'red' }),
      bar({ x1: x, x2: x.map(v => v + 1), y: x, color: 'red' }),
      dots({ x, y: x, r: x.map(() => 2), color: 'red' }),
    ],
    use: [navigator()],
  });
  const strips = () =>
    [...el.querySelectorAll('canvas')].filter(k => k.style.bottom === '0px' && !k.style.top);
  expect(strips()[0]!.style.height).toBe('40px');
  chart.update({ height: 100 });
  expect(strips()[0]!.style.display).toBe('none');
  chart.destroy();
  expect(strips()).toEqual([]);
  el.remove();
});
