import { blank, context } from '../blank.js';
import { idOf } from '../chart.js';
import { meets, named, written, type Rect } from '../labels.js';
import type { AreaOptions } from '../marks/area.js';
import { upTo } from '../marks/common.js';
import { inkOn } from '../paint.js';
import { same } from '../shared.js';
import { fontInto } from '../text.js';
import type { Col, Feature, Internals, Lighting, Mark, NullableCol } from '../types.js';
import { straightAt } from './describe.js';
import { picturing } from './unprinted.js';

/**
 * The px kept above and below a name, those more that a name needs where it did not stand before, the most between two
 * places tried at first, and the least between two at all.
 */
const [PAD, MORE, STEP, LEAST] = [2, 4, 4, 1 / 16];

/** The least px from a name to the left and the right edge of the plot. */
const GAP = 6;

/** The device px from zero past which a canvas, which keeps them as float32, no longer draws a shape as it is. */
const FAR = 1e30;

/** A stacked area as it is drawn: one x, and its two edges. */
type Layer = Mark & { channels: { x: [Col]; y: [Col, Col] } };
type Edges = { y1: number; y2: number };
/** What is clear from its lowest to its highest, but for what stands in it, the `walls`. */
type Span = readonly [low: number, top: number, walls: readonly Wall[]];
type Wall = readonly [from: number, to: number];
type Name = { k: Layer; id: string; wide: number; over: Layer[] };

const NONE: readonly Wall[] = [];
const both = ([a, b, v]: Span, [c, d, w]: Span): Span => [
  Math.max(a, c),
  Math.min(b, d),
  v.length && w.length ? [...v, ...w] : v.length ? v : w,
];
/** The widest part from a to b that no wall reaches into. */
const widest = (a: number, b: number, walls: readonly Wall[]): Wall => {
  if (!walls.length) return [a, b];
  let best: Wall = [a, a];
  for (const [from, to] of [...walls].sort((p, q) => p[0] - q[0]).concat([[b, b]])) {
    if (Math.min(from, b) - a > best[1] - best[0]) best = [a, Math.min(from, b)];
    a = Math.max(a, to);
  }
  return best;
};

/** By layer, the rows after which it goes from one side of zero to the other, and those where it is not drawn, each in order. */
const scans = new WeakMap<Layer, { turns: number[]; breaks: number[] }>();
const scanOf = (chart: Internals, k: Layer) => {
  let scan = scans.get(k);
  if (!scan) {
    const { y } = chart.origin(k).options as { y: NullableCol };
    const [p, q] = k.channels.y;
    scan = { turns: [], breaks: [] };
    for (let i = 0; i < y.length; i++) {
      if (i && y[i - 1]! < 0 !== y[i]! < 0) scan.turns.push(i - 1);
      if (!Number.isFinite(p[i]) || !Number.isFinite(q[i])) scan.breaks.push(i);
    }
    scans.set(k, scan);
  }
  return scan;
};

/** Reads the edges of layers between two rows as one layout draws them: a run of rows is a curve or straight as a whole. */
const reading = (chart: Internals) => {
  const runs = new Map<Layer, boolean[]>();
  return (k: Layer, v: number, row: number) => {
    let straight = false;
    if (typeof (k.options as AreaOptions).curve === 'object') {
      let known = runs.get(k);
      if (!known) runs.set(k, (known = []));
      straight = known[upTo(scanOf(chart, k).breaks, row)] ??= straightAt(chart, k, v);
    }
    return k.sampleAtX!(v, straight) as Edges | undefined;
  };
};

/**
 * The room for a name over each of n stretches, `wide` px long, from `from` on: the highest lower edge and the lowest
 * upper one, in the marks' space, of what is painted of the layer under the whole stretch, by the form drawn there; of no
 * thickness where it is not drawn. Every form stays between the rows it joins, so the edges are furthest in at a row or at
 * the end of a stretch. A stretch found less than `least` thick is read no further.
 *
 * A layer of its stack painted later, in `over`, is drawn across it only between two rows on either side of zero: what it
 * covers of a stretch there is a wall.
 */
const clearOver = (
  chart: Internals,
  k: Layer,
  over: readonly Layer[],
  edgesAt: ReturnType<typeof reading>,
  most: number,
  least: number,
  from: number,
  wide: number,
  n: number,
) => {
  const [x] = k.channels.x;
  const [p, q] = k.channels.y;
  const low = new Float64Array(n).fill(-Infinity);
  const high = new Float64Array(n).fill(Infinity);
  const take = (i: number, a: number, b: number) => {
    low[i] = Math.max(low[i]!, Math.min(a, b));
    high[i] = Math.min(high[i]!, Math.max(a, b));
  };
  const walls: Wall[][] = [];
  const roomy = (i: number) => high[i]! - low[i]! >= least;
  const drawn = (j: number) => Math.abs(p[j]!) <= most && Math.abs(q[j]!) <= most;
  const rows = new Int32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    // The end of the last row can come back from its pixel a rounding error past it.
    const v = Math.min(Math.max(chart.xValue(from + i * wide), x[0]!), x[x.length - 1]!);
    const row = (rows[i] = upTo(x, v));
    // Two rows within a pixel stand for what is drawn between them, which takes longer to read.
    const ends = !(drawn(row - 1) && (x[row - 1] === v || drawn(row)))
      ? [undefined]
      : Math.abs(chart.xPx(x[row]!) - chart.xPx(x[row - 1]!)) < 1
        ? [row - 1, row].map(j => ({ y1: p[j]!, y2: q[j]! }))
        : [edgesAt(k, v, row - 1)];
    for (const e of ends) {
      const [a, b] = e && Number.isFinite(e.y1 - e.y2) ? [e.y1, e.y2] : [NaN, NaN];
      if (i) take(i - 1, a, b);
      if (i < n) take(i, a, b);
    }
  }

  const turned = chart.xValue(1) < chart.xValue(0);
  for (const o of over) {
    const at = scanOf(chart, o).turns;
    const [y1, y2] = o.channels.y;
    const isDrawn = (row: number) => Number.isFinite(y1[row]) && Number.isFinite(y2[row]);
    let next = 0;
    for (let c = 0; c < n; c++) {
      const i = turned ? n - 1 - c : c;
      if (!roomy(i)) continue;
      const [s, t] = [chart.xValue(from + i * wide), chart.xValue(from + (i + 1) * wide)];
      const [l, r] = turned ? [t, s] : [s, t];
      if (!(x[at[next]! + 1]! > l)) next = upTo(at, upTo(x, l) - 2);
      for (let j = next; j < at.length && x[at[j]!]! < r && roomy(i); j++) {
        const e = at[j]!;
        if (!isDrawn(e) || !isDrawn(e + 1)) continue;
        let [bottom, top] = [Infinity, -Infinity];
        for (const row of [e, e + 1]) {
          const v = Math.min(Math.max(x[row]!, l), r);
          const at = v === x[row] ? { y1: y1[row]!, y2: y2[row]! } : edgesAt(o, v, e);
          if (!at) continue;
          bottom = Math.min(bottom, at.y1, at.y2);
          top = Math.max(top, at.y1, at.y2);
        }
        if (!(top > low[i]! && bottom < high[i]!)) continue;
        const among = (walls[i] ??= []);
        among.push([bottom, top]);
        const [a, b] = widest(low[i]!, high[i]!, among);
        if (!(b - a >= least)) high[i] = -Infinity;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    let [a, b] = [low[i]!, high[i]!];
    for (
      let j = Math.min(rows[i]!, rows[i + 1]!), to = Math.max(rows[i]!, rows[i + 1]!);
      j < to && b - a >= least;
      j++
    ) {
      const [s, t] = [p[j]!, q[j]!];
      if (s < t && s >= -most && t <= most) {
        if (s > a) a = s;
        if (t < b) b = t;
      } else if (t <= s && t >= -most && s <= most) {
        if (t > a) a = t;
        if (s < b) b = s;
      } else a = NaN;
    }
    [low[i], high[i]] = [a, b];
  }
  return Array.from(low, (a, i): Span => [a, high[i]!, walls[i] ?? NONE]);
};

/**
 * Writes the name of each stacked area inside its layer, where that is thickest over the whole width of the name, by the
 * layout alone and never by a frame of an animation. A name keeps its place on x while it fits there, moved along only to
 * stay in the plot and clear of its edges; one that fits nowhere, clear of the labels, is left out.
 */
export const insideNames: Feature = chart => {
  const { doc, root } = chart;
  const layer = chart.layer('div', 'inset:0');
  // The legend has the names for a screen reader.
  layer.setAttribute('aria-hidden', 'true');
  /** By id, the x in the marks' space that the middle of a name stands on. */
  let places = new Map<string, number>();
  const shown = new Map<string, HTMLElement>();
  let how: Lighting | undefined;
  let placed: unknown[] = [];

  const light = () => {
    if (!how) return;
    const [others, , only, isLit, picked] = how;
    for (const k of chart.marks()) {
      const e = shown.get(idOf(k)!);
      if (e && k.type === 'area')
        e.style.opacity = isLit(k) || k === only?.mark || picked?.has(k) ? '' : String(others);
    }
  };

  const place = (still = false) => {
    const laid = chart.laid();
    if (!laid) return;
    const role = chart.font('legend');
    // Its digits measured too, as the edges of a layer are held to the width.
    const font = role.in(role.family);
    const layers = (chart.marks() as readonly Layer[]).filter(
      k => k.type === 'area' && chart.origin(k) !== k && k.points,
    );
    const names = layers.flatMap((k, i): Name[] => {
      const wide = k.label ? font.width(k.label) : 0;
      // Steps go over zero at a row, with nothing drawn across it. Layers on the other axis are drawn to be seen through.
      const over = () =>
        (k.options as AreaOptions).curve === 'step'
          ? []
          : layers
              .slice(i + 1)
              .filter(o => chart.yAxis(o) === chart.yAxis(k) && scanOf(chart, o).turns.length);
      return wide > 0 ? [{ k, id: idOf(k)!, wide, over: over() }] : [];
    });
    const theme = chart.theme();
    const next = [
      laid.key,
      still,
      theme,
      written.get(root),
      ...laid.axes.flatMap(([, , , at, by]) => [at, by]),
      ...names.flatMap(({ k, wide }) => [k, wide, chart.color(k.color)]),
    ];
    if (same(next, placed)) return;
    placed = next;

    const edgesAt = reading(chart);
    const high = (16 * font.size) / 12;
    const { width, height } = chart.size();
    const m = chart.margin();
    const taken: Rect[] = (written.get(root) ?? []).map(k => k.on ?? k);
    const found = new Map<string, Rect>();

    /** The places of a name: where it stands from px l on by what is clear there, and the ends of where it may. */
    const placing = ({ k, wide, over }: Name) => {
      const [x] = k.channels.x;
      const ends = [chart.xPx(x[0]!), chart.xPx(x[x.length - 1]!)];
      const left = Math.max(m.left, Math.min(...ends));
      const right = Math.min(width - m.right, Math.max(...ends));
      const from = Math.max(left, m.left + GAP);
      const to = Math.min(right, width - m.right - GAP);
      // The middle of what is in view of the layer, as near as a name can stand to it.
      const middle = Math.min(Math.max((left + right - wide) / 2, from), to - wide);
      const on = chart.yAxis(k);
      // How far from a row it can be drawn, as the rows on one device pixel are drawn on one x.
      const beside = ((k.options as AreaOptions).curve === 'step' ? 0.5 : 1) / laid.density;
      const inPlot = (l: number, r: number) => {
        const at = Math.max(left, l);
        return [at, Math.max(0, Math.min(right, r) - at)] as const;
      };
      const scale = Math.abs(laid.axes.find(a => a[0] === on)![4]);
      const roomIn = ([low, top, walls]: Span, more: number) => {
        if (!(top > low)) return undefined;
        const inPx = (p: number, q: number): Wall => {
          const [a, b] = [chart.yPx(p, on), chart.yPx(q, on)];
          return a < b ? [a, b] : [b, a];
        };
        const [a, b] = inPx(low, top);
        const [t, e] = widest(
          Math.max(m.top, a),
          Math.min(height - m.bottom, b),
          walls.map(([p, q]) => inPx(p, q)),
        );
        return e - t >= high + 2 * PAD + more ? { t, thick: e - t } : undefined;
      };
      const boxAt = (l: number, span: Span, more: number) => {
        const room = roomIn(span, more);
        if (!room) return undefined;
        const { t, thick } = room;
        return { l, t: t + (thick - high) / 2, r: l + wide, b: t + (thick + high) / 2, thick };
      };
      const clear = (more: number, l: number, each: number, n = 1) => {
        // A little less, as what is as thick as a name needs must not be lost to rounding.
        const least = (0.999 * laid.density * (high + 2 * PAD + more)) / scale;
        return clearOver(chart, k, over, edgesAt, Math.min(Number.MAX_VALUE, FAR / scale), least, l, each, n);
      };
      const part = (more: number, l: number, r: number) => clear(more, ...inPlot(l, r))[0]!;
      /** What is clear under a name from l on, where `span` is under it, with what is drawn beside it. */
      const widened = (l: number, span: Span, more: number) =>
        both(both(span, part(more, l - beside, l)), part(more, l + wide, l + wide + beside));
      return { from, to, middle, beside, roomIn, boxAt, clear, part, widened };
    };
    const free = (box: Rect) => !taken.some(b => meets(b, box));
    const put = ({ id }: Name, box: Rect) => {
      found.set(id, box);
      taken.push(box);
    };

    for (const name of names) {
      const { id, wide } = name;
      const { from, to, boxAt, part, widened } = placing(name);
      const l = chart.xPx(places.get(id) ?? NaN) - wide / 2;
      if (!(l + wide > from && l < to && to - from >= wide)) continue;
      const at = Math.min(Math.max(l, from), to - wide);
      const box = boxAt(at, widened(at, part(0, at, at + wide), 0), 0);
      if (box && free(box)) put(name, box);
    }
    for (const name of names) {
      const { id, wide } = name;
      if (found.has(id)) continue;
      const { from, to, middle, beside, roomIn, boxAt, clear, part, widened } = placing(name);
      if (!(to - from >= wide)) continue;
      const n = Math.ceil(wide / STEP);
      const step = wide / n;
      const all = Math.max(n, Math.floor((to - from) / step));
      const start = (from + to - all * step) / 2;
      const parts = clear(MORE, start, step, all);
      const over = (i: number, end: number) => parts.slice(i, end).reduce(both, [-Infinity, Infinity, NONE]);
      let best: ReturnType<typeof boxAt>;
      let most = -Infinity;
      // Of places as thick as each other, the one nearest the middle.
      const worth = (l: number, thick = -Infinity) => thick - 2e-6 * Math.abs(l - middle);
      const tried = (l: number, span: Span) => {
        const box = boxAt(l, span, MORE);
        if (box && worth(l, box.thick) > most && free(box)) [best, most] = [box, worth(l, box.thick)];
        return box;
      };
      const whole = (l: number, span: Span) => {
        if (worth(l, roomIn(span, MORE)?.thick) > most) tried(l, widened(l, span, MORE));
      };
      for (let i = 0; i + n <= all; i++) whole(start + i * step, over(i, i + n));
      for (const l of [from, middle, to - wide]) whole(l, part(MORE, l, l + wide));

      // Between two of those, a name has no more room than what all the starts there cover leaves it, so a range is halved
      // for as long as that is enough for a name, or for one a pixel thicker than the best.
      const enough = (span: Span) => (roomIn(span, MORE)?.thick ?? -Infinity) > most + 1;
      for (let i = -1; i + n <= all; i++) {
        const inner = over(i + 1, i + n);
        if (!enough(inner)) continue;
        const [first, last] = [start + (i + 1) * step, start + (i + n) * step];
        // `atLo` is what the first start of a range has clear but for its left end, `atHi` the last but for its right end.
        const halve = (lo: number, hi: number, atLo: Span, atHi: Span) => {
          if (!(hi - lo > LEAST && enough(both(atLo, atHi)))) return;
          const l = (lo + hi) / 2;
          const right = both(atLo, part(MORE, lo + wide, l + wide + beside));
          const left = both(atHi, part(MORE, l - beside, hi));
          const box = tried(l, both(left, right));
          // A label in the way of them all.
          if (box && !free({ ...box, l: hi, r: lo + wide })) return;
          halve(lo, l, atLo, left);
          halve(l, hi, right, atHi);
        };
        const [lo, hi] = [Math.max(from, first - step), Math.min(to - wide, first)];
        if (lo < hi)
          halve(
            lo,
            hi,
            both(inner, part(MORE, last, lo + wide + beside)),
            both(inner, part(MORE, hi - beside, first)),
          );
      }
      if (best) put(name, best);
    }

    if (!still) places = new Map([...found].map(([id, { l, r }]) => [id, chart.xValue((l + r) / 2)]));
    const was = named.get(root) ?? [];
    const boxes = [...found.values()];
    if (boxes.length !== was.length || boxes.some((b, i) => !same(b, was[i]!))) named.set(root, boxes);

    const inked = inkOn(context(chart.canvas) ?? blank, theme.surface);
    fontInto(layer.style, font);
    for (const { k, id, wide } of names) {
      const box = found.get(id);
      if (!box) continue;
      let e = shown.get(id);
      if (!e) {
        shown.set(id, (e = layer.appendChild(doc.createElement('div'))));
        e.style.cssText = 'position:absolute;white-space:nowrap;text-align:center';
      }
      if (e.textContent !== k.label) e.textContent = k.label!;
      const { style } = e;
      [style.left, style.top, style.width] = [`${box.l}px`, `${box.t}px`, `${wide}px`];
      style.lineHeight = `${high}px`;
      style.color = inked(chart.color(k.color), (k.options as AreaOptions).alpha) ?? theme.text;
    }
    for (const [id, e] of shown)
      if (!found.has(id)) {
        shown.delete(id);
        e.remove();
      }
    light();
  };

  const before = chart.painted;
  chart.painted = (...next) => {
    before?.(...next);
    how = next;
    light();
  };
  const was = picturing.get(root);
  picturing.set(root, held => {
    was?.(held);
    if (!held) place(held === undefined);
  });
  return {
    update: () => place(),
    destroy() {
      named.delete(root);
      layer.remove();
    },
  };
};
