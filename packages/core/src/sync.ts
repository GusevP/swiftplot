/** The value of a row: ms for a date, a number, or the text of a category. */
export type SyncKey = number | string;
/**
 * What a chart's pointer shows, sent to the other charts of a link: its x as the app sees it, ms on a time axis, left out
 * on a band axis; and the key of the row it shows, where it knows one.
 */
export type SyncMessage = { x?: number; key?: SyncKey };
/** A member of a link: told each message another member sends, and null when it ends. */
export type SyncMember = (message: SyncMessage | null) => void;
/**
 * A window on x that a chart moved, sent to the charts of a link that share it: the kind of its x axis, the span in
 * values as the app sees them, left out for the whole domain, and on a band axis the key of each category in order.
 */
export type SyncView = {
  kind: 'time' | 'linear' | 'log' | 'band';
  x?: [number, number];
  keys?: readonly SyncKey[];
};
/** Charts that share their pointer: what `sync()` makes and `linked()` joins. */
export type Link = {
  /**
   * Adds a member; gives back its leave, which clears what it sent last. A member that shares the window gives `view`,
   * told at once the last window a member moved, if any, and then each window another moves.
   */
  join(member: SyncMember, view?: (view: SyncView) => void): () => void;
  /** Tells every other member. A clear from a member other than the last to send is dropped. */
  send(from: SyncMember, message: SyncMessage | null): void;
  /** Tells every other member that shares the window, and keeps it for those that join later, after `from` has left too. */
  show(from: SyncMember, view: SyncView): void;
  /** Applied to a number key before it is sent and before a row's is matched with it: `sync()`'s `by`. */
  by?: (key: number) => number;
};
export type SyncOptions = {
  /**
   * Makes the number keys of rows that should meet equal, such as an hour and its day: `by: startOfDay` links an hourly
   * line to daily bars. Without it a key matches only a row of exactly that value: a date in local time and the same date
   * in UTC are different instants and do not meet, unless the page's zone is UTC. On a log x, `by` is given a row's
   * value from log().col(), else the shortest number landing on its place, searched for row by row as the rows change.
   */
  by?: (key: number) => number;
};

const channel = <T>(told: Map<SyncMember, (value: T) => void>) => {
  let sends = 0;
  return (from: SyncMember, value: T) => {
    const now = ++sends;
    let failed: { e: unknown } | undefined;
    // A member told may send, leave or join, as an app may destroy and remount a chart from its onHover: the newer
    // message has reached every member then, so this one stops, and it reaches only those there before and still there.
    for (const [m, tell] of Array.from(told)) {
      if (sends !== now) break;
      if (m === from || told.get(m) !== tell) continue;
      try {
        tell(value);
      } catch (e) {
        failed ??= { e };
      }
    }
    if (failed) throw failed.e;
  };
};

const made = (gone?: () => void, by?: Link['by']): Link => {
  const members = new Map<SyncMember, SyncMember>();
  const viewers = new Map<SyncMember, (view: SyncView) => void>();
  let last: SyncMember | undefined;
  let shown: SyncView | undefined;
  const tell = channel(members);
  const send = (from: SyncMember, message: SyncMessage | null) => {
    if (message) last = from;
    else if (from === last) last = undefined;
    else return;
    tell(from, message);
  };
  const show = channel(viewers);
  return {
    join(member, view) {
      members.set(member, member);
      if (view) viewers.set(member, view);
      const leave = () => {
        viewers.delete(member);
        if (!members.delete(member)) return;
        if (last === member) send(member, null);
        if (!members.size) gone?.();
      };
      try {
        if (view && shown) view(shown);
      } catch (e) {
        leave();
        throw e;
      }
      return leave;
    },
    send,
    show(from, view) {
      shown = view;
      show(from, view);
    },
    ...(by && { by }),
  };
};

/** Makes a link: the charts given it in `linked()` share their pointer, and with `view` their window on x. */
export const sync = (options: SyncOptions = {}): Link => made(undefined, options.by);

export const isLink = (v: unknown): v is Link =>
  typeof (v as Link | null)?.join === 'function' && typeof (v as Link).send === 'function';

// Shared by every copy of swiftplot on the page, such as a CDN file beside a bundle; the version is in the key.
const SHARED = Symbol.for('swiftplot.sync.1');

/** The link a string names, made on the first join and let go when its last member leaves. */
export function named(key: string): Link {
  const links = ((globalThis as { [SHARED]?: Map<string, Link> })[SHARED] ??= new Map());
  let link = links.get(key);
  if (!link) {
    const fresh = made(() => {
      if (links.get(key) === fresh) links.delete(key);
    });
    links.set(key, (link = fresh));
  }
  return link;
}
