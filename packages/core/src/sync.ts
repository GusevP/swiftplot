/** The value of a row: ms for a date, a number, or the text of a category. */
export type SyncKey = number | string;
/**
 * What a chart's pointer shows, sent to the other charts of a link: its x as the app sees it, ms on a time axis, left out
 * on a band axis; and the key of the row it shows, where it knows one.
 */
export type SyncMessage = { x?: number; key?: SyncKey };
/** A member of a link: told each message another member sends, and null when it ends. */
export type SyncMember = (message: SyncMessage | null) => void;
/** Charts that share their pointer: what `sync()` makes and `linked()` joins. */
export type Link = {
  /** Adds a member; gives back its leave, which clears what it sent last. */
  join(member: SyncMember): () => void;
  /** Tells every other member. A clear from a member other than the last to send is dropped. */
  send(from: SyncMember, message: SyncMessage | null): void;
  /** Applied to a number key before it is sent and before a row's is matched with it: `sync()`'s `by`. */
  by?: (key: number) => number;
};
export type SyncOptions = {
  /**
   * Makes the number keys of rows that should meet equal, such as an hour and its day: `by: startOfDay` links an hourly
   * line to daily bars. Without it a key matches only a row of exactly that value: a date in local time and the same date
   * in UTC are different instants and do not meet, unless the page's zone is UTC.
   */
  by?: (key: number) => number;
};

const made = (gone?: () => void, by?: Link['by']): Link => {
  const members = new Set<SyncMember>();
  let last: SyncMember | undefined;
  let sends = 0;
  const send = (from: SyncMember, message: SyncMessage | null) => {
    if (message) last = from;
    else if (from === last) last = undefined;
    else return;
    const now = ++sends;
    let failed: { e: unknown } | undefined;
    // A member told may send, leave or join, as an app may destroy and remount a chart from its onHover: the newer
    // message has reached every member then, so this one stops, and it reaches only those there before and still there.
    for (const m of Array.from(members)) {
      if (sends !== now) break;
      if (m === from || !members.has(m)) continue;
      try {
        m(message);
      } catch (e) {
        failed ??= { e };
      }
    }
    if (failed) throw failed.e;
  };
  return {
    join(member) {
      members.add(member);
      return () => {
        if (!members.delete(member)) return;
        if (last === member) send(member, null);
        if (!members.size) gone?.();
      };
    },
    send,
    ...(by && { by }),
  };
};

/** Makes a link: the charts given it in `linked()` share their pointer. */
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
