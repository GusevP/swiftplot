import type { Internals } from '../types.js';

/** The height in CSS pixels a feature needs, from the plot's left edge and width; asked on every layout. */
type Space = (left: number, width: number) => number;

const rooms = new WeakMap<HTMLElement, { top?: Space; bottom?: Space }>();

/** Keeps room above or below the plot, one feature a side: `reserve()` has a single slot, which the sides share. */
export function keepRoom(chart: Internals, side: 'top' | 'bottom', space: Space) {
  const sides = rooms.get(chart.root) ?? {};
  rooms.set(chart.root, sides);
  sides[side] = space;
  chart.reserve((margin, width) => {
    margin.top += sides.top?.(margin.left, width) ?? 0;
    margin.bottom += sides.bottom?.(margin.left, width) ?? 0;
  });
}
