import type { Internals, Margin } from '../types.js';

type Space = (margin: Margin, width: number) => number;

// By root, as a feature may be handed a wrapper of the chart.
const rooms = new WeakMap<HTMLElement, { top?: Space; bottom?: Space }>();

/** Shares `reserve()` between one feature above the plot and one below, which is asked last and sees the room above. */
export function keepRoom(chart: Internals, side: 'top' | 'bottom', space: Space) {
  const sides = rooms.get(chart.root) ?? {};
  rooms.set(chart.root, sides);
  sides[side] = space;
  chart.reserve((margin, width) => {
    margin.top += sides.top?.(margin, width) ?? 0;
    margin.bottom += sides.bottom?.(margin, width) ?? 0;
  });
}
