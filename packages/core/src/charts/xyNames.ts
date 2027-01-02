import { endNames, type EndNames } from '../features/endNames.js';
import { insideNames } from '../features/insideNames.js';
import type { Axis, Feature, Mark } from '../types.js';
import { on } from './build.js';
import type { Context } from './controller.js';
import { asChart, checkFormat, numberOptions, textFormat } from './defaults.js';
import type { Base, EndText, InsideText } from './types.js';
import type { Drawing, Placed } from './xyShared.js';

/** What the shared builder hands the names at the ends. */
type Naming = {
  margin: Base['margin'];
  rotate: number | undefined;
  /** The second y axis, where the chart has one that is not hidden. */
  y2: Axis | undefined;
  /** The radius of the dots drawn on the series. */
  radius: number;
  /** As the app gave it: its `toggle` holds for the names too, and left out it gives way to them. */
  legend: Base['legend'];
  /** The series as plotted, and with their real values. */
  ys: Placed[];
  totals: Placed[];
  formatOn: Drawing['formatOn'];
};

/** What writes the names, and what points it at this build's series. */
type Writing = {
  marks: Mark[];
  feature: Feature;
  adopt: () => void;
  features: { names: unknown[]; yields?: boolean; several?: boolean; legend?: object | false };
};

const PARTS = ['name', 'value'];
const LISTED = "'name', 'value' or a list of them, each once";
const partsOf = (given: unknown, wrong: string): unknown[] => {
  const parts: unknown[] = Array.isArray(given) ? [...given] : [given];
  if (!parts.length || new Set(parts).size < parts.length || parts.some(k => !PARTS.includes(k as string)))
    throw new Error(wrong);
  return parts;
};

/** `text` of a line or an area chart, checked at every build; undefined where it writes nothing. */
export function textAtEnds(
  name: string,
  text: unknown,
  locale: Base['locale'],
  memo: Context['memo'],
  stack?: boolean,
) {
  if (text == null || text === false) return undefined;
  const shaped = numberOptions(text) && !Array.isArray(text) ? (text as EndText | InsideText) : undefined;
  const at: unknown = shaped?.at ?? undefined;
  if (at !== undefined && (at !== 'inside' || name !== 'areaChart' || !stack))
    throw new Error(`${name}: text.at takes 'inside', on an areaChart with stack`);
  for (const [k, v] of Object.entries(shaped ?? {}))
    if (v != null && k !== 'show' && k !== 'format' && k !== 'at')
      throw new Error(`${name}: text.${k} is not an option. Pass show or format.`);
  const show: unknown = shaped ? shaped.show : text === true ? undefined : text;
  const given = shaped?.format ?? undefined;
  // checkFormat lets a list through, as bars have always taken one; null is what it refuses.
  asChart(name, () => checkFormat(Array.isArray(given) ? null : given));
  const format = textFormat(name, given, locale, memo);
  const inside = (fails: boolean) => {
    if (at && fails)
      throw new Error(
        `${name}: text.at 'inside' writes names alone. Leave out format, and show or pass 'name'.`,
      );
  };
  inside(!!given);
  if (show === false) return undefined;
  const parts =
    show == null
      ? at
        ? ['name']
        : PARTS
      : partsOf(
          show,
          shaped
            ? `${name}: text.show takes false, ${LISTED}`
            : `${name}: text takes ${LISTED}. For words of your own, use notes, or the text of rules or zones.`,
        );
  const [named, valued] = PARTS.map(k => parts.includes(k)) as [boolean, boolean];
  inside(valued);
  if (at)
    return {
      format,
      last: () => -Infinity,
      place: (): Writing => ({
        marks: [],
        feature: insideNames,
        adopt() {},
        features: { names: [at] },
      }),
    };
  return {
    format,
    /** The last x of all series, hidden ones too, where an x axis of numbers ends. */
    last: (ys: readonly Placed[]) => Math.max(...ys.map(r => r.x[r.x.length - 1] ?? -Infinity)),
    /** The mark and the feature that write them, kept across builds, and what points the two at this build's series. */
    place({ margin = {}, rotate, y2, radius, legend, ys, totals, formatOn }: Naming): Writing {
      const yields = named && legend === undefined;
      const toggle = (legend as Exclude<typeof legend, boolean>)?.toggle;
      const ref = memo<{ current?: EndNames }>('names.given', [], () => ({}));
      const exact = (side: keyof typeof margin) => margin[side] !== undefined;
      const now: EndNames = {
        series: new Map(
          ys.map((r, i) => [r.name, { ys: r.y, totals: totals[i]!.y, format: format ?? formatOn(r.yAxis) }]),
        ),
        name: named,
        value: valued,
        top: exact('top'),
        bottom: exact('bottom'),
        rotate,
        y2: y2 && { titled: !!y2.label && y2.title !== false },
        radius,
      };
      const { mark, feature } = memo('names', [toggle], () => endNames(() => ref.current!, toggle));
      return {
        marks: ys.length ? [mark] : [],
        feature,
        adopt: () => void (ref.current = now),
        // Whatever the number of series now, as an update can bring a second to a chart that keeps its features.
        features: {
          names: [named, valued, toggle],
          yields,
          several: named,
          ...(named && { legend: yields ? {} : on(legend) }),
        },
      };
    },
  };
}
