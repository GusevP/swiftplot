import type { Internals, Margin } from '../types.js';

/** What a side needs, and what puts on the page what it measured, where that layout is the one that counts. */
export type Measured = { room: number; commit: () => void };
/** Measures a side for these margins and this width of the plot, writing nothing; `named` where names fill the right. */
type Measure = (margin: Margin, width: number, named: boolean) => number | Measured;

/** One way to stand on the right: the room it adds to the margins, and whether it fits once the other sides have theirs. */
export type Candidate = {
  widen: (margin: Margin) => void;
  fits: (margin: Margin) => boolean;
  commit: () => void;
};
/** What stands on the right: the ways it could, the first that fits taken, and what takes it away where none does. */
export type Right = {
  candidates: (margin: Readonly<Margin>) => readonly Candidate[];
  clear: () => void;
  /** Reads its texts again, for the next update() to write, and gives whether they now need a layout. */
  reread?: () => boolean;
};

type Sides = { top?: Measure; bottom?: Measure; right?: Right; pending?: (() => void)[] };

// By root, as a feature may be handed a wrapper of the chart.
const rooms = new WeakMap<HTMLElement, Sides>();

/** Has the names on the right read their texts again: true where one outgrew its room, which a layout then has to widen. */
export const outgrown = ({ root }: Internals) => !!rooms.get(root)?.right?.reread?.();

/**
 * Shares `reserve()` between one feature above the plot, one below, which is asked last and sees the room above, and
 * one on its right. Gives what commits the last layout's choice, for the feature's update() to call before it reads any.
 */
export function keepRoom(chart: Internals, side: 'top' | 'bottom', measure: Measure): () => void;
export function keepRoom(chart: Internals, side: 'right', right: Right): () => void;
export function keepRoom(chart: Internals, side: 'top' | 'bottom' | 'right', of: Measure | Right) {
  const sides = rooms.get(chart.root) ?? {};
  rooms.set(chart.root, sides);
  Object.assign(sides, { [side]: of });
  chart.reserve(margin => {
    const { right } = sides;
    for (const c of [...(right?.candidates(margin) ?? []), undefined]) {
      const m = { ...margin };
      c?.widen(m);
      const width = chart.size().width - m.left - m.right;
      const commits: (() => void)[] = [];
      for (const k of ['top', 'bottom'] as const) {
        const got = sides[k]?.(m, width, !!c) ?? 0;
        m[k] += typeof got === 'number' ? got : got.room;
        if (typeof got !== 'number') commits.push(got.commit);
      }
      if (c && !c.fits(m)) continue;
      // What comes is put on the page before what goes, which hands it the keyboard focus.
      if (c) commits.unshift(c.commit);
      else if (right) commits.push(right.clear);
      sides.pending = commits;
      Object.assign(margin, m);
      return;
    }
  });
  return () => {
    const commits = sides.pending;
    sides.pending = undefined;
    for (const commit of commits ?? []) commit();
  };
}
