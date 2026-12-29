import type { Edge, Hold, Solve, Span } from '../types.js';
import { hull } from './common.js';

/** The edge of a hull with the largest f, which along a hull rises and then falls. */
export const most = (cs: Edge[], f: (c: Edge) => number) => {
  let lo = 0;
  let hi = cs.length - 1;
  while (lo < hi) {
    const i = (lo + hi) >> 1;
    if (f(cs[i]!) < f(cs[i + 1]!)) lo = i + 1;
    else hi = i;
  }
  return cs[lo];
};

// One map a side: a reach may hand the same arrays to both, and the sides keep different ends.
const built = [new WeakMap<number[][], Edge[]>(), new WeakMap<number[][], Edge[]>()];
const hullOf = (s: number[][], side: 0 | 1) => {
  let h = built[side]!.get(s);
  if (!h) built[side]!.set(s, (h = hull(s[0]!, s[1]!, side ? u => u > 0 : u => u < 1)));
  return h;
};

/**
 * Edges bind as tick text does. A pass that binds one may cut another, so the passes repeat while a margin moves; what
 * the edges add stops at half the plot the other margins leave, which keeps a plot to draw.
 */
export const solve: Solve = (hold, reaches, axis, w, [a0, b0], free, low = [], high = []) => {
  const room = Math.max(0, w - a0 - b0) / 2;
  const run = (near: Span[]) => {
    // An edge at the far end binds no margin on its own side, and on a hull it would hide those below it.
    const hulls = reaches.flatMap(r => {
      const [l, h] = r.edges(axis, near, free);
      return l[0].length || h[0].length ? [[hullOf(l, 0), hullOf(h, 1)]] : [];
    });
    const more: Parameters<Hold>[5] = hulls.length
      ? (side, f) => hulls.flatMap(h => most(h[side]!, f) ?? [])
      : undefined;
    let g: Span = [a0, b0];
    for (let pass = 0, was = ''; pass < 8 && g.join() !== was; pass++) {
      was = g.join();
      g = hold(w, g, free, low, high, more);
    }
    return [g, g[0] - a0 + g[1] - b0] as const;
  };
  // The margins only grow, so while they stay under the cap an edge that reaches less far than its place lies from its
  // end of the chart, at the narrowest plot the cap allows, never binds. Past the cap each side's share counts: all are asked.
  let [g, grown] = run([
    [a0, w - b0 - room],
    [w - a0 - room, b0],
  ]);
  if (grown > room)
    [g, grown] = run([
      [0, 0],
      [0, 0],
    ]);
  return grown > room ? [a0 + room * ((g[0] - a0) / grown), b0 + room * ((g[1] - b0) / grown)] : g;
};
