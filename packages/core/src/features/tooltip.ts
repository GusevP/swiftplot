import { context } from '../blank.js';
import { isDark } from '../paint.js';
import { besideRaw } from '../place.js';
import { reachIn } from '../shared.js';
import type { Feature, Hit, Internals, Mark } from '../types.js';
import { nearest, type Cell, type Interval, type Words } from './describe.js';
import type { HoverFocusOptions } from './hoverFocus.js';
import type { ReadDots } from './readDots.js';
import { kinded } from './kinds.js';
import { pixelOf, reachOf } from './pointer.js';
import { bolds, follows, litAt, loupes, pxAt, readAt, xTexts, type ByX, type SnapOn } from './pointing.js';
import { fader, unprinted } from './unprinted.js';

/** A tooltip at the pointer: a row for each visible, labelled line, area or bar at its x, or the text for what is nearest it. */
export type TooltipOptions =
  /** A row for each labelled line, area or bar not hidden, at the pointer's x; a band gives its thickness. */
  (
    | {
        /** Shows each labelled line, area and bar that is not hidden, at the pointer's x. */
        mode: 'x';
        /**
         * The first line of the tooltip, for the x at the pointer. On a band axis x is the index of the category the
         * pointer is in, and the category comes second.
         */
        title: (x: number, category?: string) => string;
        /**
         * A mark's value as text, after its label, for its y on the axis it is drawn against; label is the mark's label.
         * `null` leaves its row out of the box and the live region; the table still writes the value.
         */
        value: (y: number, axis: 'y' | 'y2', label: string) => string | null;
        /** The x to read the title and the marks at, such as the nearest row's, from the one at the pointer, both in the marks' space. */
        snap?: (x: number) => number;
        /**
         * Rows put under the marks' rows, such as a total, each written as text with no swatch. Given x as the title
         * is, and every mark read there, its row shown or left out. Anything but a list adds none.
         */
        after?: (x: number, series: TooltipSeries[]) => { label: string; value: string }[];
      }
    /**
     * x and y are where the mark says it was hit, y being the row's own value where it has one on y; a hit whose value
     * is on x, as a lying bar's or a level error bar's is, gives its place on y. row is its row there.
     */
    | {
        /** Shows what is nearest the pointer, within `reach` (20 CSS pixels by default), or a dot the pointer is inside. */
        mode: 'nearest';
        /**
         * The tooltip's text, from the label of the mark or part hit, its x and y, and its row: a string, or a title and
         * rows that the box draws as a bold title over a label and a value a row. The live region reads the title, then
         * "label: value" a row, and the table's one column holds those lines. Each part is written as text.
         */
        text: (label: string, x: number, y: number, row?: number) => string | TooltipText;
      }
  ) & {
    /**
     * How far from the pointer, in CSS pixels, a mark answers, `Infinity` for anywhere in the plot and nothing
     * outside it, where any other reach goes no further than 20. A dot is measured to its centre, a bar and a tick to
     * their drawn edge, 0 inside, a line to its stroke; an error bar answers within 4 px of its strokes at any reach. In
     * mode `'x'` the tooltip shows nothing where the x it reads is farther than this from the pointer's; left out, it
     * reads at any distance, and in mode `'nearest'` within 20. Anything but a number from 0 up throws.
     */
    reach?: number;
    /**
     * The value of a mark with none at the pointer: in mode `'x'` a line's gap, where `null` leaves its row out.
     * Anything but a string or null throws.
     * @default '–'
     */
    missing?: string | null;
  };

/** A tooltip text of a title and rows, each a label and its value. */
export type TooltipText = { title?: string; rows: { label: string; value: string }[] };

/** A mark the tooltip reads at x, as `after` is given it: its value in real units, null for a gap, and whether its row is shown. */
export type TooltipSeries = { label: string; y: number | null; axis: 'y' | 'y2'; visible: boolean };

type Mode<M> = Extract<TooltipOptions, { mode: M }>;
/** TooltipOptions whose formatters also get the mark's group, which tells apart marks of one label. */
export type Grouped =
  | (Omit<Mode<'x'>, 'value'> & {
      /**
       * row is the mark's row read, when one row is; -1 when the value is no one row's. In a table, or at a focused row,
       * paired gives the row each mark of a group shows on the same line, -1 where it shows none, and undefined for a mark not there.
       * size is given for a band's thickness: the larger of its edges, which says how exact the thickness is; slack, how
       * many times less exact it is where its edges are interpolated between rows.
       */
      value: (
        y: number,
        axis: 'y' | 'y2',
        label: string,
        group: string,
        row?: number,
        paired?: (group: string) => number | undefined,
        size?: number,
        slack?: number,
      ) => string | null;
      /** A value the tooltip leaves out as the table and "passed over" write it; String without. */
      plain?: (y: number, axis: 'y' | 'y2') => string;
      /** The x axis's title, which heads x in a table. */
      xLabel?: () => string;
      /** An easy chart's own `snap`, which stands in place of one. */
      snapOn?: SnapOn;
      /** Takes the x read where an app's title stands in for this one's, so the values still read at it. */
      note?: (x: number) => void;
      /** A mark's error bar at its row i in x order, as xsOf() and sampleOf() read them; undefined without both ends. */
      spans?: (mark: Mark, i: number) => Interval | undefined;
      /** The words round an error bar's ends and the table's headers of them; the library's without. */
      interval?: () => Words;
      /** The dots where the lines are read, drawn by the crosshair beside an easy chart's box. */
      dots?: (chart: Internals) => ReadDots;
    })
  | (Omit<Mode<'nearest'>, 'text'> & {
      text: (
        label: string,
        x: number,
        y: number,
        row: number | undefined,
        group: string,
        axis?: 'y' | 'y2',
        hit?: Hit & { mark: Mark },
      ) => string | TooltipText;
      /** The values the text holds, each under its header, from the same arguments. */
      cells?: (label: string, x: number, y: number, row: number | undefined, group: string) => Cell[];
      /** In a table, rows of different labels with the same key share a line; without it, or where it answers undefined, each row has its own. */
      key?: (x: number, row: number | undefined) => number | undefined;
      /** Whether the rows run down the chart, as lying bars' categories do: up and down arrows step them. */
      lying?: () => boolean;
      /** A hit's x as the text writes it, from its x in real units, its row and the hit, which a loupe's caption takes. */
      xTitle?: (x: number, row: number | undefined, hit?: Hit & { mark: Mark }) => string;
      /** A hit's value as the text writes it, from its value in real units on the axis its `valueAxis` declares, that axis, its row, group and the hit, which a loupe's badge takes. */
      valueText?: (
        value: number,
        axis: 'x' | 'y' | 'y2',
        row: number | undefined,
        group: string,
        hit?: Hit & { mark: Mark },
      ) => string;
    });

/**
 * A line of the box: a title or a text across both columns, else a label and its value in a column each; `twin` keeps
 * room for the row in its other weight.
 */
type Row = {
  label?: string;
  value?: string;
  text?: string;
  color?: string;
  bold?: boolean;
  title?: string;
  twin?: boolean;
};

/** The reach of an app's tooltip options, once `reach`, `missing` and `after` are checked; `name` heads a throw. */
export const reachOfTip = (name: string, t: { reach?: unknown; missing?: unknown; after?: unknown }) => {
  const reach = reachIn(name, t.reach);
  if (t.missing != null && typeof t.missing !== 'string')
    throw new TypeError(`${name}: missing takes a string or null`);
  if (t.after !== undefined && typeof t.after !== 'function')
    throw new TypeError(`${name}: after takes a function`);
  return reach;
};

/** The app's formatters, called with the arguments they declare and no more. */
export const grouping = (t: TooltipOptions): Grouped => {
  const reach = reachOfTip('tooltip', t);
  const { missing } = t;
  return {
    ...(t.mode === 'x'
      ? {
          mode: 'x',
          title: (...given) => t.title(...given),
          value: (y, axis, label) => t.value(y, axis, label),
          ...(t.snap && { snap: (x: number) => t.snap!(x) }),
          ...(t.after && { after: (x: number, series: TooltipSeries[]) => t.after!(x, series) }),
        }
      : { mode: 'nearest', text: (label, x, y, row) => t.text(label, x, y, row) }),
    ...(reach !== undefined && { reach }),
    ...(missing !== undefined && { missing: missing as string | null }),
  };
};

/** The reach of the focus beside each chart's tooltip in mode 'nearest', which linked() reads in that mode. */
export const tipReach = new WeakMap<Internals, () => number | undefined>();
/** Each chart's tooltip text in mode 'nearest', whose reach a loupe by the nearest point reads. */
export const nearTexts = new WeakMap<Internals, Grouped>();

/**
 * A loupe's boxes beside a chart's tooltip: the wrapper, made at its first call, which holds, places and fades both,
 * and while the tooltip shows, its box and the point it is beside. `on` says whether the loupe goes beside the tooltip
 * now, which its `place` can change on a live chart; while it does not, the tooltip stands by itself.
 */
export type Pair = {
  wrap: () => HTMLElement;
  on: () => boolean;
  tip?: HTMLElement;
  at?: readonly [number, number];
};
/** Per chart with a loupe, the pair the tooltip's box goes into while it is on. */
export const pairs = new WeakMap<Internals, Pair>();

/** The tooltip's and the loupe's box, less its colours and the tooltip's padding. */
export const BOX = 'border:1px solid;border-radius:8px';
const PAD = 11;
const shadows = new WeakMap<Internals, [surface: string, shadow: string]>();
/** The box's shadow on the chart's surface: darker where the surface is dark, where the hairline carries the edge. */
export const shadowOf = (chart: Internals) => {
  const { surface } = chart.theme();
  let known = shadows.get(chart);
  if (known?.[0] !== surface) {
    const a = isDark(context(chart.canvas) ?? undefined, surface) ? [0.3, 0.5] : [0.06, 0.1];
    known = [surface, `0 1px 2px rgba(0,0,0,${a[0]}),0 4px 12px rgba(0,0,0,${a[1]})`];
    shadows.set(chart, known);
  }
  return known[1];
};

const given = new WeakMap<Feature, TooltipOptions>();
/** The feature, which `tipOf` then gives this text for. */
export const tipped = (feature: Feature, t: TooltipOptions): Feature => {
  given.set(feature, t);
  return feature;
};
/** The text a `tooltip()` or a `hover()` was given; none for another feature. */
export const tipOf = (feature: Feature) => given.get(feature);

export function tooltip(t: TooltipOptions): Feature {
  return tipped(grouped(grouping(t), t), t);
}

export function grouped(t: Grouped, from: HoverFocusOptions = t): Feature {
  return kinded('tooltip', chart => {
    const { doc } = chart;
    const tip = chart.layer(
      'div',
      `display:none;left:0;top:0;${BOX};padding:8px ${PAD}px;box-sizing:border-box;width:max-content;max-width:100%;max-height:100%;overflow:hidden;white-space:normal;overflow-wrap:anywhere;grid-template-columns:auto auto;column-gap:1em;align-items:baseline;z-index:100;font-weight:var(--swiftplot-tooltip-font-weight);font-size:var(--swiftplot-tooltip-font-size);font-style:var(--swiftplot-tooltip-font-style)`,
    );
    unprinted.add(tip);
    const restyle = () => {
      const { text, surface, border } = chart.theme();
      Object.assign(tip.style, {
        color: text,
        background: surface,
        borderColor: border,
        boxShadow: shadowOf(chart),
      });
    };
    restyle();
    const { style } = tip;
    const fade = fader(chart, tip, 'grid');
    const inside = () => tip.parentNode !== chart.root;
    /** The pair while it is on, the box freed of what placed it alone, or none, the box back in the chart as it was made. */
    const paired = () => {
      const pair = pairs.get(chart);
      if (pair?.on()) {
        if (!inside()) {
          fade.settle();
          Object.assign(style, { transform: '', opacity: '', visibility: '', transition: '' });
        }
        return pair;
      }
      if (inside()) {
        if (pair?.tip === tip) {
          if (!pair.at) style.display = 'none';
          pair.tip = pair.at = undefined;
        }
        Object.assign(style, { position: 'absolute', flex: '', maxWidth: '100%', maxHeight: '100%' });
        tip.parentElement?.before(tip);
      }
      return undefined;
    };
    const show = (x: number, y: number, rows: Row[]) => {
      const { width, height } = chart.size();
      const { border } = chart.theme();
      // A twin shares its row's cells, so every cell of the box is placed where a twin is.
      const placed = rows.some(r => r.twin);
      const swatched = (e: HTMLElement, color: string | undefined) => {
        if (!color) return;
        // A flex row, as the line may break after an inline swatch and leave it alone above the text.
        e.style.cssText = 'display:flex;align-items:baseline';
        const swatch = e.appendChild(doc.createElement('span'));
        swatch.setAttribute('aria-hidden', 'true');
        swatch.style.cssText =
          'flex:none;width:0.6em;height:0.6em;margin-right:0.4em;border-radius:1px;outline:1px solid;outline-offset:-1px;forced-color-adjust:none';
        swatch.style.backgroundColor = chart.color(color);
        swatch.style.outlineColor = border;
      };
      tip.replaceChildren(
        ...rows.map((r, n) => {
          const e = doc.createElement('div');
          const at = (c: HTMLElement, column: string) => {
            if (placed) Object.assign(c.style, { gridRow: String(n + 1), gridColumn: column });
            return c;
          };
          if (r.label !== undefined) {
            e.style.display = 'contents';
            const cells = (bold: boolean) => {
              const first = doc.createElement('div');
              swatched(first, r.color);
              first.append(String(r.label));
              const value = doc.createElement('div');
              // break-word keeps a number whole; a length, not a percentage, caps its column 3em short of the box's content.
              value.style.cssText = `text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:break-word;max-width:calc(${width - 2 * (PAD + 1)}px - 3em)`;
              value.append(String(r.value ?? ''));
              if (bold) first.style.fontWeight = value.style.fontWeight = 'bold';
              return [at(first, '1'), at(value, '2')];
            };
            e.append(...cells(!!r.bold));
            // The twin is bold where the row is not, so the grid keeps room for the row at either weight.
            if (r.twin)
              for (const c of cells(!r.bold)) {
                c.setAttribute('aria-hidden', 'true');
                c.style.visibility = 'hidden';
                e.append(c);
              }
          } else {
            swatched(e, r.color);
            e.style.gridColumn = '1 / -1';
            at(e, '1 / -1').append(String(r.title ?? r.text ?? ''));
          }
          if (r.title !== undefined)
            Object.assign(e.style, {
              fontWeight: 'var(--swiftplot-tooltip-title-font-weight, bold)',
              fontSize: 'var(--swiftplot-tooltip-title-font-size)',
              fontStyle: 'var(--swiftplot-tooltip-title-font-style)',
            });
          return e;
        }),
      );
      const pair = paired();
      if (pair) {
        if (pair.tip !== tip) {
          // The box held before is left showing only while its own tooltip still does, which holds the anchor.
          if (!pair.at && pair.tip) pair.tip.style.display = 'none';
          pair.wrap().prepend(tip);
          pair.tip = tip;
        }
        Object.assign(style, {
          position: 'static',
          flex: 'none',
          maxWidth: `${width}px`,
          maxHeight: `${height}px`,
          display: 'grid',
        });
        pair.at = [x, y];
      } else {
        fade.appear();
        style.transform = besideRaw(x, y, { width, height });
      }
    };
    const hide = () => {
      const was = inside();
      const pair = paired();
      if (!pair) {
        // The wrapper placed it, so it has no place of its own to fade out at.
        if (was) style.display = 'none';
        fade.conceal();
      } else if (pair.tip === tip) pair.at = undefined;
      else style.display = 'none';
    };
    const reach = () => from.reach;
    if (t.mode === 'nearest') {
      tipReach.set(chart, reach);
      nearTexts.set(chart, t);
    }
    const by: ByX | undefined = t.mode === 'x' ? { text: t, from } : undefined;
    if (by) xTexts.set(chart, by);
    const following = follows(
      chart,
      t.mode === 'nearest'
        ? {
            mode: 'nearest',
            reach: () => reachOf(chart, t.reach),
            show({ hit }) {
              const { text, title, rows, color } = nearest(chart, t, hit);
              const { px, py } = pixelOf(chart, hit);
              show(
                px,
                py,
                rows
                  ? [
                      ...(title === undefined ? [] : [{ title, color }]),
                      ...rows.map((r, i) => (i || title !== undefined ? r : { ...r, color })),
                    ]
                  : [{ text, color }],
              );
            },
            hide,
          }
        : {
            mode: 'x',
            from,
            reach: () => reachOf(chart, t.reach),
            // The bar under the pointer, whose row is bold, is picked before any reader moves the focus.
            hits: bolds,
            show(at) {
              const { title, rows, series } = readAt(chart, t, at);
              at.series = series;
              const focus = loupes.get(chart)?.(at);
              const on = litAt(chart, at, focus);
              show(pxAt(chart, at), chart.margin().top, [
                { title },
                // A bar's row is bold for the bar the pointer is in, if of any loupe's focus; a series' for the focus.
                ...rows.map(({ mark, row, ...r }) =>
                  mark
                    ? {
                        ...r,
                        twin: true,
                        bold: row === undefined ? mark === focus : mark === on?.mark && row === on.row,
                      }
                    : r,
                ),
              ]);
            },
            hide,
          },
    );
    return {
      ...following,
      update() {
        restyle();
        following.update();
      },
      destroy() {
        if (tipReach.get(chart) === reach) tipReach.delete(chart);
        if (nearTexts.get(chart) === t) nearTexts.delete(chart);
        if (by && xTexts.get(chart) === by) xTexts.delete(chart);
        following.destroy();
        fade.settle();
        tip.remove();
      },
    };
  });
}
