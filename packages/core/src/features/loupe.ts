import { context } from '../blank.js';
import { extend } from '../color.js';
import { annotate, turned } from '../labels.js';
import { bar, lying, type BarOptions } from '../marks/bar.js';
import { extentIn, num } from '../marks/common.js';
import { silenced } from '../marks/noHit.js';
import { scale } from '../scale.js';
import { dates } from '../scales/ticked.js';
import { zoneOfAxis, type TimeAxis } from '../scales/time.js';
import { numberText, type Font } from '../text.js';
import type { Axis, Feature, Hit, Internals, Label, Margin, Mark, Prepared, View } from '../types.js';
import {
  categoriesOf,
  categoryAt,
  heldRow,
  reading,
  realHit,
  rowAt,
  sampleOf,
  titleArgs,
  valueOf,
} from './describe.js';
import { rowXs } from './rowXs.js';
import { pinnedTest } from './focusing.js';
import { focusers, groupAt, type HoverFocusOptions } from './hoverFocus.js';
import { kinded } from './kinds.js';
import { onPlot, pick, pixelOf, reachOf } from './pointer.js';
import {
  bolds,
  follows,
  litAt,
  loupes,
  readAt,
  sampleAt,
  withFocus,
  xTexts,
  yOf,
  type Along,
  type ByX,
  type Near,
  type Page,
  type Source,
} from './pointing.js';
import { along, before, besideRaw, GAP } from '../place.js';
import { BOX, nearTexts, pairs, shadowOf, type Grouped, type Pair } from './tooltip.js';
import { DIM, fader, nextFrame, unprinted } from './unprinted.js';

/**
 * Moves each label that would cover one on its own row a row up or down at a time, the nearest first, within the box's
 * height h, with a leader from its bar's end: a stack's short members all end on one row. A label inside its bar, inked
 * for its fill, stays and keeps its row first, then the farthest end; any other overlap is left to the writer, as is a
 * turned label's, whose leader would not end on its text.
 */
const apart = (labels: Label[], font: Font, dpr: number, h: number) => {
  const row = (16 * font.size) / 12;
  const kept: [l: number, r: number, t: number, b: number, y: number][] = [];
  const over = (l: number, r: number, t: number, b: number) =>
    kept.filter(([kl, kr, kt, kb]) => l < kr && kl < r && t < kb && kt < b);
  for (const label of [...labels].sort(
    (a, b) => +('color' in b) - +('color' in a) || Math.abs(b.priority ?? 0) - Math.abs(a.priority ?? 0),
  )) {
    const [x, y, w] = [label.x / dpr, label.y / dpr, font.width(label.text)];
    const l = label.align === 'start' ? x : label.align === 'end' ? x - w : x - w / 2;
    const [{ l: left, t, r, b }] = turned(x, y, l, w, row / 2, label.rotate);
    let shift = 0;
    const covered = over(left, r, t, b);
    if (covered.length && !('color' in label) && !label.rotate && covered.every(k => k[4] === y))
      for (let n = 1; n <= 2 * Math.ceil(h / row); n++) {
        const d = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * row;
        if (t + d < 0 || b + d > h || over(left, r, t + d, b + d).length) continue;
        const end = label.x + (label.align === 'end' ? 4 : -4) * (font.size / 12) * dpr;
        label.leader = [end, label.y, label.x, ((d > 0 ? t : b) + d) * dpr];
        label.y = (y + d) * dpr;
        shift = d;
        break;
      }
    kept.push([left, r, t + shift, b + shift, y]);
  }
};

/** What a loupe's `place` function is given. All are CSS pixels, from the chart's top left corner. */
export type LoupeAt = {
  /**
   * The point the loupe stands by: in mode `'nearest'` the point hit; in mode `'x'` the pointer's own x, which a
   * tooltip's `snap` does not move, and the top of the plot.
   */
  x: number;
  y: number;
  /**
   * What the pointer is on within the chart's `reach`, as `onHover` gives its hit, in mode `'x'` too: the row the keys
   * chose, and while a point is pinned the pinned one, but for a function given where there was none while the pointer is
   * on a legend entry: until the pointer is back on the plot it can get a point of that entry's series. Null where it is
   * on nothing, and for a hover of a linked chart or the app's `pointer`.
   */
  hit: { px: number; py: number } | null;
  /** The loupe's box, its border and caption included, never less than its `size`. */
  w: number;
  h: number;
  /** The chart's size. */
  width: number;
  height: number;
  /** The room round the plot, as in the layout `onLayout` gives. */
  margin: Readonly<Margin>;
};

export type LoupeOptions = {
  /**
   * How many times the loupe magnifies the chart along x: it shows `size[0] / zoom` CSS pixels of the plot. On bars lying
   * on categories it shows the whole of x and magnifies y: the whole group of bars hit, with as many groups round it as
   * fit `zoom` times higher. A number of 1 or more. @default 8
   */
  zoom?: number;
  /** The loupe's width and height in CSS pixels, two positive numbers. @default [200, 140] */
  size?: readonly [number, number];
  /** `'x'`: the loupe follows the x the pointer reads. `'nearest'`: the point nearest the pointer. Give the mode of the tooltip beside it. @default 'x' */
  mode?: 'x' | 'nearest';
  /**
   * What the box shows besides the marks: `'line'`, a vertical line at the x read; `'dot'`, the point read; `'grid'`,
   * lines at the ticks of the chart's axes; `'caption'`, the x read, under the box; `'badge'`, the value read, at the
   * top of the line; `'window'`, an outline on the chart of what the loupe shows. @default all six
   */
  parts?: readonly ('line' | 'dot' | 'grid' | 'caption' | 'badge' | 'window')[];
  /**
   * The caption's text for the x read, in real units, in place of the tooltip's title; `null` shows none. Left out, the
   * caption is the tooltip's title, the default one with the tooltip off too, which the x axis' `format` writes; with
   * neither, `mount()` and `<Plot>` write a number in up to 15 significant digits, `0.657084188911704`, and `plot()`
   * with no tooltip the locale's number, `String` with no locale, rounding errors and all.
   */
  caption?: (x: number) => string | null;
  /**
   * The badge's text in place of the tooltip's value, given what is read in real units: the hit, or along x the focus'
   * row, with `x` the x read, `y` where the point read stands on its y axis, `value` the value read on the axis
   * `valueAxis` names (the mark's y axis where absent, none where the mark has no single value), `row` where a row
   * stands there, the mark as the app gave it and its label. `null` shows none.
   */
  badge?: (read: Omit<Hit, 'distance'> & { mark: Mark; label: string | undefined }) => string | null;
  /**
   * Where the box goes: `'beside'` the tooltip, beyond it from the pointer, or where a tooltip would go where there is
   * none, on the side of the point where both fit inside the plot, else in the chart; or 12 px inside a corner of the
   * plot, whatever the pointer does. Where it does not fit, it is not shown. A function gives the box's top left corner
   * itself, in CSS pixels from the chart's, at each move, and the tooltip then goes where it goes alone; `null`, or a box
   * not wholly inside the chart, shows no loupe there.
   * @default 'beside'
   */
  place?:
    | 'beside'
    | 'top-left'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-right'
    | ((at: LoupeAt) => { left: number; top: number } | null | undefined);
};

const PARTS = ['line', 'dot', 'grid', 'caption', 'badge', 'window'] as const;
const PLACES = ['beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
/** A redraw longer than FRAME ms is put off until the pointer has rested REST ms. */
const FRAME = 16;
const REST = 100;

const finite = (v: unknown): v is number => Number.isFinite(v);
const ordered = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);
/**
 * The row read along x, as chart.row() numbers it: the one the keys chose on this mark, else its row at x; none where
 * that row has no value, as where a line joins across it.
 */
const rowOf = (chart: Internals, p: Along, k: Mark) => {
  const i = p.key?.mark === k ? p.key.row : rowAt(chart, k, p.x);
  const s = i < 0 ? undefined : sampleOf(k, i);
  const has = typeof s === 'number' ? finite(s) : !!s && finite(s.y1) && finite(s.y2);
  return has ? { row: k.rows?.row?.(i) ?? i } : undefined;
};

/** How much nearer the pointer another line must be before the focus leaves the one it holds. */
const NEARER_PX = 6;
const LOOKS = 512;
/** The mark the focus holds, with the listed mark it is drawn for and that one's key, else its place among those listed. */
const held = new WeakMap<Internals, [mark: Mark, of: Mark, id: unknown]>();
const hold = (chart: Internals, mark: Mark | null | undefined) => {
  if (!mark) return void held.delete(chart);
  const of = chart.origin(mark);
  held.set(chart, [mark, of, of.key ?? chart.listed().indexOf(of)]);
};
/**
 * The held mark among those shown now, as update() pairs marks: the same one, else the one listed of its type at its key,
 * else at its place. Let go where none is, as when its series is hidden or removed.
 */
const holding = (chart: Internals) => {
  const h = held.get(chart);
  if (!h) return;
  const [mark, of, id] = h;
  const shown = chart.marks();
  const listed = chart.listed();
  const now = listed.includes(of) ? of : listed.find((k, i) => k.type === of.type && (k.key ?? i) === id);
  const found = shown.includes(mark) ? mark : now && shown.find(k => chart.origin(k) === now);
  hold(chart, found);
  return found;
};

/**
 * The series the loupe follows at a place, chosen once there: the key's mark; else the one hoverFocus lights; else the
 * line nearest the pointer up and down, held until another is NEARER_PX nearer; else the filled mark or bar column the
 * pointer is in; with no pointer y, the last chosen, else the first. Only shown marks with a group and a value there,
 * within any pinned set, and, but for the key's mark, answering the pointer, are chosen; null for none.
 */
function focusAt(chart: Internals, at: Along): Mark | null {
  if (at.focus !== undefined) return at.focus;
  const pinned = pinnedTest(chart);
  const samples = new Map(
    [...at.samples.keys()]
      .map(k => [k, sampleAt(at, k)] as const)
      .filter(
        ([k, s]) =>
          s !== undefined &&
          k.group !== undefined &&
          (!pinned || pinned(k)) &&
          (at.key?.mark === k || !silenced(k)),
      ),
  );
  const marks = [...samples.keys()];
  const gap = (k: Mark) => {
    const s = samples.get(k);
    return typeof s === 'number' && at.py !== undefined
      ? Math.abs(chart.yPx(s, chart.yAxis(k)) - at.py)
      : Infinity;
  };
  const nearest = (ks: Mark[]) => ks.reduce((a, k) => (gap(k) < gap(a) ? k : a));
  const named = ([group, bar]: ReturnType<typeof groupAt>) => {
    if (bar && samples.has(bar.mark)) return bar.mark;
    const of = marks.filter(k => k.group === group);
    return of.length ? nearest(of) : undefined;
  };
  const was = holding(chart);
  const pick = () => {
    if (at.key && samples.has(at.key.mark)) return at.key.mark;
    const lit = focusers.get(chart);
    const chosen = lit && named(groupAt(chart, at, lit.reach(), lit.columns));
    if (chosen) return chosen;
    if (at.py === undefined) return was && samples.has(was) ? was : marks[0];
    const lines = marks.filter(k => typeof samples.get(k) === 'number' && !k.rows?.holding);
    if (lines.length) {
      const best = nearest(lines);
      return was && lines.includes(was) && gap(was) - gap(best) < NEARER_PX ? was : best;
    }
    // No line here: only the filled marks and bars, which groupAt finds with no reach.
    return named(groupAt(chart, { ...at, samples }, 0, false));
  };
  const focus = pick() ?? null;
  hold(chart, focus);
  return (at.focus = focus);
}

const LINES = new Set(['line', 'area']);
/** Marks read by the nearest point, which the loupe magnifies on both axes round the one hit. */
const POINTS = new Set(['dots', 'ticks', 'heatmap']);

/**
 * The least and greatest y the marks draw between a and b on x, in a view of this x origin and scale: a row counts only
 * where it is drawn, from its `drawnX`, and a bar's baseline with it. None where no row is drawn there.
 */
export function extentOver(
  marks: readonly Mark[],
  [a, b]: readonly [number, number],
  view: Pick<View, 'ox' | 'kx' | 'dpr'>,
): [number, number] | undefined {
  let lo = Infinity;
  let hi = -Infinity;
  for (const k of marks)
    extentIn(k, k.drawnX?.(view) ?? k.channels.x, k.channels.y, a, b, v => {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    });
  return lo <= hi ? [lo, hi] : undefined;
}

/** k's y axis window as its start, its span and its height in CSS pixels; none for an empty one. */
const sharesOf = (chart: Internals, k: Mark) => {
  const axis = chart.yAxis(k);
  const span = chart.view()[axis];
  const d = span ? span[1] - span[0] : 0;
  return d
    ? ([span![0], d, Math.abs(chart.yPx(span![1], axis) - chart.yPx(span![0], axis))] as const)
    : undefined;
};

/**
 * Where y goes. A focused line or unstacked area is centred on its value read, else on its extent over the window; a
 * focused stack, dodge, bar, candle or box is centred on the extent of all its members, so it is whole with its
 * baseline. The half range is the larger of what holds that extent inside the marks' overhang and what keeps y's pixels
 * per unit at or under `zoom` times the chart's. With no focus, the same over every such mark. A dot or a heatmap
 * cell hit is magnified `zoom` times round its read value, the window kept inside the chart's. Each mark counts on its
 * own axis, as shares of that axis' window, so one [t, s] fits y and y2 alike; none where it does not apply, or where
 * nothing is drawn in the window.
 */
function yFit(
  chart: Internals,
  marks: readonly Mark[],
  lit: Mark | null,
  read: number | undefined,
  xs: readonly [number, number],
  scale: Pick<View, 'ox' | 'kx' | 'dpr'>,
  zoom: number,
  h: number,
): [number, number] | undefined {
  // Besides lines, only marks that say which x they paint: a lying bar or error bar has none, and keeps y.
  const fits = (k: Mark) => !k.backdrop && (LINES.has(k.type) || !!k.drawnX);
  const own = lit && sharesOf(chart, lit);
  if (lit && POINTS.has(lit.type)) {
    if (!own || !finite(read)) return undefined;
    const s = Math.min(h / (2 * zoom * own[2]), 0.5);
    return [Math.min(Math.max((read - own[0]) / own[1], s), 1 - s), s];
  }
  if (lit && !(fits(lit) && own)) return undefined;
  let lo = Infinity;
  let hi = -Infinity;
  let pad = 0;
  let room = Infinity;
  for (const k of marks) {
    const on = (lit ? withFocus(chart, lit, k) : fits(k)) && sharesOf(chart, k);
    if (!on) continue;
    const [o, d, r] = on;
    room = Math.min(room, r);
    pad = Math.max(pad, k.overhang ?? 0);
    for (const v of extentOver([k], xs, scale) ?? []) {
      const u = (v - o) / d;
      if (u < lo) lo = u;
      if (u > hi) hi = u;
    }
  }
  const v = lit && LINES.has(lit.type) && !chart.origin(lit).arrange ? read : undefined;
  const c = own && finite(v) ? (v - own[0]) / own[1] : (lo + hi) / 2;
  if (!finite(c)) return undefined;
  const need = lo <= hi ? Math.max(hi - c, c - lo, 0) : 0;
  const half = Math.max(h > 2 * pad ? (need * h) / (h - 2 * pad) : need, h / (2 * zoom * room));
  return half > 0 && finite(half) ? [c, half] : undefined;
}

/**
 * The categories of y that k, a bar lying on them, stands on; none for another mark. The loupe shows such a bar's whole
 * group of bars, with the whole of x across.
 */
const bandsOf = (chart: Internals, k: Mark) => {
  const laid = lying(k) && chart.laid();
  const c = laid ? categoriesOf(laid.axes.find(a => a[0] === 'y')?.[1]) : undefined;
  return c?.length ? c : undefined;
};

/**
 * Where y goes over bars lying on these categories: whole groups round the one at `read`, as many as fit h `zoom` times
 * higher than the chart's and at least that one, as shares of k's y window, with that category's index.
 */
function groupFit(
  chart: Internals,
  k: Mark,
  bands: readonly string[],
  read: number,
  zoom: number,
  h: number,
): [c: number, s: number, i: number] | undefined {
  const own = sharesOf(chart, k);
  if (!own || !finite(read)) return undefined;
  const [o, d, px] = own;
  const n = bands.length;
  const [i] = categoryAt(bands, read);
  const many = Math.min(Math.max(Math.floor((h * Math.abs(d)) / (px * zoom)), 1), n);
  const from = Math.min(Math.max(i - Math.floor((many - 1) / 2), 0), n - many);
  return [(from + (many - 1) / 2 - o) / d, many / (2 * Math.abs(d)), i];
}

/**
 * Where a box `size` long starts beside p, and whether before it: on its usual side where it stays between lo and hi,
 * the plot's edges, else on the other where it does, else on its usual side kept in the room, as place() puts it.
 */
const sideOf = (p: number, size: number, lo: number, hi: number, room: number): [number, boolean] => {
  const usual = before(p, room);
  for (const b of [usual, !usual]) {
    const s = b ? p - GAP - size : p + GAP;
    if (s >= lo && s + size <= hi) return [s, b];
  }
  return [along(p, size, room), usual];
};

/**
 * A box beside the pointer that draws the chart's own marks again, `zoom` times wider, round the x the pointer reads,
 * or in mode 'nearest' round the point hit, a dot or a heatmap's cell `zoom` times higher too.
 * It needs a chart with frame 'axes'; wrong options throw when it is called.
 */
export function loupe(options: LoupeOptions = {}): Feature {
  const { zoom, size, mode, parts, caption, badge, place } = options;
  return loupeOf({ zoom, size, mode, parts, caption, badge, place });
}

/**
 * loupe() reading the chart's own text: its snap is `from`'s, as a tooltip of the same text, and its reach `t`'s.
 * `caption`, `badge` and `place` are read from `options` at each placement.
 */
export function loupeOf(
  options: LoupeOptions,
  t?: Grouped,
  from: HoverFocusOptions | undefined = t,
): Feature {
  const { zoom = 8, size = [200, 140], mode = 'x', parts = PARTS } = options;
  const placeOf = () => {
    const { place = 'beside' } = options;
    return place;
  };
  if (!finite(zoom) || zoom < 1) throw new TypeError('loupe: zoom takes a number of 1 or more');
  if (!Array.isArray(size) || size.length - 2 || ![size[0], size[1]].every(v => finite(v) && v > 0))
    throw new TypeError('loupe: size takes two positive numbers');
  if (mode !== 'x' && mode !== 'nearest') throw new TypeError("loupe: mode takes 'x' or 'nearest'");
  if (!Array.isArray(parts) || ![...parts].every(p => (PARTS as readonly unknown[]).includes(p)))
    throw new TypeError(
      "loupe: parts takes a list of 'line', 'dot', 'grid', 'caption', 'badge' and 'window'",
    );
  const place = placeOf();
  if (typeof place !== 'function' && !PLACES.includes(place))
    throw new TypeError(
      "loupe: place takes 'beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right' or a function",
    );
  for (const name of ['caption', 'badge'] as const)
    if (options[name] !== undefined && typeof options[name] !== 'function')
      throw new TypeError(`loupe: ${name} takes a function`);
  const has = new Set<string>(parts);
  const [w, h] = size;
  return kinded('loupe', chart => {
    if (chart.frame() !== 'axes') throw new Error("loupe: needs frame 'axes'");
    const own: ByX | undefined = t?.mode === 'x' ? { text: t, from: from! } : undefined;
    const by = () => own ?? xTexts.get(chart);
    const free = {};
    const nearest = (t?.mode ?? mode) === 'nearest';
    // A loupe by the nearest point has no focus, so a tooltip beside it makes no row bold.
    const focus = (p: Along) => focusAt(chart, p);
    if (!nearest) loupes.set(chart, focus);
    const { doc } = chart;
    let wrap: HTMLDivElement | undefined;
    let fade: ReturnType<typeof fader> | undefined;
    // In a corner or where a function puts it the wrapper holds the loupe alone, once a tooltip has left it.
    const wrapOf = () => {
      if (!wrap) {
        // Under both boxes. A y window wider than the chart's runs past the plot; the outline is cut there.
        if (has.has('window')) {
          plotted = chart.layer('div', 'display:none;overflow:hidden');
          unprinted.add(plotted);
          outline = plotted.appendChild(doc.createElement('div'));
          outline.style.cssText = 'position:absolute;outline:1px solid;outline-offset:-1px';
        }
        // Unstretched from the first layout, as layout() measures each box at its own size.
        wrap = chart.layer('div', `left:0;top:0;display:none;gap:${GAP}px;z-index:98;align-items:flex-start`);
        unprinted.add(wrap);
        fade = fader(chart, wrap, 'flex');
      }
      return wrap;
    };
    const pair: Pair = { wrap: wrapOf, on: () => placeOf() === 'beside' };
    // A second loupe in a corner leaves the tooltip to the one beside it.
    if (pair.on() || !pairs.has(chart)) pairs.set(chart, pair);
    /** The point a box beside it is placed by, as a tooltip in the loupe's mode would be. */
    let anchor: readonly [number, number] = [0, 0];
    let box: HTMLDivElement | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let rule: HTMLDivElement | undefined;
    let dot: HTMLDivElement | undefined;
    let badge: HTMLDivElement | undefined;
    let caption: HTMLDivElement | undefined;
    let plotted: HTMLDivElement | undefined;
    let outline: HTMLDivElement | undefined;
    let at: Along | Near | undefined;
    let page: Page = null;
    let source: Source = 'own';
    let quiet = false;
    /** The hit last given to `place`, and the pin or the move it was picked for. */
    let sampled: readonly [page: Page, hit: (Hit & { mark: Mark }) | null] | undefined;
    let warned = false;
    /** The ends of the window shown, in the marks' space, and the categories of the bars lying on them it shows. */
    let span: { a: number; b: number; bands?: readonly string[] } | undefined;
    let notes: ReturnType<typeof annotate> | undefined;
    let written: HTMLElement | undefined;
    /** The point read, in the marks' space, which the dot is put on: of a row, where the loupe paints it. */
    let point: { mark: Mark; x: number; y: number; row?: number } | undefined;
    let cancel: (() => void) | undefined;
    /** The last redraw took longer than a frame: while the user's mouse moves the canvas is blank, drawn once it rests. */
    let slow = false;
    /** A slow redraw is put off until the mouse rests; a reread of the same place keeps its deadline. */
    let resting = false;
    const stop = () => {
      cancel?.();
      cancel = undefined;
      resting = false;
    };
    const part = (css: string) => {
      const e = box!.appendChild(doc.createElement('div'));
      e.style.cssText = `pointer-events:none;${css}`;
      return e;
    };
    /** Text in a part, or the part hidden for none. */
    const write = (e: HTMLElement, text: string | null | undefined) => {
      const none = text == null || text === '';
      e.style.display = none ? 'none' : '';
      e.textContent = none ? '' : String(text);
    };
    let dated:
      | { marks: readonly Mark[]; axis: Axis; locale: unknown; write: (t: number) => string }
      | undefined;
    /**
     * The text of a value on an axis with no text of the chart's: its format, else on a time x axis a date as its
     * ticks write one, with the time where the marks have one, else the locale's number.
     */
    const axisText = (key: 'x' | 'y' | 'y2') => {
      const laid = chart.laid();
      const axis = laid ? laid.axes.find(a => a[0] === key)?.[1] : undefined;
      if (axis?.format) return axis.format;
      const categories = categoriesOf(axis);
      if (categories?.length) return (v: number) => categoryAt(categories, v)[1];
      if (key !== 'x' || zoneOfAxis(axis) === undefined) return numberText(chart.locale());
      const [marks, locale] = [chart.marks(), chart.locale()];
      if (dated?.marks === marks && dated.axis === axis && dated.locale === locale) return dated.write;
      const columns = marks.flatMap(k => k.places ?? k.channels.x.filter(c => c.length === k.points));
      // ponytail: each column stands for itself by its first LOOKS rows and about LOOKS adjacent pairs spread over the
      // rest, so a lone timed row in a long daily series may go unseen; scan in place with an early stop if that matters.
      const xs: number[] = [];
      for (const c of columns) {
        const step = Math.ceil(c.length / LOOKS);
        for (let i = 0; i < c.length; i += i < LOOKS ? 1 : step) {
          xs.push(num(c, i));
          if (i >= LOOKS && i + 1 < c.length) xs.push(num(c, i + 1));
        }
      }
      const write = dates(axis as TimeAxis, xs, locale);
      dated = { marks, axis: axis!, locale, write };
      return write;
    };
    const nearText = () => {
      const near = nearest ? (t ?? nearTexts.get(chart)) : undefined;
      return near?.mode === 'nearest' ? near : undefined;
    };
    /** A value in real units on an axis as the tooltip by the nearest point writes it, else as the axis does. */
    const valueText = (value: number, axis: 'x' | 'y' | 'y2', mark: Mark, hit?: Hit & { mark: Mark }) =>
      nearText()?.valueText?.(value, axis, hit?.row, mark.group ?? mark.label ?? '', hit) ??
      axisText(axis)(value);
    /**
     * x in the marks' space as a caption with no title writes it: its category, else what the text in mode 'nearest'
     * names the row hit, else the axis' text.
     */
    const named = (x: number, hit?: Hit & { mark: Mark }) => {
      const [v, category] = titleArgs(chart, x);
      return category ?? nearText()?.xTitle?.(v, hit?.row, hit) ?? axisText('x')(v);
    };
    const grid = (
      ctx: CanvasRenderingContext2D,
      { ox, kx, oy, ky }: Pick<View, 'ox' | 'kx' | 'oy' | 'ky'>,
      W: number,
      H: number,
      dpr: number,
    ) => {
      const laid = chart.laid();
      if (!laid) return;
      const number = numberText(chart.locale());
      ctx.lineWidth = dpr;
      ctx.strokeStyle = chart.theme().grid;
      ctx.beginPath();
      // As the chart's, from y and not y2.
      for (const [key, axis] of laid.axes) {
        if (axis.hidden || key === 'y2') continue;
        const along = key === 'x';
        const of = along ? ordered(-ox / kx, (W - ox) / kx) : ordered((oy - H) / ky, oy / ky);
        const room = { length: along ? w : h, horizontal: along, font: chart.font('tick') };
        const r = axis.scale
          ? axis.scale({ ...axis, domain: of }, () => of, room, number, chart.locale())
          : scale(of, of, room, axis.format ?? number);
        for (const tick of r.lines ?? r.ticks) {
          const v = typeof tick === 'number' ? tick : tick.value;
          const p = Math.round(along ? ox + v * kx : oy - v * ky) + dpr / 2;
          if (along) {
            ctx.moveTo(p, 0);
            ctx.lineTo(p, H);
          } else {
            ctx.moveTo(0, p);
            ctx.lineTo(W, p);
          }
        }
      }
      ctx.stroke();
    };
    const paint = () => {
      resting = false;
      const t0 = performance.now();
      draw();
      slow = performance.now() - t0 > FRAME;
    };
    const draw = () => {
      cancel = undefined;
      if (!at || !canvas || !span || !chart.laid()) return;
      const ctx = context(canvas);
      const dpr = chart.win.devicePixelRatio || 1;
      const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
      const { a, b } = span;
      const kx = W / (b - a);
      const ox = -a * kx;
      const { y, y2 } = chart.view();
      const marks = chart.marks();
      const hit = nearest ? (at as Near).hit : undefined;
      const lit = hit ? null : focus(at as Along);
      const sample = lit ? sampleAt(at as Along, lit) : undefined;
      const read = hit ? hit.y : yOf(sample);
      const grouped = span.bands && groupFit(chart, hit!.mark, span.bands, read!, zoom, h);
      const [c, s] = (grouped ||
        yFit(
          chart,
          marks,
          hit?.mark ?? lit,
          read,
          [Math.min(a, b), Math.max(a, b)],
          { kx, ox, dpr },
          zoom,
          h,
        )) ?? [0.5, 0.5];
      const across = ([lo, hi]: readonly [number, number]) => {
        const d = hi - lo;
        const ky = H / (2 * s * d);
        return { ky, oy: H + (lo + (c - s) * d) * ky };
      };
      const ys = { y: across(y), y2: y2 ? across(y2) : undefined };
      if (plotted && outline) {
        const m = chart.margin();
        const { width, height } = chart.size();
        const lens = hit?.mark ?? lit;
        const axis = lens && ys.y2 ? chart.yAxis(lens) : 'y';
        const { oy, ky } = ys[axis]!;
        const [x0, x1] = ordered(chart.xPx(a), chart.xPx(b));
        const [y0, y1] = ordered(chart.yPx(oy / ky, axis), chart.yPx((oy - H) / ky, axis));
        Object.assign(plotted.style, {
          display: '',
          left: `${m.left}px`,
          top: `${m.top}px`,
          width: `${Math.max(width - m.left - m.right, 0)}px`,
          height: `${Math.max(height - m.top - m.bottom, 0)}px`,
        });
        Object.assign(outline.style, {
          left: `${x0 - m.left}px`,
          top: `${y0 - m.top}px`,
          width: `${x1 - x0}px`,
          height: `${y1 - y0}px`,
          outlineColor: chart.theme().muted,
        });
      }
      // A row's dot is across it at the middle the loupe paints, which a gap or cap moves off its x, and along at its value.
      const place = (p: { x: number; y: number; py?: number } | null | undefined) => {
        if (!dot || !point || !p) return;
        const v = ys[chart.yAxis(point.mark)] ?? ys.y;
        const i = point.row;
        const drawnX = i === undefined ? undefined : point.mark.drawnX?.({ kx, ox, dpr });
        const middle = drawnX ? (drawnX[0]![i!]! + drawnX[1]![i!]!) / 2 : NaN;
        Object.assign(dot.style, {
          display: '',
          left: `${(ox + (finite(middle) ? middle : p.x) * kx) / dpr}px`,
          top: `${p.py !== undefined && lying(point.mark) ? p.py : (v.oy - p.y * v.ky) / dpr}px`,
        });
      };
      if (!ctx) return place(point);
      if (canvas.width !== W || canvas.height !== H) [canvas.width, canvas.height] = [W, H];
      ctx.clearRect(0, 0, W, H);
      const base: Omit<View, 'ky' | 'oy'> = {
        kx,
        ox,
        left: 0,
        top: 0,
        width: W,
        height: H,
        dpr,
        ctx,
        theme: chart.theme(),
        locale: chart.locale(),
        font: chart.font(),
        fontFor: k => chart.font(k),
        size: [W, H],
        aside: true,
      };
      if (has.has('grid')) grid(ctx, { kx, ox, ...ys.y }, W, H, dpr);
      const views = { y: { ...base, ...ys.y }, y2: ys.y2 && { ...base, ...ys.y2 } };
      const full = nearest || !marks.some(m => m.group !== undefined);
      const strong = (k: Mark) => full || !!k.backdrop || (!!lit && withFocus(chart, lit, k));
      let drawn: Prepared | undefined;
      for (const k of [...marks.filter(k => k.backdrop), ...marks.filter(k => !k.backdrop)]) {
        ctx.save();
        try {
          const made = k.prepare(views[chart.yAxis(k)] ?? views.y);
          if (k === point?.mark) drawn = made;
          made.paint(strong(k) ? 1 : DIM);
        } finally {
          ctx.restore();
        }
      }
      place(point?.row !== undefined && drawn?.row ? drawn.row(point.row) : point);
      // The values of the group hit, on its bars as a bar's own text is placed: inside where it fits, else beside.
      const labels: Label[] = [];
      for (const k of grouped ? marks : []) {
        const rows = new Set<number>();
        const places = lying(k) ? rowXs(k, true) : [];
        for (let j = 0; j < places.length; j++) if (places[j] === grouped![2]) rows.add(j);
        if (!rows.size) continue;
        const text = (j: number) => {
          const p = rows.has(j) ? chart.row(k, j) : null;
          const v = p && valueOf(p, chart.yAxis(k));
          return v && finite(v[0]) ? valueText(chart.real(v[1], v[0]), v[1], k, { ...p!, mark: k }) : '';
        };
        const made = bar({ ...(k.options as BarOptions), text }).prepare(views[chart.yAxis(k)] ?? views.y);
        labels.push(...(made.labels ?? []));
      }
      apart(labels, views.y.fontFor('dataLabel'), dpr, h);
      const layer = ((tag: 'div', css = '') =>
        (written = part(`position:absolute;${css}`))) as Internals['layer'];
      notes = (
        labels.length
          ? (notes ??
            annotate(
              layer,
              box!,
              css => (typeof css === 'string' ? chart.color(css) : css),
              () => ({ cx: 0, cy: 0 }),
            ))
          : notes
      )?.write(labels, [], views.y, w, h);
      if (written) written.style.display = '';
    };
    const hide = () => {
      at = undefined;
      page = null;
      stop();
      if (plotted) plotted.style.display = 'none';
    };
    /** What the pointer is on, whatever the loupe reads: picked once every reader is shown, as the focus decides it. */
    const underAt = (p: Along | Near) => {
      if (source === 'keys') return nearest ? (p as Near).hit : (p as Along).key!.hit;
      if (source !== 'own') return null;
      // On a legend its focus would have the legend's series hit first, so a pin keeps the hit it had.
      const had = quiet && sampled?.[0] === page ? sampled[1] : null;
      const hit =
        had && chart.marks().includes(had.mark)
          ? had
          : onPlot(chart, p.px, p.py!).inside
            ? pick(chart, p.px, p.py!, reachOf(chart, undefined))
            : null;
      sampled = [page, hit];
      return hit;
    };
    /** Where the app's function puts a box of this size, or none where it is not to be shown. */
    const putAt = (f: Extract<LoupeOptions['place'], Function>, w: number, h: number) => {
      const { width, height } = chart.size();
      const under = underAt(at!);
      const given: unknown = f({
        x: anchor[0],
        y: anchor[1],
        hit: under && pixelOf(chart, under),
        w,
        h,
        width,
        height,
        margin: Object.freeze({ ...chart.margin() }),
      });
      if (given == null) return undefined;
      const { left, top } = given as { left: unknown; top: unknown };
      if (finite(left) && finite(top))
        return left >= 0 && left <= width - w && top >= 0 && top <= height - h ? { left, top } : undefined;
      if (!warned)
        console.warn('swiftplot: loupe: place gave no finite left and top; the loupe is not shown');
      warned = true;
      return undefined;
    };
    /**
     * Once every reader is shown: beside a tooltip shown, both boxes in a row with the tooltip next to the point, else
     * in a column, measured with what they hold; the loupe is left out where it does not fit the chart.
     */
    const layout = () => {
      const where = placeOf();
      const beside = where === 'beside';
      if (typeof where !== 'function') sampled = undefined;
      const tip = beside && pair.at ? pair.tip : undefined;
      if (!fade || (!at && !tip)) return fade?.conceal();
      fade.appear();
      if (beside && pair.tip) pair.tip.style.display = tip ? 'grid' : 'none';
      if (box) box.style.display = at ? '' : 'none';
      const { width, height } = chart.size();
      const [x, y] = tip ? pair.at! : anchor;
      const m = chart.margin();
      let row = true;
      /** Both boxes' size where the loupe shows, which picks the sides of the point they fit in the plot on. */
      let size: readonly [number, number] | undefined;
      const refuse = () => {
        hide();
        box!.style.display = 'none';
        if (!tip) fade!.conceal();
      };
      if (at) {
        // Every box shown is inside the chart, a corner's inside the plot GAP from its edges, summed from fractional
        // border boxes in the chart's CSS px: offsetWidth rounds each. Without layout every rect is 0.
        const root = chart.root.getBoundingClientRect();
        const [sx, sy] = [root.width ? width / root.width : 0, root.height ? height / root.height : 0];
        const measure = (e: HTMLElement) => {
          const r = e.getBoundingClientRect();
          return [r.width * sx, r.height * sy] as const;
        };
        const [bw, bh] = measure(box!);
        // Its canvas is the least it takes.
        const [lw, lh] = [Math.max(bw, w), Math.max(bh, h)];
        if (typeof where === 'function') {
          let put: { left: number; top: number } | undefined;
          try {
            put = putAt(where, lw, lh);
          } catch (e) {
            refuse();
            throw e;
          }
          if (!put) return refuse();
          wrap!.style.transform = `translate(${put.left}px, ${put.top}px)`;
          return;
        }
        let fits = beside
          ? lw <= width && lh <= height
          : lw + GAP <= width - m.left - m.right && lh + GAP <= height - m.top - m.bottom;
        const tips = [...wrap!.children].filter(
          e => e !== box && (e as HTMLElement).style.display !== 'none',
        );
        const sizes = fits ? tips.map(e => measure(e as HTMLElement)) : [];
        if (sizes.length) {
          const [tw, th] = sizes.reduce(([a, b], [c, d]) => [a + c + GAP, b + d + GAP], [0, 0]);
          row = tw + lw <= width;
          fits = row || th + lh <= height;
        }
        if (!fits) {
          refuse();
          if (!tip) return;
        } else
          size = sizes.reduce(
            ([a, b], [c, d]) => (row ? [a + c + GAP, Math.max(b, d)] : [Math.max(a, c), b + d + GAP]),
            [lw, lh] as readonly [number, number],
          );
      }
      const [left, ahead] = size
        ? sideOf(x, size[0], m.left, width - m.right, width)
        : [undefined, before(x, width)];
      const [top, above] = size
        ? sideOf(y, size[1], m.top, height - m.bottom, height)
        : [undefined, before(y, height)];
      const across = row ? above : ahead;
      // Flex lays the boxes along the inherited direction: in rtl a row and a column's cross axis start at the right.
      const rtl = !!tip && chart.win.getComputedStyle(wrap!).direction === 'rtl';
      Object.assign(wrap!.style, {
        flexDirection: `${row ? 'row' : 'column'}${(row ? ahead : above) !== (row && rtl) ? '-reverse' : ''}`,
        alignItems: across !== (!row && rtl) ? 'flex-end' : 'flex-start',
        transform: beside
          ? size
            ? `translate(${left}px, ${top}px)`
            : besideRaw(x, y, { width, height })
          : `translate(${(where as string).endsWith('left') ? `${m.left + GAP}px` : `calc(${width - m.right - GAP}px - 100%)`}, ${(where as string).startsWith('top') ? `${m.top + GAP}px` : `calc(${height - m.bottom - GAP}px - 100%)`})`,
      });
    };
    const show = (p: Along | Near, still: boolean, from: Source, now: Page) => {
      if (chart.frame() !== 'axes' || !chart.laid()) return hide();
      const { caption: captionOf, badge: badgeOf } = options;
      const hit: (Hit & { mark: Mark }) | undefined = nearest ? (p as Near).hit : undefined;
      const along = hit ? undefined : (p as Along);
      const x = hit ? hit.x : along!.x;
      const { x: view } = chart.view();
      const [l, r] = ordered(chart.xPx(view[0]), chart.xPx(view[1]));
      const bands = hit && bandsOf(chart, hit.mark);
      // The window keeps to the plot: near its edge it stops there, off centre from the x read.
      const half = bands ? (r - l) / 2 : Math.min(w / zoom, r - l) / 2;
      const c = Math.min(Math.max(chart.xPx(x), l + half), r - half);
      const [a, b] = [chart.xValue(c - half), chart.xValue(c + half)];
      if (!(a !== b && finite(a) && finite(b))) return hide();
      // Only the user's mouse blanks a slow redraw: the keys, a link and the app draw each show, as an update does.
      const ownPage = from === 'own' ? now : null;
      const moved = page && ownPage && (page[0] !== ownPage[0] || page[1] !== ownPage[1]);
      at = p;
      page = ownPage;
      source = from;
      quiet = still;
      span = { a, b, bands };
      const theme = chart.theme();
      if (!box) {
        box = wrapOf().appendChild(doc.createElement('div'));
        box.style.cssText = `position:relative;flex:none;${BOX};z-index:99;overflow:hidden`;
        canvas = box.appendChild(doc.createElement('canvas'));
        const ctx = context(canvas);
        if (ctx) extend(ctx, css => (typeof css === 'string' ? chart.color(css) : css));
        canvas.style.cssText = `display:block;width:${w}px;height:${h}px`;
        if (has.has('line')) rule = part(`position:absolute;top:0;width:1px;height:${h}px`);
        if (has.has('dot'))
          dot = part(
            'position:absolute;width:7px;height:7px;box-sizing:border-box;border:1px solid;border-radius:50%;transform:translate(-50%,-50%)',
          );
        if (has.has('badge'))
          badge = part(
            'position:absolute;top:2px;left:0;padding:0 4px;border:1px solid;border-radius:2px;white-space:nowrap;font-variant-numeric:tabular-nums',
          );
        if (has.has('caption'))
          caption = part(
            `width:${w}px;box-sizing:border-box;padding:2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis`,
          );
      }
      // The read x in the box's pixels: off its middle where the window stops at the plot's edge.
      const u = ((chart.xPx(x) - (c - half)) * w) / (2 * half);
      // At the right end u is w, past the last column the box shows.
      if (rule)
        Object.assign(rule.style, {
          left: `${Math.max(Math.min(Math.round(u), w - 1), 0)}px`,
          background: theme.text,
        });
      // The series read: the focus, or of a stack or dodge the bar the pointer is in; the mark hit by the nearest.
      const lit = along && focus(along);
      /** Of a bar with no other bar of its stack, dodge or group to pick from, its row at x, the pointer in it or not. */
      const held = () => {
        const row = heldRow(chart, lit!, along!.x);
        const alone = !chart.marks().some(k => k !== lit && !!k.rows?.holding && withFocus(chart, lit!, k));
        const p = row < 0 || !alone ? null : chart.row(lit!, row);
        return p ? { ...p, mark: lit!, row } : undefined;
      };
      const key = along?.key;
      const keyed =
        key && lit && key.mark.rows?.holding && withFocus(chart, lit, key.mark) ? key.hit : undefined;
      const bar = along && lit?.rows?.holding ? (keyed ?? litAt(chart, along, lit) ?? held()) : undefined;
      const mark = hit?.mark ?? (lit?.rows?.holding ? bar?.mark : (lit ?? undefined));
      const s = along && mark ? sampleAt(along, mark) : undefined;
      const placed = hit ?? bar;
      // What is read: a hit's or a bar's value on the axis it declares, none where it declares none; else the sample's.
      const declared = placed
        ? valueOf(placed, chart.yAxis(placed.mark))
        : mark && ([reading(chart, mark, s), chart.yAxis(mark)] as const);
      const axis = declared && declared[1];
      const value = declared && (placed ? chart.real(axis!, declared[0]!) : declared[0]);
      const y = placed ? placed.y : yOf(s);
      point =
        mark && finite(y) && (placed || finite(value))
          ? { mark, x: placed ? placed.x : x, y, row: placed?.row }
          : undefined;
      if (dot) {
        dot.style.display = 'none';
        if (point)
          Object.assign(dot.style, {
            background: chart.color(placed?.color ?? mark!.color),
            borderColor: theme.surface,
          });
      }
      const text = along && by()?.text;
      const wants = (name: string, f: unknown) => has.has(name) && f === undefined;
      const read =
        text && (wants('caption', captionOf) || wants('badge', badgeOf))
          ? readAt(chart, text, along!)
          : undefined;
      if (caption)
        write(caption, captionOf ? captionOf(chart.real('x', x)) : read ? read.title : named(x, hit));
      if (badge) {
        const said = !point
          ? null
          : badgeOf
            ? badgeOf({
                ...(placed
                  ? realHit(chart, placed)
                  : { y: chart.real(axis!, y!), mark: chart.origin(mark!) }),
                ...(!placed && rowOf(chart, along!, mark!)),
                x: chart.real('x', x),
                value: finite(value) ? value : undefined,
                label: mark!.label,
              })
            : read
              ? (read.rows.find(r => r.mark === mark && r.row === bar?.row)?.value ?? null)
              : finite(value)
                ? valueText(value, axis!, mark!, hit)
                : null;
        write(badge, said);
        Object.assign(badge.style, {
          background: theme.surface,
          borderColor: theme.border,
          transform: `translateX(clamp(0px, ${u}px - 50%, ${w}px - 100%))`,
        });
      }
      Object.assign(box.style, {
        color: theme.text,
        background: theme.surface,
        borderColor: theme.border,
        boxShadow: shadowOf(chart),
      });
      const on = hit && pixelOf(chart, hit);
      anchor = on ? [on.px, on.py] : [p.px, chart.margin().top];
      if (slow && moved) {
        stop();
        context(canvas!)?.clearRect(0, 0, canvas!.width, canvas!.height);
        if (plotted) plotted.style.display = 'none';
        if (written) written.style.display = 'none';
        const timer = chart.win.setTimeout(paint, REST);
        cancel = () => chart.win.clearTimeout(timer);
        resting = true;
      } else if (!resting || from !== 'own') {
        stop();
        cancel = nextFrame(chart.win, paint);
      }
    };
    const following = follows(
      chart,
      nearest
        ? {
            mode: 'nearest',
            // The tooltip's reach, so both read the one hit.
            reach: () => reachOf(chart, (t ?? nearTexts.get(chart))?.reach),
            show,
            hide,
            done: layout,
          }
        : {
            mode: 'x',
            // Read at each place, so a tooltip installed after the loupe still shares its snap.
            get from() {
              return by()?.from ?? free;
            },
            reach: () => reachOf(chart, by()?.text.reach),
            // The bar under the pointer, whose row the badge reads, is picked before any reader moves the focus.
            hits: bolds,
            show,
            hide,
            done: layout,
          },
    );
    return {
      ...following,
      update() {
        holding(chart);
        if (chart.frame() !== 'axes') {
          hide();
          layout();
        }
        following.update();
      },
      destroy() {
        if (loupes.get(chart) === focus) loupes.delete(chart);
        if (pairs.get(chart) === pair) pairs.delete(chart);
        following.destroy();
        hide();
        fade?.settle();
        wrap?.remove();
        plotted?.remove();
      },
    };
  });
}
