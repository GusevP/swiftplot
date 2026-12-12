import { isLink, named, type Link, type SyncMember } from '../sync.js';
import type { Feature, Internals } from '../types.js';
import { follows, type Source } from './pointing.js';

export type LinkedOptions = {
  /** What is sent: `'x'` the pointer's x, `'nearest'` the x of the point nearest it, while there is one. @default 'x' */
  mode?: 'x' | 'nearest';
};

/** Where a value on the x axis is drawn, in CSS pixels, or null outside the plot or while there is no layout. */
const pxOf = (chart: Internals, x: number) => {
  const laid = chart.laid();
  const axis = laid && laid.axes.find(a => a[0] === 'x')?.[1];
  if (!axis) return null;
  const px = chart.xPx(axis.to ? axis.to(x, axis) : x);
  const m = chart.margin();
  return px >= m.left && px <= chart.size().width - m.right ? px : null;
};

/**
 * Shares the pointer with the other charts given the same link, a `sync()` or a string that names one: what the
 * user's pointer, a pin, a tap or a11y()'s keys show here, the others show at the same x, one rung under their app's
 * `pointer`; the pointer they show is not sent on. A string or link of any other kind throws.
 */
export function linked(link: Link | string, options: LinkedOptions = {}): Feature {
  if (typeof link !== 'string' && !isLink(link))
    throw new TypeError('linked: takes a string or a link from sync()');
  const mode = options.mode ?? 'x';
  return chart => {
    let heard: number | null = null;
    let sent: number | null = null;
    let hearing = false;
    const member: SyncMember = message => {
      heard = message && message.x;
      hearing = true;
      try {
        chart.sync();
      } finally {
        hearing = false;
      }
    };
    // Per chart, so a chart made again with the same feature, as React's StrictMode does, finds the link a string names.
    const to = typeof link === 'string' ? named(link) : link;
    const leave = to.join(member);
    const slot: NonNullable<Internals['linked']> = {
      at: () => (heard === null ? null : pxOf(chart, heard)),
      shown: null,
    };
    chart.linked = slot;
    const tell = (x: number | null) => {
      if (hearing || Object.is(x, sent)) return;
      sent = x;
      // What this chart sends replaces what it heard, whose clear the link now drops.
      if (x !== null) heard = null;
      to.send(member, x === null ? null : { x });
    };
    const show = (x: number, from: Source) =>
      tell(from === 'own' || from === 'keys' ? chart.real('x', x) : null);
    const hide = () => tell(null);
    const following = follows(
      chart,
      mode === 'nearest'
        ? { mode, pins: false, show: (p, _, from) => show(p.hit.x, from), hide }
        : { mode: 'x', pins: false, from: {}, show: (p, _, from) => show(p.x, from), hide },
    );
    return {
      ...following,
      destroy() {
        leave();
        if (chart.linked === slot) chart.linked = undefined;
        following.destroy();
      },
    };
  };
}
