import type { Col, Mark, NullableCol } from '../types.js';
import { dots } from './dots.js';
import { quiet } from './noHit.js';

/** A dot on a line's last value: the last row of `y` that is a finite number. */
export type LastDotOptions = {
  /** The x of each row, the line's own. */
  x: Col;
  /** The y of each row, the line's own; a row whose y is not a finite number is passed over. */
  y: NullableCol;
  /** The dot's CSS colour. */
  color: string;
  /** The dot's radius in CSS pixels. @default 3 */
  r?: number;
  /** The y axis the line is drawn on. @default 'y' */
  yAxis?: 'y' | 'y2';
  /** The line's group, or its label where it has no group, so the dot is focused, dimmed and hidden with it. */
  group?: string;
};

/** The last row whose y is a finite number, or -1 for none. */
export const lastAt = (y: NullableCol) => {
  let at = y.length - 1;
  while (at >= 0 && !Number.isFinite(y[at])) at--;
  return at;
};

/**
 * A dot on a line's last value, as the easy charts' `sparkline: { last: true }` draws: a `dots()` mark of one row that
 * answers no pointer and is no row of a series. With no row that has a value it draws nothing.
 */
export function lastDot(o: LastDotOptions): Mark {
  const { x, y, color, r = 3, yAxis, group } = o as LastDotOptions & { y: Col };
  const at = lastAt(y);
  const one = (c: Col) => (at < 0 ? [] : [c[at]!]);
  const { gl: _, ...m } = dots({ x: one(x), y: one(y), r: [r], color, yAxis, group });
  return { ...quiet(m), options: o };
}
