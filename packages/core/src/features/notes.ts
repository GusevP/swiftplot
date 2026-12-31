import { context } from '../blank.js';
import { meets, written, type Rect } from '../labels.js';
import { contrast, inkOn, over, overWhite } from '../paint.js';
import { same } from '../shared.js';
import { fontInto, widest, type Font } from '../text.js';
import type { Feature, Laid } from '../types.js';
import { groundAt, readColor } from './ground.js';
import { single } from './kinds.js';

/** A text at a point of the chart: free text centred on it, or beside it with `ring` or `leader`. */
export type NoteOptions = {
  /** The point's x in the marks' space, as `rule()` takes it: a band's index, a time in ms, the logarithm on a log axis. */
  x: number;
  /** The text; a line ends at `\n`, and at a word where it would be wider than 180 px or 40% of the plot. */
  text: string;
  /** Draws a ring round the point, with the text beside it. @default false */
  ring?: boolean;
  /** Draws a line from the point to the text. @default false */
  leader?: boolean;
  /** Where the text stands from the point. Left out, free text is centred on it. */
  at?: 'top' | 'right' | 'bottom' | 'left';
  /**
   * A CSS colour for the text. Left out, it is white or dark by the fill under it, and the theme's text colour where
   * there is none. A colour whose contrast with what is under the text is below 3:1 gives way to white or dark.
   */
  color?: string;
} & (
  | {
      /** The point's y in the marks' space. */
      y: number;
      y2?: undefined;
    }
  | {
      /** The point's y on the chart's second y axis, in place of `y`; nothing is drawn while there is none. */
      y2: number;
      y?: undefined;
    }
);
export type NotesFeature = Feature & {
  /** Takes these notes in place of the ones given, checked as `notes()` checks them, and writes them at once. */
  set(list: readonly NoteOptions[]): void;
};

const KEYS = ['x', 'y', 'y2', 'text', 'ring', 'leader', 'at', 'color'];
const WAYS = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] } as const;
/** How far past the plot a point or a text may be, as one at the end of an axis can come out a rounding error past it. */
const SLACK = 0.5;

/** A copy of the list, each option read once, checked. */
function read(list: readonly NoteOptions[]) {
  if (!Array.isArray(list)) throw new Error('notes takes a list of notes');
  return Array.from(list as unknown[], (note, i) => {
    const fail = (wrong: boolean, why: string) => {
      if (wrong) throw new Error(`notes[${i}]${why}`);
    };
    fail(!note || typeof note !== 'object', ' takes an object of x, y or y2, and text');
    for (const k of Object.keys(note as object)) fail(!KEYS.includes(k), `.${k} is not an option`);
    const n = Object.fromEntries(KEYS.map(k => [k, (note as Record<string, unknown>)[k]]));
    fail(typeof n['text'] !== 'string' || !n['text'].trim(), '.text takes a string that is not empty');
    fail((n['y'] === undefined) === (n['y2'] === undefined), ' takes one of y and y2');
    for (const k of ['x', n['y'] === undefined ? 'y2' : 'y'])
      fail(typeof n[k] !== 'number', `.${k} takes a number`);
    for (const k of ['ring', 'leader'])
      fail(n[k] !== undefined && typeof n[k] !== 'boolean', `.${k} takes true or false`);
    fail(
      n['at'] !== undefined && !Object.keys(WAYS).includes(n['at'] as string),
      ".at takes 'top', 'right', 'bottom' or 'left'",
    );
    fail(n['color'] !== undefined && typeof n['color'] !== 'string', '.color takes a CSS colour');
    return n as NoteOptions;
  });
}

/** The lines of a text, broken at `\n` and then at spaces, but not at one that does not break, to at most `most` px. */
const wrap = (text: string, most: number, width: Font['width']) =>
  text.split(/\r?\n/).flatMap(part => {
    const lines: string[] = [];
    let line = '';
    for (const word of part.split(/[ \t]+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && width(next) > most) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  });

/**
 * Writes notes on the plot, for `plot()` and its `use`: each text on its point, in white or dark by the fill under
 * it with an outline in that fill's colour. One that has no room, or that meets a label or a note before it in the
 * list, is left out, as is one whose point is outside the window. Throws for a note it cannot take. A chart takes one.
 */
export function notes(list: readonly NoteOptions[] = []): NotesFeature {
  let own = read(list);
  const live = new Set<() => void>();
  const feature = single('notes', chart => {
    const { doc, root } = chart;
    let layer: HTMLElement | undefined;
    // Every letGo() is numbered. The two differ until the microtask of an update() that came after the last letGo() has
    // run, and while they do each update() places the notes: a letGo() that got no update() waits for one.
    let changed = 0;
    let handled = 0;
    let placed: unknown[] = [];

    const place = (laid: Laid, font: Font) => {
      const { width: W, height: H } = chart.size();
      const m = chart.margin();
      const plot = { l: m.left, t: m.top, r: W - m.right, b: H - m.bottom };
      const inside = ({ l, t, r, b }: Rect) =>
        l >= plot.l - SLACK && r <= plot.r + SLACK && t >= plot.t - SLACK && b <= plot.b + SLACK;
      const { text, surface } = chart.theme();
      const ctx = context(chart.canvas);
      // On white, as groundAt() lays a surface that is not opaque.
      const ink = ctx && inkOn(ctx, '#fff');
      const legible = (color: string, under: string) => {
        const [c, u] = [color, under].map(v => ctx && readColor(ctx, v));
        if (!c || !u) return true;
        const back = overWhite(u);
        return contrast(over(c, c[3]!, back), back) >= 3;
      };
      const high = (16 * font.size) / 12;
      const most = Math.min(180, 0.4 * (plot.r - plot.l));
      const taken: Rect[] = (written.get(root) ?? []).map(k => k.on ?? k);

      const lines = own.flatMap(n => {
        const axis = n.y2 === undefined ? 'y' : 'y2';
        if (!laid.axes.some(([k]) => k === axis)) return [];
        const [x, y] = [chart.xPx(n.x), chart.yPx((n.y2 ?? n.y)!, axis)];
        if (!inside({ l: x, t: y, r: x, b: y })) return [];
        const texts = wrap(n.text, most, font.width);
        const [w, h] = [widest(texts, font.width), texts.length * high];
        const [dx, dy] = n.at ? WAYS[n.at] : [0, 0];
        const [l, t] = [x + ((dx - 1) * w) / 2, y + ((dy - 1) * h) / 2];
        const box = { l, t, r: l + w, b: t + h };
        if (!inside(box) || taken.some(b => meets(b, box))) return [];
        taken.push(box);

        const ground = groundAt(chart, l + w / 2, t + h / 2);
        const under = ground ?? surface;
        const color = n.color && chart.color(n.color);
        const plain = (ground && ink?.(ground)) ?? text;
        return texts.map((line, i) => {
          const e = doc.createElement('div');
          e.textContent = line;
          e.style.cssText = `position:absolute;white-space:nowrap;paint-order:stroke;left:${l}px;top:${t + i * high}px;width:${w}px;line-height:${high}px;text-align:${dx ? (dx > 0 ? 'left' : 'right') : 'center'}`;
          e.style.webkitTextStroke = `4px ${under}`;
          e.style.color = plain;
          // A colour CSS cannot read leaves the one before it.
          if (color) e.style.color = legible(color, under) ? color : (ink?.(under) ?? text);
          return e;
        });
      });
      if (lines.length) fontInto((layer ??= chart.layer('div', 'inset:0')).style, font);
      const was = layer?.children;
      if (was?.length !== lines.length || lines.some((e, i) => !e.isEqualNode(was[i]!)))
        layer?.replaceChildren(...lines);
    };

    const write = () => {
      if (!own.length || !chart.marks().length) {
        layer?.remove();
        layer = undefined;
        placed = [];
        return;
      }
      const laid = chart.laid();
      if (!laid) return;
      // The axes' pixels too, as in a letGo() for a new density they are still those of the old one.
      const pixels = laid.axes.flatMap(([, , , at, by]) => [at, by]);
      const next = [laid.key, ...pixels, chart.theme(), written.get(root), ...chart.marks()];
      if (same(next, placed)) return;
      const role = chart.font('annotation');
      // Its digits measured too, as the outline and the plot's edge are held to the width.
      place(laid, role.in(role.family));
      placed = next;
    };
    const update = () => {
      if (handled !== changed) {
        placed = [];
        const change = changed;
        // Not at once: from another feature's letGo() the app may update the chart before the change itself is drawn.
        queueMicrotask(() => (handled = change));
      }
      write();
    };
    const reset = () => {
      placed = [];
      write();
    };
    live.add(reset);
    return {
      update,
      letGo() {
        changed++;
      },
      destroy() {
        live.delete(reset);
        layer?.remove();
      },
    };
  });
  return Object.assign(feature, {
    set(list: readonly NoteOptions[]) {
      own = read(list);
      for (const f of live) f();
    },
  });
}
