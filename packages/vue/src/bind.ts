import type { Hover, Layout } from 'swiftplot';
import { equal, fallback, plain } from 'swiftplot/charts';
import type { Geometry } from 'swiftplot/geometry';
import {
  defineComponent,
  effect,
  getCurrentInstance,
  Fragment,
  h,
  normalizeStyle,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  stop,
  Teleport,
  toHandlerKey,
  toRaw,
  watch,
  withMemo,
  type Component,
  type ComponentObjectPropsOptions,
  type Prop,
  type Slot,
  type VNode,
} from 'vue';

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
/**
 * Rendered over the chart, in its overlay, from its layout, what the pointer is over and, once
 * `import 'swiftplot/geometry'` is in the app, where the chart drew each row: undefined without it or without axes.
 */
export type OverlaySlot = (props: Shown) => unknown;
export type Context = { slots: { default?: OverlaySlot } };
/** Every chart prop but the callbacks, which are listeners. */
export type Declared<P> = { [K in Exclude<keyof P, `on${string}`>]-?: Prop<unknown> | null };
type Sized = { width?: number; height?: number };
type Props = Record<string, unknown>;
type Key = [error: unknown, data: unknown, rest: unknown];

/** The controller's callbacks and the events that report them. */
const LISTENERS = {
  onClick: 'click',
  onViewChange: 'update:view',
  onHiddenChange: 'update:hidden',
  onPointerChange: 'update:pointer',
  onBrush: 'brush',
  onLayout: 'layout',
  onGeometry: 'geometry',
  onHover: 'hover',
} as const;
const HOST_ONLY = new Set<string>([
  'width',
  'height',
  'onError',
  ...Object.values(LISTENERS).map(toHandlerKey),
]);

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

/** The app's style without unset entries: Vue's patchStyle writes '' for them, which would clear a height the binding set. */
const hostStyle = (style: unknown) =>
  Object.fromEntries(
    Object.entries(normalizeStyle([style]) as Props).filter(
      ([, v]) => v !== undefined && v !== null && v !== '',
    ),
  );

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

type Shown = { layout: Layout; hover: Hover | null; geometry: Geometry | undefined };

const Overlay = defineComponent({
  props: ['shown', 'stale', 'slot'],
  setup(props: { shown: () => Shown | undefined; stale: (was: Shown) => boolean; slot: Slot }) {
    const drawn: VNode[] = [];
    let was: Shown | undefined;
    return () => {
      const shown = props.shown();
      if (shown) {
        drawn.length = 0;
        was = shown;
        withMemo([], () => h(Fragment, null, props.slot(shown)), drawn, 0);
      } else if (was && props.stale(was)) drawn.length = 0;
      return drawn[0];
    };
  },
});

export function bind<P extends Sized, T extends Declared<P> = Declared<P>>(
  chart: Mount<P>,
  // sync is declared on the kinds whose props leave it out too, so the core's refusal reaches @error, not the host.
  declared: () => T & Record<Exclude<keyof T, keyof Declared<P> | 'sync'>, never>,
): Component {
  return defineComponent({
    inheritAttrs: false,
    props: {
      ...(declared() as ComponentObjectPropsOptions),
      onError: null,
      ...Object.fromEntries(Object.values(LISTENERS).map(e => [toHandlerKey(e), null])),
    },
    setup(props: Props, { attrs, emit, slots, expose }) {
      const host = ref<HTMLElement>();
      let bound: ReturnType<Mount<P>> | undefined;
      const self = getCurrentInstance()!;
      let due = true;
      let gone = false;
      // expose() closes the template ref to what it names, so the props are named beside the ChartRef's function.
      const exposed = {
        [Symbol.for('swiftplot.chart')]: () => {
          // A function ref is called in the parent's patch, before onMounted or the post watcher has given the chart its props.
          if (due && self.isMounted && !gone) {
            // An effect of its own, so the parent's render, which calls the function ref, does not track what sync reads.
            let failed: { error: unknown } | undefined;
            stop(
              effect(() => {
                host.value ??= self.proxy!.$el as HTMLElement;
                // Caught inside: Vue 3.4's effect() is left active, never stopped, when its first run throws.
                try {
                  sync();
                } catch (error) {
                  failed = { error };
                }
              }),
            );
            if (failed) {
              // onMounted or the post watcher tries again and reports the failure through Vue.
              due = true;
              throw failed.error;
            }
          }
          return bound ? host.value! : null;
        },
        refresh: () => bound?.refresh(),
      };
      for (const k of Object.keys(props))
        Object.defineProperty(exposed, k, { get: () => props[k], enumerable: true });
      expose(exposed);
      let slotted = false;
      const overlay = shallowRef<HTMLElement>();
      const layout = shallowRef<Layout>();
      const hover = shallowRef<Hover | null>(null);
      const geometry = shallowRef<Geometry>();
      const geometryTo = (g: Geometry | undefined) => void (geometry.value = g);
      const applied = shallowRef<Props>();
      const attempted = shallowRef<Props>();
      let reported: Key | undefined;
      let sizing: unknown[] | undefined;
      let inline: string[] | undefined;
      let drop: (() => void) | undefined;
      // emit calls a .once listener (onClickOnce, an attr) on its first emit only, for the life of the component.
      const fired = new Set<string>();
      const listens = (event: string) =>
        !!(props[toHandlerKey(event)] || (attrs[`${toHandlerKey(event)}Once`] && !fired.has(event)));
      const send = (event: string, ...args: unknown[]) => {
        if (attrs[`${toHandlerKey(event)}Once`]) fired.add(event);
        emit(event, ...args);
      };
      const forward: Props = Object.fromEntries(
        Object.entries(LISTENERS).map(([k, e]) => [
          k,
          (...args: unknown[]) => {
            if (e === 'layout') layout.value = args[0] as Layout;
            else if (e === 'hover') hover.value = args[0] as Hover | null;
            send(e, ...args);
          },
        ]),
      );
      const chartProps = () => {
        const now: Props = {};
        for (const [k, v] of Object.entries(props))
          if (v !== undefined && !HOST_ONLY.has(k)) now[k] = toRaw(v);
        return now;
      };
      // A compiled slot reads the app's state as it is now, so one called before the chart has taken that state, or
      // while it cannot, meets a hover that names a row the new data lacks, or another frame's layout.
      const shown = (): Shown | undefined => {
        if (!layout.value || !applied.value || attempted.value !== applied.value) return;
        if (changed(applied.value, chartProps()).some(k => !callback(k))) return;
        // A chart with no room takes props without reporting their layout, and the core hides its root for as long.
        if (overlay.value!.parentElement!.style.visibility === 'hidden') return;
        return { layout: layout.value, hover: hover.value, geometry: geometry.value };
      };
      const stale = (was: Shown) =>
        attempted.value !== applied.value &&
        // A failed update may make the last good chart again, which reports the same layout as a new object.
        (JSON.stringify(was.layout) !== JSON.stringify(layout.value) ||
          was.geometry !== geometry.value ||
          (!!was.hover && was.hover !== hover.value));

      const sync = () => {
        due = false;
        const el = host.value!;
        const style = hostStyle(attrs.style);
        const next = [props.width, props.height, attrs.class, attrs.id, style];
        if ((!bound || !equal(next, sizing)) && style.height === undefined && props.height == null)
          drop = fallback(el, install);
        sizing = next;
        // Without layout the core sizes the chart by the host's inline size, read again only on an update.
        const size = [el.style.width, el.style.height];
        const resized = !equal(size, inline);
        // width and height size the host only: the core measures it on both axes, so its ResizeObserver
        // follows whatever else resizes the host (min-/max-, !important, a parent, a media query).
        const now = chartProps();
        slotted = !!slots.default;
        for (const [k, e] of Object.entries(LISTENERS))
          if (listens(e) || (slotted && (e === 'layout' || e === 'hover'))) now[k] = forward[k];
        if (slotted) now.onOverlayGeometry = geometryTo;
        else geometry.value = undefined;
        if (!now.onLayout) layout.value = undefined;
        if (!now.onHover) hover.value = null;

        const failed = attempted.value && attempted.value !== applied.value;
        // After a failure only a change to a prop other than a listener is tried again; listeners reach the last good chart.
        const was = attempted.value!;
        const held =
          failed && listens('error') && !changed(was, now).some(k => !callback(k) || refusable(k, was, now));
        attempted.value = now;
        if (held && !bound) return;
        const created = !bound;
        let thrown: { e: unknown } | undefined;
        const heard: unknown[] = [];
        /** Leaves applied.value what the chart holds, also where it throws. */
        const update = (diff: Props, next: Props) => {
          // Kept, as a listener may unmount the component.
          const live = bound!;
          const before = live.props;
          try {
            live.update(diff as Partial<P>);
            applied.value = next;
          } catch (e) {
            if (live.props !== before) applied.value = next;
            throw e;
          }
        };
        const callbacks = () => {
          const due = changed(applied.value!, now).filter(callback);
          const asking = due.filter(k => now[k] && refusable(k, applied.value!, now));
          // Two updates: one that is refused takes none of its keys, and onGeometry can be.
          for (const keys of [due.filter(k => !asking.includes(k)), asking]) {
            if (!keys.length) continue;
            const diff = Object.fromEntries(keys.map(k => [k, now[k]]));
            const next = { ...applied.value, ...diff };
            try {
              update(diff, next);
            } catch (e) {
              if (applied.value === next) heard.push(e);
              else if (keys !== asking) thrown ??= { e };
            }
          }
        };
        const report = (e: unknown) => {
          if (!listens('error')) throw e;
          const key = keyOf(e, now);
          if (equal(reported, key)) return;
          reported = key;
          send('error', e);
        };
        let restore = false;
        try {
          if (created) bound = chart(el, now as P);
          else if (held) callbacks();
          else {
            const diff: Props = {};
            for (const k of changed(applied.value!, now)) diff[k] = now[k];
            if (Object.keys(diff).length) update(diff, now);
            else restore = !!failed;
          }
        } catch (e) {
          thrown = { e };
          if (bound) callbacks();
        }
        let unmeasured: { e: unknown } | undefined;
        if (bound) {
          if (restore || (resized && !created))
            try {
              bound.update({});
            } catch (e) {
              if (restore) thrown = { e };
              else unmeasured = { e };
            }
          inline = size;
        }
        if (!thrown && !held) {
          applied.value = now;
          reported = undefined;
        }
        if (bound && slotted && applied.value === now) overlay.value = bound.overlay;
        for (const e of heard) {
          if (!listens('error')) throw e;
          send('error', e);
        }
        if (thrown) report(thrown.e);
        if (unmeasured) report(unmeasured.e);
      };

      const settle = () => due && sync();
      onMounted(settle);
      // attrs are not props, but reading them through setup's attrs is tracked, so class, style and id changes resize.
      const source = () => [{ ...props }, attrs.class, attrs.style, attrs.id];
      watch(source, () => (due = true), { flush: 'sync' });
      watch(source, settle, { flush: 'post' });
      // A slot that appears or goes changes no prop, so the watcher does not see it.
      onUpdated(() => {
        if (slotted !== !!slots.default) sync();
      });
      onBeforeUnmount(() => {
        gone = true;
        // A Suspense boundary unmounted while pending never set the ref.
        if (!host.value) return;
        drop?.();
        bound?.destroy();
        bound = undefined;
      });

      return () =>
        h(
          'div',
          {
            ref: host,
            class: attrs.class,
            id: attrs.id,
            style: {
              ...(props.width != null && { width: `${props.width as number}px` }),
              ...(props.height != null && { height: `${props.height as number}px` }),
              ...hostStyle(attrs.style),
            },
          },
          // A child of the host rather than a second root, so $el, v-show and scoped styles keep meaning the host.
          slots.default && overlay.value
            ? [h(Teleport, { to: overlay.value }, [h(Overlay, { shown, stale, slot: slots.default })])]
            : undefined,
        );
    },
  });
}
