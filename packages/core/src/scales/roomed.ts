import { fixed } from '../scale.js';
import type { Axis, Span } from '../types.js';
import { stepped } from './ticked.js';

type Scale = NonNullable<Axis['scale']>;
type Roomed = Axis & { room?: number[]; within?: Scale };

const resolve: Scale = (axis, extent, ...rest) => {
  const { room, within } = axis as Required<Roomed>;
  let s = within(axis, extent, ...rest);
  if (fixed(axis.domain)) return s;
  const { lo, hi } = s;
  let of = extent();
  if (of[0] === of[1]) of = [lo, hi];
  const off = (v: number) => Math.max(lo - v, v - hi, 0);
  for (const v of [...room].sort((a, b) => off(a) - off(b))) {
    const next: Span = [Math.min(of[0], v), Math.max(of[1], v)];
    if (v < s.lo || v > s.hi) {
      const wide = within(axis, () => next, ...rest);
      // A hair over twice, as 0.8 - 0.2 is more than twice 0.5 - 0.2.
      if (wide.hi - wide.lo > 2.000001 * (hi - lo)) continue;
      s = wide;
    }
    of = next;
  }
  return s;
};

/**
 * `axis` with room for one more value, in the marks' space: it fits the data and then its values, the nearest first,
 * each while it spans at most twice what it does for the data alone. A window is shown as asked.
 */
export const roomed = (axis: Roomed, v: number): Axis =>
  ({
    ...axis,
    room: [...(axis.room ?? []), v],
    // oxlint-disable-next-line typescript/unbound-method -- called with the axis, as the core does
    within: axis.within ?? axis.scale ?? stepped,
    scale: resolve,
  }) as Axis;
