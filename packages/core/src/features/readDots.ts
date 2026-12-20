import type { Col, Internals } from '../types.js';
import { rowAt } from './describe.js';
import { sampleAt, yOf, type Along } from './pointing.js';
import { unprinted } from './unprinted.js';

const DOT =
  'position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;box-sizing:border-box;border:2px solid;border-radius:50%';

/**
 * A dot in its colour, ringed in the surface's, on each easy chart's line and area where the row read gives it a value:
 * on its own axis, at the top of its layer in a stack, and none where its row has no value of its own.
 */
export function readDots(chart: Internals) {
  let layer: HTMLElement | undefined;
  const dots: HTMLElement[] = [];
  const hide = (from = 0) => {
    for (let j = from; j < dots.length; j++) dots[j]!.style.display = 'none';
  };
  return {
    show(at: Along, px: number) {
      const { top, bottom } = chart.margin();
      const end = chart.size().height - bottom;
      const { surface } = chart.theme();
      let n = 0;
      for (const k of chart.marks()) {
        if (!k.key?.startsWith('series:') || (k.type !== 'line' && k.type !== 'area')) continue;
        const v = yOf(sampleAt(at, k));
        if (v === undefined || !Number.isFinite(v)) continue;
        // A stack lays a missing value as zero, so the row's own value, not its laid top, says whether it has one.
        const own = (chart.origin(k).options as { y?: Col }).y;
        const i = at.key?.mark === k ? at.key.row : rowAt(chart, k, at.x);
        if (own && i >= 0 && !Number.isFinite(own[i])) continue;
        const py = chart.yPx(v, chart.yAxis(k));
        if (!(py >= top - 1e-6 && py <= end + 1e-6)) continue;
        if (!layer) unprinted.add((layer = chart.layer('div', 'left:0;top:0')));
        const d = (dots[n++] ??= layer.appendChild(chart.doc.createElement('div')));
        d.style.cssText = `${DOT};left:${px}px;top:${py}px;background:${k.color};border-color:${surface}`;
      }
      hide(n);
    },
    hide: () => hide(),
    destroy: () => layer?.remove(),
  };
}
