import { context } from '../blank.js';
import { lead, meets, written, type Rect } from '../labels.js';
import { pickedRow } from '../marks/hovered.js';
import { contrast, inkOn, over, overWhite } from '../paint.js';
import { above } from '../place.js';
import { same } from '../shared.js';
import { fontInto, widest, type Font } from '../text.js';
import type { Feature, Internals, Laid, Lighting } from '../types.js';
import { focusIn, focusPlot } from './entries.js';
import { groundAt, readColor } from './ground.js';
import { single } from './kinds.js';
import { rings } from './pointer.js';
import { BOX, shadowOf } from './tooltip.js';
import { HEARD, picturing, unprinted } from './unprinted.js';

/** A text at a point of the chart: free text centred on it, or beside it with `ring` or `leader`. */
export type NoteOptions = {
  /** The point's x in the marks' space, as `rule()` takes it: a band's index, a time in ms, the logarithm on a log axis. */
  x: number;
  /** The text; a line ends at `\n`, and at a word where it would be wider than 180 px or 40% of the plot. */
  text: string;
  /**
   * Draws a ring round the point, with the text beside it. Where the text has no room the ring stays, and shows it when it
   * is pointed at, tapped or reached with the keys.
   * @default false
   */
  ring?: boolean;
  /**
   * Draws a line from the point, or from its ring, to the text, which then stands further off. Where the text has no room
   * the point has a ring instead, as with `ring`.
   * @default false
   */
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
/** The side of the button over a ring, and the most its box takes across. */
const [HIT, WIDEST] = [24, 240];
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

/**
 * What an easy chart's note was given as, by which one whose point the data moved is still the same note. The keys of two
 * readers never match: the same words are another point on other axes.
 */
export type Keyed = NoteOptions & { key?: string };
/** One chart's copy of a note, known by its `id` from one list to the next, and by `as` where it is to keep its side. */
type Note = Keyed & { id: symbol; as: Keyed };
/**
 * Copies of these notes, each with the id of the one before that it still is, of those with its text: the one of its
 * `key`, wherever that has moved, whose side it keeps too; else the one on its point and axis; else the next one left.
 * The whole list is asked each before the next, so that no note loses its own to a looser match.
 */
const follow = (list: Keyed[], before: Note[]): Note[] => {
  const left = new Set(before);
  const take = (n: Keyed, fits: (b: Note) => boolean) => {
    for (const b of left)
      if (b.text === n.text && fits(b)) {
        left.delete(b);
        return b;
      }
    return undefined;
  };
  const own = list.map(n => (n.key === undefined ? undefined : take(n, b => b.key === n.key)));
  const still = list.map((n, i) => own[i] ?? take(n, b => b.x === n.x && b.y === n.y && b.y2 === n.y2));
  return list.map((n, i) => ({
    ...n,
    id: (still[i] ?? take(n, () => true))?.id ?? Symbol(),
    as: own[i]?.as ?? n,
  }));
};

/** An axis as the notes of an easy chart are read on it: `any` tells what it takes where that is more than a number. */
type NoteAxis = { at(v: unknown): number; any?: ((v: unknown) => boolean) | undefined };
export type NoteAxes = { x: NoteAxis; y: NoteAxis; y2?: NoteAxis | undefined };

/** A copy of the list, each option read once, checked; an easy chart's by its `axes`. */
export function read(list: unknown, axes?: NoteAxes) {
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
    for (const k of ['x', n['y'] === undefined ? 'y2' : 'y'] as const) {
      const any = axes?.[k]?.any;
      fail(!!axes && !axes[k], ' takes y2 on a chart with a second y axis');
      fail(
        any ? !any(n[k]) : typeof n[k] !== 'number',
        `.${k} takes a number${any ? ', a string or a Date' : ''}`,
      );
    }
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

/** Puts these nodes in a box, which is left as it is where it has the same. */
const fill = (box: Element, nodes: Element[]) => {
  const was = box.children;
  if (was.length !== nodes.length || nodes.some((e, i) => !e.isEqualNode(was[i]!)))
    box.replaceChildren(...nodes);
};

/** A ring whose text is not written, and its point in px. */
type Shut = { n: Note; x: number; y: number };
type Button = Shut & { e: HTMLButtonElement };
/** The middle of a text that is written, in px, by which its colours go, and the colour its note has. */
type Said = { x: number; y: number; color: string | undefined };

/**
 * What stands for the texts that are not written, in a layer the picture leaves out: a button over each of their rings,
 * which shows the text in a box, and the free texts, for screen readers alone.
 *
 * The box is open for one button that is still in place: one a mouse came to with nothing held, or that was tapped,
 * clicked or focused. It stays while that mouse is on the button or the box or drags from the box, while the keys have the
 * button, or until a finger's next press. Escape, a press elsewhere but on the app's overlay, and a change close it.
 */
function unwritten(chart: Internals) {
  const { doc, root } = chart;
  const host = root.parentElement!;
  const buttons = new Map<symbol, Button>();
  let parts: Record<'layer' | 'over' | 'heard' | 'box', HTMLElement> | undefined;
  let open: Button | undefined;
  // The button that has the focus and no ring any more, and whether no note is drawn at all.
  let going: Button | undefined;
  let none = false;
  // The rings and the texts last put, as one string.
  let had = '';
  // Whether a press since the last click began or ended on a ring, and whether the last click and the one before it
  // came of such a press.
  let ringed = false;
  let stray = false;
  let before = false;
  // Whether the last press was on the app's overlay, which takes the focus from the button and leaves the box.
  let overlaid = false;

  const tall = () => parts!.box.scrollHeight > parts!.box.clientHeight;
  const away = (e: Event) => {
    const path = e.composedPath();
    overlaid = !!chart.overlay && path.includes(chart.overlay);
    if (!overlaid && !path.includes(open!.e) && !path.includes(parts!.box)) close();
  };
  const key = (e: KeyboardEvent) => {
    overlaid = false;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (focusIn(root) !== open!.e || !tall() || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const { box } = parts!;
    const page = 0.8 * box.clientHeight;
    const line = Math.min(40, page);
    const by = new Map([
      ['ArrowUp', -line],
      ['ArrowDown', line],
      ['PageUp', -page],
      ['PageDown', page],
      ['Home', -box.scrollHeight],
      ['End', box.scrollHeight],
    ]).get(e.key);
    if (by === undefined) return;
    e.preventDefault();
    box.scrollTop += by;
  };
  const close = () => {
    if (!open) return;
    open = undefined;
    overlaid = false;
    parts!.box.style.display = 'none';
    doc.removeEventListener('pointerdown', away, true);
    doc.removeEventListener('pointerup', left, true);
    doc.removeEventListener('keydown', key, true);
  };
  const show = (b: Button) => {
    // The app may take the ring away while an event is on its way to the button.
    if (buttons.get(b.n.id) !== b || b === going || !chart.laid()) return;
    const { text, surface, border } = chart.theme();
    const bounds = chart.size();
    const { box } = parts!;
    if (open !== b) box.textContent = b.n.text;
    fontInto(box.style, chart.font('annotation'));
    Object.assign(box.style, {
      display: '',
      color: text,
      background: surface,
      borderColor: border,
      boxShadow: shadowOf(chart),
      maxWidth: `${Math.min(WIDEST, bounds.width)}px`,
      transform: above(b.x, b.y, bounds),
      overflow: 'hidden',
      pointerEvents: 'none',
    });
    // Not `auto`, which leaves the bar out of the width of a narrow text.
    if (tall()) Object.assign(box.style, { overflow: 'hidden scroll', pointerEvents: 'auto' });
    if (open !== b) box.scrollTop = 0;
    if (!open) {
      doc.addEventListener('pointerdown', away, true);
      doc.addEventListener('keydown', key, true);
    }
    open = b;
  };
  const left = (e: PointerEvent) => {
    const to = e.type === 'pointerup' ? e.composedPath()[0] : e.relatedTarget;
    // A box that scrolls lies over its ring, and the pointer goes from one to the other.
    if (e.pointerType === 'touch' || !open || to === open.e || to === parts!.box) return;
    const next = e.buttons ? undefined : [...buttons.values()].find(b => b.e === to);
    // A press leaves the focus on the button in some browsers; only one the keys brought keeps the box.
    if (next || !open.e.matches(':focus-visible')) close();
    if (next) show(next);
  };
  const buttonOf = (ring: Shut): Button => {
    const e = doc.createElement('button');
    const b = { ...ring, e };
    e.type = 'button';
    e.style.cssText = `position:absolute;box-sizing:border-box;width:${HIT}px;height:${HIT}px;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;pointer-events:auto`;
    rings.add(e);
    // A finger's enter and leave come with its tap; a pointer held down is a drag that passes by.
    // For one that comes from the box, left() has shown the text, or the box closed over the ring, as by Escape.
    e.addEventListener(
      'pointerenter',
      p => p.pointerType !== 'touch' && !p.buttons && p.relatedTarget !== parts?.box && show(b),
    );
    e.addEventListener('pointerleave', p => open === b && left(p));
    e.addEventListener('focus', () => show(b));
    e.addEventListener('blur', () => open === b && !overlaid && close());
    e.addEventListener('click', () => show(b));
    return b;
  };

  // The browser sends the click of a press with one end on a ring to the root, as a click on the plot. Heard on the
  // element the chart is in, so before the root's own listeners in any use order, and inside a shadow tree too.
  const down = (e: Event) => {
    // The click of the press before went past the chart.
    if (ringed) stray = true;
    ringed = rings.has(e.target!);
  };
  const up = (e: Event) => {
    ringed ||= rings.has(e.target!);
  };
  const click = (e: Event) => {
    const double = e.type === 'dblclick';
    if (!double) [before, stray, ringed] = [stray, ringed, false];
    if ((stray || (double && before)) && e.target === root) e.stopPropagation();
  };
  const listen = (how: 'addEventListener' | 'removeEventListener') => {
    host[how]('pointerdown', down, true);
    host[how]('pointerup', up, true);
    host[how]('click', click, true);
    host[how]('dblclick', click, true);
  };
  const make = () => {
    const layer = chart.layer('div', 'inset:0');
    unprinted.add(layer);
    const part = (css: string) => {
      const e = layer.appendChild(doc.createElement('div'));
      e.style.cssText = css;
      return e;
    };
    listen('addEventListener');
    const made = {
      layer,
      over: part(''),
      heard: part(HEARD),
      box: part(
        `position:absolute;left:0;top:0;z-index:100;display:none;${BOX};padding:4px 8px;box-sizing:border-box;width:max-content;max-height:100%;white-space:pre-line;overflow-wrap:anywhere`,
      ),
    };
    // A button is named by the whole text already.
    made.box.setAttribute('aria-hidden', 'true');
    // Browsers put a box that scrolls among the tab stops, and a press on it would take the focus from the button.
    made.box.tabIndex = -1;
    made.box.addEventListener('mousedown', e => e.preventDefault());
    rings.add(made.box);
    // A plain wheel scrolls the box also where it would zoom the chart.
    made.box.addEventListener('wheel', e => !e.ctrlKey && !e.metaKey && e.stopPropagation());
    // Held by the box, a drag of its text or its scroll bar leaves it only once released, wherever that is. Not a press
    // that opens a menu, whose release may never come, nor what cannot be held: a script's press, a box taken away.
    made.box.addEventListener('pointerdown', e => {
      if (e.isTrusted && !e.button && !e.ctrlKey && made.box.isConnected)
        made.box.setPointerCapture(e.pointerId);
    });
    made.box.addEventListener('pointerleave', e => {
      // Safari sends a leave amid a drag of the scroll bar too, and then the release to what is under the mouse.
      if (made.box.hasPointerCapture?.(e.pointerId))
        doc.addEventListener('pointerup', left, { capture: true, once: true });
      else left(e);
    });
    return made;
  };
  const destroy = () => {
    close();
    buttons.clear();
    going = undefined;
    if (!parts) return;
    listen('removeEventListener');
    parts.layer.remove();
    parts = undefined;
  };

  return {
    close,
    destroy,
    /**
     * Puts buttons over these rings, and these texts for screen readers, in place of those before, and closes the box
     * unless all of them are as they were. A ring that is still there keeps its button. A button that goes while it has
     * the focus waits for rest(), as its ring may be back with the next placing of the same change. `bare` where no note
     * is drawn at all. Gives whether one waits.
     */
    put(shut: Shut[], texts: string[], bare = false) {
      const next = JSON.stringify([shut.map(({ n, x, y }) => [n.text, x, y]), texts]);
      if (next !== had || !shut.some(({ n }) => buttons.get(n.id) === open)) close();
      had = next;
      none = bare;
      going = undefined;
      if (shut.length || texts.length) parts ??= make();
      if (!parts) return false;
      const { over, heard } = parts;
      const held = focusIn(root);
      const now = shut.map(ring => {
        const b = Object.assign(buttons.get(ring.n.id) ?? buttonOf(ring), ring);
        b.e.setAttribute('aria-label', ring.n.text);
        b.e.style.left = `${ring.x - HIT / 2}px`;
        b.e.style.top = `${ring.y - HIT / 2}px`;
        buttons.set(ring.n.id, b);
        return b.e;
      });
      for (const [id, b] of buttons) {
        if (now.includes(b.e)) continue;
        if (b.e === held) going = b;
        else {
          buttons.delete(id);
          b.e.remove();
        }
      }
      // In the order of the list, which is the order of the keys, and never by moving the one with the focus.
      const there = [...over.children].filter(e => e !== going?.e);
      if (now.some((e, i) => e !== there[i])) {
        const at = now.findIndex(e => e === held);
        if (at < 0) over.append(...now);
        else {
          now[at]!.before(...now.slice(0, at));
          now[at]!.after(...now.slice(at + 1));
        }
      }
      fill(
        heard,
        texts.map(text => {
          const e = doc.createElement('div');
          e.textContent = text;
          return e;
        }),
      );
      if (none && !going) destroy();
      else if (open) show(open);
      return !!going;
    },
    /** The notes that have a button, the one that waits for rest() too. */
    notes: () => [...buttons.values()].map(b => b.n),
    /** Once the chart is at rest: the button that waits goes, and the focus it still has goes to the plot. */
    rest() {
      if (going) {
        const { n, e } = going;
        going = undefined;
        // Before the focus moves, which runs the app's code: it may set notes that want a button for this ring.
        buttons.delete(n.id);
        if (focusIn(root) === e) focusPlot(root);
        e.remove();
      }
      if (none) destroy();
    },
  };
}

/**
 * Writes notes on the plot, for `plot()` and its `use`: each text on its point, or beside it with a ring or a line to
 * it, in white or dark by the fill under it, dimmed or not, with an outline in that fill's colour. A text that has no room, or that
 * meets a label, a ring or a note before it in the list, is left out; one beside its point tries its other sides first,
 * and keeps the side it has while it fits. The ring of a text that is left out is a button that shows it, and a free text
 * left out is still read by a screen reader. A note whose point is outside the window is not drawn. Throws for a note it
 * cannot take. A chart takes one.
 */
export function notes(list: readonly NoteOptions[] = []): NotesFeature {
  const { feature, set } = noting(read(list));
  return Object.assign(feature, { set: (list: readonly NoteOptions[]) => set(read(list)) });
}

const overs = new WeakMap<Internals, Keyed[] | undefined>();
const relays = new WeakMap<Internals, () => void>();
/** Lays a list over the notes() of the chart it is on, for that chart alone, or takes it off with none; put before it in `use`. */
export function laying() {
  let list: Keyed[] | undefined;
  let on: Internals | undefined;
  const feature: Feature = chart => {
    overs.set((on = chart), list);
    return { destroy() {} };
  };
  return {
    feature,
    set(next: Keyed[] | undefined) {
      list = next;
      if (!on) return;
      overs.set(on, next);
      relays.get(on)?.();
    },
  };
}

/** The feature of notes(), and what gives it another list, both of notes that are checked. */
export function noting(list: Keyed[]) {
  const live = new Set<() => void>();
  const feature = single('notes', chart => {
    const { doc, root } = chart;
    const shut = unwritten(chart);
    let own: Note[] = [];
    const take = () => {
      // One set away and back within a change is still the note its button waits for.
      const others = shut.notes().filter(b => !own.some(n => n.id === b.id));
      own = follow(overs.get(chart) ?? list, [...own, ...others]);
    };
    take();
    let layer: HTMLElement | undefined;
    // Every letGo() is numbered. The two differ until the microtask of an update() that came after the last letGo() has
    // run, and while they do each update() places the notes: a letGo() that got no update() waits for one.
    let changed = 0;
    let handled = 0;
    let placed: unknown[] = [];
    // Where each text beside its point stood when the chart last came to rest: a place found amid a change, by the
    // layout before it, never gets here. Without keys a list set again is new notes, and none of them is in it.
    let sides = new WeakMap<Keyed, Place>();
    // Where it stands on the screen now, which a picture goes by, also one taken before the chart is at rest.
    let shown = sides;
    let picture: HTMLElement | undefined;
    let held = false;
    // What each element of the texts written says, the last ones of the layer, and how the marks were lit when their
    // colours were read.
    let said: Said[] = [];
    let lit: unknown[] = [];
    let how: Lighting | undefined;
    /** What tells one lighting of the marks from another: nothing where all are at full strength. */
    const litBy = () => {
      const picks = chart.marks().flatMap(k => {
        const row = pickedRow(chart.canvas, k.options);
        return row === undefined ? [] : [k, row];
      });
      if (!how) return picks;
      const [others, dim, only, isLit, picked] = how;
      if (others === 1 && !only && !picked) return picks;
      const rows = chart.marks().map(k => [isLit(k), ...(picked?.get(k) ?? [])].join());
      return [others, dim, only?.mark, only?.row, ...rows, ...picks];
    };
    /** Gives what colours a text by the fills under its middle, as they are lit now. */
    const tinting = () => {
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
      return ({ style }: HTMLElement, { x, y, color }: Said) => {
        const ground = groundAt(chart, x, y, how);
        const under = ground ?? surface;
        style.webkitTextStroke = `4px ${under}`;
        // A colour CSS cannot read leaves the one before it.
        style.color = (ground && ink?.(ground)) ?? text;
        if (color) style.color = legible(color, under) ? color : (ink?.(under) ?? text);
      };
    };
    const remember = (next: typeof sides) =>
      queueMicrotask(() => {
        if (handled !== changed) return;
        sides = next;
        shut.rest();
      });

    /** Places the notes by this layout, each on the side `sides` has for it where that fits, and writes nothing. */
    const place = (laid: Laid, sides: WeakMap<Keyed, Place>) => {
      const role = chart.font('annotation');
      // Its digits measured too, as the outline and the plot's edge are held to the width.
      const font = role.in(role.family);
      const { width: W, height: H } = chart.size();
      const m = chart.margin();
      const plot = { l: m.left, t: m.top, r: W - m.right, b: H - m.bottom };
      const inside = ({ l, t, r, b }: Rect) =>
        l >= plot.l - SLACK && r <= plot.r + SLACK && t >= plot.t - SLACK && b <= plot.b + SLACK;
      const { text, surface } = chart.theme();
      const tint = tinting();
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
      const closed: Shut[] = [];
      const unseen: string[] = [];
      const said: Said[] = [];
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
        const was = sides.get(n.as);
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
          // A colour CSS cannot read leaves the one before it.
          if (color && !edge) e.style.borderColor = color;
          (edge ? edges : shapes).push(e);
        };
        for (const edge of [EDGE, 0]) {
          if (n.leader && place) {
            const from = endOf(place, n.ring ? RADIUS : 0);
            draw(edge, e => lead(e, [...from, ...endOf(place)], text, 'solid', 1 + 2 * edge));
          }
          if (n.ring || (n.leader && !place)) {
            const r = RADIUS + edge;
            draw(edge, e => {
              e.style.cssText = `position:absolute;box-sizing:border-box;left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border:${PEN + 2 * edge}px solid;border-radius:50%`;
            });
          }
        }
        if (!place) {
          if (pointed(n)) closed.push({ n, x, y });
          else unseen.push(n.text);
          return [];
        }
        if (pointed(n)) stood.set(n.as, place);
        const [dx] = place;
        const box = boxOf(place);
        const { l, t } = box;
        taken.push(box);

        const own: Said = { x: l + w / 2, y: t + h / 2, color };
        return texts.map((line, i) => {
          const e = doc.createElement('div');
          e.textContent = line;
          e.style.cssText = `position:absolute;white-space:nowrap;paint-order:stroke;left:${l}px;top:${t + i * high}px;width:${w}px;line-height:${high}px;text-align:${dx ? (dx > 0 ? 'left' : 'right') : 'center'}`;
          tint(e, own);
          said.push(own);
          return e;
        });
      });
      return { all: [...edges, ...shapes, ...lines], said, font, stood, closed, unseen };
    };

    // The axes' pixels too, as in a letGo() for a new density they are still those of the old one.
    const placing = (laid: Laid) => [
      laid.key,
      ...laid.axes.flatMap(([, , , at, by]) => [at, by]),
      chart.theme(),
      written.get(root),
      ...chart.marks(),
    ];
    /** Colours the texts again where the marks are lit otherwise than they were, and moves nothing. */
    const retint = () => {
      const next = litBy();
      if (!said.length || same(next, lit)) return;
      lit = next;
      const tint = tinting();
      const { children } = layer!;
      said.forEach((s, i) => tint(children[children.length - said.length + i] as HTMLElement, s));
    };
    chart.painted = (...next) => {
      how = next;
      const laid = !held && said.length && chart.laid();
      // In the paint of a new layout the texts still stand by the old one: update() places them after it.
      if (laid && same(placing(laid), placed)) retint();
    };
    const write = () => {
      // Notes the app sets from its own code in the layout of a picture wait for the one of the screen.
      if (held) return;
      const { length } = own;
      if (!length || !chart.marks().length) {
        layer?.remove();
        layer = undefined;
        placed = [];
        said = [];
        if (shut.put([], [], true) || length) remember(new WeakMap());
        return;
      }
      const laid = chart.laid();
      if (!laid) return;
      const next = placing(laid);
      if (same(next, placed)) return retint();
      const { all, said: texts, font, stood, closed, unseen } = place(laid, sides);
      [said, lit] = [texts, litBy()];
      remember((shown = stood));
      if (all.length) fontInto((layer ??= chart.layer('div', 'inset:0')).style, font);
      if (layer) fill(layer, all);
      shut.put(closed, unseen);
      placed = next;
    };
    picturing.set(root, hold => {
      if (hold !== undefined) {
        held = hold;
        picture?.remove();
        picture = undefined;
        if (layer) unprinted.delete(layer);
        write();
        return;
      }
      if (layer) unprinted.add(layer);
      const laid = chart.laid();
      if (!laid || !own.length || !chart.marks().length) return;
      const { all, font } = place(laid, shown);
      picture = chart.layer('div', 'inset:0');
      layer?.before(picture);
      fontInto(picture.style, font);
      picture.append(...all);
    });
    const update = () => {
      if (handled !== changed) {
        placed = [];
        const change = changed;
        // Not at once: from another feature's letGo() the app may update the chart before the change itself is drawn.
        queueMicrotask(() => (handled = change));
      }
      write();
    };
    const renew = () => {
      take();
      placed = [];
      write();
    };
    const listed = () => overs.get(chart) || renew();
    live.add(listed);
    relays.set(chart, renew);
    return {
      update,
      letGo() {
        changed++;
        // As a pinned tooltip goes: what the box stands beside is about to change, or the chart to have no size.
        shut.close();
      },
      destroy() {
        live.delete(listed);
        relays.delete(chart);
        picturing.delete(root);
        chart.painted = undefined;
        picture?.remove();
        layer?.remove();
        shut.destroy();
      },
    };
  });
  return {
    feature,
    set: (next: Keyed[]) => {
      list = next;
      for (const renew of live) renew();
    },
  };
}
