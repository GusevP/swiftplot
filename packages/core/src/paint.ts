import { rgba } from './gl.js';
import { light } from './theme.js';

/**
 * Eight colours for eight series, to be given out in this order: the order is what keeps
 * neighbours apart for colour-blind readers, and each has a contrast of 3:1 on white.
 */
export const palette = [
  '#0891b2',
  '#7c3aed',
  '#db2777',
  '#2563eb',
  '#d97706',
  '#c026d3',
  '#059669',
  '#4f46e5',
];

/** The same eight hues in the same order, each with a contrast of 3:1 on `dark.surface`. */
export const paletteDark = [
  '#0891b2',
  '#8b5cf6',
  '#ec4899',
  '#3b82f6',
  '#d97706',
  '#d946ef',
  '#059669',
  '#6366f1',
];

/** A stop is a CSS colour, or a number for the mark's own colour at that opacity. */
export type Gradient = {
  from: string | number;
  to: string | number;
  toward: 'down' | 'up' | 'right' | 'left';
};
/** What a shape is filled or a line drawn with: a CSS colour, or two blended across the mark. */
export type Paint = string | Gradient;

/**
 * A blend of two stops in a direction on the screen: gradient(0.4, 0) fades a mark's own colour out downwards.
 * @param from The first stop: a CSS colour, or a number for the mark's own colour at that opacity.
 * @param to The second stop, given as `from` is.
 * @param toward The way the blend runs on the screen, from `from` to `to`; 'down' when left out.
 */
export const gradient = (
  from: string | number,
  to: string | number,
  toward: Gradient['toward'] = 'down',
): Gradient => ({ from, to, toward });

/** The brand's blend, cyan to violet, left to right. */
export const brand = gradient('#06b6d4', '#8b5cf6', 'right');

/**
 * The two stops as red, green, blue and opacity from 0 to 1, in the order the direction runs on
 * screen; `based` keeps them as given, for a blend that runs to a baseline whichever way that lies.
 */
export function stops(ctx: CanvasRenderingContext2D, g: Gradient, color: string, based = false) {
  const own = rgba(ctx, color);
  const both = [g.from, g.to].map(stop =>
    typeof stop === 'number' ? [own[0]!, own[1]!, own[2]!, (own[3] ?? 1) * stop] : rgba(ctx, stop),
  );
  return !based && (g.toward === 'up' || g.toward === 'left') ? both.reverse() : both;
}

/**
 * What to fill or stroke with on the canvas, given a box of device pixels: left, top, right and
 * bottom. With `turn`, the level of a baseline, an upright blend starts at the box's far end, or
 * at both ends when the baseline is between them, and reaches its second stop at the baseline.
 */
export function painter(ctx: CanvasRenderingContext2D, paint: Paint | undefined, color: string) {
  if (paint === undefined || typeof paint === 'string') return () => paint ?? color;
  const upright = paint.toward === 'down' || paint.toward === 'up';
  const [plain, based] = [false, true].map(given =>
    stops(ctx, paint, color, given).map(
      ([red, green, blue, a]) =>
        `rgba(${Math.round(red! * 255)},${Math.round(green! * 255)},${Math.round(blue! * 255)},${a})`,
    ),
  );
  return ([l, t, r, b]: number[], turn?: number) => {
    // A box that is not a number, such as a bar at zero on a log axis, draws nothing, and a gradient for it would throw.
    if (!Number.isFinite(upright ? t! + b! : l! + r!)) return plain![0]!;
    const made = upright ? ctx.createLinearGradient(0, t!, 0, b!) : ctx.createLinearGradient(l!, 0, r!, 0);
    if (upright && turn !== undefined) {
      made.addColorStop(0, based![0]!);
      made.addColorStop(Math.min(1, Math.max(0, (turn - t!) / (b! - t! || 1))), based![1]!);
      made.addColorStop(1, based![0]!);
    } else {
      made.addColorStop(0, plain![0]!);
      made.addColorStop(1, plain![1]!);
    }
    return made;
  };
}

const luminance = (rgb: number[]) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => {
    const c = rgb[i]!;
    return sum + k * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);

/**
 * What a label inside a shape is written in, by the shape's colour painted at `opacity` over `surface`: white,
 * or the light theme's text where that has the higher contrast; undefined, the theme's text, for a shape with
 * no fill. Known per call.
 */
export function inkOn(ctx: CanvasRenderingContext2D, surface: string) {
  const ink = luminance(
    light.text
      .slice(1)
      .split('')
      .map(h => parseInt(h + h, 16) / 255),
  );
  const known = new Map<string, string | undefined>();
  const judge = (color: string, opacity: number) => {
    // A colour the canvas cannot read, such as 'none', leaves the fill before it in place.
    const read = (before: string) => ((ctx.fillStyle = before), (ctx.fillStyle = color), ctx.fillStyle);
    const css = read('#000');
    if (css !== read('#fff')) return undefined;
    // A stand-in for a canvas (jsdom, happy-dom, a mock) may read back no colour, or have no pixel for rgba() to read.
    if (typeof css !== 'string') return '#fff';
    let own: number[];
    let back: number[];
    try {
      [own, back] = [rgba(ctx, color), rgba(ctx, surface)];
    } catch {
      return '#fff';
    }
    // A mock that keeps a colour as given returns '#fff' from fillStyle, which rgba() reads as no number.
    if (![...own, ...back].every(Number.isFinite)) return '#fff';
    const a = own[3]! * opacity;
    if (!a) return undefined;
    const l = luminance(own.map((c, i) => c * a + back[i]! * (1 - a)));
    // WCAG's contrast of the ink, (l + 0.05) / (ink + 0.05), against white's, 1.05 / (l + 0.05); a tie stays white.
    return (l + 0.05) ** 2 > 1.05 * (ink + 0.05) ? light.text : '#fff';
  };
  return (color: string, opacity = 1) => {
    const key = `${opacity} ${color}`;
    if (!known.has(key)) known.set(key, judge(color, opacity));
    return known.get(key);
  };
}
