import { NEAREST_PX } from '../shared.js';
import type { Feature, Hit, Internals, Mark, Sample } from '../types.js';
import { atX, kept, sampled, sampleOf, xsOf, type Samples } from './describe.js';
import { owns, pick, position, released, strayed } from './pointer.js';
import type { Grouped, TooltipSeries } from './tooltip.js';

type Keyed = ReturnType<NonNullable<Internals['keyed']>>;

/** An error bar's stroke, which the hit under the pointer passes by for the bar or dot it stands on. */
export const isStem = (type: string) => type === 'errorBars';
/**
 * Where the pointer is in mode 'x', the x to read in the marks' space and what each mark shows there; `hit` is the
 * mark the pointer is inside, made once a placement and none for the keys or a link.
 */
export type Along = {
  px: number;
  py: number | undefined;
  key: Keyed;
  x: number;
  samples: Samples;
  hit: () => (Hit & { mark: Mark }) | null;
  /** The series the box listed here, which onHover's rows take at the same x and keyed row. */
  series?: TooltipSeries[];
  /** The series a loupe follows here, null for none, once it is chosen. */
  focus?: Mark | null;
  /** The text read here, made by the first of the tooltip and the loupe to ask, with the text it was read by. */
  read?: readonly [text: XText, reading: ReturnType<typeof atX>];
};
/** Where the pointer is in mode 'nearest' and what is nearest it. */
export type Near = { px: number; py: number; hit: Hit & { mark: Mark } };
type Snaps = {
  snap?: (x: number) => number;
  /** An easy chart's own, in place of `snap`: it also takes the pointer's pixel and the chart, which an app's is not given. */
  snapOn?: SnapOn;
};
/** The x of the row read at x, from the pixel x came from and the chart it is on. */
export type SnapOn<X = number> = (x: number, px: number, chart: Internals) => X;
/** How far the reader reaches, in CSS pixels, read at each move; undefined for its own default. */
type Reaches = { reach?: () => number | undefined };
/** What a reader is shown: the point the keys chose, the user's own pointer or a pin, the app's `pointer`, or a link's. */
export type Source = 'keys' | 'own' | 'pointer' | 'link';
/** The user's own pointer in the page as last moved, [clientX, clientY, …]: a reread, a resize or a pin keeps it. */
export type Page = readonly number[] | null;
type Shown<P> = {
  /** Quiet while the pointer is on another feature's layer, such as a legend, whose focus must be left alone. */
  show(at: P, quiet: boolean, from: Source, page: Page): void;
  hide(quiet: boolean): void;
  /** False for a reader that draws nothing, such as linked(): what it alone is shown is not pinned by a click or a tap. */
  pins?: false;
  /** Called once every reader has been shown or hidden. */
  done?(): void;
};
/** A feature that follows the pointer, and what it is told. */
type Reader =
  /** Readers given one `from`, which holds the snap, share a single call of it; one whose `hits` says so reads `hit`. */
  | ({ mode: 'x'; from: Snaps; hits?: (at: Along) => boolean } & Reaches & Shown<Along>)
  | ({ mode: 'nearest' } & Reaches & Shown<Near>)
  /** Anywhere over the plot, told its x in CSS pixels. */
  | ({ mode: 'plot' } & Shown<number>);
type Pointing = {
  readers: Reader[];
  update: () => void;
  letGo: () => void;
  destroy: () => void;
  /** The placement last shown, while one is. */
  last: () => Placement | undefined;
};
type Placement = ReturnType<typeof placing>;
type XText = Extract<Grouped, { mode: 'x' }>;
/** A text in mode 'x' and what holds its snap, as a reader follows them. */
export type ByX = { text: XText; from: Snaps };

/** A text's own reading in mode 'x', or none for another mode. */
export const xText = (t: Grouped | undefined): ByX | undefined =>
  t?.mode === 'x' ? { text: t, from: t } : undefined;
/** Each chart's tooltip text in mode 'x', which onHover's rows read where it is given none. */
export const xTexts = new WeakMap<Internals, ByX>();
/** Per chart with a loupe, the series it follows at a place, which the tooltip writes in bold. */
export const loupes = new WeakMap<Internals, (at: Along) => Mark | null>();
/** Whether k is drawn with a loupe's focus: itself, of its group, or of its stack or dodge, which is one focus. */
export const withFocus = (chart: Internals, focus: Mark, k: Mark) => {
  const key = chart.origin(focus).arrange?.key;
  return (
    k === focus ||
    (focus.group !== undefined && k.group === focus.group) ||
    (key !== undefined && chart.origin(k).arrange?.key === key)
  );
};

/** A sample's height: a filled mark's top. */
export const yOf = (s: number | Sample | undefined) => (typeof s === 'number' ? s : s?.y2);
/** What k shows at a place: the keyed row's own, so rows at one x read apart, else its sample at x. */
export const sampleAt = (p: Along, k: Mark) =>
  kept(p.key?.mark === k ? sampleOf(k, p.key.row) : p.samples.get(k));

/** Whether a row of the box can be bold: one of a bar read by its interval. */
export const bolds = ({ samples }: Along) => {
  for (const k of samples.keys()) if (k.rows?.holding) return true;
  return false;
};
/** The bar the pointer is in at a place, where its row is bold: of the loupe's focus, if one is given. */
export const litAt = (chart: Internals, at: Along, focus: Mark | null | undefined) => {
  const h = bolds(at) ? at.hit() : null;
  return h?.mark.rows?.holding && (focus === undefined || (!!focus && withFocus(chart, focus, h.mark)))
    ? h
    : undefined;
};

/** The pixel of the x a place reads: the pointer's own where the x is its own, which xPx(xValue(px)) can miss by an ulp. */
export const pxAt = (chart: Internals, at: Along) => (at.x === chart.xValue(at.px) ? at.px : chart.xPx(at.x));

/** The text at a place, read once for all who ask by the same text; with a loupe, every line holds its mark. */
export const readAt = (chart: Internals, text: XText, at: Along) => {
  if (at.read?.[0] !== text)
    at.read = [text, atX(chart, text, at.x, at.samples, at.key ?? undefined, loupes.has(chart))];
  return at.read[1];
};

const charts = new WeakMap<Internals, Pointing>();
/** Reads the chart's pointer again where it is, as when the chart updates. */
export const reread = (chart: Internals) => charts.get(chart)?.update();

/** Where one placement reads: by snap, the x it reads, and by x, what each mark shows there, each made once. */
function placing(
  chart: Internals,
  px: number,
  py: number | undefined,
  key: Keyed,
  source: Source,
  /** The x a link matched, read as it is. */
  exact?: number,
) {
  let under: Near['hit'] | null | undefined;
  const hit = () =>
    under !== undefined
      ? under
      : (under = key || source === 'link' || py === undefined ? null : chart.hit(px, py, 0, isStem));
  const snapped = new Map<Snaps, number>();
  const read = new Map<number, Along>();
  const inPlot = () => {
    const m = chart.margin();
    const { width, height } = chart.size();
    const off = py !== undefined && (py < m.top || py > height - m.bottom);
    return !!key || !(px < m.left || px > width - m.right || off);
  };
  const at = {
    px,
    py,
    key,
    source,
    exact,
    marks: chart.marks(),
    // A reader whose snap keeps the pointer's own x is never too far, though xPx(xValue(px)) can miss px by an ulp.
    free: undefined as number | undefined,
    inPlot,
    along(from: Snaps): Along | null {
      if (!inPlot()) return null;
      let x = key ? xsOf(key.mark)[key.row]! : (exact ?? snapped.get(from));
      if (x === undefined) {
        const free = (at.free = chart.xValue(px));
        x = (from.snapOn ? from.snapOn(free, px, chart) : from.snap?.(free)) ?? free;
        snapped.set(from, x);
      }
      const had = read.get(x);
      if (had) return had;
      const made = { px, py, key, x, samples: sampled(chart, x), hit };
      read.set(x, made);
      return made;
    },
  };
  return at;
}

const plain: ByX = { text: { mode: 'x', title: () => '', value: y => String(y) }, from: {} };
/**
 * The placements made while reports are read together, which each report at the same place shares; null until one is
 * made. Reports read inside them mean the chart reported again, so the placements made before are dropped.
 */
let pool: Placement[] | null | undefined;
export const together = (f: () => void) => {
  const was = pool;
  pool = null;
  try {
    f();
  } finally {
    pool = was === undefined ? undefined : null;
  }
};

/**
 * The series a tooltip in mode 'x' lists where a report is, as `after` is given them, or null outside the plot: read
 * with `by`, else the chart's tooltip, else at the pointer's own x. A placement is reused only while the chart has not
 * reported since it was made: the one just shown, and the box's list with it, unless `fresh`, or one made earlier in
 * the same reports. Each report gets its own copy.
 */
export function seriesAt(
  chart: Internals,
  by: ByX | undefined,
  px: number,
  py: number | undefined,
  key: Keyed,
  source: Source,
  fresh = false,
  exact?: number,
): TooltipSeries[] | null {
  const { text, from } = by ?? xTexts.get(chart) ?? plain;
  const fits = (p: Placement | undefined) =>
    p?.marks === chart.marks() &&
    p.px === px &&
    (key
      ? p.key?.mark === key.mark && p.key.row === key.row
      : !p.key && p.source === source && p.py === py && p.exact === exact);
  const last = fresh ? undefined : charts.get(chart)?.last();
  let here = fits(last) ? last! : pool?.find(fits);
  if (!here) {
    here = placing(chart, px, py, key, source, exact);
    if (pool !== undefined) (pool ??= []).push(here);
  }
  const along = here.along(from);
  if (!along) return null;
  const series = along.series ?? atX(chart, text, along.x, along.samples, along.key ?? undefined).series;
  return series.map(s => ({ ...s }));
}

function pointing(chart: Internals): Pointing {
  const { root, doc } = chart;
  const readers: Reader[] = [];
  // The pointer in the page and where the chart was then: a hover follows the page, a pin keeps to the chart.
  let at: [number, number, number, number] | null = null;
  let held = false;
  let shown = false;
  // The user's pointer is on the chart, maybe over another feature's layer, so the app's is not shown.
  let inside = false;
  let fromApp = false;
  // On another feature's layer, such as a legend, whose focus a pin let go must leave alone.
  let aside = false;
  // The hits last shown, by reach: a pin refreshed under a legend's focus would hit the focused series first.
  let last = new Map<number, Near['hit'] | null>();
  let placed: Placement | undefined;
  const hide = (quiet = false) => {
    shown = false;
    placed = undefined;
    if (chart.linked) chart.linked.shown = null;
    for (const r of readers) r.hide(quiet);
    for (const r of readers) r.done?.();
  };
  const place = (quiet = false) => {
    placed = undefined;
    const was = last;
    last = new Map();
    const pinned = (reach: number) => {
      const h = quiet && was.get(reach);
      return h && chart.marks().includes(h.mark) ? h : null;
    };
    let key = chart.keyed?.() ?? null;
    let px: number;
    let py: number | undefined;
    let from: Source = 'keys';
    let exact: number | undefined;
    if (key) {
      if (held) [held, at] = [false, null];
      fromApp = true;
      ({ px, py } = key);
    } else if (at) {
      fromApp = false;
      from = 'own';
      const [x, y, left, top] = at;
      // Unheld, the page's own point, as onHover reads it: x + left - left can miss x by an ulp.
      const box = held ? root.getBoundingClientRect() : undefined;
      ({ px, py } = position(chart, box ? x + box.left - left : x, box ? y + box.top - top : y));
    } else {
      const app = inside ? null : chart.pointer();
      const heard = app || inside ? null : (chart.linked?.at() ?? null);
      from = app ? 'pointer' : 'link';
      if (!app && heard === null) {
        if (fromApp) {
          fromApp = false;
          hide(quiet);
        }
        return;
      }
      fromApp = true;
      if (app) ({ x: px, y: py } = app);
      else if (typeof heard === 'number') px = heard;
      // A row the link matched is shown wherever it is, as one the keys chose; its x is not snapped again.
      else if ('mark' in heard!) ({ px, py } = key = heard);
      else ({ px, x: exact } = heard!);
    }
    if (chart.drag.active || chart.drag.child) return hide(quiet);
    const near = (reach = NEAREST_PX): Near | null => {
      if (py === undefined) return null;
      let hit = last.get(reach);
      if (hit === undefined)
        last.set(reach, (hit = key ? key.hit : (pinned(reach) ?? pick(chart, px, py, reach))));
      return hit && { px, py, hit };
    };
    const here = (placed = placing(chart, px, py, key, from, exact));
    // Every reader's pick is made before any is shown, as a focus changes which of overlapping marks is hit.
    const shows = readers.map(r => {
      if (r.mode === 'nearest') {
        const p = near(r.reach?.());
        return p && (() => r.show(p, quiet, from, at));
      }
      if (r.mode === 'plot') return here.inPlot() && (() => r.show(px, quiet, from, at));
      const p = here.along(r.from);
      const reach = r.reach?.();
      // A keyboard step shows its row wherever it is.
      const far =
        !key && reach !== undefined && p && p.x !== here.free && Math.abs(chart.xPx(p.x) - px) > reach;
      if (p && !far && r.hits?.(p)) p.hit();
      return p && !far && (() => r.show(p, quiet, from, at));
    });
    shown = shows.some((show, i) => show && readers[i]!.pins !== false);
    if (chart.linked) chart.linked.shown = from === 'link' ? px : null;
    readers.forEach((r, i) => (shows[i] ? shows[i]!() : r.hide(quiet)));
    for (const r of readers) r.done?.();
  };
  const move = (e: PointerEvent) => {
    inside = true;
    aside = !owns(chart, e.target);
    if (held) {
      if (!aside) place();
      return;
    }
    if (chart.drag.active || chart.drag.child) {
      at = null;
      return hide();
    }
    // Over another feature's layer, such as a legend, the focus is that feature's to set.
    if (aside) {
      at = null;
      fromApp = false;
      return hide(true);
    }
    const { left, top } = root.getBoundingClientRect();
    at = [e.clientX, e.clientY, left, top];
    place();
  };
  const release = (e: PointerEvent) => {
    if (released(chart, e)) move(e);
  };
  const leave = () => {
    at = null;
    held = false;
    inside = false;
    hide();
  };
  const out = () => {
    leave();
    place();
  };
  // A lifted finger leaves the chart, and what it tapped is meant to stay until a tap elsewhere.
  const lift = (e: PointerEvent) => {
    inside = aside = false;
    if (held) return;
    if (e.pointerType !== 'touch') return out();
    held = !!at && shown;
    if (held) return;
    if (at) leave();
    place();
  };
  // Capturing, so a control that stops the tap still dismisses, and a tap on the chart sets its own state after.
  const away = () => {
    if (at) out();
  };
  const pin = (e: MouseEvent) => {
    if (e.target !== root || strayed(chart, e) || chart.drag.active) return;
    held = !!at && shown;
  };
  const letGo = () => {
    if (!held) return;
    held = false;
    at = null;
    hide(aside);
  };
  const escape = (e: KeyboardEvent) => {
    if (held && e.key === 'Escape') {
      letGo();
      place();
    }
  };
  root.addEventListener('pointerdown', move);
  // Capturing, so a child that stops its own events still moves what is shown and brings it back.
  root.addEventListener('pointermove', move, true);
  root.addEventListener('pointerup', release, true);
  root.addEventListener('pointerleave', lift);
  root.addEventListener('pointercancel', out);
  root.addEventListener('click', pin);
  doc.addEventListener('pointerdown', away, true);
  doc.addEventListener('keydown', escape);
  return {
    readers,
    update: () => place(!chart.keyed && held && aside),
    letGo,
    last: () => placed,
    destroy() {
      root.removeEventListener('pointerdown', move);
      root.removeEventListener('pointermove', move, true);
      root.removeEventListener('pointerup', release, true);
      root.removeEventListener('pointerleave', lift);
      root.removeEventListener('pointercancel', out);
      root.removeEventListener('click', pin);
      doc.removeEventListener('pointerdown', away, true);
      doc.removeEventListener('keydown', escape);
    },
  };
}

/** Follows the chart's one pointer reading: where the user's pointer, a pin, the app's pointer or the keys are, and what each mode picks there. */
export function follows(chart: Internals, reader: Reader) {
  let p = charts.get(chart);
  if (!p) charts.set(chart, (p = pointing(chart)));
  const { readers, update, letGo, destroy } = p;
  readers.push(reader);
  return {
    // Once for all the readers: a second reading would pick again under the focus the first one set.
    update() {
      if (readers[0] === reader) update();
    },
    letGo,
    destroy,
  } satisfies ReturnType<Feature>;
}
