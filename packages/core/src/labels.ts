import { blank, context, Path } from './blank.js';
import { turnAt } from './marks/common.js';
import { stroke, type Dash } from './marks/dashed.js';
import { fontInto, type Font } from './text.js';
import type { Annotate, Label, View } from './types.js';

/** A label's font where it is neither its role's nor the chart's, as the donut centre's: off the public `Label`. */
export const OWN = Symbol('font');
export type Owned = Label & { [OWN]?: Font };

/**
 * A bar's label, off the public `Label`, that `annotate` writes with every other bar label of the chart or with none:
 * its slot and the width of its axis' wider end in CSS pixels, whether it lies, whether the app fixed its angle, and
 * the form it takes turned -90.
 */
export const CROWD = Symbol('crowd');
export type Crowd = { slot: number; ends: number; lying: boolean; fixed: boolean; turned?: Label };
type Crowded = Label & { [CROWD]?: Crowd };

/** Makes an empty box the straight line from (x1, y1) to (x2, y2), `width` px thick about its middle, in CSS pixels. */
export const lead = (
  line: HTMLElement,
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  color: string,
  style: 'solid' | 'dashed' = 'solid',
  width = 1,
) => {
  const long = Math.hypot(x2 - x1, y2 - y1);
  line.style.cssText = `position:absolute;left:${(x1 + x2 - long) / 2}px;top:${(y1 + y2) / 2 - (width - 1) / 2}px;width:${long}px;border-top:${width}px ${style};transform:rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
  line.style.borderTopColor = color;
};

type Corner = [number, number];
export type Rect = { l: number; t: number; r: number; b: number };
type Box = Rect & {
  text: string;
  scale: number;
  color?: string;
  /** The CSS font and its size, where the label's font is not the chart's. */
  css?: string;
  px?: number;
  leader?: number[];
  muted?: string;
  /** A turned label's angle, the anchor's distance from its left edge, and the box it covers on the screen. */
  rotate?: number;
  origin?: number;
  on?: Rect;
};

/**
 * The box from left edge l, width w and half height `half` about the anchor (x, y), turned `deg` degrees clockwise
 * about the anchor: the box it covers on the screen, and the box in the turned frame, where two labels of one angle
 * are tested.
 */
export const turned = (
  x: number,
  y: number,
  l: number,
  w: number,
  half: number,
  deg = 0,
): [on: Rect, frame: Rect] => {
  const box = { l, t: y - half, r: l + w, b: y + half };
  if (!deg) return [box, box];
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // The middle of the text, turned about the anchor, and half the turned box's width and height.
  const m = l + w / 2 - x;
  const [mx, my] = [x + m * c, y + m * s];
  const [ex, ey] = [(w / 2) * Math.abs(c) + half * Math.abs(s), (w / 2) * Math.abs(s) + half * Math.abs(c)];
  const [fx, fy] = [x * c + y * s - x, y * c - x * s - y];
  return [
    { l: mx - ex, t: my - ey, r: mx + ex, b: my + ey },
    { l: box.l + fx, t: box.t + fy, r: box.r + fx, b: box.b + fy },
  ];
};
export const meets = (p: Rect, q: Rect, e = 0) =>
  p.l < q.r - e && q.l < p.r - e && p.t < q.b - e && q.t < p.b - e;

const inside = (shape: Corner[], x: number, y: number) => {
  let within = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [shape[i]!, shape[j]!];
    if (yi > y !== yj > y && x < xi + ((xj - xi) * (y - yi)) / (yj - yi)) within = !within;
  }
  return within;
};
const cross = (a: number[], b: number[], c: number[], d: number[]) => {
  const side = (p: number[], q: number[], r: number[]) =>
    Math.sign((q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
};
// The whole of a box is uncovered when its corners are and no edge of the outline cuts through
// it; the corners alone miss a wedge still to come that passes between them. The box is taken a
// little smaller, so that one touching the edge of the plot counts as inside it.
const uncovered = (shape: Corner[], k: Rect) => {
  const [l, t, r, b] = [k.l + 0.5, k.t + 0.5, k.r - 0.5, k.b - 0.5];
  const corners = [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ];
  return (
    corners.every(([x, y]) => inside(shape, x!, y!)) &&
    !shape.some((p, i) =>
      corners.some((q, j) => cross(p, shape[(i + 1) % shape.length]!, q, corners[(j + 1) % 4]!)),
    )
  );
};

/** What measures a label in a view, in CSS pixels. */
export const measuring =
  ({ dpr, font, fontFor }: Pick<View, 'dpr' | 'font' | 'fontFor'>) =>
  (label: Label) => {
    const { text, role, scale: sized } = label;
    const scale = Number.isFinite(sized) && sized! >= 0 ? sized! : 1;
    let f = (label as Owned)[OWN] ?? (role ? fontFor(role) : font);
    if (label.font) f = f.in(label.font);
    const [x, y, w] = [label.x / dpr, label.y / dpr, f.width(text) * scale];
    const half = (8 * f.size * scale) / 12;
    const l = label.align === 'start' ? x : label.align === 'end' ? x - w : x - w / 2;
    const deg = +label.rotate! || 0;
    return { label, f, scale, x, y, w, half, l, deg, turn: turned(x, y, l, w, half, deg) };
  };

/** The labels written on a chart of W by H, the highest priority first: those inside it and clear of the ones before; two of `crowd` may meet. */
export const placing = (
  labels: Label[],
  measure: ReturnType<typeof measuring>,
  W: number,
  H: number,
  crowd?: ReadonlySet<Label>,
) => {
  const kept: ReturnType<typeof measure>[] = [];
  for (const label of labels.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))) {
    const m = measure(label);
    const [on, frame] = m.turn;
    if (
      !(on.l < 0 || on.t < 0 || on.r > W || on.b > H) &&
      !kept.some(
        k =>
          !(crowd?.has(label) && crowd.has(k.label)) &&
          (k.deg === m.deg ? meets(k.turn[1], frame) : meets(k.turn[0], on)),
      )
    )
      kept.push(m);
  }
  return kept;
};

/** By chart root, the boxes of the labels written on it, `on` where one is turned; none while none is written. */
export const written = new WeakMap<Element, readonly (Rect & { on?: Rect })[]>();

/** By chart root, the boxes of the names inside its stacked areas, which notes keep clear of as well. */
export const named = new WeakMap<Element, readonly Rect[]>();

/**
 * Writes the labels of a chart's marks as DOM and draws their rules on a canvas. A mark that returns `labels` or `rules` from prepare()
 * returns this with them, as `annotate`; the chart makes one writer of it and hands it those of every shown mark.
 */
export const annotate: Annotate = (layer, axes, color, circle) => {
  const doc = axes.ownerDocument;
  const root = axes.parentElement!;
  // The labels, in a layer made when the first one is asked for.
  let notes: HTMLDivElement | undefined;
  let noted = '[]';
  let boxes: (Box & { el: HTMLElement; lines?: HTMLElement[] })[] = [];
  // The labels the boxes are of, whose colour a paint() may change; where they sit changes only in prepare().
  let placed: ReturnType<typeof placing> = [];
  // The rules, on a canvas between the marks' canvases and the axis text, made when the first one is asked for.
  let lines: HTMLCanvasElement | undefined;
  let pen: CanvasRenderingContext2D = blank;
  let ruled = '[]';
  let clipped = '';
  const writer: ReturnType<Annotate> = {
    write(labels, rules, view, W, H) {
      if (!labels.length && !rules.length) {
        written.delete(root);
        notes?.remove();
        lines?.remove();
        return;
      }
      const { dpr, font, theme } = view;
      const measure = measuring(view);
      // The bar labels, all level, all turned or none: never one left out for a neighbour among them.
      const set = labels.filter(l => (l as Crowded)[CROWD]);
      const crowd = new Set<Label>();
      if (set.length) {
        const sized = set.map(measure);
        const crowds = set.map(l => (l as Crowded)[CROWD]!);
        // Whether no two of these labels that `tested` pairs, as written, meet, give or take e px.
        const clear = (ks: typeof sized, e: number, tested = (_i: number, _j: number) => true) => {
          const [a, b] = crowds.every(c => c.lying) ? (['t', 'b'] as const) : (['l', 'r'] as const);
          const by = ks.map((_, i) => i).sort((i, j) => ks[i]!.turn[0][a] - ks[j]!.turn[0][a]);
          for (let i = 0; i < by.length; i++) {
            const p = ks[by[i]!]!;
            for (let j = i + 1; j < by.length && ks[by[j]!]!.turn[0][a] < p.turn[0][b] - e; j++) {
              const q = ks[by[j]!]!;
              if (!tested(by[i]!, by[j]!)) continue;
              if (p.deg === q.deg ? meets(p.turn[1], q.turn[1], e) : meets(p.turn[0], q.turn[0], e))
                return false;
            }
          }
          return true;
        };
        let chosen: Label[] = [];
        if (crowds.some(c => c.fixed)) {
          if (clear(sized, 0)) chosen = set;
        } else {
          const widest = sized.reduce((m, k, i) => Math.max(m, k.w, crowds[i]!.ends), 0);
          // A slot does not see another mark's labels: places of one orientation are held apart by their distance alone,
          // never by where bars end (D6); labels at one place, and upright against lying, are tested as written.
          const at = (i: number) => (crowds[i]!.lying ? sized[i]!.y : sized[i]!.x);
          const order = sized
            .map((_, i) => i)
            .sort((i, j) => +crowds[i]!.lying - +crowds[j]!.lying || at(i) - at(j));
          const places: { lying: boolean; at: number; of: number[] }[] = [];
          const place: number[] = [];
          for (const i of order) {
            const p = places.at(-1);
            if (p?.lying === crowds[i]!.lying && at(i) - p.at < 1) p.of.push(i);
            else places.push({ lying: crowds[i]!.lying, at: at(i), of: [i] });
            place[i] = places.length - 1;
          }
          const turn = set.map((l, i) => crowds[i]!.turned ?? l);
          const fits = (up: boolean) => {
            const need = (i: number) => (crowds[i]!.lying || up ? 2 * sized[i]!.half : widest);
            return (
              crowds.every((c, i) => need(i) <= c.slot) &&
              places.every((p, k) => {
                const q = places[k + 1];
                return q?.lying !== p.lying || [...p.of, ...q.of].every(i => need(i) <= q.at - p.at + 1);
              }) &&
              clear(
                up ? turn.map(measure) : sized,
                1,
                (i, j) => crowds[i]!.lying !== crowds[j]!.lying || place[i] === place[j],
              )
            );
          };
          if (fits(false)) chosen = set;
          else if (fits(true)) chosen = turn;
        }
        labels = [...labels.filter(l => !(l as Crowded)[CROWD]), ...chosen];
        for (const l of chosen) crowd.add(l);
      }
      placed = placing(labels, measure, W, H, crowd);
      const kept = placed.map(({ label, f, scale, x, y, w, half, l, deg, turn }): Box => ({
        l,
        t: y - half,
        r: l + w,
        b: y + half,
        text: label.text,
        scale,
        color: color(label.color),
        ...(f !== font && { css: f.css, px: f.size * scale }),
        ...(label.leader && { leader: label.leader.map(v => v / dpr), muted: color(theme.muted) }),
        ...(deg && { rotate: deg, origin: x - l, on: turn[0] }),
      }));
      const key = JSON.stringify(kept);
      if (key !== noted) {
        noted = key;
        boxes = kept.map((k, i) => {
          const el = doc.createElement('div');
          el.textContent = k.text;
          el.style.cssText = `position:absolute;white-space:nowrap;font-size:${k.scale}em;line-height:${k.b - k.t}px;left:${k.l}px;top:${k.t}px;width:${k.r - k.l}px;text-align:center`;
          if (k.rotate) {
            el.style.transformOrigin = `${k.origin}px`;
            el.style.transform = `rotate(${k.rotate}deg)`;
          }
          if (k.css) fontInto(el.style, placed[i]!.f, k.px);
          if (k.color) el.style.color = k.color;
          if (!k.leader) return { ...k, el };
          const lines = [];
          for (let j = 2; j < k.leader.length; j += 2) {
            const line = doc.createElement('div');
            lead(line, k.leader.slice(j - 2, j + 2) as [number, number, number, number], k.muted!);
            lines.push(line);
          }
          return { ...k, el, lines };
        });
        written.set(root, boxes);
        notes ??= layer('div', 'inset:0');
        notes.replaceChildren(...boxes.flatMap(k => [...(k.lines ?? []), k.el]));
      }
      if (notes) notes.style.color = theme.text;

      const { left, top, width, height } = view;
      const wanted = rules.map(r => ({ ...r, color: color(r.color) }));
      const ink = wanted.length ? color(theme.text) : undefined;
      const ruleKey = JSON.stringify(wanted.length ? [wanted, left, top, width, height, W, H, dpr, ink] : []);
      if (ruleKey === ruled) return writer;
      ruled = ruleKey;
      if (!lines) {
        axes.before((lines = layer('canvas', 'left:0;top:0')));
        lines.ariaHidden = 'true';
        pen = context(lines) ?? blank;
        clipped = '';
      }
      const [cw, ch] = [Math.round(W * dpr), Math.round(H * dpr)];
      // Sized as the chart's canvas is; a new size clears it, as clearRect does an equal one.
      if (lines.width !== cw || lines.height !== ch) [lines.width, lines.height] = [cw, ch];
      else pen.clearRect(0, 0, cw, ch);
      lines.style.width = `${W}px`;
      lines.style.height = `${H}px`;
      pen.save();
      // A dashed rule's round caps would reach past the plot's ends.
      pen.beginPath();
      pen.rect(left, top, width, height);
      pen.clip();
      for (const r of wanted) {
        const w = r.width;
        const along = (at: number, lo: number, size: number) =>
          Math.min(Math.max(Math.round(at - w / 2), lo), lo + size - w) + w / 2;
        const path = new Path();
        if (r.y === undefined) {
          const x = along(r.x!, left, width);
          path.moveTo(x, top);
          path.lineTo(x, top + height);
        } else {
          const y = along(r.y, top, height);
          path.moveTo(left, y);
          path.lineTo(left + width, y);
        }
        pen.lineWidth = w;
        // A colour the canvas does not take leaves the last one, so each rule starts from the theme's text colour.
        pen.strokeStyle = ink!;
        pen.strokeStyle = r.color;
        if (r.dash) stroke.call({ dash: r.dash } as Dash, { ...view, ctx: pen }, path)();
        else {
          pen.lineCap = 'butt';
          pen.setLineDash([]);
          pen.stroke(path);
        }
      }
      pen.restore();
      return writer;
    },
    ink() {
      boxes.forEach((k, i) => {
        const c = color(placed[i]!.label.color);
        if (c !== k.color) k.el.style.color = (k.color = c) ?? '';
      });
    },
    uncover(shape, reveal, opacity, clip) {
      const faded = opacity === 1 ? '' : String(opacity);
      if (notes) {
        notes.style.opacity = faded;
        // A label shows once the whole of its box is uncovered and the sweep has passed the rim end of its
        // leader, so it never names what is not there yet. The rim is taken by its turn, as a point on the
        // plot's edge would never count as inside the outline.
        const { cx, cy } = circle();
        for (const k of boxes) {
          const [x = cx, y = cy] = k.leader ?? [];
          k.el.style.visibility =
            !shape || (uncovered(shape, k.on ?? k) && (!k.leader || turnAt(x - cx, y - cy) < reveal))
              ? ''
              : 'hidden';
          for (const line of k.lines ?? []) line.style.visibility = k.el.style.visibility;
        }
      }
      if (!lines) return;
      if (clip !== clipped) lines.style.clipPath = clip;
      lines.style.opacity = faded;
      clipped = clip;
    },
  };
  return writer;
};
