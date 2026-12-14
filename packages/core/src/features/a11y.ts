import type { Feature, Internals, Mark } from '../types.js';
import {
  atX,
  inOrder,
  lineOf,
  nearest,
  reading,
  readable,
  sampleOf,
  spoken,
  written,
  xsOf as xs,
} from './describe.js';
import { kinded } from './kinds.js';
import { grouping, type Grouped, type TooltipOptions } from './tooltip.js';
import { unprinted } from './unprinted.js';

const KEYS = ['ArrowRight', 'ArrowLeft', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'];
const JUMPS = 'Page Up and Page Down jump, Home and End go to the ends';
const ENDS = `${JUMPS}, up and down arrows change series.`;
const HELP = {
  x: `Left and right arrows step along x, one row at a time with Shift. ${ENDS}`,
  nearest: `Left and right arrows step through the rows. ${ENDS}`,
  lying: `Up and down arrows step through the rows. ${JUMPS}, left and right arrows change series.`,
};

/**
 * Keyboard and screen-reader access: the plot becomes a focusable group labelled by the chart's description,
 * its keys step through the points of the lines and areas, or every mark's rows in mode 'nearest', and a polite live
 * region reads the tooltip's text there.
 */
export function a11y(text: TooltipOptions): Feature {
  return accessible(grouping(text));
}

export function accessible(t: Grouped): Feature {
  return kinded('a11y', chart => {
    const { canvas, doc } = chart;
    const group = chart.layer('div', 'inset:0');
    unprinted.add(group);
    const help = doc.createElement('div');
    const live = doc.createElement('div');
    help.hidden = true;
    help.id = `swiftplot-${Math.random().toString(36).slice(2)}`;
    help.textContent = HELP[t.mode];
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

    // `on` is the series the keys are on where its column is shown on another's bar, as it has none there.
    let at: { k: Mark; row: number; on?: Mark } | null = null;
    let [left, right, top, bottom] = [0, 0, 0, 0];
    let said = '';
    const rowed = t.mode === 'nearest';
    const steppable = () =>
      chart.marks().filter(k => (rowed ? k.points : k.sampleAtX && k.label !== undefined && readable(k)));
    // The marks with a row drawn: update() follows every redraw and clears it, but not after say()'s own sync alone.
    let stepped: Mark[] | null = null;
    let redraws = 0;
    const count = (k: Mark) => (rowed ? k.points : xs(k).length);
    const pos = (k: Mark, i: number) => (rowed ? i : chart.xPx(xs(k)[i]!));
    // A row's own value, so two rows at one x read apart.
    const valueOf = (k: Mark, i: number) => reading(chart, k, sampleOf(k, i)) ?? NaN;
    const bounds = () => {
      const m = chart.margin();
      const { width, height } = chart.size();
      [left, right, top, bottom] = [
        m.left - 0.5,
        width - m.right + 0.5,
        m.top - 0.5,
        height - m.bottom + 0.5,
      ];
      return m;
    };
    // A row with an error bar and no value of its own stands at the middle of its ends, where its bar is drawn.
    const alone = (k: Mark, i: number) =>
      t.mode === 'x' && !Number.isFinite(valueOf(k, i)) ? t.spans?.(k, i)?.at : undefined;
    const anchor = (k: Mark, i: number) => {
      const hit = chart.row(k, rowed ? i : (k.rows?.row?.(i) ?? i));
      const mid = alone(k, i);
      if (mid !== undefined) {
        // A bar's error bar stands in its slot, and a cap moves it towards the category's middle.
        const row = k.rows?.row?.(i);
        const stem =
          row === undefined
            ? undefined
            : chart
                .marks()
                .find(m => m.type === 'errorBars' && m.group === k.group)
                ?.stand?.(row);
        return { hit, px: chart.xPx(stem ?? xs(k)[i]!), py: chart.yPx(mid, chart.yAxis(k)) };
      }
      // A bar with no hit is not drawn unless it is a zero, which stands at its value as a continuous mark at its sample.
      if (hit || rowed || (k.rows?.row && valueOf(k, i) !== 0))
        return { hit, px: hit?.px ?? NaN, py: hit?.py ?? NaN };
      const s = sampleOf(k, i);
      const y = typeof s === 'number' ? s : s?.y2;
      return { hit, px: chart.xPx(xs(k)[i]!), py: y === undefined ? NaN : chart.yPx(y, chart.yAxis(k)) };
    };
    const drawn = (k: Mark, i: number) => {
      if (rowed) return chart.row(k, i) !== null;
      const { px, py } = anchor(k, i);
      return (
        px >= left &&
        px <= right &&
        py >= top &&
        py <= bottom &&
        (Number.isFinite(valueOf(k, i)) || alone(k, i) !== undefined)
      );
    };
    /**
     * The first drawn row from `from` in `dir` at least `px` pixels away (rows in mode 'nearest'), else the last drawn one
     * there, with the rows of the least and greatest value among the drawn ones passed over on the way.
     */
    const go = (k: Mark, from: number, dir: 1 | -1, px: number) => {
      const start = pos(k, from);
      let to = -1;
      let [least, most] = [Infinity, -Infinity];
      let [lo, hi] = [-1, -1];
      let passed = [lo, hi] as const;
      for (let i = from + dir; i >= 0 && i < count(k); i += dir) {
        if (!drawn(k, i)) continue;
        to = i;
        passed = [lo, hi];
        if (!(Math.abs(pos(k, i) - start) < px)) break;
        if (rowed) continue;
        const v = valueOf(k, i);
        if (v < least) [least, lo] = [v, i];
        if (v > most) [most, hi] = [v, i];
      }
      return to < 0 ? null : { row: to, passed };
    };
    const heard = (k: Mark, row: number) => {
      if (t.mode === 'nearest') {
        const placed = chart.row(k, row);
        return placed ? nearest(chart, t, { ...placed, mark: k }).lines : [];
      }
      const { title, rows } = atX(chart, t, xs(k)[row]!, undefined, { mark: k, row });
      return [title, ...rows.map(spoken)];
    };
    const tell = (lines: string[]) =>
      live.replaceChildren(
        ...lines.map(text => {
          const e = doc.createElement('div');
          e.textContent = text;
          return e;
        }),
      );
    const say = (
      list: Mark[],
      s: number,
      row: number,
      passed?: readonly [number, number] | null,
      named?: boolean,
      on?: Mark,
    ) => {
      const k = list[s]!;
      const label = k.label;
      const lines = heard(k, row);
      said = lines.join('\n');
      if (named && label !== undefined) {
        const same = list.filter(m => m.label === label);
        lines.unshift(
          same.length > 1 && label ? `${label}, ${same.indexOf(k) + 1} of ${same.length}` : label,
        );
      }
      if (t.mode === 'x' && passed && passed[0] >= 0 && !columned(k)) {
        const format = (i: number) => written(t, lineOf(chart, t, k, sampleOf(k, i), -1));
        lines.push(`${label}, passed over: ${format(passed[0])} to ${format(passed[1])}`);
      }
      at = { k, row, ...(on && on !== k && { on }) };
      tell(lines);
      chart.keyed = point;
      const kept = stepped;
      const was = redraws;
      chart.sync();
      // More than sync's own update() means the app redrew from onHover, so the list is stale.
      if (redraws === was + 1) stepped = kept;
    };
    // Stacked members are rebuilt when the shown ones change, so a point is found again by its mark's key.
    const found = (list = steppable()) => {
      const again = (was: Mark | undefined) =>
        was && (list.find(k => k === was) ?? list.find(k => was.key !== undefined && k.key === was.key));
      const k = again(at?.k);
      const on = again(at?.on);
      return k && at!.row < count(k) ? { k, row: at!.row, ...(on && { on }) } : null;
    };
    const point: NonNullable<Internals['keyed']> = () => {
      const p = found();
      bounds();
      if (!p || !drawn(p.k, p.row)) return null;
      const { k, row } = p;
      const { hit, px, py } = anchor(k, row);
      return { mark: k, row: rowed ? inOrder(k, row) : row, px, py, hit: hit && { ...hit, mark: k } };
    };
    let moved: number[] = [];
    let ringX = NaN;
    let ringY = NaN;
    const mark = (e?: PointerEvent) => {
      if (e) {
        if (!e.composedPath().includes(chart.root)) return;
        // Not for a move Chromium sends a resting mouse when the page under it changes.
        if (e.type === 'pointerdown' || moved[0] !== e.clientX || moved[1] !== e.clientY) chart.keyed = null;
        moved = [e.clientX, e.clientY];
      }
      const p = chart.keyed === point && point();
      ring.style.display = p ? '' : 'none';
      if (!p) return;
      ringX = p.px;
      ringY = p.py;
      Object.assign(ring.style, { left: `${p.px}px`, top: `${p.py}px`, borderColor: chart.theme().text });
      const lines = heard(p.mark, at!.row);
      const text = lines.join('\n');
      if (text === said) return;
      said = text;
      tell(lines);
    };
    const lying = () => rowed && !!t.lying?.();
    /** Bars read by their intervals, whose keys step the columns of all of them. */
    const columned = (k: Mark) => !rowed && !!k.rows?.holding;
    /**
     * Of the columns any bar of the list is drawn in, the first from x in dir at least px pixels away, else the last
     * there; from none, the first or the last. Shown on a bar of `on` there with a height, else another's, else on a bar
     * of zero height there. False where no bar of the list is drawn.
     */
    const column = (list: Mark[], on: Mark, dir: 1 | -1, px: number, x?: number) => {
      const rows = list
        .filter(columned)
        .flatMap(k => Array.from(xs(k), (c, i) => ({ k, i, c })).filter(({ k, i }) => drawn(k, i)));
      const cols = [...new Set(rows.map(r => r.c))].sort((a, b) => (a - b) * dir);
      if (!cols.length) return false;
      let to: number | undefined;
      for (const c of cols) {
        if (x !== undefined && (c - x) * dir <= 0) continue;
        to = c;
        if (x === undefined || !(Math.abs(chart.xPx(c) - chart.xPx(x)) < px)) break;
      }
      if (to === undefined) return true;
      const there = rows.filter(r => r.c === to);
      const tall = ({ k, i }: (typeof there)[number]) => !!anchor(k, i).hit;
      // Of a mark's rows at one x, the later is the one the pointer reads there.
      const last = (m: Mark | undefined, high: boolean) =>
        there.findLast(r => r.k === m && (!high || tall(r)));
      const { k, i } =
        last(on, true) ?? last(there.find(tall)?.k, true) ?? last(on, false) ?? last(there[0]!.k, false)!;
      say(list, list.indexOf(k), i, null, false, on);
      return true;
    };
    // The rows of the next series nearest `to` across the steps: along x, or along y where the rows run down.
    const across = (list: Mark[], s: number, dir: 1 | -1, to: number, down: boolean) => {
      for (let j = s + dir; j >= 0 && j < list.length; j += dir) {
        const k = list[j]!;
        let best = -1;
        let gap = Infinity;
        for (let i = 0; i < count(k); i++) {
          const placed = rowed ? chart.row(k, i) : null;
          const d = Math.abs((rowed ? ((down ? placed?.py : placed?.px) ?? NaN) : pos(k, i)) - to);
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
      if (!KEYS.includes(e.key)) return;
      // A mark with no row drawn is passed by, so a key with nowhere to go scrolls the page.
      const list = rowed ? (stepped ??= steppable().filter(k => go(k, -1, 1, 0))) : steppable();
      if (!list.length) return;
      e.preventDefault();
      const m = bounds();
      const edge = chart.size().width - m.right;
      at = found(list);
      const s = at ? list.indexOf(at.on ?? at.k) : 0;
      const k = list[s]!;
      const down = lying();
      const ahead =
        e.key === 'ArrowLeft' || e.key === (down ? 'PageUp' : 'PageDown') || e.key === 'ArrowUp' ? -1 : 1;
      // Rows that run up from the bottom step forward on the way up.
      const [y0, y1] = chart.domain().y;
      const dir =
        down && y0 < y1 && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' ? (-ahead as -1 | 1) : ahead;
      const sideways = down
        ? e.key === 'ArrowLeft' || e.key === 'ArrowRight'
        : e.key === 'ArrowUp' || e.key === 'ArrowDown';
      const page = e.key === 'PageUp' || e.key === 'PageDown';
      const barred = columned(k) && !(at && sideways);
      if (barred) {
        const ends = !at || e.key === 'Home' || e.key === 'End';
        const x = ends ? undefined : xs(at!.k)[at!.row];
        const px = page ? (edge - m.left) / 10 : e.shiftKey ? 0 : 1;
        if (column(list, k, ends ? (e.key === 'End' ? -1 : 1) : dir, px, x)) return;
        // With no bar drawn, the keys start over on the other marks.
        at = null;
      }
      if (!at || e.key === 'Home' || e.key === 'End') {
        const back = e.key === 'End';
        const end = (j: number) => go(list[j]!, back ? count(list[j]!) : -1, back ? -1 : 1, 0);
        let j = barred ? 0 : s;
        let to = end(j);
        while (!at && !to && ++j < list.length) to = end(j);
        if (to) say(list, j, to.row, null, j !== s);
      } else if (sideways) {
        // A kept row the update stopped drawing has no pixel, so the series change starts from where it was last drawn.
        const { px, py } = anchor(at.k, at.row);
        const from = down ? py : px;
        across(list, s, dir, Number.isNaN(from) ? (down ? ringY : ringX) : from, down);
      } else {
        const far = rowed ? Math.max(1, k.points / 10) : (edge - m.left) / 10;
        const to = go(k, at.row, dir, page ? far : e.shiftKey ? 0 : 1);
        if (to) say(list, s, to.row, to.passed);
      }
    };
    group.addEventListener('keydown', key);
    // On the element the chart is in, so a moved pointer takes the point back before the tooltip and the chart read it,
    // in any use order, with no listener on the document while the page has many charts.
    const scope = chart.root.parentNode!;
    const moves = mark as EventListener;
    scope.addEventListener('pointerdown', moves, true);
    scope.addEventListener('pointermove', moves, true);
    return {
      update() {
        group.setAttribute('aria-label', canvas.getAttribute('aria-label') ?? '');
        help.textContent = lying() ? HELP.lying : HELP[t.mode];
        stepped = null;
        redraws++;
        mark();
      },
      destroy() {
        if (chart.keyed === point) chart.keyed = null;
        group.removeEventListener('keydown', key);
        scope.removeEventListener('pointerdown', moves, true);
        scope.removeEventListener('pointermove', moves, true);
        group.remove();
        canvas.removeAttribute('aria-hidden');
      },
    };
  });
}
