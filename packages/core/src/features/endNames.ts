import { idOf } from '../chart.js';
import { lead } from '../labels.js';
import { middle, span, upTo } from '../marks/common.js';
import { lastAt } from '../marks/lastDot.js';
import { spread } from '../spread.js';
import { faceIn, faceOf, fontInto, widest, type Font } from '../text.js';
import type { Col, Feature, Internals, Margin, Mark, Reach, Resolved } from '../types.js';
import { sampleOf } from './describe.js';
import { entriesIn } from './entries.js';
import { keepRoom, type Candidate } from './room.js';
import { pictured } from './unprinted.js';

/** From the plot to a stub, the stub, from it to the name, from the name to the value, and from that to the chart's edge. */
const [GAP, STUB, INSET, SPACE, PAD] = [8, 10, 5, 4, 4];
const DOT = 3;
/** What a value has room for from the start, so that one that grows a little moves nothing. */
const SLOT = '000000';
const NONE = '—';

/** A series' own rows before any stacking, one for each x of its mark. */
export type EndRows = {
  /** As plotted, in the marks' space: a row counts where this is finite. */
  ys: Col;
  /** The real values, which `format` writes. */
  totals: Col;
  format: (v: number) => string;
};
/** What the chart that makes the names knows. */
export type EndNames = {
  /** By the id `hidden` uses. */
  series: ReadonlyMap<string, EndRows>;
  name: boolean;
  value: boolean;
  /** Whether the app gave this side of `margin`: a choice between names and the legend holds for one height of it. */
  top?: boolean;
  bottom?: boolean;
  /** `rotate` of the x axis. */
  rotate?: number;
  /** The second y axis, where the chart has one that is not hidden, and whether it writes a title. */
  y2?: { titled: boolean };
  /** The largest radius of the dots drawn on the series. */
  radius?: number;
};

/** The options of the mark, by which the names follow the marks a chart is given, where its features stay as they were. */
type Carried = {
  read: () => EndNames;
  axis: () => Resolved | undefined;
  /** Whether the left and the right margin are the chart's to size, as a side the app gave stays exact. */
  free: () => readonly boolean[];
};

/** A line or an area, whose x are all numbers. */
type Curve = Mark & { channels: { x: Col[] } };
type Row = { k: Curve; id: string; rows: EndRows; text: string };
type Spot = { px: number; py: number; early: boolean };
type Column = {
  font: Font;
  bold: Font;
  /** The height of a name. */
  high: number;
  /** From the plot, or the text of a second axis, to the end of the values. */
  width: number;
  /** What the values have of it, and the next width tried before it, which was too much. */
  room: number;
  refused: number;
};

const ends = new WeakMap<Col, number>();
const endOf = (y: Col) => {
  let at = ends.get(y);
  if (at === undefined) ends.set(y, (at = lastAt(y)));
  return at;
};

/** The last row with a value between lo and hi, or -1. */
const lastIn = (x: Col, y: Col, lo: number, hi: number) => {
  let i = Math.min(upTo(x, hi) - 1, endOf(y));
  while (x[i]! >= lo && !Number.isFinite(y[i])) i--;
  return x[i]! >= lo ? i : -1;
};

/** Whether a smooth curve is drawn straight at v, as line() and area() draw a run of rows where two share a pixel column. */
const straightAt = (chart: Internals, k: Mark, v: number) => {
  const laid = chart.laid();
  if (!laid || typeof (k.options as { curve?: unknown }).curve !== 'object') return false;
  const [, , { lo, hi }, ox, kx] = laid.axes[0]!;
  const [x, y] = [(k as Curve).channels.x[0]!, k.channels.y.at(-1)!];
  const past = k.type === 'line' ? 2 * k.overhang! * laid.density : 1;
  const [from, to] = span(x, ox, kx, ox + lo * kx - past, ox + hi * kx + past, 2);
  const joins = (i: number) => Math.round(ox + x[i]! * kx) === Math.round(ox + x[i - 1]! * kx);
  const at = upTo(x, v) - 1;
  for (let i = at; i > from && Number.isFinite(y[i - 1]); i--) if (joins(i)) return true;
  for (let i = at + 1; i < to && Number.isFinite(y[i]); i++) if (joins(i)) return true;
  return false;
};

/**
 * Names and last values at the ends of a chart's lines and areas, in a column on the right of the plot, which act as the
 * entries of a legend; internal to the easy charts. `read` gives what they are written from, again at each layout. `mark`
 * draws nothing: it hands `read`, the x axis and the free sides of each layout to the feature of its chart, which
 * another call may have made, and goes after every other mark, as the first with a `reach` solves for all.
 */
export function endNames(read: () => EndNames, toggle = true): { mark: Mark; feature: Feature } {
  let axis: Resolved | undefined;
  let free: readonly boolean[] = [];
  const reach: Reach = {
    // Asked where another mark's reach solves for all.
    edges(on, _, sides = free) {
      if (!on) free = sides;
      return [
        [[], []],
        [[], []],
      ];
    },
    // The margins as the core leaves them where no mark has a reach.
    solve(hold, _, on, w, g, sides, low = [], high = []) {
      if (on) return g;
      free = sides;
      return hold(w, g, sides, low, high);
    },
  };
  const mark: Mark = {
    type: 'endNames',
    key: 'endNames',
    color: 'none',
    options: { read, axis: () => axis, free: () => free } satisfies Carried,
    points: 0,
    backdrop: true,
    channels: { x: [], y: [] },
    places: [],
    reach(x) {
      axis = x;
      return reach;
    },
    prepare: () => ({ paint() {} }),
  };

  const feature: Feature = chart => {
    const { doc } = chart;
    const box = chart.layer('div', 'inset:0');
    const items = entriesIn(chart, box, toggle);
    let built = '';
    let made: { row: HTMLElement; value: HTMLElement; line: HTMLElement; dot: HTMLElement }[] = [];
    /** By id, how far down the plot a series last shown asked for its name, as a share of the plot's height. */
    let places = new Map<string, number>();
    let last: { of: string; off: readonly string[]; asked: number[]; at: number[] } | undefined;
    /** The name toggled last, which stays where it was clicked: its place in the list, what it asked for, and its middle. */
    let held: { i: number; asked: number; at: number } | undefined;

    let shown: Column | undefined;
    /**
     * What layouts under one key, `of`, hold to: whether names or the legend stand, and `most`, the widest room the values
     * have had. It never shrinks where they now have less, which is `shown.room`, and leaves out a width that never fitted.
     */
    let kept: { of: string; names?: boolean; most: number } = { of: '', most: 0 };
    /** What the last layout's choice holds for besides the axes, where it had names to choose. */
    let asked: readonly unknown[] | undefined;
    /** Texts read again with no layout since. */
    let fresh: string[] | undefined;
    // Fixed as the legend is, which stands or gives way by whether the names are written.
    const { name, value } = read();

    const carried = () => chart.listed().find(k => k.type === mark.type)?.options as Carried | undefined;

    const listOf = ({ series }: EndNames): Row[] => {
      const [lo, hi] = chart.view().x;
      return (chart.listed() as readonly Curve[]).flatMap((k): Row[] => {
        const id = idOf(k);
        const rows = id === undefined ? undefined : series.get(id);
        if (!rows || k.label === undefined || (k.type !== 'line' && k.type !== 'area')) return [];
        const v = value ? rows.totals[lastIn(k.channels.x[0]!, rows.ys, lo, hi)] : undefined;
        return [{ k, id: id!, rows, text: Number.isFinite(v) ? String(rows.format(v!)) : NONE }];
      });
    };

    const spotsOf = (list: readonly Row[]): (Spot | undefined)[] => {
      const [lo, hi] = chart.view().x;
      const drawn = new Map(chart.marks().map(k => [chart.origin(k), k]));
      const past = list.map(({ k, rows }) => (drawn.has(k) ? k.channels.x[0]![endOf(rows.ys)] : undefined));
      const latest = Math.max(...past.map(x => x ?? -Infinity));
      return list.map(({ k, rows }, i) => {
        const [d, end] = [drawn.get(k), past[i]];
        if (!d || end === undefined || end < lo) return undefined;
        const x = Math.min(end, hi);
        const xs = k.channels.x[0]!;
        const at = lastIn(xs, rows.ys, lo, x);
        // Of several rows at x, sampleAtX() reads the last, which can be a gap.
        const s = xs[at] === x ? sampleOf(d, at) : d.sampleAtX!(x, straightAt(chart, d, x));
        const y = typeof s === 'object' ? (s.band ? middle(s.y1, s.y2) : s.y2) : s;
        const py = y === undefined ? NaN : chart.yPx(y, chart.yAxis(d));
        return Number.isFinite(py) ? { px: chart.xPx(x), py, early: end < latest && end <= hi } : undefined;
      });
    };

    const make = (list: readonly Row[], high: number) => {
      const add = (tag: 'div' | 'span', css: string, to?: HTMLElement) => {
        const e = doc.createElement(tag);
        e.style.cssText = css;
        to?.append(e);
        return e;
      };
      made = list.map(({ k, id }) => {
        const color = chart.color(k.color);
        const row = add(
          'div',
          `position:absolute;display:flex;align-items:center;white-space:nowrap;height:${high}px;line-height:${high}px`,
        );
        const stub = add('span', `flex:none;width:${STUB}px;height:2px;margin-right:${INSET}px`, row);
        stub.style.backgroundColor = color;
        if (name) {
          row.style.pointerEvents = 'auto';
          add('span', 'flex:none', row).textContent = k.label!;
          items.add(row, { id, group: k.group });
        } else {
          row.setAttribute('role', 'group');
          row.setAttribute('aria-label', k.label!);
        }
        const text = add('span', 'min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:700');
        if (value) {
          if (name) {
            text.style.marginLeft = `${SPACE}px`;
            row.append(' ');
          }
          row.append(text);
        }
        const dot = add('div', `position:absolute;width:${2 * DOT}px;height:${2 * DOT}px;border-radius:50%`);
        dot.style.backgroundColor = color;
        return { row, value: text, line: add('div', ''), dot };
      });
      return [...made.flatMap(e => [e.line, e.dot]), ...made.map(e => e.row)];
    };

    const write = (texts: readonly string[]) =>
      made.forEach(({ value }, i) => {
        if (value.textContent !== texts[i]) value.textContent = texts[i]!;
      });

    const place = ({ font, high, width }: Column, list: readonly Row[], given: EndNames) => {
      const { width: W, height: H } = chart.size();
      const { top, right, bottom } = chart.margin();
      const tall = H - top - bottom;
      const off = chart.hidden();
      const spots = spotsOf(list);
      // Nothing of a picture's layout is remembered, nor does it hold a name to its place in the plot on the screen.
      const still = pictured.get(chart.root);

      const of = JSON.stringify([W, H, list.map(r => r.id)]);
      const { off: was = [] } = last ?? {};
      const turned = list.flatMap(({ id }, i) => (off.includes(id) === was.includes(id) ? [] : [i]));
      if (!still && last?.of !== of) held = undefined;
      else if (!still && turned.length) {
        const [i] = turned as [number];
        held = turned.length > 1 ? undefined : { i, asked: last!.asked[i]!, at: last!.at[i]! };
      }
      const stays = still ? undefined : held;

      // Rounded, as two at one height would else change their order with a rounding error of the plot's.
      const shareOf = (py: number) => Math.round(((py - top) / tall) * 1e12) / 1e12;
      const shares = new Map(
        list.map(({ id }, i) => [
          id,
          off.includes(id) ? (places.get(id) ?? Infinity) : shareOf(spots[i]?.py ?? Infinity),
        ]),
      );
      const asked = list.map(({ id }, i) => (stays?.i === i ? stays.asked : top + shares.get(id)! * tall));
      const at = spread(asked, high, top, H - bottom, stays && [stays.i, stays.at]);
      if (!still) {
        places = shares;
        last = { of, off: [...off], asked, at };
      }

      fontInto(box.style, font === chart.font() ? undefined : font);
      const { muted } = chart.theme();
      const key = JSON.stringify([
        high,
        list.map(({ k, id }) => [id, k.group, k.label, chart.color(k.color)]),
      ]);
      if (key !== built) {
        built = key;
        items.fill(() => make(list, high));
      }
      write(list.map(r => r.text));
      // The title of a second axis is placed from the chart's edge: 16 px a line at 12 px, and 4 px about it.
      const title = given.y2?.titled ? (16 * chart.font('axisTitle').size + 4 * chart.font().size) / 12 : 0;
      const from = (given.y2 ? W - title - PAD - width : W - right) + GAP;
      const wide = (given.y2 ? width : Math.max(width, right - PAD)) - GAP;
      made.forEach(({ row, line, dot }, i) => {
        const [{ id }, spot, y] = [list[i]!, spots[i], at[i]!];
        Object.assign(row.style, {
          left: `${from}px`,
          top: `${y - high / 2}px`,
          width: `${wide}px`,
          ...(!name && { opacity: off.includes(id) ? '0.4' : '' }),
        });
        // Half a pixel, as a value at the end of its axis can come out a rounding error past the plot.
        const seen = spot && spot.py > top - 0.5 && spot.py < H - bottom + 0.5 ? spot : undefined;
        // Two names at one height stand just half a line from it, give or take a rounding error.
        if (seen && (seen.early || Math.abs(y - seen.py) > high / 2 + 1e-6))
          lead(line, [seen.px, seen.py, from, y], muted, seen.early ? 'dashed' : 'solid');
        else line.style.cssText = 'display:none';
        dot.style.display = seen?.early ? '' : 'none';
        if (seen) [dot.style.left, dot.style.top] = [`${seen.px - DOT}px`, `${seen.py - DOT}px`];
      });
      items.mark();
    };

    /** Keeps the first x label on the chart, by the core's own rule, as a wider right side moves its tick to the left. */
    const refit = (m: Margin, axis: Resolved, rotate = 0) => {
      const { width: W } = chart.size();
      const tick = chart.font('tick');
      const { lo, hi, ticks } = axis;
      const cos = Math.cos((rotate * Math.PI) / 180);
      for (const { value, label } of rotate ? ticks : ticks.slice(0, 1)) {
        const u = (value - lo) / (hi - lo || 1);
        const half = rotate
          ? (rotate < 0 ? tick.width(label) * cos : 0) + (8 * tick.size) / 12
          : tick.width(label) / 2 + (4 * chart.font().size) / 12;
        if (u < 1) m.left = Math.max(m.left, (half - u * (W - m.right)) / (1 - u));
      }
    };

    /**
     * `fixed` and the axes' options as a key, or '' while the chart gives no axes. Without functions, which an app may
     * write anew in each update, and without the domain, the categories and the listed ticks of x, which can follow the data.
     */
    const keyOf = (fixed: readonly unknown[]) => {
      const laid = chart.laid();
      if (!laid) return '';
      const axes = laid.axes.map(([k, a]) =>
        k === 'x'
          ? { ...a, domain: 0, categories: 'categories' in a, keys: 0, tickList: 'tickList' in a }
          : a,
      );
      return JSON.stringify([fixed, axes]);
    };

    const widen = (m: Margin, given: EndNames, width: number) => {
      const on = carried()!;
      const [left, right] = on.free();
      if (!right) return;
      m.right = given.y2 ? m.right + width : Math.max(m.right, width + PAD);
      const axis = on.axis();
      if (left && axis) refit(m, axis, given.rotate);
    };

    const settle = keepRoom(chart, 'right', {
      candidates(own) {
        const on = carried();
        const given = on?.read();
        // A picture keeps what the screen shows, whatever its own plot has room for, and the width of the column.
        if (pictured.get(chart.root)) {
          if (!shown || !given) return [];
          const [column, list] = [shown, listOf(given)];
          return [
            {
              widen: m => widen(m, given, column.width),
              fits: () => true,
              commit: () => place(column, list, given),
            },
          ];
        }
        asked = undefined;
        if (!given) return [];
        const { y2, radius = 0 } = given;
        const [leftFree, rightFree] = on!.free();
        const exact = !rightFree;
        const [lo, hi] = chart.view().x;
        // Beside a given right margin the core does not measure the text of a second axis, so its end is not known.
        const list = lo > hi || (y2 && exact) ? [] : listOf(given);
        if (!list.length) return [];
        const font = chart.font('legend');
        const bold = font.in(font.family, font.size, faceOf(700, faceIn(font).style));
        const high = (16 * font.size) / 12;
        const names = name
          ? widest(
              list.map(r => r.k.label!),
              // Drawn text cuts the value beside it where it is wider than an estimate of its digits.
              font.in(font.family).width,
            )
          : 0;
        const before = GAP + STUB + INSET + names + (name && value ? SPACE : 0);
        const slot = value ? bold.width(SLOT) : 0;
        const { width: W, height: H } = chart.size();
        const tick = chart.font('tick');
        // The widths too, as a web font that loads changes them alone.
        const fixed = [
          W,
          H,
          [y2, radius],
          [given.top && own.top, exact && own.right, given.bottom && own.bottom, !leftFree && own.left],
          [font.css, names, slot, tick.css, tick.width(SLOT), chart.font('axisTitle').css],
          list.map(({ k, id }) => [id, k.label, chart.yAxis(k)]),
        ];
        asked = fixed;
        const same = !!kept.of && kept.of === keyOf(fixed);
        if (same && !kept.names) return [];
        const was = same ? kept.most : 0;
        const need = value
          ? Math.max(
              slot,
              widest(
                list.map(r => r.text),
                bold.width,
              ),
            )
          : 0;
        const planned = Math.ceil(before + slot) + (y2 ? own.right : 0);
        const column = (room: number, i: number, rooms: readonly number[]): Candidate => {
          const width = Math.ceil(before + room);
          return {
            widen: m => widen(m, given, width),
            fits: m =>
              (same || 10 * planned <= 3 * W) &&
              2 * width <= W &&
              (!exact || width <= m.right) &&
              W - m.left - m.right >= width &&
              list.length * high <= H - m.top - m.bottom - 2 * radius,
            commit() {
              kept = { of: keyOf(fixed), names: true, most: Math.max(was, room) };
              fresh = undefined;
              shown = {
                font,
                bold,
                high,
                width,
                room: value ? room : Infinity,
                refused: rooms[i - 1] ?? Infinity,
              };
              place(shown, list, given);
            },
          };
        };
        return [...new Set([Math.max(need, was), need, slot])].map(column);
      },
      clear() {
        kept = { of: asked ? keyOf(asked) : '', most: 0 };
        if (!built) return;
        built = '';
        last = held = shown = fresh = undefined;
        made = [];
        items.clear();
      },
      reread() {
        const given = carried()?.read();
        if (!shown || !given) return false;
        fresh = listOf(given).map(r => r.text);
        const need = widest(fresh, shown.bold.width);
        return need > shown.room && need < shown.refused;
      },
    });

    return {
      update() {
        settle();
        if (fresh) write(fresh);
        fresh = undefined;
        box.style.color = chart.theme().text;
        items.update();
      },
      letGo: items.letGo,
      destroy() {
        items.destroy();
        box.remove();
      },
    };
  };
  return { mark, feature };
}
