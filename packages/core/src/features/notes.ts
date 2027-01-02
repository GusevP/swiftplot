import { context } from '../blank.js';
import { lead, meets, named, written, type Rect } from '../labels.js';
import { middle, num } from '../marks/common.js';
import { pickedRow } from '../marks/hovered.js';
import { slid, type Slot } from '../marks/rects.js';
import { contrast, inkOn, over, overWhite } from '../paint.js';
import { above } from '../place.js';
import { same } from '../shared.js';
import { fontInto, widest, type Font } from '../text.js';
import type { Feature, Internals, Laid } from '../types.js';
import { sampleOf } from './describe.js';
import { focusIn, focusPlot } from './entries.js';
import { groundAt, PLAIN, readColor } from './ground.js';
import { single } from './kinds.js';
import { rings, SLOP_PX, TAP_MS, WOBBLE_PX } from './pointer.js';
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

const KEYS = ['x', 'y', 'y2', 'text', 'ring', 'leader', 'at', 'color', 'series'];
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
export type Keyed = NoteOptions & { key?: string } & OnSeries;
/**
 * The series whose drawn value is the point's height, and the note's row in it in x order; without one the note is not
 * drawn, and `lost` says why.
 */
type OnSeries = { series?: string; row?: number | undefined; lost?: string | undefined };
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
  const still = list.map(
    (n, i) => own[i] ?? take(n, b => b.x === n.x && b.y === n.y && b.y2 === n.y2 && b.series === n.series),
  );
  return list.map((n, i) => ({
    ...n,
    id: (still[i] ?? take(n, () => true))?.id ?? Symbol(),
    as: own[i]?.as ?? n,
  }));
};

/** An axis as the notes of an easy chart are read on it: `any` tells what it takes where that is more than a number. */
type NoteAxis = { at(v: unknown): number; any?: ((v: unknown) => boolean) | undefined };
export type NoteAxes = {
  x: NoteAxis;
  y: NoteAxis;
  y2?: NoteAxis | undefined;
  /** The ids a note's `series` can be, none before there are rows, and whether it may be left out; on a chart that takes one. */
  series?: { ids: readonly string[]; lone: boolean } | undefined;
};
/** The axis the rows stand along, which takes more than numbers: y under lying bars. */
export const alongOf = ({ x }: Pick<NoteAxes, 'x'>) => (x.any ? 'x' : 'y');

/**
 * The point of a note on row `i` of its series in px, as the series is drawn now: a bar's value end, in its middle
 * across, the value of a line, and of an area the top, or for a free text in a stack the middle of the layer. None while
 * the series is hidden.
 */
const spotOn = (chart: Internals, n: Keyed, i: number) => {
  const k = chart.marks().find(m => m.key === `series:${n.series}`);
  if (!k) return undefined;
  const { x, y } = k.channels;
  const yPx = (v: number) => chart.yPx(v, chart.yAxis(k));
  if (k.type !== 'bar') {
    const s = sampleOf(k, i);
    const v = typeof s !== 'object' ? s : s.band && !pointed(n) ? middle(s.y1, s.y2) : s.y2;
    return [chart.xPx(num(x[0]!, i)), yPx(v ?? NaN)];
  }
  const row = k.rows?.row?.(i) ?? i;
  const { maxWidth, slot } = k.options as { maxWidth?: number; slot: Slot };
  const across = ([a, b]: typeof x, px: (v: number) => number) =>
    px(middle(num(a!, row), num(b!, row)) + slid(maxWidth, px(1) - px(0), 1, slot));
  return k.inputs!.valueAxis === 'x'
    ? [chart.xPx(num(x[0]!, row)), across(y, yPx)]
    : [across(x, v => chart.xPx(v)), yPx(num(y[0]!, row))];
};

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
    const on = axes?.series;
    const along = on ? alongOf(axes) : 'x';
    const values = (['x', 'y', 'y2'] as const).filter(k => k !== along && n[k] !== undefined);
    const layered = n['series'] !== undefined || (!!on && !values.length);
    if (n['series'] !== undefined) {
      fail(!on, '.series works on lineChart, areaChart, barChart and comboChart alone');
      fail(!!values.length, ` takes ${along} beside series, not ${values[0]}`);
      const { ids } = on!;
      fail(
        ids.length ? !ids.includes(n['series'] as string) : typeof n['series'] !== 'string',
        `.series takes ${ids.length ? `one of ${ids.join(', ')}` : 'a string'}`,
      );
    } else if (layered) {
      fail(!on!.lone, ` takes ${along === 'x' ? 'one of y and y2' : 'x'}, or series`);
      n['series'] = on!.ids[0];
    } else fail((n['y'] === undefined) === (n['y2'] === undefined), ' takes one of y and y2');
    for (const k of layered ? ([along] as const) : (['x', n['y'] === undefined ? 'y2' : 'y'] as const)) {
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
/**
 * What holds the box open: the mouse of this pointer id on the button or the box, a tap or a script's click, or the focus
 * of the button.
 */
type Hold = number | 'tap' | 'focus';
/** The last event of a mouse on a ring, and whether it came there and has not moved yet. */
type Mouse = { e: PointerEvent; coming: boolean };
/** The middle of a text that is written, in px, by which its colours go, and the colour its note has. */
type Said = { x: number; y: number; color: string | undefined };

/**
 * What stands for the texts that are not written, in a layer the picture leaves out: a button over each of their rings,
 * which shows the text in a box, and the free texts, for screen readers alone.
 *
 * The box is open for one button while something holds it. A mouse holds it that has moved onto the button, or is on the
 * box, until it is on neither; a drag from the box counts as on it. A pen is a mouse of its own. A tap holds it, and the
 * focus until a key or the app takes it on. Escape and a finished tap elsewhere, but on the app's overlay, end all of
 * them; else a pointer ends no hold but its own. Browsers send no leave for a ring that is taken out of the page, or put in
 * again, under a mouse: what is known of one on a ring goes with that ring's button, and its hold with the box, or once a
 * move or a layout finds the mouse elsewhere. A layout opens no box: it moves the open one with its ring.
 *
 * One change may place the notes more than once, first by a layout it is about to replace. So no placing closes the box,
 * ends a hold or takes away the button that is open or has the focus: rest() does, by the last one, before the next frame.
 */
function unwritten(chart: Internals) {
  const { doc, root } = chart;
  const host = root.parentElement!;
  const buttons = new Map<symbol, Button>();
  let parts: Record<'layer' | 'over' | 'heard' | 'box', HTMLElement> | undefined;
  let open: Button | undefined;
  // The buttons that wait for rest() with no ring, and whether no note is drawn at all.
  const going = new Set<Button>();
  let none = false;
  // The pointer of the last press on the chart, but for a finger, which is on no ring before it.
  let by: number | undefined;
  // Whether a press since the last click began or ended on a ring, and whether the last click and the one before it
  // came of such a press.
  let ringed = false;
  let stray = false;
  let before = false;
  // Each with the last event of its mouse.
  const holds = new Map<Hold, PointerEvent | undefined>();
  // The press that may still end as a tap elsewhere, and whether one is what moves the focus now.
  let press: PointerEvent | undefined;
  let pressed = false;

  const tall = () => parts!.box.scrollHeight > parts!.box.clientHeight;
  const isOn = (e: EventTarget | null) => e === open!.e || e === parts!.box;
  /** What is at the place of the event, in a closed shadow tree too; undefined where that cannot be asked, as in jsdom. */
  const under = ({ clientX, clientY }: PointerEvent) =>
    (root.getRootNode() as Partial<DocumentOrShadowRoot>).elementFromPoint?.(clientX, clientY);
  const dragged = (e: PointerEvent) => !!parts!.box.hasPointerCapture?.(e.pointerId);
  // Browsers move the focus in the task of the mousedown, which for a finger comes after its release.
  const hit = () => {
    pressed = true;
    chart.win.setTimeout(() => (pressed = false));
  };
  const start = (e: PointerEvent) => {
    hit();
    press = e.isPrimary && !e.button ? e : undefined;
  };
  /** Ends the hold of a mouse that was last elsewhere. A null tells nothing: happy-dom, which lays nothing out, gives it too. */
  const check = (e: PointerEvent) => {
    const to = holds.has(e.pointerId) && !dragged(e) && under(e);
    if (to && !isOn(to)) end(e.pointerId);
  };
  const slip = (e: PointerEvent) => {
    if (
      e.pointerId === press?.pointerId &&
      Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) >=
        (e.pointerType === 'touch' ? WOBBLE_PX : SLOP_PX)
    )
      press = undefined;
  };
  const lift = (e: PointerEvent) => {
    slip(e);
    const from = e.pointerId === press?.pointerId ? press : undefined;
    if (from) press = undefined;
    if (e.type !== 'pointerup') return;
    const to = under(e);
    if (to !== undefined && isOn(to)) return;
    if (from && (e.pointerType !== 'touch' || e.timeStamp - from.timeStamp < TAP_MS)) close();
    // Safari sends a leave amid a drag of the scroll bar, and none after its release.
    else if (to !== undefined && holds.has(e.pointerId)) left(e, to);
  };
  const HEARS = [
    ['pointerdown', start],
    [
      'pointermove',
      (e: PointerEvent) => {
        slip(e);
        check(e);
      },
    ],
    ['pointerup', lift],
    ['pointercancel', lift],
  ] as const;
  const key = (e: KeyboardEvent) => {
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
    open = press = undefined;
    holds.clear();
    parts!.box.style.display = 'none';
    for (const [type, f] of HEARS) doc.removeEventListener(type, f, true);
    doc.removeEventListener('mousedown', hit, true);
    doc.removeEventListener('keydown', key, true);
  };
  const end = (hold: Hold) => {
    holds.delete(hold);
    if (!holds.size) close();
  };
  /** Puts the box by its ring. */
  const stand = ({ x, y }: Button) => {
    const { text, surface, border } = chart.theme();
    const bounds = chart.size();
    const { style } = parts!.box;
    fontInto(style, chart.font('annotation'));
    Object.assign(style, {
      display: '',
      color: text,
      background: surface,
      borderColor: border,
      boxShadow: shadowOf(chart),
      maxWidth: `${Math.min(WIDEST, bounds.width)}px`,
      transform: above(x, y, bounds),
    });
    // Not `auto`, which leaves the bar out of the width of a narrow text. Measured with the bar it has, as a drag of
    // the bar ends where that is taken away.
    const scrolls = tall();
    style.overflow = scrolls ? 'hidden scroll' : 'hidden';
    style.pointerEvents = scrolls ? 'auto' : 'none';
  };
  const show = (b: Button, hold: Hold, e?: PointerEvent) => {
    // The app may take the ring away while an event is on its way to the button.
    if (buttons.get(b.n.id) !== b || going.has(b) || !chart.laid()) return;
    if (!open) {
      for (const [type, f] of HEARS) doc.addEventListener(type, f, true);
      doc.addEventListener('mousedown', hit, true);
      doc.addEventListener('keydown', key, true);
    }
    if (open !== b) {
      const { box } = parts!;
      open = b;
      holds.clear();
      box.textContent = b.n.text;
      box.style.overflow = 'hidden';
      stand(b);
      box.scrollTop = 0;
    }
    holds.set(hold, e);
  };
  const track = (e: PointerEvent) => holds.has(e.pointerId) && holds.set(e.pointerId, e);
  /** The mouse has gone from the button or the box to `to`. */
  const left = (e: PointerEvent, to: EventTarget | null) => {
    // A box that scrolls lies over its ring, and the pointer goes from one to the other.
    if (open && isOn(to)) return;
    const id = e.pointerId;
    const next = holds.has(id) && !e.buttons ? [...buttons.values()].find(b => b.e === to) : undefined;
    if (next) {
      close();
      show(next, id, e);
    } else end(id);
  };
  const buttonOf = (ring: Shut): Button => {
    const e = doc.createElement('button');
    const b = { ...ring, e };
    const mice = new Map<number, Mouse>();
    e.type = 'button';
    e.style.cssText = `position:absolute;box-sizing:border-box;width:${HIT}px;height:${HIT}px;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;pointer-events:auto`;
    rings.add(e);
    // A finger's enter and leave come with its tap; a pointer held down is a drag that passes by. A ring that a layout
    // puts under a mouse at rest shows nothing until that moves.
    // For one that comes from a box that is closed, it closed over the ring, as by Escape.
    e.addEventListener('pointerenter', p => {
      if (p.pointerType === 'touch') return;
      mice.set(p.pointerId, { e: p, coming: !p.buttons && (!!open || p.relatedTarget !== parts?.box) });
      track(p);
    });
    e.addEventListener('pointermove', p => {
      if (p.pointerType === 'touch') return;
      const id = p.pointerId;
      const comes = !!mice.get(id)?.coming;
      mice.set(id, { e: p, coming: comes && !!p.buttons });
      track(p);
      if (comes && !p.buttons) show(b, id, p);
    });
    e.addEventListener('pointerleave', p => {
      if (p.pointerType === 'touch') return;
      mice.delete(p.pointerId);
      if (open === b) left(p, p.relatedTarget);
    });
    // A press gives the button the focus in some browsers, which holds nothing of its own.
    const byPress = () => {
      const mouse = mice.get(by!);
      show(b, mouse ? by! : 'tap', mouse?.e);
    };
    e.addEventListener('focus', () => (ringed && pressed ? byPress() : show(b, 'focus')));
    e.addEventListener('blur', () => open === b && !pressed && end('focus'));
    // The keys and a script click with no detail.
    e.addEventListener('click', p => (p.detail ? byPress() : show(b, focusIn(root) === e ? 'focus' : 'tap')));
    return b;
  };

  // The browser sends the click of a press with one end on a ring to the root, as a click on the plot. Heard on the
  // element the chart is in, so before the root's own listeners in any use order, and inside a shadow tree too.
  const down = (e: Event) => {
    hit();
    const { pointerId, pointerType } = e as PointerEvent;
    by = pointerType === 'touch' ? undefined : pointerId;
    // The click of the press before went past the chart.
    if (ringed) stray = true;
    ringed = rings.has(e.target!);
    // Here and not in start(), which cannot see into a closed shadow tree and runs before.
    if (open && e.composedPath().some(on => isOn(on) || on === chart.overlay)) press = undefined;
  };
  const up = (e: Event) => {
    pressed = false;
    ringed ||= rings.has(e.target!);
  };
  const click = (e: Event) => {
    // A finger's comes in the task of its mousedown.
    pressed = false;
    const double = e.type === 'dblclick';
    if (!double) [before, stray, ringed] = [stray, ringed, false];
    if ((stray || (double && before)) && e.target === root) e.stopPropagation();
  };
  const listen = (how: 'addEventListener' | 'removeEventListener') => {
    host[how]('pointerdown', down, true);
    host[how]('mousedown', hit, true);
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
    for (const type of ['pointerenter', 'pointermove'] as const)
      made.box.addEventListener(type, e => {
        if (e.pointerType === 'touch') return;
        if (open && !e.buttons) holds.set(e.pointerId, e);
        else track(e);
      });
    // Safari sends a leave amid a drag of the scroll bar too: the release tells where the mouse is.
    made.box.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && !dragged(e)) left(e, e.relatedTarget);
    });
    return made;
  };
  const destroy = () => {
    close();
    buttons.clear();
    going.clear();
    if (!parts) return;
    listen('removeEventListener');
    parts.layer.remove();
    parts = undefined;
  };

  return {
    destroy,
    /** Closes the box where the change that begins leaves the chart no size, as no layout comes then. */
    letGo() {
      if (open) queueMicrotask(() => chart.laid() || close());
    },
    /**
     * Puts buttons over these rings, and these texts for screen readers, in place of those before. A ring that is still
     * there keeps its button, and its box if that is open. A button with no ring that is open or has the focus waits for
     * rest(). `bare` where no note is drawn at all. Gives whether one waits.
     */
    put(shut: Shut[], texts: string[], bare = false) {
      none = bare;
      going.clear();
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
        if (b === open || b.e === held) going.add(b);
        else {
          buttons.delete(id);
          b.e.remove();
        }
      }
      // In the order of the list, which is the order of the keys, and never by moving the one with the focus.
      const there = [...over.children].filter(e => now.includes(e as HTMLButtonElement));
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
      if (none && !going.size) destroy();
      else if (open && !going.has(open)) stand(open);
      return !!going.size;
    },
    /** The notes that have a button, those that wait for rest() too. */
    notes: () => [...buttons.values()].map(b => b.n),
    /** Once the chart is at rest: the buttons that wait go, with the box of one, and the focus one still has goes to the plot. */
    rest() {
      const gone = [...going];
      going.clear();
      if (gone.includes(open!)) close();
      // Before the focus moves, which runs the app's code: it may set notes that want a button for this ring.
      for (const { n } of gone) buttons.delete(n.id);
      for (const { e } of gone) {
        if (focusIn(root) === e) focusPlot(root);
        e.remove();
      }
      // Browsers send no leave at once for a ring that moves away from a mouse at rest.
      for (const e of holds.values()) if (e) check(e);
      if (none) destroy();
    },
  };
}

/**
 * Writes notes on the plot, for `plot()` and its `use`: each text on its point, or beside it with a ring or a line to
 * it, in white or dark by the fill under it, dimmed or not, with an outline in that fill's colour. A text that has no room, or that
 * meets a label, a ring or a note before it in the list, is left out; one beside its point tries its other sides first,
 * and keeps the side it has while it fits. The ring of a text that is left out is a button that shows it, and a free text
 * left out is still read by a screen reader. That box stays open over new data, a zoom and a new size, and goes along with
 * its ring, until Escape, a tap elsewhere, or the mouse or the focus that opened it leaves; it closes where the ring goes
 * out of view or its text has room again. A note whose point is outside the window is not drawn. Throws for a note it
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
  // Outlasts the core chart, which an update can build again, and the ids of the notes, which data without rows drops.
  const told = new Set<symbol | string | undefined>();
  const feature = single('notes', chart => {
    const { doc, root } = chart;
    const shut = unwritten(chart);
    let own: Note[] = [];
    const take = () => {
      // One set away and back within a change is still the note its button waits for.
      const others = shut.notes().filter(b => !own.some(n => n.id === b.id));
      own = follow(overs.get(chart) ?? list, [...own, ...others]);
      for (const { id, key, lost } of own)
        if (lost && !told.has(id) && !told.has(key)) {
          told.add(id).add(key);
          console.warn(lost);
        }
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
    let how = PLAIN;
    /** What tells one lighting of the marks from another, the order that what is lit is drawn in too. */
    const litBy = () => {
      const picks = chart.marks().flatMap(k => {
        const row = pickedRow(chart.canvas, k.options);
        return row === undefined ? [] : [k, row];
      });
      const [others, dim, only, isLit, picked] = how;
      const rows = chart.marks().map(k => [isLit(k), ...(picked?.get(k) ?? [])].join());
      return [others, only && dim, only?.mark, only?.row, ...rows, ...picks];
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
      const taken: Rect[] = [...(written.get(root) ?? []).map(k => k.on ?? k), ...(named.get(root) ?? [])];

      const drawn = own.flatMap(n => {
        const axis = n.y2 === undefined ? 'y' : 'y2';
        if (n.series === undefined && !laid.axes.some(([k]) => k === axis)) return [];
        const spot =
          n.series === undefined
            ? [chart.xPx(n.x), chart.yPx((n.y2 ?? n.y)!, axis)]
            : n.row !== undefined && spotOn(chart, n, n.row);
        if (!spot) return [];
        const [x, y] = spot as [number, number];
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
      named.get(root),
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
    const before = chart.painted;
    chart.painted = (...next) => {
      before?.(...next);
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
    const first = picturing.get(root);
    picturing.set(root, hold => {
      first?.(hold);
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
        shut.letGo();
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
