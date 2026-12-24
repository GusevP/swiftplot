import type { Mark, Prepared } from '../types.js';

const wrapped = (m: Mark, f: (p: Prepared) => Prepared): Mark => {
  const { gl } = m;
  return {
    ...m,
    prepare: (view, previous) => f(m.prepare(view, previous)),
    ...(gl && { gl: { ...gl, prepare: (view, layer) => f(gl.prepare(view, layer)) } }),
  };
};

/** Whether the mark, or the member of a stack or dodge it was laid from, is one noHit() made. */
export const silenced = (k: Mark) => (k.options as { noHit?: unknown }).noHit === noHit;

/**
 * The mark as drawn, answering no pointer: no hit in what `onHover` and `onClick` report, no pointer cursor, no
 * `hoverColor`, under the keys too, and no light from `hoverFocus()` where the pointer is. A tooltip that reads by x,
 * the legend, the table and the keys still give its rows. In a stack or a dodge it silences that member alone.
 */
export const noHit = (mark: Mark): Mark => ({
  ...wrapped(mark, p => ({ ...p, hit: undefined })),
  // Read by the arranger and the pointer's lighting; in the options so that an update from mark to noHit(mark) replaces it.
  // The value is noHit itself, which no option of a mark's own holds, so a mark whose options say noHit: true still answers.
  options: { ...mark.options, noHit },
});

/**
 * A mark that is no row of any series: no hit, no row, no item of a geometry, and a select that does nothing, as one left
 * out would paint those rows.
 */
export const quiet = (mark: Mark): Mark => ({
  ...wrapped(mark, p => ({ ...p, hit: undefined, row: undefined, select: () => {} })),
  inputs: undefined,
});
