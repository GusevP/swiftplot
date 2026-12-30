import { context } from '../blank.js';
import { corners } from '../marks/common.js';
import { fontInto, numberText } from '../text.js';
import type { Feature, Mark, Swatch } from '../types.js';
import { entriesIn, type Entry } from './entries.js';
import { keepRoom } from './room.js';

const ROW = 20;
const SWATCH = 16;
const GAP = 14;

type Listed = Entry & { label: string; color: string; swatch?: Swatch };

/** The two ends of a domain to as few digits as tell them apart, and at least three. */
function ends(lo: number, hi: number, number: (v: number) => string) {
  for (let digits = 3; ; digits++) {
    const said = [lo, hi].map(v => number(+v.toPrecision(digits)));
    if (said[0] !== said[1] || lo === hi || digits > 16) return said;
  }
}

export type LegendOptions = {
  /** Whether a click, Enter or Space on an entry hides or shows its series; true when left out. */
  toggle?: boolean;
  /** Caps the rows of entries, by default at what fits in a third of the chart's height. */
  rows?: number;
};

/**
 * One entry per group of labelled marks, in rows above the plot; pointing at one focuses its group,
 * and with `toggle` (the default) a click or Enter or Space hides or shows it.
 * A label wider than the plot ends in an ellipsis, titled once layout shows it cut.
 */
export function legend({ toggle = true, rows }: LegendOptions = {}): Feature {
  return legendOf({ toggle, rows });
}

/**
 * legend(), which with `yields` leaves the chart to the names on the right of the plot while they stand there, and with
 * `several` lists no lone series.
 */
export function legendOf(
  { toggle = true, rows: cap }: LegendOptions,
  yields = false,
  several = yields,
): Feature {
  return chart => {
    const { doc } = chart;
    const box = chart.layer('div');
    const items = entriesIn(chart, box, toggle);
    const cut =
      chart.win.ResizeObserver &&
      new chart.win.ResizeObserver(seen => {
        for (const { target: t } of seen) {
          if (t.scrollWidth > t.clientWidth) t.setAttribute('title', t.textContent!);
          else t.removeAttribute('title');
        }
      });
    let built = '';
    const clear = () => {
      if (!built) return;
      built = '';
      cut?.disconnect();
      items.clear();
    };

    const settle = keepRoom(chart, 'top', ({ left }, width, named) => {
      // One pass over the marks. A mark's own entries come before its strip of colours, and a
      // mark with either is not also listed by its label.
      const entries: Listed[] = [];
      const ramps: Mark[] = [];
      const listed = new Set<string>();
      const hidden = chart.hidden();
      chart.listed().forEach((k, at) => {
        const id = k.group ?? k.label;
        k.entries?.forEach((e, row) => entries.push({ ...e, id, part: [at, row] }));
        if (k.ramp && (id === undefined || !hidden.includes(id))) ramps.push(k);
        if (k.entries || k.ramp || k.label === undefined || id === undefined || listed.has(id)) return;
        listed.add(id);
        entries.push({ label: k.label, color: k.color, swatch: k.swatch, id, group: k.group });
      });
      if ((yields && named) || (several && entries.length < 2)) return { room: 0, commit: clear };
      // By default entries and strips share one budget of rows; a strip left out goes behind "+N more",
      // which needs a row of entries to sit in.
      const font = chart.font('legend');
      const { width: textWidth, size } = font;
      const high = (ROW * size) / 12;
      const budget = Math.max(1, Math.floor((chart.size().height / 3 - 4) / high) || 1);
      const kept =
        cap === undefined
          ? Math.min(ramps.length, budget - (entries.length || ramps.length > budget ? 1 : 0))
          : ramps.length;
      const rows: Listed[][] = [[]];
      const most = Math.max(1, Math.floor(cap ?? budget - kept) || 1);
      const wide = (e: Listed) => SWATCH + textWidth(e.label);
      const more = (n: number) => `+${n} more`;
      let used = 0;
      let rest: Listed[] = [];
      for (const [i, e] of entries.entries()) {
        if (used && used + GAP + wide(e) > width) {
          if (rows.length === most) {
            rest = entries.slice(i);
            break;
          }
          rows.push([]);
          used = 0;
        }
        rows.at(-1)!.push(e);
        used += (used && GAP) + wide(e);
      }
      const over = () => rest.length + ramps.length - kept;
      const last = rows.at(-1)!;
      while (over() && last.length > 1 && used + GAP + textWidth(more(over())) > width) {
        const out = last.pop()!;
        rest.unshift(out);
        used -= GAP + wide(out);
      }
      if (!entries.length && !over()) rows.length = 0;
      const lines = rows.length + kept;
      const commit = () => {
        // Colours are read here only: a CSS variable not yet known is resolved by an element put on the page.
        const inked = rows.map(row =>
          row.map(({ color, swatch: s, ...e }) => {
            const outline = s?.outline ?? (s?.fill === 'none' ? chart.theme().muted : undefined);
            return {
              ...e,
              color: chart.color(s?.fill ?? color),
              swatch: s && { ...s, outline: outline && chart.color(outline) },
            };
          }),
        );
        // A strip is described by a few of its colours, which is also all the page is given of them.
        const strips = ramps.map(k => {
          const { table, lo, hi } = k.ramp!(context(chart.canvas));
          return {
            label: k.label,
            ends: ends(lo, hi, numberText(chart.locale())),
            colors: [0, 51, 102, 153, 204, 255].map(i => {
              const p = table[i]!;
              return `rgb(${p & 255},${(p >> 8) & 255},${(p >> 16) & 255})`;
            }),
          };
        });
        const unlisted = [
          ...rest.map(e => e.label),
          ...strips.splice(kept).map(s => s.label ?? s.ends.join('–')),
        ];
        box.style.left = `${left}px`;
        box.style.top = '4px';
        box.style.width = `${width}px`;
        fontInto(box.style, font === chart.font() ? undefined : font);
        const key = JSON.stringify([inked, unlisted, strips, high]);
        if (key !== built) {
          built = key;
          cut?.disconnect();
          items.fill(() => [
            ...inked.map((row, r) => {
              const line = doc.createElement('div');
              line.style.cssText = `display:flex;gap:${GAP}px;height:${high}px;align-items:center;white-space:nowrap;overflow:hidden`;
              const capped = r === rows.length - 1 && unlisted.length > 0;
              for (const e of row) {
                const item = line.appendChild(doc.createElement('span'));
                // Only the entries take the pointer: the rest of the strip stays the chart's.
                item.style.cssText = `pointer-events:auto;${capped ? 'flex:0 1 auto;min-width:0' : 'flex:none;max-width:100%'};overflow:hidden;text-overflow:ellipsis`;
                const swatch = item.appendChild(doc.createElement('span'));
                swatch.style.cssText =
                  'display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px;box-sizing:border-box';
                const dash = e.swatch?.dash;
                if (dash) {
                  swatch.style.height = '6px';
                  swatch.style.borderBottom = `2px ${[...dash, ...dash].every((d, i) => i % 2 || !d) ? 'dotted' : 'dashed'} ${e.color}`;
                } else swatch.style.backgroundColor = e.color;
                const glyph = e.swatch?.shape && corners(e.swatch.shape);
                if (glyph)
                  swatch.style.clipPath = `polygon(${glyph.map(([x, y]) => `${5 + 5 * x}px ${5 + 5 * y}px`).join()})`;
                if (e.swatch?.outline) swatch.style.border = `1px solid ${e.swatch.outline}`;
                item.append(e.label);
                cut?.observe(item);
                items.add(item, e);
              }
              if (capped) {
                const item = line.appendChild(doc.createElement('span'));
                item.style.cssText = 'pointer-events:auto;flex:none';
                item.textContent = more(unlisted.length);
                item.title = unlisted.join(', ');
              }
              return line;
            }),
            ...strips.map(s => {
              const line = doc.createElement('div');
              line.style.cssText = `display:flex;gap:6px;height:${high}px;align-items:center;white-space:nowrap;overflow:hidden`;
              const strip = doc.createElement('span');
              strip.style.cssText = 'display:inline-block;width:120px;height:10px;border-radius:2px';
              strip.style.backgroundImage = `linear-gradient(to right,${s.colors.join()})`;
              line.append(...(s.label ? [s.label, ' '] : []), s.ends[0]!, strip, s.ends[1]!);
              return line;
            }),
          ]);
        }
        items.mark();
      };
      return { room: lines ? lines * high + 4 : 0, commit };
    });

    return {
      update() {
        settle();
        box.style.color = chart.theme().text;
        items.update();
      },
      letGo: items.letGo,
      destroy() {
        items.destroy();
        cut?.disconnect();
        box.remove();
      },
    };
  };
}
