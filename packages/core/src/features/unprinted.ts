/** Layers toBlob() leaves out of the picture: what follows the pointer or the keys, and controls. */
export const unprinted = new WeakSet<Element>();

/** The CSS of what is there for screen readers alone. */
export const HEARD =
  'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';

/**
 * Per chart, what puts back the frame an animation shows after toBlob() repaints the chart whole, and gives what
 * paints the live frame again once the picture is taken, where the picture differs from it. With `fresh`, only a
 * frame that is painted anew, and not one blended from pictures kept earlier.
 */
export const replays = new WeakMap<object, (fresh?: boolean) => (() => void) | undefined>();

/** By chart root, what lays the chart out without the room of what `unprinted` leaves out, or with it again: none while it has no such room. */
export const roomless = new WeakMap<Element, () => ((without: boolean) => void) | undefined>();
/** The chart roots being laid out for toBlob(), as true, or back, as false: a paint meanwhile neither ends nor starts an animation. */
export const pictured = new WeakMap<Element, boolean>();
/**
 * By chart root, what keeps the notes of a picture with a layout of its own apart from those of the screen, which are not
 * written from `true` to `false`. Told neither, once the picture's marks are painted, it puts the notes in its layout.
 */
export const picturing = new WeakMap<Element, (held?: boolean) => void>();

/** Per chart, the end of the animation it runs: nothing while none runs. */
export const settles = new WeakMap<object, () => Promise<void> | undefined>();

/** Per chart, the move or the cross-fade to new data that it runs, an object of its own for each. */
export const moves = new WeakMap<object, { readonly duration: number }>();

// The dim of a focus eases over this many ms; when focus is lost it waits first, so crossing a gap does not flicker.
export const EASE = 150;
export const WAIT = 50;
/** The curve of all that animate() runs, 1 - (1 - t)³, as CSS takes it. */
export const CURVE = 'cubic-bezier(0.33, 1, 0.68, 1)';
/** The share of its opacity an unfocused series is drawn at: the easy charts' dim, and always the loupe's. */
export const DIM = 0.3;

/** Per chart that animate() eases, its reduced-motion query; what fades as the dim does reads it. */
export const eases = new WeakMap<object, MediaQueryList>();

/**
 * A box that follows the pointer, shown as `display` and hidden as the dim eases on a chart that animate() eases
 * with motion not reduced, else at once. `settle` stops a fade where it is.
 */
export function fader(chart: { readonly win: Window }, el: HTMLElement, display: string) {
  const { win } = chart;
  const { style } = el;
  const FADE = `opacity ${EASE}ms ${CURVE}`;
  let frame = 0;
  let timer = 0;
  const settle = () => {
    if (frame) win.cancelAnimationFrame(frame);
    win.clearTimeout(timer);
    frame = 0;
    timer = 0;
  };
  const fades = () => {
    const motion = eases.get(chart);
    return !!motion && !motion.matches;
  };
  const at = (opacity: string, transition = '', visibility = '') =>
    Object.assign(style, { opacity, transition, visibility });
  const gone = () => {
    settle();
    at('');
    style.display = 'none';
  };
  return {
    settle,
    // Hiding is marked by visibility at once; its delay keeps the box seen through the wait and the ease.
    conceal() {
      if (!fades() || style.display === 'none' || frame) return gone();
      if (style.visibility === 'hidden') return;
      at('0', `${FADE} ${WAIT}ms, visibility 0s ${WAIT + EASE}ms`, 'hidden');
      timer = win.setTimeout(gone, WAIT + EASE);
    },
    appear() {
      if (!fades()) {
        settle();
        at('');
      } else if (style.display === 'none') {
        at('0');
        // Input is handled in the frame's own turn before its callbacks, so one frame would set 1 before 0 is drawn.
        // Not nextFrame(): whenSettled() of any chart in the window flushes its queue, which would skip the fade.
        frame = win.requestAnimationFrame(() => {
          frame = win.requestAnimationFrame(() => {
            frame = 0;
            at('1', FADE);
          });
        });
      } else if (style.visibility === 'hidden') {
        settle();
        at('1', FADE);
      }
      style.display = display;
    },
  };
}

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
