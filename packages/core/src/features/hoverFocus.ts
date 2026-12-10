import type { Feature, Internals } from '../types.js';
import { kinded } from './kinds.js';
import { follows, type Along } from './pointing.js';

export type HoverFocusOptions = {
  /**
   * `'x'`: the line within 30 CSS pixels of the pointer at its x, else the area it is in, else the bar or dot under it.
   * `'nearest'`: what is nearest the pointer, within 20 CSS pixels, or a dot it is inside. Give the mode of the tooltip
   * beside it.
   * @default 'x'
   */
  mode?: 'x' | 'nearest';
  /** In mode 'x', the x to read the marks at, from the one at the pointer, both in the marks' space: the tooltip's own `snap`. */
  snap?: (x: number) => number;
};

const FOCUS_PX = 30;

/** The group to light in mode 'x', or null for none. */
function groupAt(chart: Internals, { px, py, key, samples }: Along): string | null {
  if (key) return key.mark.group ?? null;
  if (py === undefined) return null;
  // A line within reach of the pointer is focused before the filled mark the pointer is in, and of
  // several filled marks the thinnest there, so each of overlapping areas has a part that picks it.
  let near = FOCUS_PX;
  let line: string | undefined;
  let fill: string | undefined;
  let thin = Infinity;
  for (const [k, s] of samples) {
    const on = chart.yAxis(k);
    if (s === undefined || k.group === undefined) continue;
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
  // A mark that answers the pointer where it is, such as a bar, is focused where neither applies.
  return line ?? fill ?? chart.hit(px, py, 0, 'errorBars')?.mark.group ?? null;
}

/**
 * Focuses the series, or the one bar, dot or slice of a single series, under the pointer, a pinned point, the app's
 * `pointer` or the point a11y()'s keys chose: with `dim` below 1 the rest is drawn at that share of its opacity. It needs
 * no `tooltip()`; beside one, give it the same `mode` and `snap`.
 */
export function hoverFocus(options: HoverFocusOptions = {}): Feature {
  return kinded('hoverFocus', chart => {
    const hide = (quiet: boolean) => {
      if (!quiet) chart.focus(null);
    };
    return follows(
      chart,
      options.mode === 'nearest'
        ? {
            mode: 'nearest',
            show({ px, py, hit }, quiet) {
              if (quiet) return;
              // An error bar ignores a focused row, so the bar or dot under its stem is focused in its place.
              const { mark, row } =
                (hit.mark.type === 'errorBars' && chart.hit(px, py, 0, 'errorBars')) || hit;
              chart.focus(mark.group ?? null, row === undefined ? undefined : { mark, row });
            },
            hide,
          }
        : {
            mode: 'x',
            from: options,
            show(at, quiet) {
              if (!quiet) chart.focus(groupAt(chart, at));
            },
            hide,
          },
    );
  });
}
