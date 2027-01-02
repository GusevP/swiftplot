import { fixed } from '../scale.js';
import type { Axis, Span } from '../types.js';
import { stepped } from './ticked.js';

type Scale = NonNullable<Axis['scale']>;
type Roomed = Axis & { room?: string; within?: Scale; fed?: boolean };

const resolve: Scale = (axis, extent, ...rest) => {
  const { room, within, fed } = axis as Required<Roomed>;
  let s = within(axis, extent, ...rest);
  if (fixed(axis.domain)) return s;
  const { lo, hi } = s;
  let of = extent();
  // With no data the core gives 0 to 1, or a bar its base alone; once the rows have left, the extent they had.
  if (!fed && !of[0] && (!of[1] || of[1] === 1)) return s;
  if (of[0] === of[1]) of = [lo, hi];
  const off = (v: number) => Math.max(lo - v, v - hi, 0);
  for (const v of room
    .split(',')
    .map(Number)
    .sort((a, b) => off(a) - off(b))) {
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
 * each while it spans at most twice what it does for the data alone. A window is shown as asked, and an axis
 * that is not `fed` has no room before its first data.
 */
export const roomed = (axis: Roomed, v: number, fed: boolean): Axis =>
  ({
    ...axis,
    // As text, since the core compares the fields of an axis by identity.
    room: (axis.room ? axis.room + ',' : '') + v,
    fed,
    // oxlint-disable-next-line typescript/unbound-method -- called with the axis, as the core does
    within: axis.within ?? axis.scale ?? stepped,
    scale: resolve,
  }) as Axis;
