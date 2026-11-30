import type { Feature, Internals, Mark } from '../types.js';
import { atX, reading, sampleOf, xsOf as xs } from './describe.js';
import { grouping, type Grouped, type TooltipOptions } from './tooltip.js';

const KEYS = ['ArrowRight', 'ArrowLeft', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'];
const HELP =
  'Left and right arrows step along x, one row at a time with Shift. Page Up and Page Down jump, Home and End go to the ends, up and down arrows change series.';

/**
 * Keyboard and screen-reader access: the plot becomes a focusable group labelled by the chart's description,
 * its keys step through the points of the lines and areas, and a polite live region reads the tooltip's text there.
 */
export function a11y(text: TooltipOptions): Feature {
  return accessible(grouping(text));
}

export function accessible(t: Grouped): Feature {
  return chart => {
    const { canvas, doc } = chart;
    const group = chart.layer('div', 'inset:0');
    const help = doc.createElement('div');
    const live = doc.createElement('div');
    help.hidden = true;
    help.id = `swiftplot-${Math.random().toString(36).slice(2)}`;
    help.textContent = HELP;
    live.style.cssText =
      'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    live.setAttribute('aria-live', 'polite');
    const ring = doc.createElement('div');
    ring.style.cssText =
      'position:absolute;display:none;width:12px;height:12px;box-sizing:border-box;border:2px solid;border-radius:50%;transform:translate(-50%,-50%)';
    group.append(help, live, ring);
    group.tabIndex = 0;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-roledescription', 'chart');
    group.setAttribute('aria-describedby', help.id);
    canvas.setAttribute('aria-hidden', 'true');

    let at: { k: Mark; row: number } | null = null;
    let left = 0;
    let right = 0;
    const steppable = () => chart.marks().filter(k => k.sampleAtX && k.label !== undefined);
    // A row's own value, so two rows at one x read apart.
    const valueOf = (k: Mark, i: number) => reading(chart, k, sampleOf(k, i)) ?? NaN;
    const bounds = () => {
      const m = chart.margin();
      [left, right] = [m.left - 0.5, chart.size().width - m.right + 0.5];
      return m;
    };
    const drawn = (k: Mark, i: number) => {
      const p = chart.xPx(xs(k)[i]!);
      return p >= left && p <= right && Number.isFinite(valueOf(k, i));
    };
    /**
     * The first drawn row from `from` in `dir` at least `px` pixels away, else the last drawn one there,
     * with the least and greatest value of the drawn rows passed over on the way.
     */
    const go = (k: Mark, from: number, dir: 1 | -1, px: number) => {
      const x = xs(k);
      const start = chart.xPx(x[from]!);
      let to = -1;
      let lo = Infinity;
      let hi = -Infinity;
      let passed = [lo, hi] as const;
      for (let i = from + dir; i >= 0 && i < x.length; i += dir) {
        if (!drawn(k, i)) continue;
        to = i;
        passed = [lo, hi];
        if (!(Math.abs(chart.xPx(x[i]!) - start) < px)) break;
        const v = valueOf(k, i);
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      return to < 0 ? null : { row: to, passed };
    };
    const say = (
      list: Mark[],
      s: number,
      row: number,
      passed?: readonly [number, number] | null,
      named?: boolean,
    ) => {
      if (t.mode !== 'x') return;
      const k = list[s]!;
      const label = k.label!;
      const on = chart.yAxis(k);
      const format = (v: number) => t.value(v, on, label, k.group ?? label);
      const { title, rows } = atX(chart, t, xs(k)[row]!, undefined, { mark: k, row });
      const lines = [title, ...rows.map(l => `${l.label}: ${l.value}`)];
      if (named) lines.unshift(label);
      if (passed && passed[0] <= passed[1])
        lines.push(`${label}, passed over: ${format(passed[0])} to ${format(passed[1])}`);
      at = { k, row };
      live.replaceChildren(
        ...lines.map(text => {
          const e = doc.createElement('div');
          e.textContent = text;
          return e;
        }),
      );
      chart.keyed = point;
      chart.sync();
    };
    // Stacked members are rebuilt when the shown ones change, so a point is found again by its mark's key.
    const found = (list = steppable()) => {
      const was = at?.k;
      const k =
        was && (list.find(k => k === was) ?? list.find(k => was.key !== undefined && k.key === was.key));
      return k && at!.row < xs(k).length ? { k, row: at!.row } : null;
    };
    const point: NonNullable<Internals['keyed']> = () => {
      const p = found();
      bounds();
      if (!p || !drawn(p.k, p.row)) return null;
      const { k, row } = p;
      const s = sampleOf(k, row)!;
      const hit = chart.row(k, row);
      return {
        mark: k,
        row,
        px: chart.xPx(xs(k)[row]!),
        py: chart.yPx(typeof s === 'number' ? s : s.y2, chart.yAxis(k)),
        hit: hit && { ...hit, mark: k },
      };
    };
    let moved: number[] = [];
    const mark = (e?: PointerEvent) => {
      if (e) {
        if (!e.composedPath().includes(chart.root)) return;
        // Not for a move Chromium sends a resting mouse when the page under it changes.
        if (e.type === 'pointerdown' || moved[0] !== e.clientX || moved[1] !== e.clientY) chart.keyed = null;
        moved = [e.clientX, e.clientY];
      }
      const p = chart.keyed === point && point();
      ring.style.display = p ? '' : 'none';
      if (p)
        Object.assign(ring.style, { left: `${p.px}px`, top: `${p.py}px`, borderColor: chart.theme().text });
    };
    const across = (list: Mark[], s: number, dir: 1 | -1, px: number) => {
      for (let j = s + dir; j >= 0 && j < list.length; j += dir) {
        const k = list[j]!;
        let best = -1;
        let gap = Infinity;
        const x = xs(k);
        for (let i = 0; i < x.length; i++) {
          const d = Math.abs(chart.xPx(x[i]!) - px);
          if (d < gap && drawn(k, i)) [best, gap] = [i, d];
        }
        if (best >= 0) return say(list, j, best, null, true);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') {
        if (!at) return;
        at = null;
        live.replaceChildren();
        e.preventDefault();
        if (chart.keyed !== point) return;
        chart.keyed = null;
        return chart.sync();
      }
      const list = t.mode === 'x' ? steppable() : [];
      if (!KEYS.includes(e.key) || !list.length) return;
      e.preventDefault();
      const m = bounds();
      const edge = chart.size().width - m.right;
      at = found(list);
      const s = at ? list.indexOf(at.k) : 0;
      const k = list[s]!;
      const dir = e.key === 'ArrowLeft' || e.key === 'PageDown' || e.key === 'ArrowUp' ? -1 : 1;
      if (!at || e.key === 'Home' || e.key === 'End') {
        const back = e.key === 'End';
        const end = (j: number) => go(list[j]!, back ? xs(list[j]!).length : -1, back ? -1 : 1, 0);
        let j = s;
        let to = end(j);
        while (!at && !to && ++j < list.length) to = end(j);
        if (to) say(list, j, to.row);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        across(list, s, dir, chart.xPx(xs(k)[at.row]!));
      } else {
        const page = e.key === 'PageUp' || e.key === 'PageDown';
        const to = go(k, at.row, dir, page ? (edge - m.left) / 10 : e.shiftKey ? 0 : 1);
        if (to) say(list, s, to.row, to.passed);
      }
    };
    group.addEventListener('keydown', key);
    // On the document, so a moved pointer takes the point back before the tooltip and the chart read it, in any use order.
    chart.doc.addEventListener('pointerdown', mark, true);
    chart.doc.addEventListener('pointermove', mark, true);
    return {
      update() {
        group.setAttribute('aria-label', canvas.getAttribute('aria-label') ?? '');
        mark();
      },
      destroy() {
        if (chart.keyed === point) chart.keyed = null;
        group.removeEventListener('keydown', key);
        chart.doc.removeEventListener('pointerdown', mark, true);
        chart.doc.removeEventListener('pointermove', mark, true);
        group.remove();
        canvas.removeAttribute('aria-hidden');
      },
    };
  };
}
