import { turnAt } from './marks/common.js';
import { fontInto, type Font } from './text.js';
import type { Annotate, Label } from './types.js';

/** A label's font where it is neither its role's nor the chart's, as the donut centre's: off the public `Label`. */
export const OWN = Symbol('font');
export type Owned = Label & { [OWN]?: Font };

type Corner = [number, number];
type Box = {
  l: number;
  t: number;
  r: number;
  b: number;
  text: string;
  scale: number;
  color?: string;
  /** The CSS font and its size, where the label's font is not the chart's. */
  css?: string;
  px?: number;
  leader?: number[];
  muted?: string;
};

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
const uncovered = (shape: Corner[], k: Box) => {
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

/**
 * Writes the labels and rules of a chart's marks as DOM. A mark that returns `labels` or `rules` from prepare()
 * returns this with them, as `annotate`; the chart makes one writer of it and hands it those of every shown mark.
 */
export const annotate: Annotate = (layer, axes, color, circle) => {
  const doc = axes.ownerDocument;
  // The labels, in a layer made when the first one is asked for.
  let notes: HTMLDivElement | undefined;
  let noted = '[]';
  let boxes: (Box & { el: HTMLElement; lines?: HTMLElement[] })[] = [];
  // The labels the boxes are of, whose colour a paint() may change; where they sit changes only in prepare().
  let inks: Label[] = [];
  // The rules, between the canvases and the axis text, in a layer made when the first one is asked for.
  let lines: HTMLDivElement | undefined;
  let ruled = '[]';
  let clipped = '';
  const writer: ReturnType<Annotate> = {
    write(labels, rules, view, W, H) {
      if (!labels.length && !rules.length) {
        notes?.remove();
        lines?.remove();
        return;
      }
      const { dpr, font, fontFor, theme } = view;
      if (notes) notes.style.color = theme.text;
      const kept: Box[] = [];
      const faces: Font[] = [];
      const from: Label[] = [];
      for (const label of labels.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))) {
        const { text, scale = 1, role } = label;
        let f = (label as Owned)[OWN] ?? (role ? fontFor(role) : font);
        if (label.font) f = f.in(label.font);
        const [x, y, w] = [label.x / dpr, label.y / dpr, f.width(text) * scale];
        const half = (8 * f.size * scale) / 12;
        const l = label.align === 'start' ? x : label.align === 'end' ? x - w : x - w / 2;
        const box = {
          l,
          t: y - half,
          r: l + w,
          b: y + half,
          text,
          scale,
          color: color(label.color),
          ...(f !== font && { css: f.css, px: f.size * scale }),
          ...(label.leader && { leader: label.leader.map(v => v / dpr), muted: color(theme.muted) }),
        };
        if (box.l < 0 || box.t < 0 || box.r > W || box.b > H) continue;
        if (kept.some(k => box.l < k.r && k.l < box.r && box.t < k.b && k.t < box.b)) continue;
        kept.push(box);
        faces.push(f);
        from.push(label);
      }
      inks = from;
      const key = JSON.stringify(kept);
      if (key !== noted) {
        noted = key;
        boxes = kept.map((k, i) => {
          const el = doc.createElement('div');
          el.textContent = k.text;
          el.style.cssText = `position:absolute;white-space:nowrap;font-size:${k.scale}em;line-height:${k.b - k.t}px;left:${k.l}px;top:${k.t}px;width:${k.r - k.l}px;text-align:center`;
          if (k.css) fontInto(el.style, faces[i], k.px);
          if (k.color) el.style.color = k.color;
          if (!k.leader) return { ...k, el };
          const lines = [];
          for (let j = 2; j < k.leader.length; j += 2) {
            const [x1, y1, x2, y2] = k.leader.slice(j - 2, j + 2) as [number, number, number, number];
            const line = doc.createElement('div');
            const long = Math.hypot(x2 - x1, y2 - y1);
            line.style.cssText = `position:absolute;left:${(x1 + x2 - long) / 2}px;top:${(y1 + y2) / 2}px;width:${long}px;border-top:1px solid ${k.muted};transform:rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
            lines.push(line);
          }
          return { ...k, el, lines };
        });
        notes ??= layer('div', `inset:0;color:${theme.text}`);
        notes.replaceChildren(...boxes.flatMap(k => [...(k.lines ?? []), k.el]));
      }

      const { left, top, width, height } = view;
      const wanted = rules.map(r => ({ ...r, color: color(r.color) }));
      const ruleKey = JSON.stringify(wanted.length ? [wanted, left, top, width, height] : []);
      if (ruleKey === ruled) return writer;
      ruled = ruleKey;
      if (!lines) {
        axes.before((lines = layer('div', 'inset:0')));
        clipped = '';
      }
      lines.replaceChildren(
        ...wanted.map(r => {
          const e = doc.createElement('div');
          const w = Number(r.width) / dpr;
          const along = (at: number, lo: number, size: number) =>
            Math.min(Math.max(Math.round(at - r.width / 2) / dpr, lo / dpr), (lo + size) / dpr - w);
          e.style.cssText =
            r.y === undefined
              ? `position:absolute;top:${top / dpr}px;height:${height / dpr}px;width:0;left:${along(r.x!, left, width)}px`
              : `position:absolute;left:${left / dpr}px;width:${width / dpr}px;height:0;top:${along(r.y, top, height)}px`;
          const side = r.y === undefined ? 'Left' : 'Top';
          e.style[`border${side}Width`] = `${w}px`;
          e.style[`border${side}Style`] = r.dashed ? 'dashed' : 'solid';
          e.style[`border${side}Color`] = r.color;
          return e;
        }),
      );
      return writer;
    },
    ink() {
      boxes.forEach((k, i) => {
        const c = color(inks[i]!.color);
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
            !shape || (uncovered(shape, k) && (!k.leader || turnAt(x - cx, y - cy) < reveal)) ? '' : 'hidden';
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
