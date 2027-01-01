import type { Align, Aligning, Axis, Resolved, Room, Span } from '../types.js';
import { resolve as bare } from './bare.js';

const share = ([lo, hi]: Span) => -lo / (hi - lo);
const towards = ([lo, hi]: Span, f: number): Span => {
  const r = f / (1 - f);
  return -lo < r * hi ? [-r * hi, hi] : [lo, -lo / r];
};
/** Both spans widened to take in zero at one height, or undefined where that would move an end in `fixed`. */
const zeroed = (y: Span, y2: Span, fixed: [boolean, boolean][], lead = 0): [Span, Span] | undefined => {
  // A reversed span is negated, which keeps zero and its height, so the rest works on ascending spans.
  const turned = [y, y2].map(([lo, hi]) => lo > hi);
  const turn = (s: Span, i: number): Span => (turned[i] ? [-s[0], -s[1]] : s);
  const given = [y, y2].map(turn);
  const pair = given.map(([lo, hi]): Span => [Math.min(lo, 0), Math.max(hi, 0)]) as [Span, Span];
  const [fy, f2] = pair.map(share) as [number, number];
  const inside = (f: number) => f > 0 && f < 1;
  const [first, then] = lead ? [f2, fy] : [fy, f2];
  const t = inside(first) ? first : inside(then) ? then : 0.5;
  const out =
    fy === f2 ? pair : (pair.map((s, i) => ((i ? f2 : fy) === t ? s : towards(s, t))) as [Span, Span]);
  const moved = out.some((s, i) => s.some((v, end) => v !== given[i]![end] && fixed[i]![end]));
  return moved ? undefined : (out.map(turn) as [Span, Span]);
};
const ends = (domain: Axis['domain']): [boolean, boolean] =>
  typeof domain === 'string'
    ? [false, false]
    : [typeof domain[0] === 'number', typeof domain[1] === 'number'];
const zeroAligned = (
  c: Aligning,
  y: Span,
  y2: Span,
  room: Room,
  given: (boolean | undefined)[] = [],
): [Resolved, Resolved] | undefined => {
  const both = zeroed(
    y,
    y2,
    (['y', 'y2'] as const).map((k, i): [boolean, boolean] =>
      given[i] ? [true, true] : ends(c.axis(k).domain),
    ),
    given[1] && !given[0] ? 1 : 0,
  );
  return (
    both &&
    ((['y', 'y2'] as const).map((k, i) =>
      c.resolve({ ...c.axis(k), domain: both[i]! }, c.extentOf(k), room),
    ) as [Resolved, Resolved])
  );
};

/**
 * For `y2: { align: sharedZero }`: zero at the same height on y and y2, each widened to take it in. A number given
 * in `domain` is never moved, and it waits while either axis has a window of its own; both axes must be linear.
 */
export const sharedZero: Align = Object.freeze({
  check(o) {
    for (const k of ['y', 'y2'] as const) {
      const a = o[k];
      // oxlint-disable-next-line typescript/unbound-method -- compared, not called
      if (a?.scale && a.scale !== bare && ('tickList' in a || 'room' in a || !('tickWhole' in a)))
        throw new Error(
          'room' in a
            ? `y2.align sharedZero does not apply with room for rules on ${k}`
            : 'tickWhole' in a || (a as { wrapped?: unknown }).wrapped === bare
              ? `y2.align sharedZero does not apply with a tick list on ${k}`
              : `y2.align sharedZero needs a linear ${k}, not log(), time() or band()`,
        );
    }
  },
  scale(c, room) {
    const { fits, wholes } = c;
    const of = { y: c.extentOf('y'), y2: c.extentOf('y2') };
    const raw = { y: c.resolve(c.axis('y'), of.y, room), y2: c.resolve(c.axis('y2'), of.y2, room) };
    const [y, y2] = zeroAligned(c, [raw.y.lo, raw.y.hi], [raw.y2.lo, raw.y2.hi], room) ?? [raw.y, raw.y2];
    let ys = c.fitted('y', room, of.y, y);
    let ys2 = c.fitted('y2', room, of.y2, y2);
    fits.y.plain = [raw.y.lo, raw.y.hi];
    fits.y2.plain = [raw.y2.lo, raw.y2.hi];
    const own = (k: 'y' | 'y2', s: Resolved) => !fits[k].fitted && s !== wholes[k];
    if (own('y', ys) || own('y2', ys2)) {
      if (!fits.y.given && ys === wholes.y) ys = raw.y;
      if (!fits.y2.given && ys2 === wholes.y2) ys2 = raw.y2;
    } else if (ys !== wholes.y || ys2 !== wholes.y2) {
      // An axis shown whole holds still, so the span onViewChange reports for it reads back unchanged.
      const held = [fits.y.given || ys === wholes.y, fits.y2.given || ys2 === wholes.y2];
      const [a, b] = zeroAligned(c, [ys.lo, ys.hi], [ys2.lo, ys2.hi], room, held) ?? [ys, ys2];
      if (!held[0]) ys = a;
      if (!held[1]) ys2 = b;
    }
    return [ys, ys2];
  },
  fit(c, y, y2) {
    const { fits } = c;
    if (y.own || y2.own) {
      const shown = (s: typeof y, k: 'y' | 'y2'): Span =>
        s.given || s.moved ? s.span : [...(fits[k].plain ?? s.span)];
      return { y: shown(y, 'y'), y2: shown(y2, 'y2') };
    }
    const again =
      (y.moved || y2.moved) && zeroAligned(c, y.span, y2.span, fits.y.fit!.room, [!y.moved, !y2.moved]);
    if (!again) return { y: y.span, y2: y2.span };
    const [a, b] = again;
    return { y: y.moved ? [a.lo, a.hi] : y.span, y2: y2.moved ? [b.lo, b.hi] : y2.span };
  },
});
