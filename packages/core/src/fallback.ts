const FALLBACK = 'data-swiftplot-fallback';
const detached = new WeakMap<Window, ResizeObserver>();
const installs = new WeakMap<Element, ((el: HTMLElement) => void) | undefined>();
const windowOf = (el: Node) => (el.ownerDocument?.defaultView ?? globalThis) as Window & typeof globalThis;

/**
 * Marks a host with no height of its own `data-swiftplot-fallback="fill"` when its parent has a height, else
 * `"fixed"`, for the host's CSS to give it 100% or 300 px. `install` is called once the host is marked `fill`, to
 * put that CSS in place before the second reading. A detached host is marked once it is laid out.
 */
export function fallback(el: HTMLElement, install?: (el: HTMLElement) => void) {
  const win = windowOf(el);
  let observer = detached.get(win);
  if (!el.isConnected) {
    if (!win.ResizeObserver) return;
    if (!observer) {
      observer = new win.ResizeObserver(entries => {
        for (const { target } of entries)
          if (target.isConnected) fallback(target as HTMLElement, installs.get(target));
      });
      detached.set(win, observer);
    }
    installs.set(el, install);
    observer.observe(el);
    return;
  }
  dropFallback(el);
  const contain = el.style.contain;
  el.removeAttribute(FALLBACK);
  el.style.contain = 'size';
  const cs = win.getComputedStyle(el);
  for (const h of ['fill', 'fixed']) {
    if (el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) > 0) break;
    el.setAttribute(FALLBACK, h);
    if (h === 'fill') install?.(el);
  }
  el.style.contain = contain;
}

/** Stops waiting for a detached host to be laid out. */
export function dropFallback(el: HTMLElement) {
  detached.get(windowOf(el))?.unobserve(el);
  installs.delete(el);
}
