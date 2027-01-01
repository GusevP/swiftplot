import { equal } from '../equal.js';
import { alongOf, laying, noting, read, type Keyed, type NoteAxes } from '../features/notes.js';
import { upTo } from '../marks/common.js';
import type { Context } from './controller.js';
import { asChart } from './defaults.js';
import type { Series } from './fields.js';
import { PREVIOUS } from './xyShared.js';

type SeriesRead = {
  /** The series as drawn, each with its x ascending. */
  ys: readonly Series[];
  /** Whether a series' row has a value of its own that its axis can plot. */
  text: { valued: (id: string, row: number) => boolean };
  /** The series as read: laid out as long bars or a stack, one has a single row at each x, the last of several. */
  assigned: { ys: readonly Series[] };
  /** What stands in each slot of bars. */
  bars: { slots: ArrayLike<number> } | undefined;
  /** Given on a chart whose earlier series is there only while it has rows. */
  compare: unknown;
};
/** The axes of an easy chart, and what the notes on a series are read by where it takes them. */
export type ChartAxes = Pick<NoteAxes, 'x' | 'y' | 'y2'> & { on?: SeriesRead | false };

/** A note's row in its series, or why it has none. */
const rowOn = (n: Keyed, axes: ChartAxes, { ys, text, assigned, bars }: SeriesRead, what: string) => {
  const along = alongOf(axes);
  const at = axes[along].at(n[along]);
  const xOf = (list: readonly Series[]) => list.find(r => r.name === n.series)?.x ?? [];
  const x = xOf(ys);
  const own = xOf(assigned.ys);
  const value = bars ? bars.slots[at] : at;
  const row = upTo(x, at) - 1;
  const { indexOf, lastIndexOf } = Array.prototype;
  const why =
    x[row] !== at
      ? 'no row'
      : x[row - 1] === at || indexOf.call(own, value) !== lastIndexOf.call(own, value)
        ? 'more than one row'
        : !text.valued(n.series!, row) && 'no value';
  const lost = why && `${what} is not drawn, as ${n.series} has ${why} at ${along} ${String(n[along])}`;
  return { [along]: at, ...(lost ? { lost } : { row }) };
};

/** A list of notes checked and put on the `axes`, each with a key of the chart that read it and what it was given as. */
const keyedOn = (name: string, given: unknown, axes: ChartAxes) => {
  const { on } = axes;
  const ids = on ? on.ys.map(r => r.name) : [];
  const series = on
    ? { ids: on.compare && ids.length === 1 ? [...ids, PREVIOUS] : ids, lone: !!on.compare || ids.length < 2 }
    : undefined;
  return asChart(name, () => read(given, { ...axes, series })).map((n: Keyed, i) => {
    const [k, y] = n.y2 === undefined ? (['y', n.y] as const) : (['y2', n.y2] as const);
    // JSON alone writes a Date as its ISO string, NaN and Infinity alike; String() leaves out a Date's milliseconds.
    const typed = Object.values(n).map((v: unknown) => [typeof v, String(v), Number(v)]);
    const key = name + JSON.stringify(typed);
    return (
      on && n.series !== undefined
        ? { ...n, ...rowOn(n, axes, on, `${name}: notes[${i}]`), key }
        : { ...n, x: axes.x.at(n.x), [k]: axes[k]!.at(y), key }
    ) as Keyed;
  });
};

/** Hands a build's list over as it is adopted, unless it is equal to the last. */
const adopting =
  <T extends Keyed[] | undefined>(last: { list: T; set(list: T): void }, list: T) =>
  () => {
    if (!equal(last.list, list)) last.set((last.list = list));
  };

/**
 * The `notes` of an easy chart, checked at every build and put on its `axes`: the list, and the feature that writes it,
 * kept across builds. `drawn` is whether the chart has rows, as without any it writes none.
 */
export function notesOn(
  name: string,
  given: unknown,
  axes: ChartAxes,
  drawn: boolean,
  memo: Context['memo'],
) {
  const list = keyedOn(name, given ?? [], axes);
  const shown = drawn ? list : [];
  const last = memo('notes', [], () => ({ ...noting([]), list: [] as Keyed[] }));
  return { list: shown, feature: last.feature, adopt: adopting(last, shown) };
}

/**
 * The `notes` of mount(), checked at every build: `door`, put before the app's `use`, lays them over the notes() listed
 * there, or over `own` where there is none. Left out, a listed one has its own list again.
 */
export function notesOver(name: string, given: unknown, axes: NoteAxes, memo: Context['memo']) {
  const list = given == null ? undefined : keyedOn(name, given, axes);
  const last = memo('notes', [], () => ({
    ...laying(),
    own: noting([]).feature,
    list: undefined as Keyed[] | undefined,
  }));
  return { door: last.feature, own: last.own, adopt: adopting(last, list) };
}
