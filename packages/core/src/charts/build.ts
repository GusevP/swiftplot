import { annotate } from '../labels.js';
import { gridChecked } from '../chart.js';
import { accessible } from '../features/a11y.js';
import { INTERVAL } from '../features/describe.js';
import { animate } from '../features/animate.js';
import { crossing } from '../features/crosshair.js';
import { focusing } from '../features/focusing.js';
import { check as checkFonts, fonts, layFont, type FontOptions } from '../features/fonts.js';
import { follow } from '../features/follow.js';
import { columnFocus, hoverFocus } from '../features/hoverFocus.js';
import { kindsOf, preset } from '../features/kinds.js';
import { legendOf } from '../features/legend.js';
import type { LinkedOptions } from '../features/linked.js';
import type { NoteAxes } from '../features/notes.js';
import { clicks, hovers as reports, onPointerChange } from '../features/onHover.js';
import { onLayout } from '../features/onLayout.js';
import { xText, type SnapOn } from '../features/pointing.js';
import { reaching } from '../features/pointer.js';
import { tabled } from '../features/table.js';
import { DIM } from '../features/unprinted.js';
import { grouped, reachOfTip, type Grouped, type TooltipSeries } from '../features/tooltip.js';
import { zoom } from '../features/zoom.js';
import { closed, fixed } from '../scale.js';
import { checkMost, stepless, tickedAs, tickedBy, type counting } from '../scales/ticked.js';
import { time, zoneOfAxis, type TimeAxis, type TimeOptions } from '../scales/time.js';
import { equal } from '../equal.js';
import { dark, light, type Theme } from '../theme.js';
import type { Axis, Feature, Internals, Mark, Options, Span } from '../types.js';
import { zoneFrom } from '../zone.js';
import {
  CORE,
  create,
  focusOf,
  refuse,
  syncOf,
  without,
  type Build,
  type Built as Chart,
  type Context,
  type ControllerProps,
  type EasyChart,
} from './controller.js';
import type { Built } from '../marks/common.js';
import { formatter, numberOptions } from './defaults.js';
import { needs, registry } from './registry.js';
import { source, wallTime, type Data, type Source, type Zone } from './source.js';
import type {
  AreaProps,
  Axes,
  BarProps,
  Base,
  BoxPlotProps,
  CandlestickProps,
  ComboProps,
  Crosshair,
  Following,
  FunnelProps,
  HeatmapProps,
  HistogramProps,
  HoverColor,
  Input,
  Loupe,
  LoupeProps,
  LineProps,
  NearestTooltipProps,
  Noted,
  PieProps,
  RadarProps,
  RadialBarProps,
  SankeyProps,
  ScatterProps,
  SecondAxis,
  SunburstProps,
  TreemapProps,
  XAxisProps,
  XTooltipProps,
  XValue,
  YAxisProps,
} from './types.js';

export const defined = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export const on = <T extends object>(v: boolean | T | undefined): T | false =>
  v === true ? ({} as T) : v || false;

export const dimOf = (p: Pick<Base, 'dim'>) => (p.dim === false ? 1 : (p.dim ?? DIM));

export const sizeOf = (p: Omit<Base, 'tooltip'>) =>
  defined({
    width: p.width,
    height: p.height,
    margin: p.margin,
    description: p.description,
    locale: p.locale,
    dim: dimOf(p),
  });

export const featuresOf = (
  p: Pick<Base, 'dim' | 'a11y' | 'table' | 'legend' | 'animate'> & { tooltip?: unknown } & Pick<
      Axes,
      'zoom' | 'navigator'
    > &
    Following &
    Crosshair &
    Loupe &
    HoverColor,
  listed: number,
) => ({
  tooltip: p.tooltip !== false,
  // Even where nothing is dimmed, a tooltip's focus clears the rows `selected` while it shows.
  focus: p.tooltip !== false || dimOf(p) < 1 || p.hoverColor !== undefined,
  crosshair: p.crosshair !== false,
  loupe: on(p.loupe),
  a11y: p.a11y !== false,
  table: p.table === true,
  legend: p.legend !== false && listed >= 2 && (typeof p.legend === 'object' ? p.legend : {}),
  zoom: on(p.zoom),
  follow: p.follow === true,
  navigator: on(p.navigator),
  animate: on(p.animate ?? true),
});

/** `notes` as `import 'swiftplot/notes'` writes them; undefined without it. */
export const notesFor = (
  name: string,
  given: unknown,
  axes: NoteAxes,
  drawn: boolean,
  memo: Context['memo'],
) => {
  if (given != null) needs(name, 'notes', 'notes');
  return registry.notes?.(name, given, axes, drawn, memo);
};

/** What featuresOf() is given on a chart that does not zoom, which refuses these props only once it has data. */
export const UNZOOMED = { zoom: false, navigator: false } as const;

/** The same on a chart without axes. */
export const AXISLESS = { ...UNZOOMED, loupe: false } as const;

/** The marks with those whose id `order` names moved into its order, the rest in place. */
const ranked = (marks: readonly Mark[], order: readonly string[] | undefined) => {
  const at = order ? marks.flatMap((k, i) => (order.includes((k.group ?? k.label)!) ? [i] : [])) : [];
  const rank = (k: Mark) => order!.indexOf((k.group ?? k.label)!);
  const moved = at.map(i => marks[i]!).sort((a, b) => rank(a) - rank(b));
  const all = [...marks];
  at.forEach((i, j) => (all[i] = moved[j]!));
  return all;
};

/** A feature that reads the chart's marks in `order()`'s order, read each time: a legend of lying bars turned over by `yAxis.reverse`. */
const listedIn = (feature: Feature, order?: () => readonly string[] | undefined): Feature =>
  order
    ? chart =>
        feature(
          Object.assign(Object.create(chart) as Internals, { listed: () => ranked(chart.listed(), order()) }),
        )
    : feature;

/** The features that show what the pointer is over, all reading one text; `box` is that text with the box's own reach. */
export const hovers = (
  f: Pick<ReturnType<typeof featuresOf>, 'focus' | 'tooltip' | 'crosshair'> &
    Partial<Pick<ReturnType<typeof featuresOf>, 'loupe'>> & { columns?: boolean; rows?: boolean },
  tip: Grouped,
  box = tip,
): Feature[] =>
  [
    f.focus && (f.columns ? columnFocus(tip) : hoverFocus(tip)),
    f.tooltip && grouped(box, tip),
    // A nearest one keeps an added preset's line out, as it should only beside the default tooltip.
    f.crosshair && (f.tooltip || tip.mode === 'x') && crossing(tip, f.rows ? box : undefined),
    f.loupe && registry.loupe!(f.loupe, box, tip),
  ].filter(x => !!x);

type Tip = XTooltipProps | NearestTooltipProps;
const FUNCTIONS = ['value', 'text', 'snap'] as const;
export const BY_X = ['title', 'value', 'snap', 'after'] as const;

/** An easy chart's `tooltip` checked against the one mode its text has: the options, or undefined for none. */
const tipGiven = (name: string, tooltip: unknown, mode: Grouped['mode']): Tip | undefined => {
  if (tooltip == null || typeof tooltip === 'boolean') return undefined;
  if (typeof tooltip !== 'object' || Array.isArray(tooltip))
    throw new TypeError(`${name}: tooltip takes true, false or an object`);
  const t = tooltip as Partial<Record<string, unknown>>;
  reachOfTip(`${name}: tooltip`, t);
  if (t.mode !== undefined && t.mode !== 'x' && t.mode !== 'nearest')
    throw new TypeError(`${name}: tooltip: mode takes 'x' or 'nearest'`);
  const { title } = t as { title?: { prefix?: unknown } };
  if (title !== undefined && typeof title !== 'function' && typeof title?.prefix !== 'string')
    throw new TypeError(`${name}: tooltip: title takes a function or { prefix }`);
  const { interval } = t;
  if (
    interval !== undefined &&
    (typeof interval !== 'object' ||
      interval === null ||
      Array.isArray(interval) ||
      Object.entries(interval).some(
        ([k, v]) => !Object.hasOwn(INTERVAL, k) || (v !== undefined && typeof v !== 'string'),
      ))
  )
    throw new TypeError(`${name}: tooltip: interval takes { open, to, close, low, high } as strings`);
  for (const k of FUNCTIONS)
    if (t[k] !== undefined && typeof t[k] !== 'function')
      throw new TypeError(`${name}: tooltip: ${k} takes a function`);
  const reads = `does not apply, as the tooltip ${mode === 'x' ? 'reads by x' : 'shows what is nearest'}`;
  if (t.mode !== undefined && t.mode !== mode) throw new Error(`${name}: tooltip: mode '${t.mode}' ${reads}`);
  for (const k of mode === 'x' ? ['text'] : BY_X)
    if (t[k] !== undefined) throw new Error(`${name}: tooltip: ${k} ${reads}`);
  return t as Tip;
};

/**
 * A `loupe` or a `navigator`, its options through the feature's own checks where its import is there; a loupe's mode is
 * the tooltip's. True where one is asked for.
 */
export const asked = (name: string, prop: 'loupe' | 'navigator', given: unknown) => {
  if (given === undefined || given === false) return false;
  if (given !== true && (!given || typeof given !== 'object' || Array.isArray(given)))
    throw new TypeError(`${name}: ${prop} takes true, false or an object`);
  if (prop === 'loupe' && (given as { mode?: unknown }).mode !== undefined)
    throw new Error(`${name}: loupe: mode does not apply, as the tooltip's text gives it`);
  if (given !== true)
    try {
      registry[prop]?.(given);
    } catch (e) {
      throw new TypeError(`${name}: ${(e as Error).message}`, { cause: e });
    }
  return true;
};

/**
 * What a `loupe`'s functions say depends on: the object they are called on, a class's compared by identity, and what
 * it holds now, as an app may write to the one it gave. A held loupe is left unread only where these are equal.
 */
export const loupeSaid = (loupe: Loupe['loupe']) => {
  const given = (loupe || {}) as LoupeProps;
  const { caption, badge, place } = given;
  return [given, { ...given, caption, badge, place }];
};

/**
 * `loupe` as an object whose `caption`, `badge` and `place` are read from the build last adopted, through `keep()`, so
 * that adding, changing or removing them rebuilds nothing. Each is called on the app's own object. An update with that
 * same object may build nothing, so a `caption` or `badge` is what is there now, a function or undefined; anything
 * else written there, null too, leaves the last one.
 */
export const loupeLive = (
  loupe: Loupe['loupe'],
  context: Pick<Context, 'memo'>,
): [loupe: Loupe['loupe'], keep: () => void] => {
  const given = (loupe || {}) as LoupeProps;
  const { zoom, size, parts, place } = given;
  const read = (k: 'caption' | 'badge') => {
    let f: unknown = given[k];
    const say = (v: unknown) => (f as (v: unknown) => string | null).call(given, v);
    return () => {
      const now: unknown = given[k];
      if (now === undefined || typeof now === 'function') f = now;
      return f ? say : undefined;
    };
  };
  const said = {
    caption: read('caption'),
    badge: read('badge'),
    place: typeof place === 'function' ? place.bind(given) : place,
  };
  const ref = context.memo<{ current?: typeof said }>('loupe.given', [], () => ({}));
  return [
    loupe &&
      Object.defineProperties({ zoom, size, parts } as LoupeProps, {
        caption: live(() => ref.current?.caption()),
        badge: live(() => ref.current?.badge()),
        place: live(() => ref.current?.place),
      }),
    () => (ref.current = said),
  ];
};

export const live = (get: () => unknown) => ({ get, enumerable: true });

/** A chart's own text with the app's options laid over, read as it runs: a function given replaces the chart's. */
const laid = (own: Grouped, read: () => Tip | undefined): Grouped => {
  const app = read as () => (XTooltipProps & NearestTooltipProps) | undefined;
  const text: Grouped =
    own.mode === 'x'
      ? {
          ...own,
          title: (...args) => {
            const t = app();
            if (typeof t?.title !== 'function') return (t?.title?.prefix ?? '') + own.title(...args);
            own.note?.(args[0]);
            return t.title(...args);
          },
          value: (...args) => {
            const t = app();
            return t?.value ? t.value(args[0], args[1], args[2]) : own.value(...args);
          },
          snapOn: (x, px, chart) => {
            const t = app();
            return (t?.snap ? t.snap(x) : own.snapOn?.(x, px, chart)) ?? x;
          },
        }
      : {
          ...own,
          text: (...args) => {
            const t = app();
            return t?.text ? t.text(args[0], args[1], args[2], args[3]) : own.text(...args);
          },
        };
  return Object.defineProperties(text, {
    missing: live(() => app()?.missing),
    after: live(() => {
      const t = app();
      return t?.after && ((x: number, series: TooltipSeries[]) => t.after!(x, series));
    }),
  });
};

type XWriter = (v: number) => string;
/** The texts install() puts in place of a chart's own: the one every reader gets, and the box's, with its reach. */
const laidOn = new WeakMap<
  Grouped,
  [tip: Grouped, box: Grouped, read: () => Tip | undefined, writeX: () => XWriter | undefined]
>();

/**
 * Lays an easy chart's `tooltip` options over its own text, checked at every build. The options are read from the
 * build last adopted, so a new function, `missing` or `reach` re-reads the text and rebuilds nothing.
 */
const withTip =
  <P extends ControllerProps>(name: string, build: Build<P>): Build<P> =>
  (p, context) => {
    const { loupe: given, navigator } = p as Loupe & Axes;
    const wanted = (
      [
        ['loupe', given],
        ['navigator', navigator],
      ] as const
    ).filter(([k, v]) => asked(name, k, v));
    const [loupe, keep] = loupeLive(given, context);
    const b = build(loupe === given ? p : { ...p, loupe }, context);
    // Before there is data a chart takes a prop that never applies to it, and leaves it out of its features.
    for (const [k] of wanted) if ((b.features as Pick<Loupe & Axes, typeof k>)[k]) needs(name, k, k);
    const own = b.text;
    if (!own) return b;
    const tipped = tipGiven(name, (p as Pick<Base, 'tooltip'>).tooltip, own.mode);
    const ref = context.memo<{ current?: Tip; writeX?: XWriter }>('tooltip.given', [], () => ({}));
    const read = () => ref.current;
    const tip = laid(own, read);
    laidOn.set(own, [
      tip,
      Object.defineProperty(
        laid(own, read),
        'reach',
        live(() => read()?.reach),
      ),
      read,
      () => ref.writeX,
    ]);
    const { rowKey } = b;
    const adopt = () => {
      ref.current = tipped;
      ref.writeX = b.writeX;
      keep();
      b.adopt?.();
    };
    return {
      ...b,
      features: [b.features, own.mode],
      texts: [b.texts, (p as Pick<Base, 'tooltip'>).tooltip, loupeSaid(given)],
      text: tip,
      ...(rowKey && {
        rowKey: (...at: Parameters<SnapOn>) =>
          (read() as XTooltipProps | undefined)?.snap?.(at[0]) ?? rowKey(...at),
      }),
      adopt,
      use: () => {
        adopt();
        return b.use();
      },
    };
  };

export const install = (
  f: ReturnType<typeof featuresOf> & {
    columns?: boolean;
    rows?: boolean;
    yields?: boolean;
    several?: boolean;
  },
  own: Grouped,
  order?: () => readonly string[] | undefined,
  table?: Grouped,
  names?: Feature,
  noted?: Feature,
): Feature[] => {
  const [tip, box, read, writeX] = laidOn.get(own) ?? [own, own];
  const shown = hovers(f, tip, box);
  return [
    shown.length > 0 && preset(...shown),
    f.a11y && accessible(tip),
    f.table && tabled(table ? (read ? laid(table, read) : table) : tip),
    f.legend && listedIn(legendOf(f.legend, f.yields, f.several), order),
    names,
    noted,
    f.zoom && zoom(f.zoom),
    f.follow && follow(),
    f.navigator && registry.navigator!(f.navigator, writeX),
    f.animate && animate(f.animate),
  ].filter(x => !!x);
};

const blank = (text: string, backdrop: boolean): Built => ({
  type: 'empty',
  ...(backdrop && { backdrop }),
  key: 'empty',
  color: '',
  options: { text, backdrop },
  points: 0,
  channels: { x: [], y: [] },
  places: [],
  prepare: ({ left, top, width, height }) => ({
    labels: [{ x: left + width / 2, y: top + height / 2, text, priority: Infinity }],
    annotate,
    paint() {},
  }),
});

/**
 * A door's one fonts(): the one listed in `use`, else its own, put first. `font`, checked at every build, replaces
 * the options of the one in use whole, for this chart alone, as the build is adopted; left out, the listed one has its
 * own again.
 */
export const fontsFor = (
  name: string,
  font: unknown,
  context: Pick<Context, 'memo'>,
  use: readonly Feature[] = [],
) => {
  if (font != null) {
    if (typeof font !== 'object' || Array.isArray(font))
      throw new TypeError(`${name}: font takes an object of weight, size and style, and one for each role`);
    try {
      checkFonts(font as FontOptions);
    } catch (e) {
      throw new Error(`${name}: font: ${(e as Error).message.replace(/^fonts: /, '')}`, { cause: e });
    }
  }
  const given = (font ?? undefined) as FontOptions | undefined;
  const listed = use.find(u => kindsOf(u).includes('fonts'));
  const own = listed ? undefined : context.memo('fonts', [], () => fonts(given));
  const last = context.memo('fonts.last', [], () => ({
    font: own && given,
    chart: undefined as Internals | undefined,
  }));
  const door: Feature = chart => {
    layFont((last.chart = chart), last.font);
    return { destroy() {} };
  };
  return {
    use: [own ?? door],
    adopt() {
      if (equal(last.font, given)) return;
      last.font = given;
      if (own) own.set(given ?? {});
      else if (last.chart) layFont(last.chart, given);
    },
  };
};

/** Puts the chart's fonts() first in `use`. */
const withFont =
  <P extends ControllerProps>(name: string, build: Build<P>): Build<P> =>
  (p, context) => {
    const f = fontsFor(name, (p as Pick<Base, 'font'>).font, context);
    const b = build(p, context);
    const adopt = () => {
      f.adopt();
      b.adopt?.();
    };
    return {
      ...b,
      adopt,
      use: () => {
        f.adopt();
        return [...f.use, ...b.use()];
      },
    };
  };

/** Writes `empty` in the frame while no mark but a rule or a zone is drawn. */
const withEmpty =
  <P extends ControllerProps>(build: Build<P>): Build<P> =>
  (p, context) => {
    const b = build(p, context);
    const { marks } = b.options;
    if (!p.empty || marks.some(m => !m.backdrop)) return b;
    // Beside rules or zones it is a backdrop, so the axes hold as without it; alone they reset as with no marks.
    return { ...b, options: { ...b.options, marks: [...marks, blank(p.empty, marks.length > 0)] } };
  };

/** An axis whose `format` and `valueFormat` given as options have been made functions, and the dates of `domain` ms. */
export type Formatted<A> = A extends object
  ? Omit<A, 'format' | 'valueFormat' | 'domain'> & {
      format?: (v: number) => string;
      valueFormat?: (v: number) => string;
      domain?: Axis['domain'];
    }
  : A;
type Visible<P, K extends string> = P extends { [k in K]?: infer A }
  ? { [k in K]?: Formatted<Exclude<A, false>> }
  : unknown;
/** Props as a builder gets them: an axis given as `false` arrives as `{}` and is hidden once built. */
export type Shown<P> = P extends unknown
  ? Omit<P, 'xAxis' | 'yAxis' | 'y2Axis'> & Visible<P, 'xAxis'> & Visible<P, 'yAxis'> & Visible<P, 'y2Axis'>
  : never;

/** The words an end of `xAxis.domain` may be. */
const WORDS = ['nice', 'data'];
/** What ends hold that may be dates: text, the words in `but` aside, or else a `Date`. */
const holds = (ends: unknown, but: readonly unknown[] = []): 'text' | 'dates' | undefined => {
  if (!Array.isArray(ends)) return undefined;
  if (ends.some(v => typeof v === 'string' && !but.includes(v))) return 'text';
  return ends.some(v => v instanceof Date) ? 'dates' : undefined;
};

/**
 * Two dates of `view.x` or `xAxis.domain` in ms, on an x that is `open` to them: one of dates, or with no rows yet.
 * Text it cannot read throws, as does a `Date` on an x of dates or with `must`. All other ends give undefined, and the
 * chart takes them as they are.
 */
const inMs = (
  name: string,
  role: 'view.x' | 'xAxis.domain',
  axis: Axis | { categories: string[] },
  open: unknown,
  ends: unknown,
  must: boolean,
  xAxis?: XAxisProps,
  local?: () => void,
): Span | undefined => {
  const held = holds(ends, role === 'view.x' ? [] : WORDS);
  if (!held) return undefined;
  const banded = 'categories' in axis;
  const zone = open ? zoneOfX(name, xAxis, banded) : 'UTC';
  // Beside a date a number on bars is a slot, not ms.
  const at = Array.from(ends as readonly XValue[], v =>
    banded && typeof v === 'number' ? Number.NaN : dateIn(v, zone, local),
  );
  const read = at.length === 2 && at.every(Number.isFinite);
  if (read && open) return at as Span;
  if (held === 'dates' && !('utc' in axis) && !must) return undefined;
  throw new Error(
    read
      ? `${name}: ${role} with dates does not apply to ${banded ? 'categories' : 'numbers'}`
      : `${name}: ${role} takes two numbers or two dates, each a Date, in ms or as ISO text such as '2026-10-01'`,
  );
};

/** `closed()` for `xAxis.domain` on slots or dates: a date it finds on slots throws, and on dates is left to `inMs()`. */
export const closedX = (name: string, domain: Axis['domain'] | undefined, banded: boolean) => {
  if (!holds(domain, WORDS) || fixed(domain!))
    closed(domain, `${name}: xAxis.domain`, banded ? 'categories' : 'dates');
  else if (banded) inMs(name, 'xAxis.domain', { categories: [] }, false, domain, true);
};

/** What turns the dates of `view.x` into the numbers of the x built: ms, or on bars of dates their slots. */
const viewOf = (name: string, b: Chart, xAxis: XAxisProps | undefined, local?: () => void) => {
  let was = '';
  let span: Span | undefined;
  return (view: Axes['view']): Options['view'] => {
    const axis = b.options.x;
    const x = view?.x;
    if (axis)
      for (const k of ['y', 'y2'] as const)
        if (holds(view?.[k]) === 'text') throw new Error(`${name}: view.${k} takes two numbers`);
    if (!axis) return view as Options['view'];
    const key = JSON.stringify(x);
    if (key !== was) {
      const at = inMs(name, 'view.x', axis, b.openX, x, !!b.between, xAxis, local);
      if (!at) return view as Options['view'];
      span = 'categories' in axis ? b.between?.(...at) : at;
      was = key;
    }
    return { ...view, x: span } as Options['view'];
  };
};

const SHOWN = Object.freeze({});
/** What an axis the app does not give a sparkline is built from; it is hidden once built. */
export const FITTED = Object.freeze({ domain: 'data' });
const ROLES = ['xAxis', 'yAxis', 'y2Axis'] as const;
const FORMATS = ['format', 'valueFormat'] as const;
const withAxes =
  <P extends ControllerProps>(
    name: string,
    build: Build<Shown<P>>,
    sparks: boolean,
    counts: typeof counting | undefined,
  ): Build<P> =>
  (p, context) => {
    const { xAxis, yAxis, y2Axis, grid, legend, sparkline } = p as Axes & SecondAxis & LineProps<never>;
    const spark = sparks && !!sparkline;
    // A sparkline fits the axes the app does not give to the data and hides them.
    const off = (a: unknown) => (spark ? !a : a === false);
    const shown: Record<string, unknown> = {
      ...p,
      ...(xAxis === false && { xAxis: SHOWN }),
      ...(yAxis === false && { yAxis: SHOWN }),
      ...(spark && {
        ...Object.fromEntries(ROLES.filter(k => !p[k as keyof P]).map(k => [k, FITTED])),
        legend: legend ?? false,
      }),
    };
    for (const k of ROLES) {
      const a = shown[k] as YAxisProps | undefined;
      checkMost(`${name}: ${k}.maxTicks`, a?.maxTicks);
      const pad = a?.tickPadding;
      if (pad !== undefined && !(Number.isFinite(pad) && pad >= 0))
        throw new Error(`${name}: ${k}.tickPadding takes a number of pixels from 0 up`);
    }
    const optioned = ROLES.flatMap(k =>
      FORMATS.filter(f => numberOptions((shown[k] as YAxisProps | undefined)?.[f])).map(f => [k, f] as const),
    );
    for (const [k, f] of optioned) {
      const a = shown[k] as Record<string, Intl.NumberFormatOptions>;
      shown[k] = { ...a, [f]: formatter(`${name}: ${k}.${f}`, a[f]!, p.locale, context.memo) };
    }
    const given = shown.xAxis as XAxisProps | undefined;
    const b = build(shown as Shown<P>, context);
    const { x: across } = b.options;
    const domain =
      across && inMs(name, 'xAxis.domain', across, b.openX, given?.domain, false, given, context.local);
    if (domain)
      b.options.x = b.openX!(
        { ...given, domain } as Formatted<XAxisProps>,
        across.label ?? '',
        zoneOfX(name, given),
      );
    for (const [k, f] of optioned) {
      const a = b.options[k === 'xAxis' ? 'x' : k === 'yAxis' ? 'y' : 'y2'];
      if (a && ('utc' in a || 'categories' in a))
        throw new Error(
          `${name}: ${k}.${f} as options does not apply to ${'utc' in a ? 'dates' : 'categories'}. Pass a function.`,
        );
    }
    const options = { ...b.options };
    for (const k of ROLES) {
      const list = (shown[k] as { ticks?: readonly XValue[] } | undefined)?.ticks;
      const at = k === 'xAxis' ? 'x' : k === 'yAxis' ? 'y' : 'y2';
      const a = options[at];
      if (!a) continue;
      if (list === undefined) {
        if (counts) options[at] = counts(a, at, options.marks, context.memo);
        continue;
      }
      if ('categories' in a) throw new Error(`${name}: ${k}.ticks applies to numbers and dates`);
      if (k !== 'xAxis' && options.y2?.align)
        throw new Error(`${name}: y2Axis.align 'zero' does not apply with ticks`);
      stepless(`${name}: ${k}.ticks`, shown[k] as object | undefined);
      const zone =
        zoneOfAxis(a) ??
        (k === 'xAxis' && b.openX ? zoneOfX(name, shown.xAxis as XAxisProps | undefined) : undefined);
      const values =
        zone === undefined || !Array.isArray(list)
          ? list
          : list.map(v => (typeof v === 'number' ? v : dateIn(v, zone, context.local)));
      options[at] = tickedAs(`${name}: ${k}.ticks`, a, values as number[]);
    }
    b.room?.(options);
    const hide = (a: Axis | undefined, off: boolean) => (off && a ? { ...a, hidden: true } : a);
    const padded = (a: Axis | undefined, k: (typeof ROLES)[number]) => {
      const tickPadding = (shown[k] as YAxisProps | undefined)?.tickPadding;
      return a && tickPadding !== undefined ? { ...a, tickPadding } : a;
    };
    const y = padded(options.y, 'yAxis');
    const y2 = padded(options.y2, 'y2Axis');
    const rotate = xAxis ? xAxis.rotate : undefined;
    const x = padded(options.x && rotate !== undefined ? { ...options.x, rotate } : options.x, 'xAxis');
    return {
      ...b,
      viewIn: viewOf(name, b, given, context.local),
      writeX: (shown.xAxis as Formatted<XAxisProps> | undefined)?.valueFormat,
      options: defined({
        ...options,
        x: hide(x, off(xAxis)),
        y: hide(y, off(yAxis)),
        y2: hide(y2, spark && !y2Axis),
        grid: gridChecked(spark ? (grid ?? false) : grid),
        ...(spark && { compact: true }),
      }),
    };
  };

/**
 * An axis' name and title from the app's `label`: a string is both, `false` hides the title, and left out the axis
 * is named `name` with no title, unless `own` says the name is a series' own label, which titles it.
 */
export const titleFrom = (
  given: string | false | undefined,
  name: string,
  own = false,
): Pick<Axis, 'label' | 'title'> =>
  typeof given === 'string'
    ? { label: given }
    : { label: name, ...((given === false || !own) && !!name && { title: false as const }) };

export const linear = (
  a: Formatted<Omit<YAxisProps, 'ticks'>> | undefined,
  name: string,
  own = false,
): Axis => {
  const axis = defined({
    domain: a?.domain ?? 'nice',
    ...titleFrom(a?.label, name, own),
    format: a?.format,
    fit: a?.fit,
    tickWhole: a?.integer,
  });
  const { step, integer, maxTicks } = a ?? {};
  return step === undefined && !integer && maxTicks === undefined
    ? axis
    : tickedBy(axis, { step, integer, maxTicks });
};

/** `a` with whole ticks only where the app asks for them: for values with a fraction that the marks' channels leave out. */
export const uncounted = (a: Formatted<YAxisProps> | undefined) => ({ ...a, integer: a?.integer ?? false });

/**
 * The zone of an easy chart's dates: a name, or `false` for the system's zone, read at each build; bars' date
 * categories are UTC unless given `timeZone`.
 */
export const zoneOfX = (name: string, a: XAxisProps | undefined, bars = false): string | false => {
  const zone = zoneFrom(`${name}: xAxis.`, a?.utc, a?.timeZone);
  if (bars && a?.timeZone === undefined) return 'UTC';
  return zone === true ? 'UTC' : zone;
};

/** A memo key for a zone: the system's zone, read through Date, is not the same formatter as its name, and moves. */
export const zoneKey = (zone: string | false, moves: Context['zoneMoves']) => (zone === false ? moves : zone);

export const inZone = (zone: string | false): Zone => (zone === false ? { utc: false } : { timeZone: zone });

/** One x value as its column would read it in the zone: a date, as a Date, ms or ISO text, in ms; NaN for other text. */
export const dateIn = (v: XValue, zone: string | false, local?: () => void): number => {
  const wall = typeof v === 'string' && wallTime(v);
  if (zone === false && wall) local?.();
  const c = source([{ v }]).column('v', inZone(wall ? zone : 'UTC'));
  return c.kind === 'text' ? Number.NaN : c.values[0]!;
};

export const anX = (v: unknown): v is XValue =>
  typeof v === 'number' || typeof v === 'string' || v instanceof Date;

/** The index of a category or a date on an axis of slots, NaN for one it does not have. */
export const slotOf = <T>(v: T, slots: ArrayLike<T>) => {
  const i = Array.prototype.indexOf.call(slots, v);
  return i < 0 ? Number.NaN : i;
};

/** An axis of numbers as `notes` are read on it. */
export const NUMBERS = { at: (v: unknown) => v as number };
/** An axis of categories of text as `notes` are read on it: a number is a place on it, as in `rules`. */
export const slotted = (categories: readonly string[]) => ({
  at: (v: unknown) => (typeof v === 'string' ? slotOf(v, categories) : +(v as number)),
  any: anX,
});
/** An axis of slots as `notes` are read on it, by the `keys` behind its categories where those are dates or numbers. */
export const keyed = (categories: readonly string[], keys: ArrayLike<number> | undefined) =>
  keys ? { at: (v: unknown) => slotOf(dateIn(v as XValue, 'UTC'), keys), any: anX } : slotted(categories);

export const dates = (a: Formatted<XAxisProps> | undefined, name: string, zone: string | false): Axis => {
  const t = titleFrom(a?.label, name);
  const axis: TimeAxis = {
    ...time({
      label: t.label,
      ...inZone(zone),
      format: a?.format,
      fit: a?.fit,
      ...(Array.isArray(a?.domain) && { domain: a.domain }),
      ...(a?.unit && { unit: a.unit, every: a.every }),
    } as TimeOptions),
    utc: a?.utc ?? zone === 'UTC',
  };
  return { ...axis, ...t };
};

export const given = (p: object, k: string) => (p as Record<string, unknown>)[k] !== undefined;

export const unfocused = (name: string) =>
  `${name}: focused does not apply, as its ids are the parts of one mark`;

export function noAxes(p: object, name: string) {
  for (const k of ['xAxis', 'yAxis', 'grid', 'zoom', 'navigator', 'follow', 'loupe'])
    if (given(p, k)) throw new Error(`${name}: ${k} does not apply, as there are no axes`);
}

const themeFor = (t: Base['theme']): Theme | undefined =>
  t === 'light' ? light : t === 'dark' ? dark : t === 'auto' ? undefined : t;

/** The options plot() would get, without an element: a theme of 'auto' builds with the light theme and leaves it out. */
function specOf<P extends ControllerProps>(name: string, build: Build<P>, props: P): Options {
  const p = without(props, name);
  const theme = themeFor(p.theme);
  const context: Context = {
    source: source(p.data as Data | null | undefined) as Source<never>,
    theme: theme ?? light,
    memo: (_name, _deps, make) => make(),
  };
  const b = build(p, context);
  refuse(name, p, b);
  const given = !theme && b.options.theme === light ? undefined : b.options.theme;
  // Left out unless given: the app may list a notes() of its own beside these, and a chart takes one.
  const use = b.use().filter(f => (p as Noted).notes != null || !kindsOf(f).includes('notes'));
  // Before onLayout, which may read it, and told after it, as on the chart itself.
  const geometry = registry.geometry?.on;
  if (geometry) use.push(geometry(undefined, b));
  if (p.onLayout) use.push(onLayout(p.onLayout));
  if (geometry && p.onGeometry) use.push(geometry(p.onGeometry));
  const byX = () => xText(b.text);
  if (p.onHover) use.push(reports(() => p.onHover, undefined, byX));
  if (p.onClick) use.push(clicks(() => p.onClick, undefined, byX));
  if (p.onPointerChange) use.push(onPointerChange(p.onPointerChange));
  const { reach } = p;
  if (reach != null) use.push(reaching(() => reach));
  const { core, set } = focusOf(name, p.focused);
  if (set) use.push(focusing(set.ids, { pin: set.pin }));
  const synced = syncOf(name, p.sync);
  if (synced)
    use.push(
      registry.linked!.linked(synced.key, {
        mode: b.text?.mode ?? 'x',
        snapOn: b.rowKey,
        view: synced.view,
        held: () =>
          p.view === undefined ? undefined : (v: { x: Span; y?: Span; y2?: Span }) => p.onViewChange?.(v),
      } as LinkedOptions),
    );
  const own = { ...Object.fromEntries(CORE.map(k => [k, p[k]])), view: b.viewIn ? b.viewIn(p.view) : p.view };
  return defined({ ...b.options, theme: given, ...own, focused: core, use }) as Options;
}

export type Kinds<D> = {
  line: LineProps<D>;
  area: AreaProps<D>;
  bar: BarProps<D>;
  scatter: ScatterProps<D>;
  pie: PieProps<D>;
  funnel: FunnelProps<D>;
  radialBar: RadialBarProps<D>;
  radar: RadarProps<D>;
  heatmap: HeatmapProps<D>;
  histogram: HistogramProps<D>;
  boxPlot: BoxPlotProps<D>;
  candlestick: CandlestickProps<D>;
  combo: ComboProps<D>;
  sankey: SankeyProps<D>;
  treemap: TreemapProps;
  sunburst: SunburstProps;
};
type Supplied<K extends keyof Kinds<never>, D = Input | undefined> = D extends unknown ? Kinds<D>[K] : never;
type Later<K extends keyof Kinds<never>> = Omit<EasyChart<never>, 'update'> & {
  update<D extends Input | undefined = undefined>(props: Partial<Kinds<D>[K]> & { data?: D | null }): void;
};
type ChartOf<K extends keyof Kinds<never>, D> = [D] extends [undefined | readonly never[]]
  ? K extends 'treemap' | 'sunburst'
    ? EasyChart<Kinds<D>[K]>
    : Later<K>
  : EasyChart<Kinds<D>[K]>;

/** `counts` is counting(), passed by the kinds with an axis of numbers, so that the others carry none of it. */
export function easyChart<K extends keyof Kinds<never>>(
  kind: K,
  drawn: Build<Shown<Supplied<K>>>,
  counts?: typeof counting,
) {
  const name = `${kind}Chart`;
  const build = withFont(
    name,
    withTip(name, withEmpty(withAxes(name, drawn as never, kind === 'line' || kind === 'area', counts))),
  );
  return Object.assign(
    <D extends Input | undefined = undefined>(el: HTMLElement, props: Kinds<D>[K]): ChartOf<K, D> =>
      create(el, props as never, build as Build<never>, name) as unknown as ChartOf<K, D>,
    {
      spec: <D extends Input | undefined = undefined>(props: Kinds<D>[K]) =>
        specOf(name, build as Build<never>, props as never),
    },
  );
}
