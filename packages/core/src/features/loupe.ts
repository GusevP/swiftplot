import { context } from '../blank.js';
import { extend } from '../color.js';
import { place } from '../place.js';
import type { Feature, View } from '../types.js';
import { kinded } from './kinds.js';
import { follows, type Along } from './pointing.js';
import { nextFrame, unprinted } from './unprinted.js';

export type LoupeOptions = {
  /** How many times the loupe magnifies the chart along x: it shows `size[0] / zoom` CSS pixels of the plot. A number of 1 or more. @default 8 */
  zoom?: number;
  /** The loupe's width and height in CSS pixels, two positive numbers. @default [200, 140] */
  size?: readonly [number, number];
  /** `'x'`: the loupe follows the x the pointer reads. `'nearest'`: the point nearest the pointer. Give the mode of the tooltip beside it. @default 'x' */
  mode?: 'x' | 'nearest';
};

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * A box beside the pointer that draws the chart's own marks again, `zoom` times wider, round the x the pointer reads.
 * It needs a chart with frame 'axes'; wrong options throw when it is called.
 */
export function loupe({ zoom = 8, size = [200, 140], mode = 'x' }: LoupeOptions = {}): Feature {
  if (!finite(zoom) || zoom < 1) throw new TypeError('loupe: zoom takes a number of 1 or more');
  if (!Array.isArray(size) || size.length - 2 || ![size[0], size[1]].every(v => finite(v) && v > 0))
    throw new TypeError('loupe: size takes two positive numbers');
  if (mode !== 'x' && mode !== 'nearest') throw new TypeError("loupe: mode takes 'x' or 'nearest'");
  const [w, h] = size;
  return kinded('loupe', chart => {
    if (chart.frame() !== 'axes') throw new Error("loupe: needs frame 'axes'");
    let box: HTMLDivElement | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let at: Along | undefined;
    let cancel: (() => void) | undefined;
    const stop = () => {
      cancel?.();
      cancel = undefined;
    };
    const paint = () => {
      cancel = undefined;
      const ctx = at && canvas && context(canvas);
      if (!ctx || !chart.laid()) return;
      const dpr = chart.win.devicePixelRatio || 1;
      const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (canvas!.width !== W || canvas!.height !== H) [canvas!.width, canvas!.height] = [W, H];
      ctx.clearRect(0, 0, W, H);
      const { x, y, y2 } = chart.view();
      const [l, r] = [chart.xPx(x[0]), chart.xPx(x[1])].sort((a, b) => a - b) as [number, number];
      // The window keeps to the plot: near its edge it stops there, off centre from the x read.
      const half = Math.min(w / zoom, r - l) / 2;
      const c = Math.min(Math.max(chart.xPx(at!.x), l + half), r - half);
      const [a, b] = [chart.xValue(c - half), chart.xValue(c + half)];
      if (!(a !== b && finite(a) && finite(b))) return;
      const kx = W / (b - a);
      const base: Omit<View, 'ky' | 'oy'> = {
        kx,
        ox: -a * kx,
        left: 0,
        top: 0,
        width: W,
        height: H,
        dpr,
        ctx,
        theme: chart.theme(),
        locale: chart.locale(),
        font: chart.font(),
        size: [W, H],
        aside: true,
      };
      const across = ([lo, hi]: readonly [number, number]): View => {
        const ky = H / (hi - lo);
        return { ...base, ky, oy: H + lo * ky };
      };
      const views = { y: across(y), y2: y2 ? across(y2) : undefined };
      for (const k of chart.marks()) {
        ctx.save();
        try {
          k.prepare(views[chart.yAxis(k)] ?? views.y).paint(1);
        } finally {
          ctx.restore();
        }
      }
    };
    const hide = () => {
      at = undefined;
      stop();
      if (box) box.style.display = 'none';
    };
    const following = follows(chart, {
      mode: 'x',
      from: {},
      show(p) {
        if (chart.frame() !== 'axes' || !chart.laid()) return hide();
        at = p;
        if (!box) {
          box = chart.layer('div', 'left:0;top:0;border:1px solid;z-index:99');
          unprinted.add(box);
          canvas = box.appendChild(chart.doc.createElement('canvas'));
          const ctx = context(canvas);
          if (ctx) extend(ctx, css => (typeof css === 'string' ? chart.color(css) : css));
          canvas.style.cssText = `display:block;width:${w}px;height:${h}px`;
        }
        const { surface, border } = chart.theme();
        const { left, top } = place(p.px, p.py ?? chart.margin().top, w + 2, h + 2, chart.size());
        Object.assign(box.style, {
          display: '',
          background: surface,
          borderColor: border,
          transform: `translate(${left}px, ${top}px)`,
        });
        stop();
        cancel = nextFrame(chart.win, paint);
      },
      hide,
    });
    return {
      ...following,
      update() {
        if (chart.frame() !== 'axes') hide();
        following.update();
      },
      destroy() {
        following.destroy();
        stop();
        box?.remove();
      },
    };
  });
}
