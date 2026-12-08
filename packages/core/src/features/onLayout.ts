import { same } from '../shared.js';
import type { Axis, Feature, Internals, Laid, Layout, Span } from '../types.js';

export type LayoutReport = (layout: Layout) => void;
type YKey = 'y' | 'y2';

// Nothing in it reads the chart later: what is captured are numbers and each axis's own conversions.
const snapshot = (chart: Internals, { density, circle, axes }: Laid): Layout => {
  const size = { ...chart.size(), margin: Object.freeze({ ...chart.margin() }), frame: chart.frame() };
  if (circle) return Object.freeze({ ...size, ...circle });
  if (!axes.length) return Object.freeze(size);
  const [x, y, y2] = axes.map(([, a, { lo, hi, ticks }, at, by]) => {
    const [to, from] = [a.to?.bind(a), a.from?.bind(a)];
    const value = (v: number) => (from ? from(v, a) : v);
    return {
      px: (v: number) => (at + (to ? to(v, a) : v) * by) / density,
      value: (px: number) => value((px * density - at) / by),
      axis: Object.freeze({
        domain: Object.freeze<Span>([value(lo), value(hi)]),
        ticks: Object.freeze(ticks.map(t => Object.freeze({ value: value(t.value), label: t.label }))),
      }),
    };
  });
  const on = (axis?: YKey) => (axis === 'y2' && y2 ? y2 : y!);
  return Object.freeze({
    ...size,
    x: x!.axis,
    y: y!.axis,
    ...(y2 && { y2: y2.axis }),
    xPx: x!.px,
    yPx: (v: number, axis?: YKey) => on(axis).px(v),
    xValue: x!.value,
    yValue: (px: number, axis?: YKey) => on(axis).value(px),
  });
};

// A conversion may read any field of its axis, such as the base of a log(). Not its scale or format, which an app
// may give anew in each update: one made from the report would then report without end.
const rule = (a: Axis) => (a.to || a.from ? { ...a, domain: String(a.domain), scale: 0, format: 0 } : {});

/** Reports each new layout to what `to` gives, while it gives one; again() reports the layout now, changed or not. */
export const layouts = (to: () => LayoutReport | undefined) => (chart: Internals) => {
  let reported: readonly object[] | undefined;
  const report = () => {
    const cb = to();
    const laid = cb && chart.laid();
    if (!laid) {
      reported = undefined;
      return;
    }
    const next = snapshot(chart, laid);
    const key = [[laid.key, JSON.stringify(next)], ...laid.axes.map(([, a]) => rule(a))];
    if (reported?.length === key.length && key.every((r, i) => same(r, reported![i]!))) return;
    reported = key;
    cb(next);
  };
  chart.onReport(report);
  return {
    destroy() {},
    again() {
      reported = undefined;
      report();
    },
  };
};

/**
 * Calls `cb` with the chart's geometry after the first paint, inside plot(), and whenever the size, the margin, what
 * an axis shows, its ticks or its title change, before onHover. Nothing is called while the chart has no room.
 */
export const onLayout = (cb: LayoutReport): Feature => layouts(() => cb);
