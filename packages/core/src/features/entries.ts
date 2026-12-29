import type { Internals } from '../types.js';

/** What an entry focuses, a group or one row of the mark at this place in the list of marks, and the series it toggles. */
export type Entry = { id?: string; group?: string; part?: [mark: number, row: number] };

type List = { chart: Internals; shown: Map<HTMLElement, Entry>; toggles(e: Entry): boolean };

/** One hover for all the lists of entries of a chart, by its root, as a feature may be handed a wrapper of the chart. */
const hovers = new WeakMap<HTMLElement, ReturnType<typeof hover>>();

const isHidden = ({ chart }: List, e: Entry) => e.id !== undefined && chart.hidden().includes(e.id);

function hover({ root, doc }: Internals) {
  const lists = new Set<List>();
  let hovered: string | undefined;
  let at: [number, number] | undefined;
  let held = false;
  let current: { list: List; e: Entry } | undefined;

  // The mark is looked up when pointed at: after an update that kept the entries as they were,
  // the list is not rebuilt, but the mark at that place is a new one.
  const point = (next?: { list: List; e: Entry }) => {
    const e = next?.e;
    const id = e && JSON.stringify([e.group, e.part]);
    const chart = (next ?? current)?.list.chart;
    current = next;
    if (id === hovered || !chart) return;
    hovered = id;
    const mark = e?.part && chart.listed()[e.part[0]];
    const row = mark && { mark, row: e.part![1] };
    if (chart.focusBy) chart.focusBy.legend(e?.group ?? null, row);
    else chart.focus(e?.group ?? null, row);
  };
  const entryAt = (target: EventTarget | null) => {
    for (const list of lists)
      for (const [item, e] of list.shown) if (item.contains(target as Node | null)) return { list, e };
    return undefined;
  };
  const over = (target: EventTarget | null) => {
    const found = entryAt(target);
    point(found && !isHidden(found.list, found.e) ? found : undefined);
    return found;
  };
  const move = (e: PointerEvent) => {
    held = false;
    at = over(e.target) && [e.clientX, e.clientY];
  };
  const leave = () => {
    held = false;
    at = undefined;
    point();
  };
  const lift = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || current?.list.toggles(current.e)) leave();
    else held = true;
  };
  // One listener on the chart, not enter and leave on each entry: an entry rebuilt or removed
  // under the pointer never gets its leave. Capturing on the host, so a tooltip sets its own focus after.
  const host = root.parentElement!;
  host.addEventListener('pointerdown', move, true);
  host.addEventListener('pointermove', move, true);
  root.addEventListener('pointerleave', lift);
  root.addEventListener('pointercancel', leave);
  doc.addEventListener('pointerdown', leave, true);

  return {
    lists,
    flip(target: EventTarget | null) {
      const found = entryAt(target);
      if (!found?.list.toggles(found.e)) return false;
      const { list, e } = found;
      // Let go first: hide() repaints at once, and a pointer still recorded would focus the entry again.
      at = undefined;
      point();
      const ids = list.chart.hidden();
      list.chart.hide(isHidden(list, e) ? ids.filter(i => i !== e.id) : [...ids, e.id!]);
      return true;
    },
    // The entries may have moved under a pointer at rest, so what it is over is looked up again.
    update: () => {
      const tree = root.isConnected && (root.getRootNode() as Document | ShadowRoot);
      if (at && !over(tree ? tree.elementFromPoint(...at) : null)) at = undefined;
    },
    letGo: () => held && leave(),
    drop(list: List) {
      lists.delete(list);
      if (lists.size) return;
      hovers.delete(root);
      host.removeEventListener('pointerdown', move, true);
      host.removeEventListener('pointermove', move, true);
      root.removeEventListener('pointerleave', lift);
      root.removeEventListener('pointercancel', leave);
      doc.removeEventListener('pointerdown', leave, true);
    },
  };
}

/**
 * Entries in `box` that stand for series: pointing at one focuses it, and with `toggle` a click, Enter or Space hides
 * or shows it. The feature hands on `update`, `letGo` and `destroy`. As `update` looks for the pointer in every list of
 * the chart, a feature places its entries when keepRoom() commits, and not after.
 */
export function entriesIn(chart: Internals, box: HTMLElement, toggle: boolean) {
  const { root } = chart;
  const shown = new Map<HTMLElement, Entry>();
  const list: List = { chart, shown, toggles: e => toggle && !e.part };
  const shared = hovers.get(root) ?? hover(chart);
  hovers.set(root, shared);
  shared.lists.add(list);
  /** The series whose entry went from the box, which holds the keyboard focus for it. */
  let awaited: string | undefined;
  const active = () => (root.getRootNode() as Document | ShadowRoot).activeElement;
  const focused = () => {
    const at = active();
    return at === box ? awaited : [...shown].find(([item]) => item.contains(at))?.[1].id;
  };
  const itemOf = (of: List, id: string) => [...of.shown].find(([, e]) => of.toggles(e) && e.id === id)?.[0];
  box.addEventListener('click', e => shared.flip(e.target));
  box.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && shared.flip(e.target)) e.preventDefault();
  });

  // Not where the window loses the focus, which the box then keeps. Elsewhere a click would focus the box.
  box.addEventListener('blur', () => active() === box || box.removeAttribute('tabindex'));

  return {
    add(item: HTMLElement, e: Entry) {
      if (list.toggles(e)) {
        item.setAttribute('role', 'button');
        item.tabIndex = 0;
      }
      if (e.group !== undefined || e.part || list.toggles(e)) shown.set(item, e);
    },
    /**
     * Fills the box with what `make` gives, which add()s its entries; the keyboard focus stays on its series, or
     * on the box until the series has an entry again.
     */
    fill(make: () => Node[]) {
      const id = focused();
      shown.clear();
      box.replaceChildren(...make());
      if (id === undefined) return;
      const item = itemOf(list, id);
      if (!item) {
        awaited = id;
        box.tabIndex = -1;
      }
      (item ?? box).focus({ preventScroll: true });
    },
    /** Shows which series are hidden. */
    mark() {
      for (const [item, e] of shown) {
        const off = isHidden(list, e);
        item.style.opacity = off ? '0.4' : '';
        if (list.toggles(e)) item.setAttribute('aria-pressed', String(!off));
      }
    },
    /** Empties the box: a keyboard focus in it goes to its series in another list, else to the plot. */
    clear() {
      const id = focused();
      if (id !== undefined) {
        const next = [...shared.lists].flatMap(l => (l === list ? [] : (itemOf(l, id) ?? [])))[0];
        const plot = [...root.children].find(e => e.getAttribute('aria-roledescription') === 'chart');
        const to = next ?? (plot as HTMLElement | undefined) ?? root;
        if (to === root) root.tabIndex = -1;
        to.focus({ preventScroll: true });
      }
      shown.clear();
      box.replaceChildren();
    },
    update: shared.update,
    letGo: shared.letGo,
    destroy: () => shared.drop(list),
  };
}
