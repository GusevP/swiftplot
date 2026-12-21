import type { Mark } from '../types.js';
import { silenced } from './noHit.js';

type Picked = { of?: object; row?: number; drawn: boolean };
/** Per chart's canvas, the bar hoverFocus() picked, known by its mark's options, which copies of a mark share. */
const charts = new WeakMap<object, Picked>();

/** Throws unless it is left out or a string, as a CSS colour is. */
export function hoverColorOf(name: string, color: unknown, option = 'hoverColor') {
  if (color !== undefined && typeof color !== 'string')
    throw new TypeError(`${name}: ${option} takes a colour`);
}

/** Whether the mark's bars take a colour of their own under the pointer; noHit()'s take none, under the keys too, as a line. */
export const recolours = (k: Mark) =>
  k.type === 'bar' && (k.options as { hoverColor?: string }).hoverColor !== undefined && !silenced(k);

/** Picks the bar, if it takes a colour, or none; gives whether the bars have been painted as picked now. */
export function pickBar(canvas: object, at?: { mark: Mark; row: number }): () => boolean {
  const was = charts.get(canvas);
  const [of, row] = at && recolours(at.mark) ? [at.mark.options, at.row] : [];
  if (was?.of === of && was?.row === row) return () => true;
  const now: Picked = { of, row, drawn: false };
  charts.set(canvas, now);
  return () => now.drawn;
}

/** The row picked among the bars of these options. */
export function pickedRow(canvas: object, of: object) {
  const p = charts.get(canvas);
  return p?.of === of ? p.row : undefined;
}

/** Says that a paint has drawn the bars as picked. */
export function barsDrawn(canvas: object) {
  const p = charts.get(canvas);
  if (p) p.drawn = true;
}

/** The pick follows its mark into the one that replaced it, so that a resting pointer asks for no repaint, which would cut the move short. */
export function movePick(canvas: object, was: object, now: { hoverColor?: string }) {
  const p = charts.get(canvas);
  if (p?.of !== was) return;
  if (now.hoverColor === undefined) charts.delete(canvas);
  else p.of = now;
}

/** Runs `draw` with no bar picked, telling it whether one was. */
export function unpicked(canvas: object, draw: (was: boolean) => void) {
  const p = charts.get(canvas);
  charts.delete(canvas);
  try {
    draw(p?.of !== undefined);
  } finally {
    if (p) charts.set(canvas, p);
  }
}
