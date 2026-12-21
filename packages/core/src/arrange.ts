import { noHit, silenced } from './marks/noHit.js';
import type { Arranger, Mark } from './types.js';

type Laid = Map<string, { members: Mark[]; drawn: Mark[] }>;

const same = (a: readonly Mark[], b: readonly Mark[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

/**
 * Lays out a chart's arranged marks: the shown members of each key together, by the first one's `lay`, in listed order;
 * what a member noHit() made is drawn as noHit() draws it.
 * A mark with `arrange` gives this as `arrange.arranger`.
 */
export const arranger: Arranger = () => {
  // What arranged marks are drawn as, kept while the shown members of their key stay the same.
  let laid: Laid = new Map();
  let declared = new Map<Mark, Mark>();
  let every: [readonly Mark[], Mark[]] | undefined;
  const arrange = (shown: readonly Mark[]) => {
    const next: Laid = new Map();
    for (const k of shown) {
      if (!k.arrange) continue;
      const g = next.get(k.arrange.key);
      if (g) g.members.push(k);
      else next.set(k.arrange.key, { members: [k], drawn: [] });
    }
    for (const [key, g] of next) {
      const was = laid.get(key);
      g.drawn =
        was && same(was.members, g.members)
          ? was.drawn
          : g.members[0]!.arrange!.lay(g.members).map((d, i) => (silenced(g.members[i]!) ? noHit(d) : d));
    }
    const taken = new Map<string, number>();
    const list = shown.map(k => {
      const g = k.arrange && next.get(k.arrange.key);
      if (!g) return k;
      const i = taken.get(k.arrange!.key) ?? 0;
      taken.set(k.arrange!.key, i + 1);
      return g.drawn[i]!;
    });
    return { list, next };
  };
  return {
    show(shown, replaced, moved, marks) {
      if (every && !same(every[0], marks)) every = undefined;
      const { list, next } = arrange(shown);
      if (list.some(k => k.gl && !k.gl.webgl)) throw new Error('Mark.gl needs webgl');
      const drawn = new Set([...next.values()].flatMap(g => g.drawn));
      for (const [key, g] of laid) {
        const now = next.get(key);
        g.drawn.forEach((d, i) => {
          if (drawn.has(d)) return;
          // The mark that now draws the same member, or the member its update replaced, moves from this one.
          const member = g.members[i]!;
          let nth = g.members.slice(0, i).filter(k => k === member).length;
          const j =
            now?.members.findIndex(k => (k === member || replaced.get(k) === member) && nth-- === 0) ?? -1;
          const to = j < 0 ? undefined : now!.drawn[j]!;
          if (to) replaced.set(to, d);
          moved(d, to);
        });
      }
      laid = next;
      declared = new Map([...next.values()].flatMap(g => g.drawn.map((d, i) => [d, g.members[i]!])));
      return list;
    },
    all(marks) {
      if (!every || !same(every[0], marks)) every = [marks, arrange(marks).list];
      return every![1];
    },
    of: drawn => declared.get(drawn),
  };
};
