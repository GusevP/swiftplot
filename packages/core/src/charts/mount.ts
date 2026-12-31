import { accessible } from '../features/a11y.js';
import { animate, type AnimateOptions } from '../features/animate.js';
import { kindsOf, preset } from '../features/kinds.js';
import { table } from '../features/table.js';
import { grouping, tipOf, type Grouped, type TooltipOptions } from '../features/tooltip.js';
import type { ClickReport, HoverReport, PointerReport } from '../features/onHover.js';
import type { GeometryReport } from '../features/geometry.js';
import type { SnapOn } from '../features/pointing.js';
import type { LayoutReport } from '../features/onLayout.js';
import type { NoteOptions } from '../features/notes.js';
import type { Feature, Internals, Options } from '../types.js';
import { recolours } from '../marks/hovered.js';
import { asked, dimOf, featuresOf, fontsFor, hovers, live, loupeLive, loupeSaid, NUMBERS } from './build.js';
import { defaultTip } from './defaultTip.js';
import { create, PASSED, type Built, type Context, type EasyChart } from './controller.js';
import { needs, registry } from './registry.js';
import type { Axes, Base, Loupe } from './types.js';

export type Mount<P> = (el: HTMLElement, props: P) => EasyChart<P>;
export type BarePlotOptions = Omit<Options, 'theme' | 'focused'> &
  Pick<Base, 'theme' | 'reach' | 'focused' | 'sync'> & {
    /**
     * A tooltip at the pointer, the focus of what it names and, in mode `'x'`, the crosshair, as `use: [hover(tip)]`
     * gives, reading this text. A new tip of the same mode is read from then on and keeps the chart. A `tooltip()`,
     * `hoverFocus()` or `crosshair()` in `use` stands in place of this one's.
     */
    tooltip?: TooltipOptions;
    /**
     * Keyboard and screen-reader access, as `use: [a11y(tip)]` gives, reading this tooltip text. A new tip of the same
     * mode is read from then on and keeps the chart; give it here or in `use`, not both, which installs it twice.
     */
    a11y?: TooltipOptions;
    /**
     * A "View data" button, as `use: [table(tip, { label, x })]` gives, from this tooltip text or `{ tip, label, x }`.
     * A new tip of the same mode is read from then on and keeps the chart; give it here or in `use`, not both.
     */
    table?: TooltipOptions | { tip: TooltipOptions; label?: string; x?: string };
    /**
     * Called with the chart's geometry after the first paint and whenever the size, the margin, what an axis shows,
     * its ticks or its title change; also when it is set where there was none, but not for another function in its
     * place. Nothing is called while the chart has no room.
     */
    onLayout?: LayoutReport;
    /**
     * Called with where the chart drew each row once `import 'swiftplot/geometry'` is in the app: after the first
     * paint, after each change that moves a box or what it stands for, and when it is set where there was none, never for
     * a hover; with undefined once where the chart has no geometry any more. It comes after `onLayout`.
     */
    onGeometry?: GeometryReport;
    /**
     * Called for a click on the plot, but not for one that ends a drag: with what is within `reach` of it (20 px by
     * default) or a dot it is inside, or null, and the values at the click, y2 among them when there is a second axis.
     * While it is set, the cursor is a pointer over a hit. Where the tooltip reads by x the values have `rows`, as
     * `onClick(cb, { mode: 'x' })` gives them.
     */
    onClick?: ClickReport;
    /** Called as the user's pointer moves over the plot, and with null once as it leaves or a drag starts; never for update(). */
    onPointerChange?: PointerReport;
    /**
     * Called as the user's pointer, or the point a11y()'s keys chose, moves over the plot, and when what is under it
     * at rest changes, such as after a zoom or new data; with null once as it leaves the plot or a drag starts; also
     * when it is set where there was none. Nothing is called twice for the same pointer, hit and rows. Where the tooltip
     * reads by x the hover has `rows`, as `onHover(cb, { mode: 'x' })` gives them.
     */
    onHover?: HoverReport;
  };
/** The easy charts' defaults, each replaced by what is given here or listed in `use`. */
export type PlotOptions = Omit<BarePlotOptions, 'dim' | 'tooltip' | 'a11y'> &
  Loupe &
  Pick<Axes, 'navigator'> &
  Pick<Base, 'font'> & {
    /**
     * Text on the plot, as `use: [notes(list)]` writes it, with x, y and y2 in the marks' space, once
     * `import 'swiftplot/notes'` is in the app. A new list keeps the chart. It stands in place of the list of a
     * `notes()` in `use`, on this chart alone, which has its own again once this is left out.
     */
    notes?: readonly NoteOptions[];
    /**
     * `false` turns off every default below, so that only what is given is on.
     * @default true
     */
    defaults?: boolean;
    /**
     * Uncovers the marks when the chart appears, or fades them in with `enter: 'fade'`, and eases them when the data
     * changes; `false` turns it off. Nothing moves with reduced motion. An `animate()` in `use` stands in place of it.
     * @default true
     */
    animate?: boolean | AnimateOptions;
    /**
     * The opacity multiplier of the rest while the pointer or the legend lights a series or a bar; `false` dims nothing.
     * @default 0.3
     */
    dim?: number | false;
    /**
     * A tooltip at the pointer, on unless `false`. Left out, its text is the axes' own: in mode `'x'` over lines and areas
     * alone, with any rules, zones and error bars, a row for each that has a `label`, else `'nearest'`. Mode `'x'` reads
     * the row nearest the pointer's x, or the one whose step is under it where every line and area has `curve: 'step'`. An
     * update that adds other marks keeps it while a line or an area is left; with a bar, a box, a candle or a heatmap it
     * reads the nearest row on steps too. A new one of the same mode is read from then on and keeps the chart. A
     * `tooltip()` or a `hover()` in `use` stands in place of it, as a `hoverFocus()` and a `crosshair()` do of those
     * beside it.
     */
    tooltip?: TooltipOptions | false;
    /**
     * The dashed line at the pointer's x, where the tooltip's mode is `'x'`; `false` draws none.
     * @default true
     */
    crosshair?: boolean;
    /**
     * Keyboard and screen-reader access, on unless `false`. Left out, it reads the tooltip's text, also where the tooltip
     * is off; in mode `'x'` the keys step the lines and areas that have a `label`. An `a11y()` in `use` stands in place
     * of it.
     */
    a11y?: TooltipOptions | false;
  };

type Mode<M> = Extract<Grouped, { mode: M }>;
/** Text of the mode the tip has now, whose formatters call the tip read when they run. */
const current = (read: () => Grouped | undefined): Grouped => {
  const tip = <M>() => read() as Mode<M>;
  const text: Grouped =
    read()!.mode === 'x'
      ? {
          mode: 'x',
          title: (...given) => tip<'x'>().title(...given),
          value: (...given) => tip<'x'>().value(...given),
          snapOn: (x, px, chart) => {
            const { snap, snapOn } = tip<'x'>();
            return (snapOn ? snapOn(x, px, chart) : snap?.(x)) ?? x;
          },
        }
      : {
          mode: 'nearest',
          text: (...given) => tip<'nearest'>().text(...given),
          lying: () => !!tip<'nearest'>().lying?.(),
        };
  return Object.defineProperties(text, {
    reach: live(() => read()?.reach),
    missing: live(() => read()?.missing),
    after: live(() => (read() as Mode<'x'> | undefined)?.after),
    xTitle: live(() => (read() as Mode<'nearest'> | undefined)?.xTitle),
    valueText: live(() => (read() as Mode<'nearest'> | undefined)?.valueText),
  });
};

/** What a door adds to the options it passes on: the texts read and the features reading them. */
type Added = {
  options?: Partial<Options> & { notes?: undefined };
  tip?: Grouped;
  said?: Grouped;
  /** The text whose mode `sync` reads, whether or not a tooltip shows it. */
  text?: Grouped;
  /** The x of the row read at x, undefined with none: the key `sync` sends in mode 'x'. */
  rowKey?: SnapOn<number | undefined>;
  features: unknown;
  /** The mode a tooltip with no text of the app's own has over these marks, whether or not it shows one. */
  mode?: Grouped['mode'];
  /** Under the app's own, as a chart has one painter: the last to ask for it. */
  first?: () => Feature[];
  install(tip: Grouped | undefined, said: Grouped | undefined): Feature[];
  adopt?: () => void;
};

/** plot() behind the easy charts' controller: an update sends the core only the options that changed. */
function open(
  name: string,
  el: HTMLElement,
  options: PlotOptions,
  /** The door's fonts() where it takes `font`: fontsFor, passed in so that mountBare() bundles none. */
  fonted: typeof fontsFor | undefined,
  /** Told the build the chart holds. It keeps nothing itself: a failed update goes back by holding that build again. */
  add: (props: PlotOptions, context: Context, held?: Added) => Added,
): EasyChart<PlotOptions> {
  const use = options.use ?? [];
  let held: (Added & { shown?: Grouped }) | undefined;
  return create<PlotOptions>(
    el,
    options,
    (props, context) => {
      const {
        use: _,
        tooltip: tipped,
        a11y: _a,
        table: given,
        defaults: _d,
        animate: _n,
        crosshair: _c,
        loupe: louped,
        navigator: _s,
        dim: _m,
        font,
        ...rest
      } = props;
      for (const k of PASSED) delete rest[k as keyof typeof rest];
      const f = fonted?.(name, font, context, use);
      const listed = given && ('tip' in given ? given : { tip: given });
      const added = { ...add(props, context, held), shown: listed && grouping(listed.tip) };
      const hold = () => {
        f?.adopt();
        held = added;
        added.adopt?.();
      };
      return {
        options: { ...(rest as Built['options']), ...added.options, theme: context.theme },
        text: added.text,
        rowKey: added.rowKey,
        rowsOf: () => ({ rows: true }),
        features: [
          added.tip?.mode,
          added.said?.mode,
          listed ? [listed.tip.mode, listed.label, listed.x] : false,
          added.features,
        ],
        texts: [tipped, listed && listed.tip, loupeSaid(louped)],
        adopt: hold,
        use: () => {
          hold();
          return [
            ...(f?.use ?? []),
            ...(added.first?.() ?? []),
            ...use,
            ...added.install(added.tip && current(() => held?.tip), added.said && current(() => held?.said)),
            ...(listed ? [table(current(() => held?.shown) as TooltipOptions, listed)] : []),
          ];
        },
      };
    },
    name,
  );
}

const listedIn = (use: Options['use']) => use?.map(tipOf).find(t => t);
const snapOf = (t: Grouped | undefined) => (t?.mode === 'x' ? t.snap : undefined);

/** `mount()` with no defaults: only what is given is on. */
export const mountBare: Mount<BarePlotOptions> = (el, options) => {
  const listed = listedIn(options.use);
  return open('mountBare', el, options, undefined, ({ tooltip: tipped, a11y: spoken, ...props }) => {
    const tip = tipped && grouping(tipped);
    const text = listed ? grouping(listed) : tip;
    return {
      ...('dim' in props && { options: { dim: props.dim as number | undefined } }),
      ...(tip && { tip }),
      ...(text && { text, rowKey: snapOf(text) }),
      ...(spoken && { said: grouping(spoken) }),
      features: false,
      install: (tip, said) => [
        ...(tip ? [preset(...hovers({ focus: true, tooltip: true, crosshair: true }, tip))] : []),
        ...(said ? [accessible(said)] : []),
      ],
    };
  });
};

/** The axes of the `notes` of mount(), all in the marks' space; one on a y2 that is not there is not drawn, as on plot(). */
const ON_PLOT = { x: NUMBERS, y: NUMBERS, y2: NUMBERS };
const textIn = (v: TooltipOptions | false | undefined) => (typeof v === 'object' && v ? v : undefined);

/** `plot()` as an easy chart: it animates, dims on hover, shows a tooltip and takes the keyboard, unless told not to. */
export const mount: Mount<PlotOptions> = (el, options) => {
  const listed = listedIn(options.use);
  const animated = !!options.use?.flatMap(kindsOf).includes('animate');
  let chart: Internals | undefined;
  const reached: Feature = c => {
    chart = c;
    return { destroy() {} };
  };
  return open('mount', el, options, fontsFor, (props, context, held) => {
    for (const k of ['loupe', 'navigator'] as const) {
      if (!asked('mount', k, props[k])) continue;
      if ((props.frame ?? 'axes') !== 'axes') throw new Error(`mount: ${k}: needs frame 'axes'`);
      needs('mount', k, k);
    }
    if (props.notes != null) needs('mount', 'notes', 'notes');
    const noted = registry.notesOver?.('mount', props.notes, ON_PLOT, context.memo);
    const [loupe, keep] = loupeLive(props.loupe, context);
    const on = props.defaults !== false;
    const wants = (v: unknown) => (v == null ? on : v !== false);
    const given = listed ?? textIn(props.tooltip);
    const own = defaultTip(props, () => chart?.marks() ?? props.marks, context, held?.mode === 'x');
    const tip = given ? grouping(given) : own;
    const spoken = textIn(props.a11y);
    const said = spoken ? grouping(spoken) : tip;
    const tooltip = wants(props.tooltip);
    const f = featuresOf(
      {
        tooltip,
        dim: on ? props.dim : (props.dim ?? false),
        hoverColor: props.marks.some(recolours) ? '' : undefined,
        crosshair: props.crosshair ?? (on || tooltip),
        loupe,
        navigator: props.navigator,
        a11y: wants(props.a11y),
        animate: props.animate ?? on,
      },
      0,
    );
    return {
      // Kept from the core here, as a line in open() would be in mountBare() too.
      options: { notes: undefined, ...((on || props.dim !== undefined) && { dim: dimOf(props) }) },
      ...((f.focus || f.tooltip || f.crosshair || f.loupe) && { tip }),
      ...(f.a11y && { said }),
      text: tip,
      rowKey: given ? snapOf(tip) : own.rowKey,
      features: { ...f, notes: !!noted },
      mode: own.mode,
      adopt: () => {
        keep();
        noted?.adopt();
      },
      first: () => [...(noted ? [noted.door] : []), ...(f.animate && !animated ? [animate(f.animate)] : [])],
      install: (shows, says) => {
        const made = [
          ...hovers(f, shows!),
          ...(f.a11y ? [accessible(says!)] : []),
          // Left out by preset() beside a notes() in `use`.
          ...(noted ? [noted.own] : []),
          ...(f.navigator ? [registry.navigator!(f.navigator)] : []),
        ];
        return made.length ? [preset(reached, ...made)] : [];
      },
    };
  });
};
