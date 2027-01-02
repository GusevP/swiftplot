import { plot } from '../chart.js';
import { equal, plain } from '../equal.js';
import { clicks, hovers, pointers } from '../features/onHover.js';
import { xText, type SnapOn } from '../features/pointing.js';
import { reaching } from '../features/pointer.js';
import { focusing, track } from '../features/focusing.js';
import type { LinkedOptions, relayed } from '../features/linked.js';
import { layouts } from '../features/onLayout.js';
import { outgrown } from '../features/room.js';
import { light, type Theme } from '../theme.js';
import type { Chart, Feature, Hover, Internals, Layout, Mark, Options, Span } from '../types.js';
import type { RowsOf } from '../features/geometry.js';
import type { Grouped } from '../features/tooltip.js';
import { themeOf, type Own, type Palette } from './defaults.js';
import { reachIn } from '../shared.js';
import { needs, registry } from './registry.js';
import type { dates } from './build.js';
import { source, type Data, type Source } from './source.js';
import type { Axes, Base } from './types.js';
import { zoneOfAxis } from '../scales/time.js';
import { systemZone } from '../zone.js';
import { isLink, type Link } from '../sync.js';

export type ControllerProps = Omit<Base, 'tooltip' | 'a11y' | 'table'> &
  Pick<Axes, 'view' | 'onViewChange'> & { data?: unknown };
export type Context = {
  source: Source<never>;
  theme: Theme;
  /** The series colours when the props give none; the built-in palette of the theme when left out. */
  palette?: Palette;
  /** make() runs again only when deps differ, element by element, from the last call under this name. */
  memo: <T>(name: string, deps: readonly unknown[], make: () => T) => T;
  /** How many times the system's zone has moved under a chart showing local time: what `zoneKey` gives it. */
  zoneMoves?: number;
  /** Told when the build reads a value in the system's zone off the x axis, as a date on an axis of numbers. */
  local?: () => void;
};
type Passed =
  | 'view'
  | 'hidden'
  | 'selected'
  | 'focused'
  | 'pointer'
  | 'onViewChange'
  | 'onHiddenChange'
  | 'onClick'
  | 'onPointerChange'
  | 'onLayout'
  | 'onGeometry'
  | 'onHover'
  | 'reach'
  | 'sync';
export type Built = {
  options: Omit<Options, 'use' | Passed>;
  /** Compared by value across updates: a change recreates the chart. */
  features: unknown;
  use(): Feature[];
  /** Compared by value across updates: a change that keeps the chart runs the features' update(), as an open table shows the text it read. */
  texts?: unknown;
  /** The chart's text, as its tooltip gives it, made whether or not a tooltip is installed. */
  text?: Grouped;
  /** `xAxis.valueFormat`, by which a navigator writes x too. */
  writeX?: (v: number) => string;
  /** The x of the row read at x, in the marks' space, undefined with none: what `linked()` is given as `snapOn`. */
  rowKey?: SnapOn<number | undefined>;
  /** The row of the data that row `row` of `mark` draws, where that is exactly one. */
  rowOf?(mark: Mark, row: number): number | undefined;
  /** The data behind all the rows of `mark`, as `swiftplot/geometry` reads it both ways: left out, no item has a row. */
  rowsOf?: RowsOf;
  /** What a `focused` id throws, on a chart whose ids are the parts of one mark. */
  unfocused?: string;
  /**
   * Given where x has dates, or is a number axis only as no rows have given it a kind yet: its `xAxis.ticks` and `view`
   * that are not numbers are dates. It makes the axis of dates a `domain` of dates asks for.
   */
  openX?: typeof dates;
  /** On bars of dates, the window on the slots whose dates lie from one instant to another; undefined with none. */
  between?(from: number, to: number): Span | undefined;
  /** `view` as the core takes it, the dates in its x turned into numbers; wrong ends throw. */
  viewIn?(view: Axes['view']): Options['view'];
  /** Makes room on the axes, whose ticks are set by then, for the `rules`. */
  room?(options: Pick<Options, 'x' | 'y' | 'y2'>): void;
  /** Whether the y band runs top-down, on an easy chart whose y is a band: a window carried as it turns is put in its new order. */
  down?: boolean;
  /** Points `text` and the features use() made at this build's values: use() calls it, an update that keeps the chart, and a failed update for the build it keeps. */
  adopt?(): void;
};
export type Build<P> = (props: P, context: Context) => Built;
export type EasyChart<P> = {
  update(props: Partial<P>): void;
  destroy(): void;
  readonly chart: Chart;
  /** The chart's own overlay, the same element with its children when the chart is made again. */
  readonly overlay: HTMLElement;
  /**
   * Reads the element's styles again, for a change the chart cannot see, such as a class toggled on an ancestor:
   * `'auto'`, the font and the `--swiftplot-*` variables. Repaints only if something changed; nothing after destroy().
   * One computed-style read of the element, plus one per distinct `var()` or `light-dark()` colour the chart draws.
   */
  refresh(): void;
};

/** Where the options stand whose type takes null, by path from the chart's name; the x is boxPlotChart's. */
const NULLS = /^(box\w+\.x|\w+\.(data|focused|pointer|selected|(tooltip|a11y|table(\.tip)?)\.missing))$/;
/** The options whose list holds options; any other list is data, which can be a million rows long. */
const LISTS = /^\w+\.(rules|zones|notes|lines|bars|y2?(Lines|Bars)?)$/;
/**
 * Plain props with every other null in a data property read as left out, in plain nested options too; the same object
 * where there is none. It runs no getter and hands on an instance of a class as it is. At the top the key stays, as
 * undefined, so that update() clears the option. `path` starts at the chart's name, so that a name the app gives a
 * series or a node is never taken for an option; `deep` reaches a rule's text and ends a cycle.
 */
export const without = <T>(v: T, path: string, deep = 5): T => {
  const list = Array.isArray(v);
  if (
    !deep ||
    !plain(v) ||
    /^\w+\.data$/.test(path) ||
    (/^\w+\.sync/.test(path) && isLink(v)) ||
    (list && !LISTS.test(path))
  )
    return v;
  const all = Object.getOwnPropertyDescriptors(v) as PropertyDescriptorMap;
  let same = true;
  for (const [k, d] of Object.entries(all)) {
    if (!('value' in d)) continue;
    const was = v[k];
    const at = path + '.' + k;
    const none = was === null && !list && !NULLS.test(at);
    d.value = none ? undefined : without(was, at, deep - 1);
    if (none && deep < 5) delete all[k];
    same &&= Object.is(d.value, was);
  }
  return same
    ? v
    : Object.defineProperties(
        (list ? [] : Object.create(Object.getPrototypeOf(v) as object | null)) as T,
        all,
      );
};

const STATE = ['view', 'hidden', 'selected', 'pointer', 'focused'] as const;
type Lit = { ids: string[]; pin: boolean };
/** `focused` as the core takes it, a string or null, and the set focusing() lights for a list or `{ ids, pin }`. */
export const focusOf = (name: string, f: unknown): { core?: string | null; set?: Lit } => {
  if (f == null || typeof f === 'string') return { core: f as string | null | undefined };
  const listed = Array.isArray(f);
  const { ids, pin } = (listed ? { ids: f } : f) as { ids?: unknown; pin?: unknown };
  const list = Array.isArray(ids) ? [...ids] : undefined;
  if (!list || list.some(id => typeof id !== 'string') || (pin !== undefined && typeof pin !== 'boolean'))
    throw new TypeError(`${name}: focused takes an id, a list of ids or { ids, pin }`);
  return { core: null, set: { ids: list, pin: !!pin } };
};
/** `sync` as linked() takes it: the link or the string that names one, and whether the window is shared. */
export const syncOf = (name: string, s: unknown): { key: string | Link; view: boolean } | undefined => {
  if (s == null) return undefined;
  if (typeof s === 'string' || isLink(s)) return { key: s, view: false };
  const { key, view, ...rest } = s as { key?: unknown; view?: unknown };
  if ('by' in rest) throw new Error(`${name}: by is an option of sync(), not of the sync prop`);
  if (
    typeof s !== 'object' ||
    Array.isArray(s) ||
    Object.keys(rest).length ||
    !(typeof key === 'string' || isLink(key)) ||
    (view !== undefined && typeof view !== 'boolean') ||
    (view && isLink(key) && typeof key.show !== 'function')
  )
    throw new TypeError(`${name}: sync takes a string, a link from sync() or { key, view }`);
  return { key, view: !!view };
};
export const axisless = (b: Built) => b.options.frame === 'polar' || b.options.frame === 'blank';
/**
 * Checked at every build and update, as `focused`, `reach`, `sync` and `onGeometry` alone rebuild nothing; without a
 * build, only what the props take, ahead of the build that is checked once made.
 */
export const refuse = (
  name: string,
  p: Pick<Base, 'focused' | 'reach' | 'sync' | 'onGeometry'>,
  b?: Built,
) => {
  if (b?.unfocused && p.focused != null) throw new Error(b.unfocused);
  focusOf(name, p.focused);
  reachIn(name, p.reach);
  const synced = syncOf(name, p.sync);
  if (!b) return;
  if (axisless(b)) {
    if (synced) throw new Error(`${name}: sync does not apply, as there is no x axis`);
    return;
  }
  if (synced) needs(name, 'sync', 'linked', 'sync');
  if (p.onGeometry) needs(name, 'onGeometry', 'geometry');
};
/** What the core takes of them as it is. */
export const CORE = [...STATE, 'onHiddenChange', 'onViewChange'] as const;
export const PASSED = new Set<string>([
  ...CORE,
  'onPointerChange',
  'onClick',
  'onLayout',
  'onGeometry',
  // The wrappers' own, for an overlay's nodes: told before onLayout, and not refused without the import.
  'onOverlayGeometry',
  'onHover',
  'reach',
  'sync',
]);

/** As the core keeps a mark: by key, type and options. */
const sameMarks = (a: readonly Mark[], b: readonly Mark[]) =>
  a.length === b.length &&
  a.every((m, i) => m.key === b[i]!.key && m.type === b[i]!.type && equal(m.options, b[i]!.options));

const lengthsOf = (d: unknown) =>
  d == null
    ? []
    : typeof (d as ArrayLike<unknown>).length === 'number'
      ? [(d as ArrayLike<unknown>).length]
      : Object.values(d).map(c => (c as ArrayLike<unknown> | undefined)?.length);

type Read = { data: unknown; lengths: unknown[]; version: number | undefined; source: Source<never> };

export function create<P extends ControllerProps>(
  el: HTMLElement,
  initial: P,
  build: Build<P>,
  name = 'chart',
  own?: readonly Own[],
): EasyChart<P> {
  let props = without(initial, name);
  let read: Read | undefined;
  const readSource = (p: P): Read => {
    const lengths = lengthsOf(p.data);
    const bumped = read && read.version !== p.dataVersion;
    if (read && !bumped && read.data === p.data && equal(read.lengths, lengths)) return read;
    return {
      data: p.data,
      lengths,
      version: p.dataVersion,
      source: source(
        p.data as Data | null | undefined,
        !!bumped || (!!read && !equal(read.lengths, lengths)),
      ) as Source<never>,
    };
  };

  const memos = new Map<string, { deps: readonly unknown[]; value: unknown }>();
  const memo = <T>(name: string, deps: readonly unknown[], make: () => T): T => {
    const hit = memos.get(name);
    if (hit && hit.deps.length === deps.length && hit.deps.every((d, i) => Object.is(d, deps[i])))
      return hit.value as T;
    const value = make();
    memos.set(name, { deps, value });
    return value;
  };
  // A chart showing local time reads the system's zone after each build; an update after the zone moved builds again.
  let zone: string | undefined;
  let zoneMoves = 0;
  let local = false;
  const context = (c: Pick<Context, 'source' | 'theme' | 'palette'>): Context => {
    local = false;
    return { ...c, memo, zoneMoves, local: () => (local = true) };
  };
  const zoneOf = (b: Built) => (local || zoneOfAxis(b.options.x) === false ? systemZone() : undefined);
  const moved = () => {
    const m = zone !== undefined && systemZone() !== zone;
    if (m) zoneMoves++;
    return m;
  };

  let internals: Internals | undefined;
  let overlay: HTMLElement | undefined;
  const laying = layouts(() => props.onLayout && onLayout);
  // The build in hand, which an update in progress has already swapped in.
  const byX = () => xText(wired?.text);
  const hovering = hovers(() => props.onHover && onHover, undefined, byX);
  const clicking = clicks(() => props.onClick && onClick, undefined, byX);
  const pointing = pointers(() => props.onPointerChange);
  const reached = reaching(() => props.reach);
  // Installed on a chart only while a list is given, as focusing() changes how the legend and the pointer share the
  // focus; track() keeps what they focus meanwhile for it to start from.
  const lit = focusing();
  let given: Lit | undefined;
  let on: Internals | undefined;
  let lighting: ReturnType<Feature> | undefined;
  const lights: Feature = c => {
    on = c;
    track(c);
    lighting = given && lit(c);
    return { destroy: () => void (lighting?.destroy(), (lighting = on = undefined)) };
  };
  /** The set to light for these props: a `focused` left out keeps the last, as the core keeps its string. */
  const setOf = (p: P) => (p.focused === undefined ? given : focusOf(name, p.focused).set);
  const lightUp = (set: Lit | undefined) => {
    given = set;
    lit.set(set?.ids ?? null, { pin: set?.pin });
    if (set && on && !lighting) lighting = lit(on);
    else if (!set && lighting) {
      lighting.destroy();
      lighting = undefined;
    }
  };
  // One linked() a chart, installed the first time `sync` is given: its link is swapped as `sync` changes.
  let relay: ReturnType<typeof relayed> | undefined;
  const modeOf = (b: Built) => b.text?.mode ?? 'x';
  /** The build the next linked() is made from, and whether `sync` is given. */
  let wired: Built | undefined;
  let syncing = false;
  let linkOn: Internals | undefined;
  let linking: ReturnType<Feature> | undefined;
  const install = () => {
    if (linking || !linkOn || !syncing || !relay) return;
    // The relay decides whether the window is shared, as `sync` changes without a new linked().
    linking = registry.linked!.linked(relay.link, {
      mode: modeOf(wired!),
      snapOn: (...at: Parameters<SnapOn>) => wired?.rowKey?.(...at),
      view: true,
      held: () => (props.view === undefined ? undefined : tellView),
    } as LinkedOptions)(linkOn);
  };
  const links: Feature = c => {
    linkOn = c;
    install();
    return {
      update: () => linking?.update?.(),
      letGo: () => linking?.letGo?.(),
      destroy() {
        const was = linking;
        linking = linkOn = undefined;
        was?.destroy();
      },
    };
  };
  const linkUp = (p: P, b: Built, shown = false) => {
    const synced = syncOf(name, p.sync);
    wired = b;
    syncing = !!synced;
    if (synced && !relay) {
      relay = registry.linked!.relayed();
      if (applying) relay.hold();
    }
    if (!relay) return;
    relay.to(synced?.key, synced?.view);
    // The first linked() comes in under a resting pointer: its tooltip snaps now, before the link could hear it.
    if (shown && syncing && !linking) internals!.sync();
    install();
  };
  let laid: ReturnType<typeof laying>;
  let hover: ReturnType<typeof hovering>;
  let click: ReturnType<typeof clicking>;
  let geometry: ReturnType<NonNullable<typeof registry.geometry>['for']> | undefined;
  // Read at each use, as an app may load the import after the chart.
  const surveyed = () => (geometry ??= registry.geometry?.for(() => props));
  const survey: Feature = c => {
    surveyed()?.open(c);
    // First of the reports also with no import yet, so that once it is loaded an onLayout in `use` reads its own draw.
    c.onReport(() => surveyed()?.draw(c, built.rowsOf));
    return { destroy() {} };
  };
  const using = (features: readonly Feature[]) => [survey, ...features, keep, lights, links];
  const keep: Feature = c => {
    overlay ??= internals?.overlay;
    if (overlay) c.overlay = overlay;
    internals = c;
    hover = hovering(c);
    click = clicking(c);
    pointing(c);
    reached(c);
    laid = laying(c);
    c.onReport(() => {
      if (!applying) report();
    });
    return laid;
  };
  let windowed: { x?: Span; y?: Span; y2?: Span } = {};
  const remember = (v: { x?: Span; y?: Span; y2?: Span }) => {
    const whole = internals!.domain();
    for (const k of ['x', 'y', 'y2'] as const) {
      const side = v[k];
      const all = whole[k]?.map(e => internals!.real(k, e));
      if (side && String(side) !== String(all)) windowed[k] = [...side];
      else delete windowed[k];
    }
  };
  const tellView = (v: { x: Span; y?: Span; y2?: Span }) => {
    if (!dying) props.onViewChange?.(v);
  };
  const onViewChange = (v: { x: Span; y?: Span; y2?: Span }) => {
    remember(v);
    tellView(v);
  };

  // An update or refresh the app makes while one is being applied, from a callback or another chart leaving a link,
  // waits for it to end and then runs in call order on the props committed; a destroy drops what it left and the rest.
  let applying = false;
  const later: (() => void)[] = [];
  let dying = false;
  const serial = (run: () => void) => {
    if (destroyed || dying) return;
    if (applying || later.length) later.push(run);
    else run();
  };
  const drain = () => {
    try {
      while (later.length) later.shift()!();
    } catch (e) {
      later.length = 0;
      throw e;
    }
  };
  let pending: { layout?: Layout; hover?: Hover | null } = {};
  let hovered = false;
  let shown: Hover | null = null;
  let told: number | undefined;
  const sourced = <H extends { mark: Mark; row?: number }>(hit: H): H => {
    const at = hit.row === undefined ? undefined : built.rowOf?.(hit.mark, hit.row);
    return at !== undefined && Number.isInteger(at) && at >= 0 && at < read!.source.length
      ? { ...hit, source: at }
      : hit;
  };
  const tell = (hover: Hover | null) => {
    if (!props.onHover) return;
    hovered = !!hover;
    shown = hover;
    const hit = hover?.hit && sourced(hover.hit);
    told = hit?.source;
    props.onHover?.(hit ? { ...hover, hit } : hover);
  };
  const onClick: NonNullable<Base['onClick']> = (hit, at) => props.onClick?.(hit && sourced(hit), at);
  const onLayout = (layout: Layout) => {
    pending.layout = layout;
  };
  const onHover = (hover: Hover | null) => {
    if (applying) pending.hover = hover;
    else tell(hover);
  };
  /** The geometry is published before the layout is told, and told after it if an update made from there told none newer. */
  const report = () => {
    const { layout } = pending;
    delete pending.layout;
    surveyed()?.commit(live ? internals : undefined, built.rowsOf, !!layout);
    try {
      if (layout && !destroyed) props.onLayout?.(layout);
    } finally {
      if (!destroyed) geometry?.tell();
    }
  };
  // The hover waits for the work queued until here, as an update made from onLayout reports a newer one itself.
  const flush = () => {
    try {
      report();
    } finally {
      const { hover } = pending;
      if (!later.length) {
        delete pending.hover;
        if (hover !== undefined && !destroyed) tell(hover);
      }
    }
  };

  const wanted = (p: P, b: Built): Record<string, unknown> => {
    const w: Record<string, unknown> = {
      ...b.options,
      onViewChange,
      onHiddenChange: p.onHiddenChange,
    };
    for (const k of STATE)
      if (p[k] !== undefined) w[k] = k === 'focused' ? focusOf(name, p.focused).core : p[k];
    if (p.view && b.viewIn) w.view = b.viewIn(p.view);
    return w;
  };

  let theme: Theme;
  let palette: Palette;
  const onTheme = (t: Theme, p: Palette) => {
    if (destroyed) return;
    const fresh = t !== theme;
    if (fresh || p !== palette) {
      const was = [theme, palette] as const;
      theme = t;
      palette = p;
      moved();
      apply(props, read, () => ([theme, palette] = was));
      if (fresh) return;
    }
    // An equal copy is how the core is asked to read its CSS variables again; it repaints only if one changed.
    if (live) guarded(() => chart.update({ theme: { ...((sent.theme as Theme | undefined) ?? light) } }));
  };
  let themed = themeOf(el, props.theme, onTheme, own);
  ({ theme, palette } = themed);
  let built: Built;
  let sent: Record<string, unknown>;
  let chart: Chart;
  let destroyed = false;
  let live = true;
  try {
    built = build(props, context({ source: (read = readSource(props)).source, theme, palette }));
    zone = zoneOf(built);
    refuse(name, props, built);
    sent = wanted(props, built);
    lightUp(setOf(props));
    linkUp(props, built);
    chart = plot(el, { ...(sent as Options), use: using(built.use()) });
  } catch (e) {
    themed.dispose();
    throw e;
  }
  if (props.view) remember(sent.view as typeof windowed);
  let down = built.down;
  let held: readonly string[] = [];

  /** undo runs only when change() throws, as a throw from the callbacks flushed after it leaves the update applied. */
  function apply(next: P, r?: Read, undo?: () => void) {
    guarded(() => {
      // A window the link replays as `sync` changes is shown on the axes and told to the callbacks committed.
      relay?.hold();
      try {
        change(next, r);
      } catch (e) {
        // A failed build may have memoized local-time fields in a zone that no commit recorded.
        zoneMoves++;
        // A build's use() points the live text at it before its features can throw.
        built.adopt?.();
        undo?.();
        throw e;
      } finally {
        relay?.release();
      }
    });
  }

  function guarded(run: () => void) {
    applying = true;
    try {
      run();
    } finally {
      applying = false;
      try {
        if (!dying) flush();
      } finally {
        if (dying) easy.destroy();
        else drain();
      }
    }
  }

  /** With r, the options are built again from it; without, only passed props changed. */
  function change(next: P, r?: Read) {
    refuse(name, next, r ? undefined : built);
    const was = given;
    const wasRelay = relay;
    // An update of callbacks alone reaches no chart.update(), so one set where there was none reports after the commit,
    // onHover going forgets its last hover, and onClick coming or going sets the cursor.
    const asked = !props.onLayout && !!next.onLayout;
    const hoverMoved = !props.onHover !== !next.onHover;
    const clickMoved = !props.onClick !== !next.onClick;
    let b = built;
    let t = themed;
    let th = theme;
    let pa = palette;
    let uses: Feature[] | undefined;
    let want: Record<string, unknown>;
    if (r && next.theme !== props.theme)
      ({ theme: th, palette: pa } = t = themeOf(el, next.theme, onTheme, own));
    try {
      if (r) {
        b = build(next, context({ source: r.source, theme: th, palette: pa }));
        refuse(name, next, b);
      }
      want = wanted(next, b);
      // linked() reads its mode once, when it is installed.
      if (r && (!equal(b.features, built.features) || (linking && modeOf(b) !== modeOf(built))))
        uses = b.use();
    } catch (e) {
      if (t !== themed) t.dispose();
      throw e;
    }
    const hidden = live ? internals!.hidden() : held;
    // A window kept as bars lie down or stand up is in values the swapped axes do not have.
    const stale =
      b.options.valueAxis === built.options.valueAxis ? [] : (['x', 'y'] as const).filter(k => k in windowed);
    // An ascending band drops a descending window, where a top-down one takes either order. The last known direction
    // (no data has none) decides: a window turns when it flips, and one the ascending band dropped stays dropped.
    const flipped = b.down !== undefined && down !== undefined && b.down !== down && !!windowed.y;
    const dropped = flipped && down === false && windowed.y![0] > windowed.y![1];
    const dest = { ...windowed };
    for (const k of stale) delete dest[k];
    if (next.view === undefined && dropped) delete dest.y;
    else if (next.view === undefined && flipped && dest.y)
      dest.y = dest.y[0] > dest.y[1] === b.down ? dest.y : [dest.y[1], dest.y[0]];
    const carried = (p: P, w: typeof windowed) => {
      return {
        ...(p.view === undefined && Object.keys(w).length && { view: { ...w } }),
        ...(p.hidden === undefined && hidden.length && { hidden: [...hidden] }),
      };
    };
    const fail = (e: unknown): never => {
      if (t !== themed) t.dispose();
      pending = hovered ? { hover: null } : {};
      held = hidden;
      try {
        lightUp(was);
        // A link that came in with this update goes with it, as it may be what threw.
        relay = wasRelay;
        linkUp(props, built);
        chart = plot(el, {
          ...sent,
          ...carried(props, windowed),
          use: using(built.use()),
        } as Options);
        live = true;
      } catch {}
      throw e;
    };
    const drop = () => {
      if (!live) return;
      live = false;
      if (hovered) pending.hover = null;
      chart.destroy();
    };
    const commit = (s: Record<string, unknown>) => {
      if (props !== next) easy.revision++;
      props = next;
      if (r) {
        read = r;
        zone = zoneOf(b);
      }
      built = b;
      theme = th;
      palette = pa;
      if (t !== themed) {
        themed.dispose();
        themed = t;
      }
      sent = s;
      if (b.down !== undefined) down = b.down;
      windowed = dest;
      if (!next.onHover) [shown, told, hovered] = [null, undefined, false];
      if (asked) laid.again();
      if (hoverMoved) hover.again();
      if (clickMoved) click.again();
    };
    if (!live) uses ??= b.use();
    if (uses) {
      try {
        drop();
        lightUp(setOf(next));
        linkUp(next, b);
        chart = plot(el, { ...want, ...carried(next, dest), use: using(uses) } as Options);
        live = true;
      } catch (e) {
        fail(e);
      }
      commit(want);
      if (next.view) remember(want.view as typeof windowed);
      return;
    }
    // view and hidden come back from the live chart through carried(); selected and pointer only from sent.
    const kept = { ...sent };
    for (const k of ['view', 'hidden'] as const) if (!(k in want)) delete kept[k];
    const partial: Record<string, unknown> = {};
    for (const k of Object.keys({ ...kept, ...want })) {
      if (!(k in want) && (STATE as readonly string[]).includes(k)) continue;
      const [was, now] = [kept[k], want[k]];
      // A theme replaced by an equal one is how an app asks for changed CSS variables to be read again.
      const same =
        k === 'theme'
          ? was === now
          : k === 'marks'
            ? sameMarks(was as Mark[], now as Mark[])
            : equal(was, now);
      if (!same) partial[k] = now;
    }
    if ((stale.length || flipped) && next.view === undefined) partial.view = { ...dest };
    const reread = !equal(b.texts, built.texts);
    try {
      b.adopt?.();
      lightUp(setOf(next));
      linkUp(next, b, true);
      if (Object.keys(partial).length) chart.update(partial);
      Object.assign(kept, partial);
      // The focus it has already: one layout that onLayout hears of, and that lets go of nothing the pointer holds.
      if (reread && outgrown(internals!)) chart.update({ focused: kept.focused as string });
      else if (reread) internals!.sync();
    } catch (e) {
      try {
        drop();
      } catch {}
      fail(e);
    }
    commit(kept);
    // A stored window is held only where the band showed it, turned only when its direction flips, and kept through an
    // empty build, whose placeholder domain it may match: so only the app's own view is checked against the domain.
    if (next.view && partial.view) remember(partial.view as { x?: Span; y?: Span });
    // The core sees no new hover when the rows only moved within data; their source still changed.
    if (r && shown?.hit && pending.hover === undefined && sourced(shown.hit).source !== told)
      pending.hover = shown;
  }

  const easy: EasyChart<P> & { revision: number } = {
    get chart() {
      return chart;
    },
    /** For the wrappers, and so not in EasyChart: counts the updates taken, and no refresh. */
    revision: 0,
    get overlay() {
      return (overlay ??= chart.overlay);
    },
    update(given) {
      const partial = without(given, name);
      serial(() => {
        const next = { ...props, ...partial };
        const changed =
          moved() ||
          Object.keys(partial).some(k => !PASSED.has(k) && props[k as keyof P] !== next[k as keyof P]);
        const r = readSource(next);
        apply(next, changed || r !== read ? r : undefined);
        // As on plot(), an empty update measures the host again, where no ResizeObserver sees it change.
        if (!Object.keys(partial).length && live) guarded(() => chart.update({}));
      });
    },
    refresh() {
      serial(() => themed.refresh());
    },
    destroy() {
      if (destroyed) return;
      later.length = 0;
      if (applying) return void (dying = true);
      destroyed = true;
      themed.dispose();
      if (live) chart.destroy();
      live = false;
    },
  };
  return easy;
}
