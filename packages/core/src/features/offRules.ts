import { meets, written, type Rect } from '../labels.js';
import { fontInto } from '../text.js';
import type { Feature } from '../types.js';
import { picturing } from './unprinted.js';

/** A rule that its axis may not reach: `v` in the marks' space, `fit` where the axis is fitted to the x window. */
export type OffRule = { at: 'x' | 'y' | 'y2'; v: number; fit: boolean; color: string; says: () => string };

/**
 * Writes each rule past its whole axis, or past what an axis fitted to the x window shows, at the edge of the plot it
 * lies behind, the nearest first from the top, clear of the labels and among the boxes that notes keep clear of.
 */
export const offRules =
  (read: () => readonly OffRule[]): Feature =>
  chart => {
    const { doc, root } = chart;
    let layer: HTMLElement | undefined;
    let key = '';
    let labels: readonly (Rect & { on?: Rect })[] | undefined;
    let own: typeof labels;
    const update = () => {
      const now = written.get(root);
      if (now !== own) labels = now;
      const font = chart.font('annotation');
      const high = (16 * font.size) / 12;
      const { width, height } = chart.size();
      const m = chart.margin();
      const [l, t, r, b] = [m.left + 4, m.top + 2, width - m.right - 4, height - m.bottom - 2];
      const taken: Rect[] = (labels ?? []).map(k => k.on ?? k);
      const made = read()
        .flatMap(({ at, v, fit, color, says }) => {
          const [lo, hi] = (fit && !chart.windowed(at) ? chart.view() : chart.domain())[at] ?? [v, v];
          if (v >= lo && v <= hi) return [];
          const flat = at === 'x';
          const px = flat ? chart.xPx(v) : chart.yPx(v, at);
          const past = px > (flat ? l : t);
          const text = `${says()} ${flat ? (past ? '→' : '←') : past ? '↓' : '↑'}`;
          // Of those below, which stack up from the edge, the furthest comes first.
          return [{ text, color, left: flat && !past, up: !flat && past, by: flat && past ? px : -px }];
        })
        .sort((p, q) => p.by - q.by)
        .flatMap(({ text, color, left, up }) => {
          const wide = font.width(text);
          const x = left ? l : r - wide;
          let y = up ? b - high : t;
          const box = () => ({ l: x, t: y, r: x + wide, b: y + high });
          for (let k; (k = taken.find(k => meets(k, box(), 1)));) y = up ? k.t - high : k.b;
          if (wide > r - l || y < t || y + high > b) return [];
          taken.push(box());
          const e = doc.createElement('div');
          e.textContent = text;
          e.style.cssText = `position:absolute;white-space:nowrap;line-height:${high}px;left:${x}px;top:${y}px`;
          e.style.color = chart.color(color);
          return [e];
        });
      const next = made.map(e => e.outerHTML) + font.css;
      if (next === key && now === own) return;
      key = next;
      written.set(root, (own = taken));
      if (!made.length && !layer) return;
      layer ??= chart.layer('div', 'inset:0');
      fontInto(layer.style, font);
      layer.replaceChildren(...made);
    };
    const was = picturing.get(root);
    picturing.set(root, held => {
      if (!held) update();
      was?.(held);
    });
    return { update, destroy() {} };
  };
