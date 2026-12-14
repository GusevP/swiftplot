/** Layers toBlob() leaves out of the picture: what follows the pointer or the keys, and controls. */
export const unprinted = new WeakSet<Element>();

/**
 * Per chart, what puts back the frame an animation shows after toBlob() repaints the chart whole, and gives what
 * paints the live frame again once the picture is taken, where the picture differs from it. With `fresh`, only a
 * frame that is painted anew, and not one blended from pictures kept earlier.
 */
export const replays = new WeakMap<object, (fresh?: boolean) => (() => void) | undefined>();

/** Per chart, the end of the animation it runs: nothing while none runs. */
export const settles = new WeakMap<object, () => Promise<void> | undefined>();

// The dim of a focus eases over this many ms; when focus is lost it waits first, so crossing a gap does not flicker.
export const EASE = 150;
export const WAIT = 50;
/** The share of its opacity an unfocused series is drawn at: the easy charts' dim, and always the loupe's. */
export const DIM = 0.3;

/** Per chart that animate() eases, its reduced-motion query; what fades as the dim does reads it. */
export const eases = new WeakMap<object, MediaQueryList>();

/** Per chart, what paints it again as a change of focus does, for one the chart does not see. */
export const repaints = new WeakMap<object, () => void>();

const queued = new WeakMap<object, Set<() => void>>();

/** Runs paint at the window's next animation frame, or at once without one; whenSettled() runs it sooner. Gives its cancel. */
export function nextFrame(win: Window, paint: () => void): (() => void) | undefined {
  if (!win.requestAnimationFrame) {
    paint();
    return undefined;
  }
  const set = queued.get(win) ?? new Set();
  queued.set(win, set);
  const cancel = () => {
    set.delete(run);
    win.cancelAnimationFrame(id);
  };
  const run = () => {
    cancel();
    paint();
  };
  const id = win.requestAnimationFrame(run);
  set.add(run);
  return cancel;
}

/** Runs now what nextFrame() queued in this window; one that throws is reported as its frame would have, not to the caller. */
export const flushFrames = (win: Window) => {
  for (const run of queued.get(win) ?? [])
    try {
      run();
    } catch (e) {
      win.setTimeout(() => {
        throw e;
      });
    }
};
