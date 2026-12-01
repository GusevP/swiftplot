/** Layers toBlob() leaves out of the picture: what follows the pointer or the keys, and controls. */
export const unprinted = new WeakSet<Element>();

/** Per chart, what puts back the frame an animation shows after toBlob() repaints the chart whole. */
export const replays = new WeakMap<object, () => void>();
