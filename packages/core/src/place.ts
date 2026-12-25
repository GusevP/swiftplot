/** CSS pixels between a point and the box beside it. */
export const GAP = 12;

/** Whether a box goes before a point at p, as past the middle of the room. */
export const before = (p: number, room: number) => p > room / 2;

export const along = (p: number, size: number, room: number) =>
  Math.max(0, Math.min(before(p, room) ? p - GAP - size : p + GAP, room - size));

type Bounds = { readonly width: number; readonly height: number };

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
  bounds: Bounds,
): { left: number; top: number } {
  return { left: along(px, w, bounds.width), top: along(py, h, bounds.height) };
}

const next = (p: number, room: number) => (before(p, room) ? `${p - GAP}px - 100%` : `${p + GAP}px`);
const within = (left: string, top: string, { width, height }: Bounds) =>
  `translate(clamp(0px, ${left}, ${width}px - 100%), clamp(0px, ${top}, ${height}px - 100%))`;
const orZero = (p: number) => (Number.isFinite(p) ? p : 0);

/** beside() with px and py as given: from one not finite the browser drops the transform and the box stays where it was. */
export const besideRaw = (px: number, py: number, bounds: Bounds) =>
  within(next(px, bounds.width), next(py, bounds.height), bounds);

/**
 * The CSS `transform` that puts a box where the built-in tooltip would be for the point px, py: where `place()` puts it,
 * with no measuring, so a box that changes size stays placed. The box is absolutely positioned at `left: 0; top: 0` of the
 * chart's overlay and has no other transform. px and py are CSS pixels from the chart's top left corner, as in
 * `onHover`; one that is not finite, as the y of a hover from a linked chart, is read as 0. `bounds` is the layout
 * `onLayout` gives, or a width and height.
 */
export function beside(px: number, py: number, bounds: Bounds): string {
  return besideRaw(orZero(px), orZero(py), bounds);
}

/**
 * As `beside()`, with the box centred on px and 12 px above py, or below it where py is in the upper half of `bounds`.
 * It is kept inside them, so a box higher than the room on its side covers the point.
 */
export function above(px: number, py: number, bounds: Bounds): string {
  return within(`${orZero(px)}px - 50%`, next(orZero(py), bounds.height), bounds);
}
