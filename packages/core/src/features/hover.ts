import type { Feature } from '../types.js';
import { crosshair } from './crosshair.js';
import { hoverFocus } from './hoverFocus.js';
import { preset } from './kinds.js';
import { tipped, tooltip, type TooltipOptions } from './tooltip.js';

/**
 * `tooltip(options)`, `hoverFocus()` and `crosshair()` in one, of one `mode`. One of them listed in `use` as well is
 * installed once, the first of the two.
 */
export function hover(options: TooltipOptions): Feature {
  return tipped(preset(hoverFocus(options), tooltip(options), crosshair(options)), options);
}
