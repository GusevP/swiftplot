import type { Feature } from '../types.js';
import { kinded, marked } from './kinds.js';
import { follows } from './pointing.js';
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
  if (options.mode === 'nearest') return marked(['crosshair'], () => ({ destroy() {} }));
  return kinded('crosshair', chart => {
    const cross = chart.layer('div', 'display:none;border-left:1px dashed');
    unprinted.add(cross);
    const restyle = () => {
      cross.style.borderLeftColor = chart.theme().muted;
    };
    restyle();
    const following = follows(chart, {
      mode: 'plot',
      show(px) {
        const { top, bottom } = chart.margin();
        Object.assign(cross.style, {
          display: '',
          left: `${px}px`,
          top: `${top}px`,
          height: `${chart.size().height - top - bottom}px`,
        });
      },
      hide() {
        cross.style.display = 'none';
      },
    });
    return {
      ...following,
      update() {
        restyle();
        following.update();
      },
      destroy() {
        following.destroy();
        cross.remove();
      },
    };
  });
}
