import type { Feature, Span } from '../types.js';
import {
  claim,
  claimed,
  fittedWidth,
  hold,
  locate,
  narrowest,
  reach,
  settle,
  SLOP_PX,
  TAP_MS,
  unhold,
  unselect,
  widthOf,
  WOBBLE_PX,
} from './pointer.js';
import { unprinted } from './unprinted.js';

/**
 * A drag over the plot marks out a range on x, y or both, which is reported on release and, with `zoom`, shown. A finger
 * holds still for half a second first, as a quicker one scrolls the page.
 */
export type BrushOptions = {
  /** 'x' when left out: the rectangle spans the plot's height and the range its whole y window. */
  axes?: 'x' | 'y' | 'xy';
  /** Show the range brushed once it is reported, on the brushed axes, and drop the rectangle. */
  zoom?: boolean;
  /** The range brushed, in axis values, on release, with y2 when the chart has a second axis; null once a range reported is cleared. */
  onSelect?(range: { x: Span; y: Span; y2?: Span } | null): void;
};

export function brush(b: BrushOptions = {}): Feature {
  const [bx, by] = (['x', 'y'] as const).map(k => (b.axes ?? 'x').includes(k));
  return chart => {
    const { root, drag, doc, win } = chart;
    drag.brush = true;
    const shade = chart.layer('div', 'display:none;opacity:0.2');
    unprinted.add(shade);
    let reported = false;
    // `wait` is the timer of a finger that has yet to hold still for long enough, and `at` where it came down.
    let from:
      | {
          id: number;
          x: number;
          y: number;
          drawn?: true;
          dropped?: true;
          at?: [number, number];
          wait?: number;
        }
      | undefined;
    let box: { left: number; top: number; right: number; bottom: number } | undefined;
    let settling = 0;
    let gone = false;

    const clear = () => {
      shade.style.display = 'none';
      box = undefined;
      if (!reported) return;
      reported = false;
      b.onSelect?.(null);
    };
    // Safari takes these at the press: a finger held on the chart selects no text there, and a mouse still can.
    const quiet = (on: boolean) => {
      for (const name of ['-webkit-user-select', '-webkit-touch-callout'])
        root.style.setProperty(name, on ? 'none' : '');
    };
    const listen = (on: 'addEventListener' | 'removeEventListener') => {
      doc[on]('pointerdown', other as EventListener, true);
      doc[on]('pointermove', move as EventListener, true);
      doc[on]('pointerup', up as EventListener, true);
      doc[on]('pointercancel', cancel as EventListener, true);
      doc[on]('keydown', key as EventListener, true);
      doc[on]('contextmenu', menu, true);
      doc[on]('selectstart', unselect, true);
      win[on]('blur', blur);
    };
    const down = (e: PointerEvent) => {
      const touch = e.pointerType === 'touch';
      if (
        from ||
        (touch ? !e.isPrimary : e.button !== 0 || (drag.pan && (drag.pan === 'plain' || e.shiftKey)))
      )
        return;
      const { px, py, over } = locate(chart, e);
      if (!over) return;
      from = { id: e.pointerId, x: px, y: py };
      listen('addEventListener');
      if (!touch) return clear();
      claim(chart, e.pointerId);
      quiet(true);
      from.at = [px, py];
      from.wait = win.setTimeout(() => {
        if (from) from.wait = undefined;
      }, TAP_MS);
    };
    // A second finger is a pinch, or the browser's.
    const other = (e: PointerEvent) => {
      if (from?.at && e.pointerId !== from.id) drop();
    };
    // It can swallow the lift.
    const blur = () => {
      if (from?.at) drop();
    };
    const menu = (e: Event) => {
      if (from?.at) e.preventDefault();
    };
    const touchMove = (e: Event) => {
      if (from?.at && !from.wait && e.cancelable) e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!from || from.dropped || e.pointerId !== from.id) return;
      const { px, py } = locate(chart, e);
      if (from.wait) {
        if (Math.hypot(px - from.at![0], py - from.at![1]) > WOBBLE_PX) end();
        else [from.x, from.y] = [px, py];
        return;
      }
      const { width, height } = chart.size();
      const m = chart.margin();
      const [l, r, t, btm] = [m.left, width - m.right, m.top, height - m.bottom];
      const x = Math.min(Math.max(px, l), r);
      const y = Math.min(Math.max(py, t), btm);
      // The finger may stray off the plot while it waits, and an update meanwhile may move the plot.
      const x0 = Math.min(Math.max(from.x, l), r);
      const y0 = Math.min(Math.max(from.y, t), btm);
      const [dx, dy] = [bx ? x - x0 : 0, by ? y - y0 : 0];
      if (!from.drawn) {
        if (Math.hypot(dx, dy) < SLOP_PX) return;
        if (reported) {
          // The app may update or destroy the chart from it.
          clear();
          return move(e);
        }
        if (!chart.laid() || chart.frame() !== 'axes') return drop();
        from.drawn = true;
      }
      hold(chart, 'brush');
      box = {
        left: bx ? Math.min(x0, x) : l,
        right: bx ? Math.max(x0, x) : r,
        top: by ? Math.min(y0, y) : t,
        bottom: by ? Math.max(y0, y) : btm,
      };
      Object.assign(shade.style, {
        display: '',
        background: chart.theme().muted,
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.right - box.left}px`,
        height: `${box.bottom - box.top}px`,
      });
    };
    const abandon = () => {
      if (from) from.dropped = true;
      clear();
    };
    const undrawn = () => from?.at && !from.drawn;
    /** Ends a press that is to select nothing; a touch that has drawn nothing leaves the selection shown before it. */
    const drop = () => {
      if (!undrawn()) abandon();
      end();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (from?.wait) end();
      // Until the lift, so that the page does not scroll under the finger.
      else if (undrawn()) from!.dropped = true;
      else abandon();
    };
    const end = () => {
      if (!from) return;
      win.clearTimeout(from.wait);
      claimed.get(chart)?.delete(from.id);
      if (from.at) quiet(false);
      from = undefined;
      listen('removeEventListener');
      if (drag.active) settling = settle(chart, 'brush');
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === from?.id) drop();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== from?.id) return;
      if (from.wait || from.dropped) return end();
      move(e);
      if (!from) return;
      const kept = from.drawn && box;
      end();
      if (!kept) return clear();
      const asc = (p: number, q: number): Span => (p <= q ? [p, q] : [q, p]);
      const span = (k: 'x' | 'y' | 'y2', [p, q]: Span) => asc(chart.real(k, p), chart.real(k, q));
      const view = chart.view();
      const picked = {
        x: bx ? asc(chart.xValue(kept.left), chart.xValue(kept.right)) : view.x,
        y: by ? asc(chart.yValue(kept.bottom), chart.yValue(kept.top)) : view.y,
      };
      const y2 =
        view.y2 && (by ? asc(chart.yValue(kept.bottom, 'y2'), chart.yValue(kept.top, 'y2')) : view.y2);
      reported = !b.zoom;
      b.onSelect?.({ x: span('x', picked.x), y: span('y', picked.y), ...(y2 && { y2: span('y2', y2) }) });
      if (!b.zoom || gone) return;
      clear();
      const t = Math.min(narrowest.get(chart) ?? 0, widthOf(chart, view.x));
      const c = (picked.x[0] + picked.x[1]) / 2;
      const f = (h: number) => fittedWidth(chart, [c - h, c + h]);
      const h = widthOf(chart, picked.x) < t && reach(f, t, 0, Math.abs(view.x[1] - view.x[0]), t / 2);
      const x: Span = h ? [c - h, c + h] : picked.x;
      chart.propose({ ...(bx && { x }), ...(by && { y: picked.y }) });
    };

    root.addEventListener('pointerdown', down);
    // There before any touch: Safari asks at the start of one whether its moves can be prevented.
    root.addEventListener('touchmove', touchMove, { passive: false });
    return {
      // A finger that has marked nothing yet goes on, or live data would end most holds.
      letGo: () => (undrawn() ? clear() : abandon()),
      destroy() {
        gone = true;
        end();
        win.clearTimeout(settling);
        drag.brush = false;
        unhold(chart, 'brush');
        root.removeEventListener('pointerdown', down);
        root.removeEventListener('touchmove', touchMove);
        shade.remove();
      },
    };
  };
}
