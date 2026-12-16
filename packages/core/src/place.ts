/** CSS pixels between a point and the box beside it. */
export const GAP = 12;

/** Whether a box goes before a point at p, as past the middle of the room. */
export const before = (p: number, room: number) => p > room / 2;

export const along = (p: number, size: number, room: number) =>
  Math.max(0, Math.min(before(p, room) ? p - GAP - size : p + GAP, room - size));

/**
 * Where the built-in tooltip would put a box w wide and h high, its borders included, for the point px, py: 12 px right
 * of it and below, left of it past the middle of `bounds` and above it past their middle, and kept inside them. A box
 * larger than they are starts at 0. All are CSS pixels from the chart's top left corner, as in `onHover`; `bounds` is the
 * layout `onLayout` gives, or a width and height.
 */
export function place(
  px: number,
  py: number,
  w: number,
  h: number,
  bounds: { readonly width: number; readonly height: number },
): { left: number; top: number } {
  return { left: along(px, w, bounds.width), top: along(py, h, bounds.height) };
}
