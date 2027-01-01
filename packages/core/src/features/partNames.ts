import { measuring, placing } from '../labels.js';
import type { Built } from '../marks/common.js';
import type { Feature, FontKey, Internals, Margin } from '../types.js';
import { keepRoom } from './room.js';

/** Whether a chart of one mark with these margins writes the name of every part it draws. */
const allNamed = (chart: Internals, m: Margin) => {
  const [mark, ...others] = chart.listed() as readonly Built[];
  if (!mark?.named || others.length || !chart.marks().length) return false;
  const dpr = chart.win.devicePixelRatio;
  const { width: W, height: H } = chart.size();
  const view = {
    left: m.left * dpr,
    top: m.top * dpr,
    width: (W - m.left - m.right) * dpr,
    height: (H - m.top - m.bottom) * dpr,
    dpr,
    theme: chart.theme(),
    locale: chart.locale(),
    font: chart.font(),
    fontFor: (role: FontKey) => chart.font(role),
    size: [W * dpr, H * dpr] as const,
    alone: chart.frame() === 'polar',
  };
  const { names, rest = [], counts } = mark.named(view);
  const labels = [...names.values()];
  const written = new Set(placing([...rest, ...labels], measuring(view), W, H).map(k => k.label));
  for (let i = 0; i < mark.points; i++) if (counts(i) && !written.has(names.get(i)!)) return false;
  return labels.some(label => written.has(label));
};

/**
 * Stands on the right, as names at the ends of lines do, but takes no room, while `yields` is true and the chart writes
 * the name of every part: its legend is then left out. Asked before the legend has its room, so the two never take turns.
 */
export const partNames =
  (yields: () => boolean): Feature =>
  chart => {
    let named = false;
    let yielded = false;
    return {
      update: keepRoom(chart, 'right', {
        candidates(margin) {
          named = allNamed(chart, margin);
          yielded = yields();
          return named && yielded ? [{ widen() {}, fits: () => true, commit() {} }] : [];
        },
        clear() {},
        reread: () => named && yields() !== yielded,
      }),
      destroy() {},
    };
  };
