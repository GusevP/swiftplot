import {
  createElement,
  forwardRef,
  Fragment,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import type { ChartRef, Hover, Layout } from 'swiftplot';
import { equal, fallback, plain } from 'swiftplot/charts';
import type { Geometry } from 'swiftplot/geometry';

export type Mount<P> = (
  el: HTMLElement,
  props: P,
) => {
  update(partial: Partial<P>): void;
  destroy(): void;
  refresh(): void;
  readonly overlay: HTMLElement;
  /** Another object after each update the chart took: one that throws may have been refused, or taken before a listener threw. */
  readonly props?: unknown;
};
type Children = (layout: Layout, hover: Hover | null, geometry: Geometry | undefined) => ReactNode;
export type HostProps = {
  className?: string;
  style?: CSSProperties;
  id?: string;
  /** Without it, a failed render throws to the nearest error boundary. */
  onError?: (error: unknown) => void;
  /**
   * Rendered over the chart, in its overlay, from its layout, what the pointer is over and, once
   * `import 'swiftplot/geometry'` is in the app, where the chart drew each row: undefined without it or without axes.
   */
  children?: Children;
  /**
   * Takes a `ChartRef` for `toBlob`: one object for the component's life, which exports the chart live at the call,
   * after a rebuild too. While none is mounted (before mount, on the server, after unmount) `toBlob` rejects.
   */
  ref?: Ref<ChartRef>;
};
type Observers = { onLayout?: (layout: Layout) => void; onHover?: (hover: Hover | null) => void };
type Sized = { width?: number; height?: number };
type Props = Record<string, unknown>;
type Bound<P> = {
  chart?: ReturnType<Mount<P>>;
  applied?: Props;
  attempted?: Props;
  sizing?: unknown[];
  inline?: string[];
  children?: Children;
  drop?: () => void;
};
type Key = [error: unknown, data: unknown, rest: unknown];

const list = (v: unknown): v is ArrayLike<unknown> =>
  typeof v === 'object' && v !== null && typeof (v as ArrayLike<unknown>).length === 'number';

function strip(v: unknown, seen: Map<object, unknown>): unknown {
  if (list(v) && !Array.isArray(v)) return { length: v.length };
  if (!plain(v)) return v;
  if (seen.has(v)) return seen.get(v);
  const out: Props = Array.isArray(v) ? ([] as unknown as Props) : {};
  seen.set(v, out);
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v)))
    if (d.enumerable && 'value' in d && typeof d.value !== 'function') out[k] = strip(d.value, seen);
  return out;
}

/** Data rebuilt during render (`rows.map(…)`, `{ x: xs }`) is the same failure while its lengths hold; a row is never read. */
const shape = (d: unknown) =>
  list(d)
    ? d.length
    : plain(d)
      ? Object.entries(Object.getOwnPropertyDescriptors(d)).map(([k, { value }]) => [
          k,
          list(value) ? value.length : value,
        ])
      : d;
const keyOf = (e: unknown, { data, ...rest }: Props): Key => [
  e instanceof Error ? String(e) : e,
  shape(data),
  strip(rest, new Map()),
];
const callback = (k: string) => /^on[A-Z]/.test(k);
/** The one callback a chart refuses, without its import: coming or going, it is a change to try again. */
const refusable = (k: string, was: Props, now: Props) => k === 'onGeometry' && !was[k] !== !now[k];

const changed = (was: Props, now: Props) =>
  [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(k => !Object.is(was[k], now[k]));

// oxlint-disable-next-line no-restricted-globals -- a check for a DOM, made once on load with no element to ask
const useLayout = typeof document === 'undefined' ? useEffect : useLayoutEffect;

const FALLBACK = 'data-swiftplot-fallback';
const LAYER = 'data-swiftplot-fallback-layer';
// The text of styles.css, whose counter-reset tells a probe that the shipped file already applies in its root.
const RULE = `@layer swiftplot {
  :where([data-swiftplot-fallback='fill']) {
    height: 100%;
    counter-reset: swiftplot-fallback;
  }
  :where([data-swiftplot-fallback='fixed']) {
    height: 300px;
    counter-reset: swiftplot-fallback;
  }
}\n`;
const styles = new WeakMap<Node, HTMLStyleElement>();
const windowOf = (el: Node) => (el.ownerDocument?.defaultView ?? globalThis) as Window & typeof globalThis;

/**
 * Lowest priority: with no height from the app, fill a parent that has one, else 300 px. A rule in the
 * first cascade layer of the host's document or shadow root rather than an inline height, so a height
 * the app's CSS gives later (a media query, a layered utility class) wins.
 */
const install = (el: HTMLElement) => {
  if (!shipped(el)) sheet(el);
};

// A probe of its own rather than the host, whose counter-reset the app's CSS may set.
function shipped(el: HTMLElement) {
  const probe = el.appendChild(el.ownerDocument.createElement('swiftplot-probe'));
  probe.setAttribute(FALLBACK, 'fill');
  const on = windowOf(el).getComputedStyle(probe).counterReset === 'swiftplot-fallback 0';
  probe.remove();
  return on;
}

function sheet(el: HTMLElement) {
  const doc = el.ownerDocument;
  const root = el.getRootNode();
  // A <style> rather than an adopted sheet: adopted sheets come after the document's, so their layer would be last.
  const parent = root === doc ? doc.head : (root as ShadowRoot);
  if (styles.get(root)?.parentNode === parent) return;
  // Another copy of a wrapper (React and Vue on one page, two versions) shares its style rather than fight over first place.
  const shared = [...parent.children].find(c => c.localName === 'style' && c.hasAttribute(LAYER));
  if (shared) {
    styles.set(root, shared as HTMLStyleElement);
    return;
  }
  const style = doc.createElement('style');
  style.setAttribute(LAYER, '');
  // A script's nonce would not pass style-src, and a page may give scripts and styles different ones.
  style.nonce =
    [...doc.querySelectorAll<HTMLElement>('style[nonce], link[rel~="stylesheet" i][nonce]')].find(
      e => e.nonce,
    )?.nonce ?? '';
  style.textContent = RULE;
  parent.prepend(style);
  styles.set(root, style);
  // A sheet put first later (React 19 does so with its first precedence sheet) would declare its layers ahead of ours.
  // A script that also keeps its node first would move it back forever, so a burst of moves ends the watch.
  let moves = 0;
  let since = 0;
  const first = new (windowOf(el).MutationObserver)(() => {
    if (style.parentNode !== parent) return first.disconnect();
    const head = parent.firstChild;
    if (head?.nodeName === 'STYLE' && (head as Element).hasAttribute(LAYER)) return;
    const now = performance.now();
    if (now - since > 1000) [moves, since] = [0, now];
    if (++moves > 5) return first.disconnect();
    parent.prepend(style);
  });
  first.observe(parent, { childList: true });
}

type Shown = { layout?: Layout; hover: Hover | null; geometry?: Geometry; children?: Children };
const NOTHING: Shown = { hover: null };

// A store, as React commits a change of one before the frame the chart painted is shown: zoom() reports from
// requestAnimationFrame, where a state update would land a frame after the canvas.
function storeOf() {
  let shown = NOTHING;
  const listeners = new Set<() => void>();
  return {
    get: () => shown,
    /** `more`: another set() follows at once, which tells of both. */
    set(next: Partial<Shown>, more = false) {
      shown = { ...shown, ...next };
      if (!more) for (const l of listeners) l();
    },
    clear(key: keyof Shown) {
      shown = { ...shown, [key]: NOTHING[key] };
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}

const Overlay = memo(({ store }: { store: ReturnType<typeof storeOf> }) => {
  const { layout, hover, geometry, children } = useSyncExternalStore(store.subscribe, store.get);
  return layout && children ? children(layout, hover, geometry) : null;
});

const KEY = Symbol.for('swiftplot.chart');

export function bind<P extends Sized>(chart: Mount<P>) {
  return forwardRef<ChartRef, P & HostProps>(function Chart(all, ref) {
    // width and height size the host only: the core measures it on both axes, so its ResizeObserver
    // follows whatever else resizes the host (min-/max-, !important, a parent, a media query).
    const { className, style, id, onError, children, onLayout, onHover, width, height, ...rest } = all as P &
      HostProps &
      Observers;
    const props: Props = rest;
    const host = useRef<HTMLDivElement>(null);
    const bound = useRef<Bound<P>>({});
    const reported = useRef<Key | undefined>(undefined);
    const [store] = useState(storeOf);
    const [overlay, setOverlay] = useState<HTMLElement>();
    const [handle] = useState(
      () =>
        ({
          [KEY]: () => (bound.current.chart ? host.current : null),
          refresh: () => bound.current.chart?.refresh(),
        }) as unknown as ChartRef,
    );
    const layoutTo = useCallback(
      (layout: Layout) => {
        // With the children of the last props the chart took: they may have waited for this layout.
        store.set({ layout, children: bound.current.children });
        onLayout?.(layout);
      },
      [store, onLayout],
    );
    const hoverTo = useCallback(
      (hover: Hover | null) => {
        store.set({ hover });
        onHover?.(hover);
      },
      [store, onHover],
    );
    const geometryTo = useCallback(
      (geometry: Geometry | undefined, laying: boolean) => store.set({ geometry }, laying),
      [store],
    );
    // With a listener of the app's alone too: the chart reports nothing anew when children then appear.
    if (children || onLayout) props.onLayout = layoutTo;
    if (children || onHover) props.onHover = hoverTo;
    if (children) props.onOverlayGeometry = geometryTo;

    useLayout(() => {
      const el = host.current!;
      const sizing = [width, height, className, id, style];
      const b = bound.current;
      if ((!b.chart || !equal(sizing, b.sizing)) && style?.height === undefined && height == null)
        b.drop = fallback(el, install);
      b.sizing = sizing;
      // Without layout the core sizes the chart by the host's inline size, read again only on an update.
      const inline = [el.style.width, el.style.height];
      const resized = !equal(inline, b.inline);
      const failed = b.attempted && b.attempted !== b.applied;
      // After a failure only a change to a prop other than a callback is tried again; callbacks reach the last good chart.
      const was = b.attempted!;
      const held =
        failed && onError && !changed(was, props).some(k => !callback(k) || refusable(k, was, props));
      b.attempted = props;
      if (held && !b.chart) return;
      const created = !b.chart;
      let thrown: { e: unknown } | undefined;
      const heard: unknown[] = [];
      /** Leaves b.applied what the chart holds, also where it throws. */
      const update = (diff: Props, next: Props) => {
        const before = b.chart!.props;
        try {
          b.chart!.update(diff as Partial<P>);
          b.applied = next;
        } catch (e) {
          if (b.chart!.props !== before) b.applied = next;
          throw e;
        }
      };
      const callbacks = () => {
        const due = changed(b.applied!, props).filter(callback);
        const asking = due.filter(k => props[k] && refusable(k, b.applied!, props));
        // Two updates: one that is refused takes none of its keys, and onGeometry can be.
        for (const keys of [due.filter(k => !asking.includes(k)), asking]) {
          if (!keys.length) continue;
          const diff = Object.fromEntries(keys.map(k => [k, props[k]]));
          const next = { ...b.applied, ...diff };
          try {
            update(diff, next);
          } catch (e) {
            if (b.applied === next) heard.push(e);
            else if (keys !== asking) thrown ??= { e };
          }
        }
      };
      const report = (e: unknown) => {
        if (!onError) throw e;
        const key = keyOf(e, props);
        if (equal(reported.current, key)) return;
        reported.current = key;
        onError(e);
      };
      let restore = false;
      try {
        if (created) b.chart = chart(el, props as P);
        else if (held) callbacks();
        else {
          const diff: Props = {};
          for (const k of changed(b.applied!, props)) diff[k] = props[k];
          if (Object.keys(diff).length) update(diff, props);
          else restore = !!failed;
        }
      } catch (e) {
        thrown = { e };
        if (b.chart) callbacks();
      }
      let unmeasured: { e: unknown } | undefined;
      if (b.chart) {
        if (restore || (resized && !created))
          try {
            b.chart.update({});
          } catch (e) {
            if (restore) thrown = { e };
            else unmeasured = { e };
          }
        b.inline = inline;
      }
      if (!thrown && !held) {
        b.applied = props;
        reported.current = undefined;
      }
      for (const e of heard) {
        if (!onError) throw e;
        onError(e);
      }
      if (thrown) report(thrown.e);
      if (unmeasured) report(unmeasured.e);
    });
    // After the effect above, so a callback ref that exports at once gets the chart with these props.
    useImperativeHandle(ref, () => handle, [handle]);
    useLayout(() => {
      return () => {
        bound.current.drop?.();
        bound.current.chart?.destroy();
        bound.current = {};
        store.clear('layout');
        store.clear('hover');
        store.clear('geometry');
      };
    }, [store]);
    useLayout(() => {
      if (!children && !onLayout) store.clear('layout');
      if (!children && !onHover) store.clear('hover');
      if (!children) store.clear('geometry');
      // Not from the render, which comes before the chart has the props: its hover can name a row the new data lacks.
      const b = bound.current;
      if (!children || b.applied === props) b.children = children;
      const layer = children && b.chart?.overlay;
      // A chart with no room takes props without reporting their layout, and the core hides its root for as long.
      const hidden = layer?.parentElement?.style.visibility === 'hidden';
      if (!hidden && store.get().children !== b.children) store.set({ children: b.children });
      setOverlay(layer);
    });

    const div = createElement('div', {
      ref: host,
      className,
      id,
      style: { ...style, width: style?.width ?? width, height: style?.height ?? height },
    });
    return createElement(
      Fragment,
      null,
      div,
      children && overlay && createPortal(createElement(Overlay, { store }), overlay),
    );
  });
}
