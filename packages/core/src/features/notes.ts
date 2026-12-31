import { context } from '../blank.js';
import { lead, meets, written, type Rect } from '../labels.js';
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
  /** Draws a ring round the point, with the text beside it; the ring stays where the text has no room. @default false */
  ring?: boolean;
  /** Draws a line from the point, or from its ring, to the text, which then stands further off. @default false */
  leader?: boolean;
  /**
   * Where the text stands from the point. Left out, free text is centred on it. With `ring` or `leader` it is the side
   * tried first, before the top, the right, the left and the bottom.
   */
  at?: 'top' | 'right' | 'bottom' | 'left';
  /**
   * A CSS colour for the text, the ring and the line. Left out, the ring and the line are in the theme's text colour, as
   * is the text where no fill is under it, and on a fill the text is white or dark by it. For the text, a colour whose
   * contrast with what is under it is below 3:1 gives way to white or dark.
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
/** The sides of a point, in the order they are tried. */
const WAYS = { top: [0, -1], right: [1, 0], left: [-1, 0], bottom: [0, 1] } as const;
const CORNERS = [
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
] as const;
/** The ring's radius to its outer side, its stroke, and the edge of the surface on both sides of it and of a leader. */
const [RADIUS, PEN, EDGE] = [6, 1.5, 1];
/** From the ring to a text beside it, and to one at the end of a leader. */
const [NEAR, FAR] = [[4], [24, 48]];
/** How far past the plot a point or a text may be, as one at the end of an axis can come out a rounding error past it. */
const SLACK = 0.5;

/** Which way a text stands from its point, and how far off in px: 0 and 0 where it is centred on it. */
type Place = readonly [dx: number, dy: number, off: number];
const pointed = (n: NoteOptions) => n.ring || n.leader;
/** The places of a note's text, in the order they are tried. */
const placesOf = (n: NoteOptions): Place[] => {
  const at = n.at && WAYS[n.at];
  if (!pointed(n)) return [[...(at ?? ([0, 0] as const)), 0]];
  const ways = [...(at ? [at] : []), ...Object.values(WAYS), ...(n.leader ? CORNERS : [])];
  return (n.leader ? FAR : NEAR).flatMap(d => ways.map(way => [...way, RADIUS + d] as const));
};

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
 * Writes notes on the plot, for `plot()` and its `use`: each text on its point, or beside it with a ring or a line to
 * it, in white or dark by the fill under it with an outline in that fill's colour. A text that has no room, or that
 * meets a label, a ring or a note before it in the list, is left out; one beside its point tries its other sides first,
 * and keeps the side it has while it fits. A note whose point is outside the window is not drawn. Throws for a note it
 * cannot take. A chart takes one.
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
    // Where each text beside its point stood when the chart last came to rest: a place found amid a change, by the
    // layout before it, never gets here. A set() copies its notes, so none of them is in it.
    let sides = new WeakMap<NoteOptions, Place>();
    const remember = (next: typeof sides) =>
      queueMicrotask(() => {
        if (handled === changed) sides = next;
      });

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

      const drawn = own.flatMap(n => {
        const axis = n.y2 === undefined ? 'y' : 'y2';
        if (!laid.axes.some(([k]) => k === axis)) return [];
        const [x, y] = [chart.xPx(n.x), chart.yPx((n.y2 ?? n.y)!, axis)];
        return inside({ l: x, t: y, r: x, b: y }) ? [{ n, x, y }] : [];
      });
      // A leader's point too, as a ring is to mark it where its text has no room.
      const rim = RADIUS + EDGE;
      for (const { n, x, y } of drawn)
        if (pointed(n)) taken.push({ l: x - rim, t: y - rim, r: x + rim, b: y + rim });

      const stood: typeof sides = new WeakMap();
      const edges: HTMLElement[] = [];
      const shapes: HTMLElement[] = [];
      const lines = drawn.flatMap(({ n, x, y }) => {
        const texts = wrap(n.text, most, font.width);
        const [w, h] = [widest(texts, font.width), texts.length * high];
        const endOf = ([dx, dy, off]: Place, far = off) => {
          const long = Math.hypot(dx, dy) || 1;
          return [x + (dx / long) * far, y + (dy / long) * far] as const;
        };
        const boxOf = (place: Place) => {
          const [ex, ey] = endOf(place);
          const [l, t] = [ex + ((place[0] - 1) * w) / 2, ey + ((place[1] - 1) * h) / 2];
          return { l, t, r: l + w, b: t + h };
        };
        const was = sides.get(n);
        const all = placesOf(n);
        const kept = was ? [was, ...all.filter(([dx, dy]) => dx === was[0] && dy === was[1])] : [];
        const place = [...kept, ...all].find(p => {
          const box = boxOf(p);
          return inside(box) && !taken.some(b => meets(b, box));
        });

        const color = n.color && chart.color(n.color);
        const draw = (edge: number, css: (e: HTMLElement) => void) => {
          const e = doc.createElement('div');
          css(e);
          e.style.borderColor = edge ? surface : text;
          // A colour CSS cannot read leaves the one before it, for the text below too.
          if (color && !edge) e.style.borderColor = color;
          (edge ? edges : shapes).push(e);
        };
        for (const edge of [EDGE, 0]) {
          if (n.leader && place) {
            const from = endOf(place, n.ring ? RADIUS : 0);
            draw(edge, e => lead(e, [...from, ...endOf(place)], text, 'solid', 1 + 2 * edge));
          }
          if (n.ring) {
            const r = RADIUS + edge;
            draw(edge, e => {
              e.style.cssText = `position:absolute;box-sizing:border-box;left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border:${PEN + 2 * edge}px solid;border-radius:50%`;
            });
          }
        }
        if (!place) return [];
        if (pointed(n)) stood.set(n, place);
        const [dx] = place;
        const box = boxOf(place);
        const { l, t } = box;
        taken.push(box);

        const ground = groundAt(chart, l + w / 2, t + h / 2);
        const under = ground ?? surface;
        const plain = (ground && ink?.(ground)) ?? text;
        return texts.map((line, i) => {
          const e = doc.createElement('div');
          e.textContent = line;
          e.style.cssText = `position:absolute;white-space:nowrap;paint-order:stroke;left:${l}px;top:${t + i * high}px;width:${w}px;line-height:${high}px;text-align:${dx ? (dx > 0 ? 'left' : 'right') : 'center'}`;
          e.style.webkitTextStroke = `4px ${under}`;
          e.style.color = plain;
          if (color) e.style.color = legible(color, under) ? color : (ink?.(under) ?? text);
          return e;
        });
      });
      remember(stood);
      const all = [...edges, ...shapes, ...lines];
      if (all.length) fontInto((layer ??= chart.layer('div', 'inset:0')).style, font);
      const was = layer?.children;
      if (was?.length !== all.length || all.some((e, i) => !e.isEqualNode(was[i]!)))
        layer?.replaceChildren(...all);
    };

    const write = () => {
      if (!own.length || !chart.marks().length) {
        layer?.remove();
        layer = undefined;
        placed = [];
        if (own.length) remember(new WeakMap());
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
