import type { Internals } from '../types.js';
import { kept, rowAt, sampleOf } from './describe.js';
import { sampleAt, yOf, type Along } from './pointing.js';
import { unprinted } from './unprinted.js';

const DOT =
  'position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;box-sizing:border-box;border:2px solid;border-radius:50%';

export type ReadDots = ReturnType<typeof readDots>;

/**
 * A dot in its colour, ringed in the surface's, on each easy chart's line and area where the row read gives it a value:
 * on its own axis, at the top of its layer in a stack, and none where `valued` says its row has no value of its own.
 */
export function readDots(chart: Internals, valued: (id: string, row: number) => boolean) {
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
        const keyed = at.key?.mark === k;
        const i = keyed ? at.key!.row : rowAt(chart, k, at.x);
        // A series read at its own rows has no value between them, though its line joins across.
        const s = k.atRows && !keyed ? (i < 0 ? undefined : kept(sampleOf(k, i))) : sampleAt(at, k);
        const v = yOf(s);
        if (v === undefined || !Number.isFinite(v)) continue;
        if (i >= 0 && !valued(k.key.slice('series:'.length), i)) continue;
        const py = chart.yPx(v, chart.yAxis(k));
        if (!(py >= top - 1e-6 && py <= end + 1e-6)) continue;
        if (!layer) unprinted.add((layer = chart.layer('div', 'left:0;top:0')));
        const d = (dots[n++] ??= layer.appendChild(chart.doc.createElement('div')));
        d.style.cssText = DOT;
        const { alpha } = chart.origin(k).options as { alpha?: number };
        Object.assign(d.style, {
          left: `${px}px`,
          top: `${py}px`,
          backgroundColor: chart.color(k.color),
          borderColor: surface,
          ...(alpha !== undefined && { opacity: String(alpha) }),
        });
      }
      hide(n);
    },
    hide: () => hide(),
    destroy: () => layer?.remove(),
  };
}
