import { blank, context } from '../blank.js';
import { idOf } from '../chart.js';
import { meets, named, written, type Rect } from '../labels.js';
import type { AreaOptions } from '../marks/area.js';
import { upTo } from '../marks/common.js';
import { inkOn } from '../paint.js';
import { same } from '../shared.js';
import { fontInto } from '../text.js';
import type { Col, Feature, Internals, Lighting, Mark, NullableCol } from '../types.js';
import { picturing } from './unprinted.js';

/** The px kept above and below a name, those more that a name needs where it did not stand before, and the most between two places tried. */
const [PAD, MORE, STEP] = [2, 4, 4];

/** The device px from zero past which a canvas, which keeps them as float32, no longer draws a shape as it is. */
const FAR = 1e30;

/** A stacked area as it is drawn: one x, and its two edges. */
type Layer = Mark & { channels: { x: [Col]; y: [Col, Col] } };
type Edges = { y1: number; y2: number };
type Name = { k: Layer; id: string; wide: number; over: Layer[] };

/** By layer, the rows after which it goes from one side of zero to the other, in the order of its rows. */
const turns = new WeakMap<Layer, number[]>();
const turnsOf = (chart: Internals, k: Layer) => {
  let at = turns.get(k);
  if (!at) {
    const { y } = chart.origin(k).options as { y: NullableCol };
    at = [];
    for (let i = 1; i < y.length; i++) if (y[i - 1]! < 0 !== y[i]! < 0) at.push(i - 1);
    turns.set(k, at);
  }
  return at;
};

/**
 * What a layer keeps clear over each of n stretches, `wide` px long, from `from` on: the highest lower edge and the lowest
 * upper one, in the marks' space, of where it is what is painted; of no thickness where it is not drawn. Every way to
 * draw a layer stays between the rows it joins, so its edges are furthest in at a row or at the end of a stretch. A
 * smooth curve is drawn straight where its rows are dense, so both count there. A stretch found less than `least` thick
 * is read no further.
 *
 * A layer of its stack painted later, in `over`, is drawn across it only between two rows on either side of zero.
 */
const clearOver = (
  chart: Internals,
  k: Layer,
  over: readonly Layer[],
  most: number,
  least: number,
  from: number,
  wide: number,
  n: number,
) => {
  const [x] = k.channels.x;
  const [p, q] = k.channels.y;
  const { curve } = k.options as AreaOptions;
  const bends = typeof curve === 'object' ? [false, true] : [false];
  const low = new Float64Array(n).fill(-Infinity);
  const high = new Float64Array(n).fill(Infinity);
  const take = (i: number, a: number, b: number) => {
    low[i] = Math.max(low[i]!, Math.min(a, b));
    high[i] = Math.min(high[i]!, Math.max(a, b));
  };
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
        : bends.map(straight => k.sampleAtX!(v, straight) as Edges | undefined);
    for (const e of ends) {
      const [a, b] = e && Number.isFinite(e.y1 - e.y2) ? [e.y1, e.y2] : [NaN, NaN];
      if (i) take(i - 1, a, b);
      if (i < n) take(i, a, b);
    }
  }

  const turned = chart.xValue(1) < chart.xValue(0);
  for (const o of over) {
    const at = turnsOf(chart, o);
    const [y1, y2] = o.channels.y;
    let next = 0;
    for (let c = 0; c < n; c++) {
      const i = turned ? n - 1 - c : c;
      if (!roomy(i)) continue;
      // A pixel more on each side, as rows that share one are drawn as one.
      const [s, t] = [chart.xValue(from + i * wide - 1), chart.xValue(from + (i + 1) * wide + 1)];
      const [l, r] = turned ? [t, s] : [s, t];
      if (!(x[at[next]! + 1]! > l)) next = upTo(at, upTo(x, l) - 2);
      for (let j = next; j < at.length && x[at[j]!]! < r && roomy(i); j++) {
        let [bottom, top] = [Infinity, -Infinity];
        const reach = (a: number, b: number) => {
          bottom = Math.min(bottom, a, b);
          top = Math.max(top, a, b);
        };
        for (const e of [at[j]!, at[j]! + 1]) {
          const v = Math.min(Math.max(x[e]!, l), r);
          if (v === x[e]) reach(y1[e]!, y2[e]!);
          else
            for (const straight of bends) {
              const e = o.sampleAtX!(v, straight) as Edges | undefined;
              if (e) reach(e.y1, e.y2);
            }
        }
        if (!(top > low[i]! && bottom < high[i]!)) continue;
        if (bottom - low[i]! > high[i]! - top) high[i] = bottom;
        else low[i] = top;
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
  return [low, high] as const;
};

/**
 * Writes the name of each stacked area inside its layer, where that is thickest over the whole width of the name, by the
 * layout alone and never by a frame of an animation. A name keeps its place on x while it fits there, moved along only to
 * stay in the plot; one that fits nowhere, clear of the labels, is left out.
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
          : layers.slice(i + 1).filter(o => chart.yAxis(o) === chart.yAxis(k) && turnsOf(chart, o).length);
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

    const high = (16 * font.size) / 12;
    const { width, height } = chart.size();
    const m = chart.margin();
    const taken: Rect[] = (written.get(root) ?? []).map(k => k.on ?? k);
    const found = new Map<string, Rect>();

    /** The places of a name: where it stands from px l on by what is clear there, and the ends of where it may. */
    const placing = ({ k, wide, over }: Name) => {
      const [x] = k.channels.x;
      const ends = [chart.xPx(x[0]!), chart.xPx(x[x.length - 1]!)];
      const from = Math.max(m.left, Math.min(...ends));
      const to = Math.min(width - m.right, Math.max(...ends));
      const on = chart.yAxis(k);
      const steps = (k.options as AreaOptions).curve === 'step';
      // How far from a row it can be drawn, as the rows on one device pixel are drawn on one x.
      const beside = (steps ? 0.5 : 1) / laid.density;
      const inPlot = (l: number, r: number) => {
        const at = Math.max(from, l);
        return [at, Math.max(0, Math.min(to, r) - at)] as const;
      };
      const scale = Math.abs(laid.axes.find(a => a[0] === on)![4]);
      const roomIn = (low: number, top: number, more: number) => {
        if (!(top > low)) return undefined;
        const edges = [chart.yPx(low, on), chart.yPx(top, on)];
        const t = Math.max(m.top, Math.min(...edges));
        const thick = Math.min(height - m.bottom, Math.max(...edges)) - t;
        return thick >= high + 2 * PAD + more ? { t, thick } : undefined;
      };
      const boxAt = (l: number, low: number, top: number, more: number) => {
        for (const [c, d] of [
          clear(more, ...inPlot(l - beside, l)),
          clear(more, ...inPlot(l + wide, l + wide + beside)),
        ]) {
          low = Math.max(low, c[0]!);
          top = Math.min(top, d[0]!);
        }
        const room = roomIn(low, top, more);
        if (!room) return undefined;
        const { t, thick } = room;
        const box = { l, t: t + (thick - high) / 2, r: l + wide, b: t + (thick + high) / 2, thick };
        return taken.some(b => meets(b, box)) ? undefined : box;
      };
      const clear = (more: number, l: number, each: number, n = 1) => {
        // A little less, as what is as thick as a name needs must not be lost to rounding.
        const least = (0.999 * laid.density * (high + 2 * PAD + more)) / scale;
        return clearOver(chart, k, over, Math.min(Number.MAX_VALUE, FAR / scale), least, l, each, n);
      };
      return { from, to, steps, beside, inPlot, roomIn, boxAt, clear };
    };
    const put = ({ id }: Name, box: Rect | undefined) => {
      if (!box) return;
      found.set(id, box);
      taken.push(box);
    };

    for (const name of names) {
      const { id, wide } = name;
      const { from, to, boxAt, clear } = placing(name);
      const l = chart.xPx(places.get(id) ?? NaN) - wide / 2;
      if (!(l + wide > from && l < to && to - from >= wide)) continue;
      const at = Math.min(Math.max(l, from), to - wide);
      const [low, top] = clear(0, at, wide);
      put(name, boxAt(at, low[0]!, top[0]!, 0));
    }
    for (const name of names) {
      const { id, wide } = name;
      if (found.has(id)) continue;
      const { from, to, steps, beside, inPlot, roomIn, boxAt, clear } = placing(name);
      const n = Math.ceil(wide / STEP);
      const step = wide / n;
      const all = Math.floor((to - from) / step);
      if (!(all >= n)) continue;
      const start = (from + to - all * step) / 2;
      const [low, top] = clear(MORE, start, step, all);
      let best: ReturnType<typeof boxAt>;
      let most = -Infinity;
      const over = (i: number, end: number) => {
        let [a, b] = [-Infinity, Infinity];
        for (let j = i; j < end; j++) [a, b] = [Math.max(a, low[j]!), Math.min(b, top[j]!)];
        return [a, b] as const;
      };
      const tried = (l: number, [a, b]: readonly [number, number]) => {
        // Of places as thick as each other, the one nearest the middle.
        const worth = (thick = -Infinity) => thick - 1e-6 * Math.abs(2 * l + wide - from - to);
        if (!(worth(roomIn(a, b, MORE)?.thick) > most)) return;
        const box = boxAt(l, a, b, MORE);
        if (worth(box?.thick) > most) [best, most] = [box, worth(box!.thick)];
      };
      for (let i = 0; i + n <= all; i++) tried(start + i * step, over(i, i + n));
      // A place hardly wider than the name can lie between two of those tried, and has whole all but one of the stretches
      // that a name covers. The start is halved in on: to the right while the left end has no room, to the left while the
      // right has none. Slopes give a little more there always, so only much more is worth it on them.
      const gains = (edges: readonly [number, number]) =>
        (roomIn(...edges, MORE)?.thick ?? -Infinity) >
        (steps ? most + 1 : Math.max(most, high + 2 * PAD + MORE) + MORE);
      for (let i = -1; i + n <= all; i++) {
        const [a, b] = over(i + 1, i + n);
        if (!gains([a, b])) continue;
        const [first, last] = [start + (i + 1) * step, start + (i + n) * step];
        let [lo, hi] = [Math.max(from, first - step), Math.min(to - wide, first)];
        for (let tries = 0; tries < 8 && lo <= hi; tries++) {
          const l = (lo + hi) / 2;
          const [left, right] = [inPlot(l - beside, first), inPlot(last, l + wide + beside)].map(part => {
            const [c, d] = clear(MORE, ...part);
            return [Math.max(a, c[0]!), Math.min(b, d[0]!)] as const;
          }) as [readonly [number, number], readonly [number, number]];
          const [starts, ends] = [gains(left), gains(right)];
          if (starts && ends) tried(l, [Math.max(left[0], right[0]), Math.min(left[1], right[1])]);
          if (starts === ends) break;
          if (starts) hi = l;
          else lo = l;
        }
      }
      put(name, best);
    }

    if (!still) places = new Map([...found].map(([id, { l, r }]) => [id, chart.xValue((l + r) / 2)]));
    const was = named.get(root) ?? [];
    const boxes = [...found.values()];
    if (boxes.length !== was.length || boxes.some((b, i) => !same(Object.values(b), Object.values(was[i]!))))
      named.set(root, boxes);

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
