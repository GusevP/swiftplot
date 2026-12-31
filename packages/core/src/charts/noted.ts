import { equal } from '../equal.js';
import { laying, noting, read, type Keyed, type NoteAxes } from '../features/notes.js';
import type { Context } from './controller.js';
import { asChart } from './defaults.js';

/** A list of notes checked and put on the `axes`, each with a key of the chart that read it and what it was given as. */
const keyedOn = (name: string, given: unknown, axes: NoteAxes) =>
  asChart(name, () => read(given, axes)).map(n => {
    const [k, y] = n.y2 === undefined ? (['y', n.y] as const) : (['y2', n.y2] as const);
    // JSON alone writes a Date as its ISO string, NaN and Infinity alike; String() leaves out a Date's milliseconds.
    const typed = Object.values(n).map((v: unknown) => [typeof v, String(v), Number(v)]);
    return { ...n, x: axes.x.at(n.x), [k]: axes[k]!.at(y), key: name + JSON.stringify(typed) } as Keyed;
  });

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
export function notesOn(name: string, given: unknown, axes: NoteAxes, drawn: boolean, memo: Context['memo']) {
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
