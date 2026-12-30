import { lying } from '../marks/bar.js';
import { num } from '../marks/common.js';
import type { Mark, NullableCol } from '../types.js';
import { xsOf } from './describe.js';

/**
 * The place of each row of a mark that has rows: its `rows`, else its one x, else its first x as long as its rows; on y,
 * the category of each bar lying down, and none for another mark.
 */
export const rowXs = (k: Mark, onY: boolean): NullableCol => {
  if (onY) {
    if (!lying(k)) return [];
    const [a, b] = k.channels.y;
    return Float64Array.from(a!, (_, i) => Math.round((num(a!, i) + num(b!, i)) / 2));
  }
  const xs = xsOf(k);
  const first = k.channels.x[0];
  return xs.length || !first || first.length !== k.points ? xs : first;
};
