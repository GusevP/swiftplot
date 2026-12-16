import { idOf } from '../chart.js';
import type { Feature, Internals, Mark } from '../types.js';
import { lightBar } from './hoverFocus.js';
import { loupes, reread } from './pointing.js';

export type FocusingOptions = {
  /** Whether the set is lit over what the pointer or the legend focuses. @default false */
  pin?: boolean;
};

/** focusing()'s feature, and what gives it other series to light. */
export type Focusing = Feature & {
  /** Lights these series in place of the last ones, `null` for none. */
  set(ids: readonly string[] | null, options?: FocusingOptions): void;
};

type Given = { ids: readonly string[]; pin: boolean };
type Hover = { by: string; group: string | null; row?: { mark: Mark; row: number } };
type Lit = readonly [true, (k: Mark) => boolean];
type Tiers = {
  sets: Map<object, Given>;
  hovers: Hover[];
  /** How many focusing() are installed: with none, each focus replaces the last, as on a chart without focusBy. */
  users: number;
  pinned?: boolean;
  lit?: [key: string, lit: Lit];
};

const charts = new WeakMap<Internals, Tiers>();

/** The sets to light, read when one changes and not on every report of the pointer. */
function gather(t: Tiers) {
  const union = (pin: boolean) => {
    const of = [...t.sets.values()].filter(s => s.pin === pin);
    return of.length ? new Set(of.flatMap(s => s.ids)) : undefined;
  };
  const pinned = union(true);
  const ids = pinned ?? union(false);
  t.pinned = !!pinned;
  if (!ids) return void (t.lit = undefined);
  const key = JSON.stringify([...ids].sort());
  // One test per set, so that focus() sees the same set as no change.
  if (t.lit?.[0] !== key) t.lit = [key, [true, k => ids.has(idOf(k)!)]];
}

function apply(chart: Internals, t: Tiers) {
  const hover = t.pinned ? undefined : t.hovers.at(-1);
  chart.focus(hover?.group ?? null, hover?.row, t.lit?.[1]);
}

function tiersOf(chart: Internals): Tiers {
  const had = charts.get(chart);
  if (had) return had;
  const tiers: Tiers = { sets: new Map(), hovers: [], users: 0 };
  charts.set(chart, tiers);
  // The last to focus is lit; when it lets go, the one before it is lit again.
  const by =
    (name: string): Internals['focus'] =>
    (group, row) => {
      const was = tiers.hovers.find(h => h.by === name);
      // A writer that says again what it focuses keeps its place: the pointer repeats itself on every move.
      if (!was || was.group !== group || was.row?.mark !== row?.mark || was.row?.row !== row?.row) {
        tiers.hovers = tiers.users ? tiers.hovers.filter(h => h !== was) : [];
        if (group !== null || row) tiers.hovers.push({ by: name, group, row });
      }
      apply(chart, tiers);
    };
  chart.focusBy = { legend: by('legend'), pointer: by('pointer'), pinned: () => !!tiers.pinned };
  return tiers;
}

/** Whether a mark is in the pinned sets of the chart's focusing(), while any is pinned; none while none is. */
export const pinnedTest = (chart: Internals) => {
  const t = charts.get(chart);
  return t?.pinned ? t.lit?.[1][1] : undefined;
};

/**
 * Routes the legend's and the pointer's focus through the chart's tiers, so a focusing() installed later starts from
 * what they focus. Until one is, and after the last goes, each focus replaces the last as without it.
 */
export const track = (chart: Internals) => void tiersOf(chart);

/**
 * Lights several series at once, by the ids `hidden` uses, with `dim` below 1: an id no series has is ignored, and a
 * list that names none, `[]` too, dims every series. What the pointer or the legend focuses is lit in its place
 * while it lasts, unless the set is pinned. Of several in `use`, the pinned sets are lit together, and else the others.
 */
export function focusing(ids: readonly string[] | null = null, options: FocusingOptions = {}): Focusing {
  let now = { ids, pin: !!options.pin };
  const writer = {};
  const on = new Set<Internals>();
  const put = (chart: Internals, t: Tiers) => {
    const was = pinnedTest(chart);
    if (now.ids) t.sets.set(writer, { ids: now.ids, pin: now.pin });
    else t.sets.delete(writer);
    gather(t);
    // A pin takes the pointer's bar out of its `hoverColor`, and letting go gives it back.
    lightBar(chart, t.pinned ? undefined : t.hovers.find(h => h.by === 'pointer')?.row, () =>
      apply(chart, t),
    );
    // The loupe's focus and the bold row are chosen within the pinned set, so a still pointer is read again.
    if (loupes.has(chart) && pinnedTest(chart) !== was) reread(chart);
  };
  const feature = ((chart: Internals) => {
    const tiers = tiersOf(chart);
    tiers.users++;
    on.add(chart);
    put(chart, tiers);
    return {
      destroy() {
        on.delete(chart);
        if (!--tiers.users) tiers.hovers = tiers.hovers.slice(-1);
      },
    };
  }) as Focusing;
  feature.set = (ids, options = {}) => {
    now = { ids, pin: !!options.pin };
    for (const chart of on) put(chart, charts.get(chart)!);
  };
  return feature;
}
