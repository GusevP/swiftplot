/** Calls `sync` with whether `el` is on screen in a shown tab without reduced motion, each time any of the three changes. */
function watchShown(el: Element, sync: (run: boolean) => void): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = false;
  const check = () => sync(shown && !document.hidden && !reduced.matches);
  new IntersectionObserver(entries => {
    shown = entries.at(-1)?.isIntersecting ?? false;
    check();
  }).observe(el);
  document.addEventListener('visibilitychange', check);
  reduced.addEventListener('change', check);
}

export function whileVisible(el: Element, step: (now: number) => void): void {
  let frame = 0;
  const loop = (now: number) => {
    step(now);
    frame = requestAnimationFrame(loop);
  };
  watchShown(el, run => {
    if (run && !frame) frame = requestAnimationFrame(loop);
    if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
}

/**
 * Calls `tick` once `el` has been on screen, in a shown tab, without reduced motion and with `held()` false, for `ms`;
 * then again `ms` later. Any stop drops the count, so a start counts a fresh `ms`. Call the returned `sync` when `held` may have changed.
 */
export function everyWhileVisible(
  el: Element,
  ms: number,
  tick: () => void,
  held: () => boolean,
): () => void {
  let run = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sync = () => {
    const go = run && !held();
    if (go && !timer)
      timer = setTimeout(() => {
        timer = undefined;
        tick();
        sync();
      }, ms);
    if (!go && timer) {
      clearTimeout(timer);
      timer = undefined;
    }
  };
  watchShown(el, shown => {
    run = shown;
    sync();
  });
  return sync;
}

const margin = 200;
const rootMargin = `${margin}px`;

const isNear = (el: Element) => {
  const r = el.getBoundingClientRect();
  return (
    el.getClientRects().length > 0 &&
    r.bottom >= -margin &&
    r.top <= innerHeight + margin &&
    r.right >= -margin &&
    r.left <= innerWidth + margin
  );
};

export function whenNear(el: Element, start: () => void): void {
  const near = new IntersectionObserver(
    entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      near.disconnect();
      start();
    },
    { rootMargin },
  );
  near.observe(el);
}

/** Mounts what `load` brings while `el` is near the viewport, and destroys it once `el` is not. */
export function whileNear<T>(
  el: Element,
  load: () => Promise<T>,
  mount: (value: T) => { destroy(): void },
): void {
  let near = false;
  let pending = 0;
  let mounted: { destroy(): void } | undefined;
  const observer = new IntersectionObserver(
    entries => {
      near = entries.at(-1)?.isIntersecting ?? false;
      if (!near) {
        pending++;
        const gone = mounted;
        mounted = undefined;
        gone?.destroy();
        return;
      }
      if (mounted) return;
      const mine = ++pending;
      void load().then(value => {
        if (!near || mine !== pending) return;
        if (isNear(el)) {
          mounted = mount(value);
          return;
        }
        // The exit may not be delivered yet; re-observing reports the current state, so a card that is back still loads.
        observer.unobserve(el);
        observer.observe(el);
      });
    },
    { rootMargin },
  );
  observer.observe(el);
}
