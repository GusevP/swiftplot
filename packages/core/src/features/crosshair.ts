import type { Feature } from '../types.js';
import { kinded, without } from './kinds.js';
import { follows } from './pointing.js';
import { reachOf } from './pointer.js';
import { readDots } from './readDots.js';
import type { Grouped } from './tooltip.js';
import { unprinted } from './unprinted.js';

export type CrosshairOptions = {
  /** `'x'`: a line at the pointer's x. `'nearest'`: none. Give the mode of the tooltip beside it. @default 'x' */
  mode?: 'x' | 'nearest';
};

/**
 * A dashed line down the plot, in the theme's `muted`, at the x of the pointer, a pinned point, the app's `pointer` or
 * the point a11y()'s keys chose. It needs no `tooltip()`.
 */
export function crosshair(options: CrosshairOptions = {}): Feature {
  return crossing(options);
}

/**
 * crosshair(), and with `box` an easy chart's: the line stands at the x the text `options` snaps to, as its tooltip
 * reads it, with a dot where each line is read there, and goes with the box past its reach or out of the plot.
 */
export function crossing(options: CrosshairOptions | Grouped, box?: Grouped): Feature {
  if (options.mode === 'nearest') return without('crosshair');
  return kinded('crosshair', chart => {
    const cross = chart.layer('div', 'display:none;border-left:1px dashed');
    unprinted.add(cross);
    const restyle = () => {
      cross.style.borderLeftColor = chart.theme().muted;
    };
    restyle();
    const dots = box && readDots(chart);
    const show = (px: number) => {
      const { top, bottom } = chart.margin();
      Object.assign(cross.style, {
        display: '',
        left: `${px}px`,
        top: `${top}px`,
        height: `${chart.size().height - top - bottom}px`,
      });
    };
    const hide = () => {
      cross.style.display = 'none';
      dots?.hide();
    };
    const following = follows(
      chart,
      box
        ? {
            mode: 'x',
            from: options as { snap?: (x: number) => number },
            reach: () => reachOf(chart, box.reach),
            show(at) {
              // The pointer's own px where the x is its own, which xPx(xValue(px)) can miss by an ulp.
              const px = at.x === chart.xValue(at.px) ? at.px : chart.xPx(at.x);
              const { left, right } = chart.margin();
              const end = chart.size().width - right;
              // A row on the plot's edge can land an ulp past it.
              if (px < left - 1e-6 || px > end + 1e-6) hide();
              else {
                const kept = Math.min(Math.max(px, left), end);
                show(kept);
                dots!.show(at, kept);
              }
            },
            hide,
          }
        : { mode: 'plot', show, hide },
    );
    return {
      ...following,
      update() {
        restyle();
        following.update();
      },
      destroy() {
        following.destroy();
        cross.remove();
        dots?.destroy();
      },
    };
  });
}
