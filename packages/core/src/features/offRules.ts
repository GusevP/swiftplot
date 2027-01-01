import { meets, written, type Rect } from '../labels.js';
import { fontInto } from '../text.js';
import type { Feature } from '../types.js';
import { picturing } from './unprinted.js';

/** A rule that its axis may not reach: `v` in the marks' space, `fit` where the axis is fitted to the x window, `fed` where it has data. */
export type OffRule = {
  at: 'x' | 'y' | 'y2';
  v: number;
  fit: boolean;
  fed: boolean;
  color: string;
  says: () => string;
};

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
      const found = read()
        .flatMap(({ at, v, fit, fed, color, says }) => {
          const [lo, hi] = (fit && !chart.windowed(at) ? chart.view() : chart.domain())[at] ?? [v, v];
          if (!fed || (v >= lo && v <= hi)) return [];
          const flat = at === 'x';
          const px = flat ? chart.xPx(v) : chart.yPx(v, at);
          const past = px > (flat ? l : t);
          const text = `${says()} ${flat ? (past ? '→' : '←') : past ? '↓' : '↑'}`;
          const wide = font.width(text);
          if (wide > r - l) return [];
          const x = flat && !past ? l : r - wide;
          const off = Math.abs(px - (flat ? l + r : t + b) / 2);
          return [{ text, color, off, up: !flat && past, l: x, r: x + wide }];
        })
        .sort((p, q) => p.off - q.off);
      /** The texts from their edges inwards, or undefined where one has no room. */
      const lay = (texts: typeof found) => {
        const set: (Rect & (typeof found)[number])[] = [];
        for (const k of texts) {
          let y = k.up ? b - high : t;
          const box = () => ({ ...k, t: y, b: y + high });
          for (let on; (on = [...taken, ...set].find(q => meets(q, box(), 1)));)
            y = k.up ? on.t - high : on.b;
          if (y < t || y + high > b) return undefined;
          set.push(box());
        }
        return set;
      };
      // The nearest are kept where not all fit, and those below stack up from the edge, the furthest first.
      let kept: NonNullable<ReturnType<typeof lay>> = [];
      for (const k of found) kept = lay(k.up ? [k, ...kept] : [...kept, k]) ?? kept;
      const made = kept.map(k => {
        const e = doc.createElement('div');
        e.textContent = k.text;
        e.style.cssText = `position:absolute;white-space:nowrap;line-height:${high}px;left:${k.l}px;top:${k.t}px`;
        e.style.color = chart.color(k.color);
        return e;
      });
      const next = made.map(e => e.outerHTML) + font.css;
      if (next === key && now === own) return;
      key = next;
      written.set(root, (own = [...taken, ...kept]));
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
