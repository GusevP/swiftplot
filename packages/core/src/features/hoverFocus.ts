import { captures } from '../chart.js';
import { pickBar, recolours } from '../marks/hovered.js';
import { silenced } from '../marks/noHit.js';
import type { Feature, Internals, Mark } from '../types.js';
import { reachIn } from '../shared.js';
import { heldRow } from './describe.js';
import { kinded } from './kinds.js';
import { reachOf } from './pointer.js';
import { follows, isStem, type Along } from './pointing.js';
import { repaints } from './unprinted.js';

export type HoverFocusOptions = {
  /**
   * `'x'`: the line within 30 CSS pixels of the pointer at its x, else the area it is in, else the bar or dot under it, else
   * the bar whose column holds the pointer's x.
   * A bar with a `hoverColor` lights as that one bar, ahead of other bars whose value is near the pointer.
   * `'nearest'`: what is nearest the pointer, within `reach` (20 CSS pixels by default), or a dot it is inside. Give
   * the mode of the tooltip beside it.
   * @default 'x'
   */
  mode?: 'x' | 'nearest';
  /** In mode 'x', the x to read the marks at, from the one at the pointer, both in the marks' space: the tooltip's own `snap`. */
  snap?: (x: number) => number;
  /**
   * How far from the pointer, in CSS pixels, what it lights may be, `Infinity` for anywhere in the plot: in mode
   * `'nearest'` as the tooltip's `reach`; in mode `'x'` the line above or below the pointer, 30 px when left out, and
   * nothing where the x read is farther than this from the pointer's. Anything but a number from 0 up throws.
   */
  reach?: number;
};

const FOCUS_PX = 30;

/** Each chart's hoverFocus in mode 'x': its reach, read at each move, and whether it lights a bar chart's columns. */
export const focusers = new WeakMap<Internals, { reach: () => number; columns: boolean }>();

type Bar = { mark: Mark; row: number };

/** Of the bars whose interval holds the pointer's x, the one nearest the pointer across, then along: a dodged bar's own column, a stack's member nearest its end. */
function columnAt(chart: Internals, { px, py, samples }: Along & { py: number }): Bar | undefined {
  let bar: Bar | undefined;
  let [across, along] = [Infinity, Infinity];
  const x = chart.xValue(px);
  for (const k of samples.keys()) {
    if (silenced(k)) continue;
    const row = heldRow(chart, k, x);
    const at = row < 0 ? null : chart.row(k, row);
    if (!at) continue;
    const [a, b] = [Math.abs(at.px - px), Math.abs(at.py - py)];
    if (a < across || (a === across && b < along)) [bar, across, along] = [{ mark: k, row }, a, b];
  }
  return bar;
}

/**
 * The group to light in mode 'x', or null for none, and the bar of it that takes a colour; over `columns`, a bar chart's,
 * the one bar, which is lit alone as the bar nearest was.
 */
export function groupAt(
  chart: Internals,
  along: Along,
  reach: number,
  columns: boolean,
): [group: string | null, bar?: Bar] {
  const { py, key, samples, hit: under } = along;
  const barOf = ({ mark, row }: { mark: Mark; row?: number }): Bar | undefined =>
    row !== undefined && (columns ? !!mark.rows?.holding : recolours(mark)) ? { mark, row } : undefined;
  if (key) return [key.mark.group ?? null, key.hit ? barOf(key.hit) : undefined];
  if (py === undefined) {
    // A link gives x alone: the first drawn series' bar of the column is lit.
    if (!columns) return [null];
    for (const k of samples.keys()) {
      if (silenced(k)) continue;
      const row = heldRow(chart, k, along.x);
      if (row >= 0 && chart.row(k, row)) return [k.group ?? null, barOf({ mark: k, row })];
    }
    return [null];
  }
  const hit = chart.marks().some(recolours) ? under() : undefined;
  const bar = hit ? barOf(hit) : undefined;
  // A line within reach of the pointer is focused before the filled mark the pointer is in, and of
  // several filled marks the thinnest there, so each of overlapping areas has a part that picks it.
  // At a reach of 0 a line is taken only where the pointer is on it.
  let near = reach || Number.MIN_VALUE;
  let line: string | undefined;
  let fill: string | undefined;
  let thin = Infinity;
  for (const [k, s] of samples) {
    const on = chart.yAxis(k);
    // Bars, read by their intervals, are lit by their column below.
    if (s === undefined || k.group === undefined || k.rows?.holding || silenced(k)) continue;
    if (typeof s === 'number') {
      const gap = Math.abs(chart.yPx(s, on) - py);
      if (gap < near) [near, line] = [gap, k.group];
    } else {
      const a = chart.yPx(s.y1, on);
      const b = chart.yPx(s.y2, on);
      const span = Math.abs(a - b);
      if (span && py >= Math.min(a, b) && py <= Math.max(a, b) && span <= thin)
        [thin, fill] = [span, k.group];
    }
  }
  // A mark that answers the pointer where it is, such as a bar, is focused where neither applies, then the bar whose
  // column the pointer is in.
  const group = line ?? fill;
  if (group !== undefined) return [group, bar?.mark.group === group ? bar : undefined];
  const at = hit === undefined ? under() : hit;
  if (at) return [at.mark.group ?? null, barOf(at)];
  const column = columnAt(chart, { ...along, py });
  return column ? [column.mark.group ?? null, barOf(column)] : [null];
}

/** Picks the bar for its `hoverColor`, or none, then focuses, and repaints if that drew no pick. */
export function lightBar(chart: Internals, at: Bar | undefined, focus: () => void) {
  const painted = pickBar(chart.canvas, at);
  focus();
  if (painted()) return;
  const draw = captures.get(chart.root);
  if (draw?.(true)) (repaints.get(chart) ?? draw)();
}

/**
 * Focuses the series, or the one bar, dot or slice of a single series, under the pointer, a pinned point, the app's
 * `pointer` or the point a11y()'s keys chose: with `dim` below 1 the rest is drawn at that share of its opacity. It needs
 * no `tooltip()`; beside one, give it the same `mode` and `snap`.
 */
export function hoverFocus(options: HoverFocusOptions = {}): Feature {
  return focusing(options, false);
}

/** hoverFocus() over a bar chart's columns, which lights one bar: under the pointer, in its column, or at a link's x. */
export const columnFocus = (options: HoverFocusOptions) => focusing(options, true);

function focusing(options: HoverFocusOptions, columns: boolean): Feature {
  reachIn('hoverFocus', options.reach);
  return kinded('hoverFocus', chart => {
    const reach = () => reachOf(chart, options.reach);
    const point: Internals['focus'] = (group, row) =>
      chart.focusBy ? chart.focusBy.pointer(group, row) : chart.focus(group, row);
    const light = (focus: () => void, at?: Bar) =>
      lightBar(chart, chart.focusBy?.pinned() ? undefined : at, focus);
    const hide = (quiet: boolean) => light(() => !quiet && point(null));
    if (options.mode === 'nearest')
      return follows(chart, {
        mode: 'nearest',
        reach,
        show({ px, py, hit }, quiet) {
          if (quiet) return;
          // An error bar ignores a focused row, so the bar or dot under its stem is focused in its place.
          const { mark, row } = (hit.mark.type === 'errorBars' && chart.hit(px, py, 0, isStem)) || hit;
          const at = row === undefined ? undefined : { mark, row };
          light(() => point(mark.group ?? null, at), at);
        },
        hide,
      });
    const lit = { reach: () => reach() ?? FOCUS_PX, columns };
    focusers.set(chart, lit);
    const following = follows(chart, {
      mode: 'x',
      from: options,
      reach,
      // Without the box's pick, the bar under the pointer is still picked before any reader moves the focus.
      hits: () => columns || chart.marks().some(recolours),
      show(at, quiet) {
        if (quiet) return;
        const [group, bar] = groupAt(chart, at, lit.reach(), columns);
        light(() => point(group, bar), bar);
      },
      hide,
    });
    return {
      ...following,
      destroy() {
        if (focusers.get(chart) === lit) focusers.delete(chart);
        following.destroy();
      },
    };
  });
}
