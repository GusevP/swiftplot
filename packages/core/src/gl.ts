import { placed } from './color.js';
import type { GlLayer, Mark, Webgl } from './types.js';

// ponytail: measured crossover is somewhere between 10k and 100k points; tune per device if it matters.
const GL_FROM = 10_000;

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, '#version 300 es\n' + src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return p;
}

export function glLayer(canvas: HTMLCanvasElement): GlLayer | null {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const fade = program(
    gl,
    'void main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.0-1.0,float(gl_VertexID&2)*2.0-1.0,0,1);}',
    'precision mediump float;uniform float k;out vec4 o;void main(){o=vec4(0,0,0,k);}',
  );
  const fadeK = gl.getUniformLocation(fade, 'k');
  return {
    gl,
    clear() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    fade(k) {
      gl.useProgram(fade);
      gl.uniform1f(fadeK, k);
      gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/**
 * By the canvas of a chart that has made its layer: whether a mark is on it, as none is once the context is lost, and
 * the marks that hold the buffers of each ownerOf(), from when those are made until they are released.
 */
export const layers = new WeakMap<
  HTMLCanvasElement,
  [on: (k: Mark) => boolean, held: ReadonlyMap<object, object>]
>();

/** A mark and those that wrap it, such as its noHit(), have one `source`, and so the same buffers. */
export const ownerOf = (k: Mark) => k.gl?.source ?? k;

/**
 * Puts a chart's marks on one WebGL layer. The layer lies over the canvas: what is on it is painted after the canvas
 * and hit before it, each list in the order of the marks. A mark with `gl` gives this as `gl.webgl`.
 */
export const webgl: Webgl = function (layer, canvas, fit, lost) {
  const make = this.layer;
  let c: HTMLCanvasElement | undefined;
  let gl: GlLayer | null | undefined;
  let clipped = '';
  // The marks that hold each owner's buffers on the layer, never none: they keep them while hidden or moved to the canvas, until released.
  const held = new Map<object, Set<Mark>>();
  // The browser takes a context away when too many are open, so a lost layer gives its marks back to the canvas.
  const drop = () => {
    if (!gl?.gl.isContextLost()) return false;
    held.forEach(([k]) => k!.release?.(gl!));
    held.clear();
    gl.destroy();
    gl = null;
    return true;
  };
  const onLost = () => drop() && lost();
  return {
    choose(visible, shown, wholes) {
      // A backdrop stays on the canvas: the layer is dimmed as one when a group is focused.
      const on = visible.map(k => !!k.gl && !k.backdrop && k.gl.layer === make);
      // The layer lies over the canvas, so a mark that belongs under those after it stays on the
      // canvas unless they are all on the layer too. A backdrop is painted under both.
      for (let at = visible.length - 1, clear = true; at >= 0; at--) {
        if (visible[at]!.backdrop) continue;
        if (visible[at]!.gl?.under && !clear) on[at] = false;
        clear &&= on[at]!;
      }
      const layered = new Map<Mark, boolean>();
      visible.forEach((k, i) => layered.has(k) || layered.set(k, on[i]!));
      // ponytail: WebGL positions are 32-bit, a pixel off past ~4096x, so deeper zoom draws on the
      // canvas; 64-bit positions in the shader (a high and a low float) would lift this ceiling.
      const deep = (['x', 'y', 'y2'] as const).some(
        a => shown[a] && (wholes[a]!.hi - wholes[a]!.lo) / (shown[a]!.hi - shown[a]!.lo) > 4096,
      );
      // Each mark fills its own share of the threshold, so a mark may ask for the layer sooner or later.
      let use =
        !deep &&
        visible.reduce((sum, k) => sum + (layered.get(k) ? k.points / (k.gl!.from ?? GL_FROM) : 0), 0) >= 1;
      if (use && gl === undefined) {
        c = layer('canvas', 'left:0;top:0');
        c.ariaHidden = 'true';
        canvas.after(c);
        fit(c);
        gl = make(c);
        c.addEventListener('webglcontextlost', onLost);
      }
      if (gl === undefined) return;
      drop();
      use &&= !!gl;
      if (c) c.style.display = use ? '' : 'none';
      const holds = (k: Mark) => !!gl && use && layered.get(k)!;
      layers.set(canvas, [holds, held]);
      return holds;
    },
    prepare(k, view) {
      const own = held.get(ownerOf(k)) ?? new Set();
      held.set(ownerOf(k), own.add(k));
      return k.gl!.prepare(view, gl!);
    },
    release(k) {
      const own = held.get(ownerOf(k)) ?? new Set();
      own.delete(k);
      if (own.size) return;
      held.delete(ownerOf(k));
      k.release?.(gl ?? null);
    },
    drop,
    paint(list, others, dim, only, lit, picked, pick) {
      gl!.clear();
      // What is to be dimmed is drawn first and faded as one, then what is focused goes on top.
      for (const [k, p] of list) if (k !== only?.mark && !lit(k)) p.paint(1, undefined, others);
      if (others !== 1) gl!.fade(dim);
      for (const [k, p] of list) {
        if (k === only?.mark) p.paint(1, only.row, dim);
        else if (lit(k)) p.paint(1);
      }
      for (const [k, p] of list) {
        const rows = picked?.get(k);
        if (rows) pick(k, p, rows);
      }
    },
    uncover(_, __, opacity, css) {
      if (!c) return;
      if (css !== clipped) c.style.clipPath = css;
      c.style.opacity = opacity === 1 ? '' : String(opacity);
      clipped = css;
    },
    fit: () => c && fit(c),
    destroy() {
      c?.removeEventListener('webglcontextlost', onLost);
      gl?.destroy();
    },
  };
};

/** A colour for addColorStop, which takes no CSS variable or `light-dark()`. */
export function stop(ctx: CanvasRenderingContext2D, color: string) {
  if (!placed(color)) return color;
  ctx.fillStyle = color;
  return ctx.fillStyle as string;
}

/** A CSS colour as red, green, blue and opacity from 0 to 1, as a canvas paints it; throws where none can (jsdom, happy-dom, a mock). */
export function rgba(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  const css = ctx.fillStyle as string;
  // An opaque sRGB colour comes back as #rrggbb; anything else is read from a painted pixel, which costs more.
  if (css.startsWith('#')) return [1, 3, 5].map(i => parseInt(css.slice(i, i + 2), 16) / 255).concat(1);
  const c = new OffscreenCanvas(1, 1).getContext('2d')!;
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  return [...c.getImageData(0, 0, 1, 1).data].map(v => v / 255);
}
