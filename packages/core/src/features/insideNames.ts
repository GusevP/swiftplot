import { blank, context } from '../blank.js';
import { idOf } from '../chart.js';
import { meets, named, written, type Rect } from '../labels.js';
import type { AreaOptions } from '../marks/area.js';
import { upTo } from '../marks/common.js';
import { inkOn } from '../paint.js';
import { same } from '../shared.js';
import { fontInto } from '../text.js';
import type { Col, Feature, Internals, Lighting, Mark } from '../types.js';
import { picturing } from './unprinted.js';

/** The px kept above and below a name, those more that a name needs where it did not stand before, and the most between two places tried. */
const [PAD, MORE, STEP] = [2, 4, 4];

/** A stacked area as it is drawn: one x, and its two edges. */
type Layer = Mark & { channels: { x: [Col]; y: [Col, Col] } };
type Edges = { y1: number; y2: number };
type Name = { k: Layer; id: string; wide: number };

/**
 * What a layer keeps clear over each of n stretches, `wide` px long, from `from` on: its highest lower edge and its lowest
 * upper one, in the marks' space. Every way to draw a layer stays between the rows it joins, so its edges are furthest in
 * at a row or at the end of a stretch. A smooth curve is drawn straight where its rows are dense, so both count there.
 * A stretch found less than `least` thick is read no further.
 */
const clearOver = (chart: Internals, k: Layer, least: number, from: number, wide: number, n: number) => {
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
  let was = 0;
  for (let i = 0; i <= n; i++) {
    // The end of the last row can come back from its pixel a rounding error past it.
    const v = Math.min(Math.max(chart.xValue(from + i * wide), x[0]!), x[x.length - 1]!);
    const row = upTo(x, v);
    // Two rows within a pixel stand for what is drawn between them, which takes longer to read.
    const ends =
      Math.abs(chart.xPx(x[row]!) - chart.xPx(x[row - 1]!)) < 1
        ? [row - 1, row].map(j => ({ y1: p[j]!, y2: q[j]! }))
        : bends.map(straight => k.sampleAtX!(v, straight) as Edges);
    for (const { y1, y2 } of ends) {
      if (i) take(i - 1, y1, y2);
      if (i < n) take(i, y1, y2);
    }
    let [a, b] = [low[i - 1] ?? NaN, high[i - 1] ?? NaN];
    for (let j = Math.min(was, row), to = i && Math.max(was, row); j < to && !(b - a < least); j++) {
      const [s, t] = [p[j]!, q[j]!];
      if (s < t) {
        if (s > a) a = s;
        if (t < b) b = t;
      } else {
        if (t > a) a = t;
        if (s < b) b = s;
      }
    }
    if (i) [low[i - 1], high[i - 1]] = [a, b];
    was = row;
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
    const names = (chart.marks() as readonly Layer[]).flatMap((k): Name[] => {
      const wide = k.type === 'area' && chart.origin(k) !== k && k.label ? font.width(k.label) : 0;
      return wide > 0 && k.points ? [{ k, id: idOf(k)!, wide }] : [];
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
    const placing = ({ k, wide }: Name) => {
      const [x] = k.channels.x;
      const ends = [chart.xPx(x[0]!), chart.xPx(x[x.length - 1]!)];
      const from = Math.max(m.left, Math.min(...ends));
      const to = Math.min(width - m.right, Math.max(...ends));
      const on = chart.yAxis(k);
      const by = laid.axes.find(a => a[0] === on)![4] / laid.density;
      const boxAt = (l: number, low: number, top: number, more: number) => {
        if (!(top > low)) return undefined;
        const edges = [chart.yPx(low, on), chart.yPx(top, on)];
        const t = Math.max(m.top, Math.min(...edges));
        const thick = Math.min(height - m.bottom, Math.max(...edges)) - t;
        if (!(thick >= high + 2 * PAD + more)) return undefined;
        const box = { l, t: t + (thick - high) / 2, r: l + wide, b: t + (thick + high) / 2, thick };
        return taken.some(b => meets(b, box)) ? undefined : box;
      };
      // A little less, as what is as thick as a name needs must not be lost to rounding.
      return { from, to, boxAt, leastOf: (more: number) => (0.999 * (high + 2 * PAD + more)) / Math.abs(by) };
    };
    const put = ({ id }: Name, box: Rect | undefined) => {
      if (!box) return;
      found.set(id, box);
      taken.push(box);
    };

    for (const name of names) {
      const { k, id, wide } = name;
      const { from, to, boxAt, leastOf } = placing(name);
      const l = chart.xPx(places.get(id) ?? NaN) - wide / 2;
      if (!(l + wide > from && l < to && to - from >= wide)) continue;
      const at = Math.min(Math.max(l, from), to - wide);
      const [low, top] = clearOver(chart, k, leastOf(0), at, wide, 1);
      put(name, boxAt(at, low[0]!, top[0]!, 0));
    }
    for (const name of names) {
      const { k, id, wide } = name;
      if (found.has(id)) continue;
      const { from, to, boxAt, leastOf } = placing(name);
      const n = Math.ceil(wide / STEP);
      const step = wide / n;
      const all = Math.floor((to - from) / step);
      if (!(all >= n)) continue;
      const start = (from + to - all * step) / 2;
      const [low, top] = clearOver(chart, k, leastOf(MORE), start, step, all);
      let best: ReturnType<typeof boxAt>;
      let most = -Infinity;
      for (let i = 0; i + n <= all; i++) {
        let [a, b] = [-Infinity, Infinity];
        for (let j = i; j < i + n; j++) [a, b] = [Math.max(a, low[j]!), Math.min(b, top[j]!)];
        const box = boxAt(start + i * step, a, b, MORE);
        // Of places as thick as each other, the one nearest the middle.
        const worth = box ? box.thick - 1e-6 * Math.abs(box.l + box.r - from - to) : -Infinity;
        if (worth > most) [best, most] = [box, worth];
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
