import { equal } from '../equal.js';
import { noting, read, type Keyed, type NoteAxes } from '../features/notes.js';
import type { Context } from './controller.js';
import { asChart } from './defaults.js';

/**
 * The `notes` of an easy chart, checked at every build and put on its `axes`: the list, and the feature that writes it,
 * kept across builds. `drawn` is whether the chart has rows, as without any it writes none.
 */
export function notesOn(name: string, given: unknown, axes: NoteAxes, drawn: boolean, memo: Context['memo']) {
  const list = asChart(name, () => read(given ?? [], axes)).map(n => {
    const [k, y] = n.y2 === undefined ? (['y', n.y] as const) : (['y2', n.y2] as const);
    // JSON alone writes a Date as its ISO string, NaN and Infinity alike; String() leaves out a Date's milliseconds.
    const typed = Object.values(n).map((v: unknown) => [typeof v, String(v), Number(v)]);
    return { ...n, x: axes.x.at(n.x), [k]: axes[k]!.at(y), key: JSON.stringify(typed) } as Keyed;
  });
  const shown = drawn ? list : [];
  const last = memo('notes', [], () => ({ ...noting([]), list: [] as Keyed[] }));
  return {
    list: shown,
    feature: last.feature,
    adopt() {
      // A list set again has kept no side.
      if (equal(last.list, shown)) return;
      last.set((last.list = shown));
    },
  };
}
