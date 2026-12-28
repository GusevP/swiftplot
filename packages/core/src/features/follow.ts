import { extent } from '../scale.js';
import type { Feature, Mark } from '../types.js';
import { claimed } from './pointer.js';
import { nextFrame } from './unprinted.js';

/**
 * Keeps an x window on the newest data, as a chat log keeps to its last line: when new data comes while the window's
 * right edge is at the newest x, the window moves to the new end at the same width and onViewChange reports it.
 * A window panned back from the end stays where it is, one panned to the end again follows, and one past the end
 * waits for a point beyond its right edge; it never moves backward. Nothing moves while a pointer is pressed on the
 * chart, and on its release the window catches up unless it was panned away. An x with no window (no view.x, not
 * zoomed or panned) grows with the data and reports nothing.
 */
export function follow(): Feature {
  return chart => {
    const { root, doc, win } = chart;
    let taken: readonly Mark[] | undefined;
    let last = Number.NaN;
    const newest = () => {
      // As the x domain is: from the marks shown, or from every mark while only backdrops are shown.
      const shown = chart.marks();
      const now = shown.some(k => !k.backdrop) ? shown : chart.listed();
      if (now !== taken) {
        taken = now;
        last = extent(
          now.flatMap(k => k.places ?? k.channels.x),
          [Number.NaN, Number.NaN],
        )[1];
      }
      return last;
    };
    // The newest x when the window was last settled: a press holds it until the release.
    let base = newest();
    const down = new Set<number>();
    let cancel: (() => void) | undefined;
    const check = () => {
      cancel = undefined;
      if (down.size) return;
      const was = base;
      const end = (base = newest());
      const [a, b] = chart.view().x;
      const [right, width] = [Math.max(a, b), Math.abs(b - a)];
      // Not xValue(): a chart with no size keeps the transform of its last layout.
      const m = chart.margin();
      const room = chart.size().width - m.left - m.right;
      const half = room ? Math.abs(width / room) / 2 : 0;
      if (chart.windowed('x') && end > right && right >= was - half)
        chart.propose({ x: a <= b ? [end - width, end] : [end, end - width] });
    };
    // Never at once, as nextFrame() is without frames: check() runs the app's onViewChange, which must not run inside an update.
    const ask = () => {
      if (cancel) return;
      if (!win.requestAnimationFrame) {
        const id = win.setTimeout(check);
        cancel = () => win.clearTimeout(id);
      } else cancel = nextFrame(win, check);
    };
    const press = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!down.size) {
        doc.addEventListener('pointerup', lift, true);
        doc.addEventListener('pointercancel', lift, true);
        doc.addEventListener('contextmenu', menu, true);
        win.addEventListener('blur', free);
      }
      down.add(e.pointerId);
    };
    const off = () => {
      down.clear();
      doc.removeEventListener('pointerup', lift, true);
      doc.removeEventListener('pointercancel', lift, true);
      doc.removeEventListener('contextmenu', menu, true);
      win.removeEventListener('blur', free);
    };
    // A lost focus can swallow the pointerup, so it ends every press; a context menu too, but for those a feature has
    // claimed, which keeps the menu away.
    const free = () => {
      off();
      ask();
    };
    const menu = () => {
      for (const id of down) if (!claimed.get(chart)?.has(id)) down.delete(id);
      if (!down.size) free();
    };
    const lift = (e: PointerEvent) => {
      if (down.delete(e.pointerId) && !down.size) free();
    };
    root.addEventListener('pointerdown', press, true);
    return {
      update() {
        if (!down.size && !Object.is(newest(), base)) ask();
      },
      destroy() {
        off();
        cancel?.();
        root.removeEventListener('pointerdown', press, true);
      },
    };
  };
}
