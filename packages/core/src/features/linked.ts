import { isLink, named, type Link, type SyncMember } from '../sync.js';
import type { Feature, Internals } from '../types.js';
import { follows, type Source } from './pointing.js';

export type LinkedOptions = {
  /** What is sent: `'x'` the pointer's x, `'nearest'` the x of the point nearest it, while there is one. @default 'x' */
  mode?: 'x' | 'nearest';
};

/**
 * Shares the pointer with the other charts given the same link, a `sync()` or a string that names one: what the
 * user's pointer, a pin, a tap or a11y()'s keys show here, the others show at the same x, one rung under their app's
 * `pointer`; the pointer they show is not sent on. A string or link of any other kind throws, and so does a second
 * linked() on one chart.
 */
export function linked(link: Link | string, options: LinkedOptions = {}): Feature {
  if (typeof link !== 'string' && !isLink(link))
    throw new TypeError('linked: takes a string or a link from sync()');
  const mode = options.mode ?? 'x';
  return chart => {
    if (chart.linked) throw new Error('linked: one per chart');
    let heard: number | null = null;
    let sent: number | null = null;
    let wanted: number | null = null;
    let hearing = false;
    const member: SyncMember = message => {
      heard = message && message.x;
      // Another's clear empties every chart, so what this one still shows is sent again on its next change.
      if (!message) sent = null;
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
      at: () => (heard === null ? null : (chart.pointer({ x: heard })?.x ?? null)),
      shown: null,
    };
    chart.linked = slot;
    const show = (x: number, from: Source) => {
      wanted = from === 'own' || from === 'keys' ? chart.real('x', x) : null;
    };
    const hide = () => {
      wanted = null;
    };
    // Sent once every reader is shown, so the app code a receiver runs comes after this chart's own readers. A chart
    // with no layout shows nothing, and a resize there runs no reader, so its report clears what it sent.
    const done = () => {
      const x = wanted !== null && chart.laid() ? wanted : null;
      if (hearing || Object.is(x, sent)) return;
      sent = x;
      // What this chart sends replaces what it heard, whose clear the link now drops.
      if (x !== null) heard = null;
      to.send(member, x === null ? null : { x });
    };
    chart.onReport(done);
    const following = follows(
      chart,
      mode === 'nearest'
        ? { mode, pins: false, show: (p, _, from) => show(p.hit.x, from), hide, done }
        : { mode: 'x', pins: false, from: {}, show: (p, _, from) => show(p.x, from), hide, done },
    );
    return {
      ...following,
      destroy() {
        if (chart.linked === slot) chart.linked = undefined;
        following.destroy();
        leave();
      },
    };
  };
}
