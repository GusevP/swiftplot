import { program, rgba } from '../gl.js';
import type { Col, NullableCol, View } from '../types.js';
import { num } from './common.js';

const programs = new WeakMap<WebGL2RenderingContext, ReturnType<typeof rectProgram>>();

// An instance is a rectangle between two x and two y in data units, which `m` takes to device
// pixels; `box` then moves it and grows it by pixels, which is how a stem or a cap is made of a point.
// `cap` and `gap` are a bar's maxWidth and gap, so a zoom changes uniforms and not the rows.
// `ramp` blends `color` into `far` across each rectangle or down it; down one that stands on a
// baseline, it runs from the value end, which is the bottom of one below the baseline.
function rectProgram(gl: WebGL2RenderingContext) {
  const p = program(
    gl,
    'layout(location=0) in float xa;layout(location=1) in float xb;layout(location=2) in float ya;layout(location=3) in float yb;uniform vec4 m;uniform vec4 box;uniform vec4 cap;uniform vec2 gap;uniform vec2 size;uniform vec2 snap;uniform vec2 share;uniform vec2 ramp;out vec2 q;void main(){float x0=xa*m.x+m.y;float x1=xb*m.x+m.y;float y0=m.w-ya*m.z;float y1=m.w-yb*m.z;float t=min(x0,x1);x1=max(x0,x1);x0=t;t=min(y0,y1);y1=max(y0,y1);y0=t;if(x1-x0>cap.x&&cap.x>0.0){x0=(x0+x1-cap.x)*0.5+cap.y;x1=x0+cap.x;}if(y1-y0>cap.z&&cap.z>0.0){y0=(y0+y1-cap.z)*0.5+cap.w;y1=y0+cap.z;}if(snap.x>0.5){x0=floor(x0+0.5);x1=max(floor(x1+0.5),x0+float(xa!=xb));}if(snap.y>0.5){y0=floor(y0+0.5);y1=max(floor(y1+0.5),y0+float(ya!=yb));}x1-=max(0.0,min(gap.x,x1-x0-1.0));y1-=max(0.0,min(gap.y,y1-y0-1.0));t=(x1-x0)*(1.0-share.x)*0.5;x0+=t;x1-=t;t=(y1-y0)*(1.0-share.y)*0.5;y0+=t;y1-=t;x0+=box.x-box.z;x1=max(x1+box.x+box.z,x0);y0+=box.y-box.w;y1=max(y1+box.y+box.w,y0);vec2 p=vec2((gl_VertexID&1)==0?x0:x1,(gl_VertexID&2)==0?y0:y1);q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));if(ramp.y>0.5&&(yb<ya)!=(m.z<0.0))q.y=1.0-q.y;gl_Position=isnan(xa+xb+ya+yb)?vec4(2,2,2,1):vec4(p.x/size.x*2.0-1.0,1.0-p.y/size.y*2.0,0,1);}',
    'precision highp float;uniform vec4 color;uniform vec4 far;uniform vec2 ramp;in vec2 q;out vec4 o;void main(){o=ramp.x<0.0?color:mix(color,far,ramp.x<0.5?q.x:q.y);}',
  );
  const at = (name: string) => gl.getUniformLocation(p, name);
  return {
    p,
    m: at('m'),
    box: at('box'),
    cap: at('cap'),
    gap: at('gap'),
    size: at('size'),
    snap: at('snap'),
    share: at('share'),
    color: at('color'),
    far: at('far'),
    ramp: at('ramp'),
  };
}

/** Two colours as red, green, blue and opacity, blended across each rectangle or down it; `based` starts it at the value end. */
export type Blend = { stops: number[][]; upright: boolean; based: boolean };

type Held = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer };

/** A slot of `of` in each category, the slots `width` wide together about `at`, the category's centre. */
export type Slot = { at: NullableCol; slot: number; of: number; width?: number };

const pixels = (max: number, dpr: number) => Math.max(max * dpr, 1);

/** The share of each slot's width that `max` CSS pixels leave at `k` device pixels a unit, 1 where they leave all. */
const share = (max: number, k: number, dpr: number, { of, width = 0.8 }: Slot) => {
  const f = pixels(max, dpr) / Math.abs(k) / (width / of);
  return f < 1 ? f : 1;
};

/**
 * The device pixels between the middles of neighbouring slots as `capped` lays them, and no more than `step` units, the
 * distance between neighbouring categories, which alone holds for a slot alone.
 */
export const pitch = (max: number | undefined, k: number, dpr: number, slot: Slot, step: number) => {
  const { of, width = 0.8 } = slot;
  const across = of === 1 ? Infinity : (width / of) * (max === undefined ? 1 : share(max, k, dpr, slot));
  return Math.abs(k) * Math.min(step, across);
};

/** How far, in units, `capped` moves the middle of a slot towards its category's. */
export function slid(max: number | undefined, k: number, dpr: number, slot: Slot) {
  if (max === undefined) return 0;
  const { slot: s, of, width = 0.8 } = slot;
  return ((s + 0.5) * (width / of) - width / 2) * (share(max, k, dpr, slot) - 1);
}

/** `capped` as a Part's `cap` across one axis that runs `k` device pixels a unit, signed as the pixels run. */
export const across = (max: number | undefined, k: number, dpr: number, slot?: Slot): [number, number] =>
  max === undefined ? [0, 0] : [pixels(max, dpr), slot ? k * slid(max, k, dpr, slot) : 0];

/** How far in units from its category's middle `capped` cuts the two edges of a slot; undefined where it is no wider. */
export function cutTo(
  max: number | undefined,
  k: number,
  dpr: number,
  slot: Slot,
): [near: number, far: number] | undefined {
  const f = max === undefined ? 1 : share(max, k, dpr, slot);
  if (f === 1) return undefined;
  const { slot: s, of, width = 0.8 } = slot;
  const each = width / of;
  // Each edge from its own offset, so the far edge of one slot is the near edge of the next to the bit.
  return [(s * each - width / 2) * f, ((s + 1) * each - width / 2) * f];
}

/**
 * The ends `a` and `b` of each rectangle across, brought within `max` CSS pixels at `k` device pixels a unit: each
 * about its own centre, or with `slot` about its category's, so slots stay touching and centred together. A
 * rectangle keeps a device pixel. The same columns come back where none is wider.
 */
export function capped(
  a: Col | undefined,
  b: Col,
  max: number | undefined,
  k: number,
  dpr: number,
  slot?: Slot,
): [Col | undefined, Col] {
  if (max === undefined) return [a, b];
  if (slot) {
    const cuts = cutTo(max, k, dpr, slot);
    if (!cuts) return [a, b];
    const [near, far] = cuts;
    const by = (d: number) => Float64Array.from(slot.at, (_, i) => num(slot.at, i) + d);
    return [by(near), by(far)];
  }
  const limit = pixels(max, dpr) / Math.abs(k);
  let lo: Float64Array | undefined;
  let hi: Float64Array | undefined;
  for (let i = 0; i < b.length; i++) {
    const [p, q] = [a ? num(a, i) : 0, num(b, i)];
    const w = Math.abs(q - p);
    if (!(w > limit)) continue;
    lo ??= a ? Float64Array.from(a, (_, j) => num(a, j)) : new Float64Array(b.length);
    hi ??= Float64Array.from(b, (_, j) => num(b, j));
    const [c, h] = [(p + q) / 2, ((q - p) / 2) * (limit / w)];
    [lo[i], hi[i]] = [c - h, c + h];
  }
  return lo ? [lo, hi!] : [a, b];
}

/**
 * The x of the first and last device pixel column each row fills, from its left at `edges[i * stride]` and its right,
 * past the last column, `r` after it; NaN where it fills none.
 */
export function columns(
  edges: Float64Array,
  stride: number,
  r: number,
  { ox, kx }: Pick<View, 'ox' | 'kx'>,
): Col[] {
  const n = edges.length / stride;
  const [lo, hi] = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const [p, q] = [edges[i * stride]!, edges[i * stride + r]!];
    const fills = q > p;
    lo[i] = fills ? (p + 0.5 - ox) / kx : NaN;
    hi[i] = fills ? (q - 0.5 - ox) / kx : NaN;
  }
  return [lo, hi];
}

/** Which columns give a rectangle its two x and two y, and how it is moved and grown in device pixels. */
export type Part = {
  xa: number;
  xb: number;
  ya: number;
  yb: number;
  shift?: [number, number];
  pad?: [number, number];
  /** At most so many device pixels across, about the middle moved so many, in x and then in y; 0 leaves it. */
  cap?: [number, number, number, number];
  /** Device pixels off the far edge in x and in y once snapped, as long as a pixel is left. */
  gap?: [number, number];
  /** Edges rounded to device pixels, and a pixel kept of any side that has a length; in x and in y alone as 1 and 0. */
  snap?: boolean | [number, number];
  /** The share of its width and of its height kept once snapped, about its middle. */
  share?: [number, number];
  alpha?: number;
};

/**
 * The columns of a mark as rows on the GPU, one row per item, uploaded once: a view changes only
 * what the rows are multiplied by. `x` and `y` are numbered together, x first; a column left
 * out stands for zero. A row with a number missing draws nothing.
 */
export function gpuRows(
  holds: WeakMap<WebGL2RenderingContext, Held>,
  x: (Col | undefined)[],
  y: (Col | undefined)[],
) {
  const columns = [...x, ...y];
  const kept = columns.flatMap((c, at) => (c ? [at] : []));
  const n = columns[kept[0] ?? 0]?.length ?? 0;
  // Offsets are subtracted in float64: a float32 cannot hold e.g. millisecond timestamps.
  const first = (list: (Col | undefined)[]) => {
    const v = list.find(c => c)?.[0];
    return Number.isFinite(v) ? v! : 0;
  };
  const [x0, y0] = [first(x), first(y)];
  const zero = (at: number) => (at < x.length ? x0 : y0);
  return {
    source: columns,
    release(gl: WebGL2RenderingContext) {
      const held = holds.get(gl);
      if (!held) return;
      gl.deleteVertexArray(held.vao);
      gl.deleteBuffer(held.buffer);
      holds.delete(gl);
    },
    /**
     * A painter for one view. draw(part, strength, from, count, ink) fills `count` rows from `from`, in `ink`, an rgba(), if given;
     * once(draws) runs draws so that a pixel takes only the first rectangle to reach it, as one
     * filled path would, and nothing shows further than `overhang` CSS pixels past the plot area.
     */
    on(
      { ctx, dpr, ox, kx, oy, ky, left, top, width, height }: View,
      gl: WebGL2RenderingContext,
      color: string,
      overhang = 0,
      blend?: Blend,
    ) {
      const u = programs.get(gl) ?? rectProgram(gl);
      programs.set(gl, u);
      let held = holds.get(gl);
      if (!held) {
        holds.set(gl, (held = { vao: gl.createVertexArray(), buffer: gl.createBuffer() }));
        const w = kept.length;
        const data = new Float32Array(n * w);
        // Filled a column at a time: a closure and an iterator per row took 9 ms for 100,000 bars.
        kept.forEach((at, k) => {
          const c = columns[at]!;
          const z = zero(at);
          for (let i = 0, j = k; i < n; i++, j += w) data[j] = num(c, i) - z;
        });
        for (let j = 0; j < data.length; j += w) {
          let sum = 0;
          for (let k = 0; k < w; k++) sum += Math.abs(data[j + k]!);
          if (!(sum < Infinity)) data.fill(NaN, j, j + w);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, held.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      }
      const { vao, buffer } = held;
      const own = rgba(ctx, color);
      const draw = (part: Part, strength: number, from = 0, count = n, ink?: number[]) => {
        if (count <= 0) return;
        const [red, green, blue, opacity = 1] = ink ?? own;
        gl.useProgram(u.p);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        [part.xa, part.xb, part.ya, part.yb].forEach((at, slot) => {
          const place = kept.indexOf(at);
          gl.vertexAttribDivisor(slot, 1);
          if (place < 0) {
            gl.disableVertexAttribArray(slot);
            gl.vertexAttrib1f(slot, -zero(at));
            return;
          }
          gl.enableVertexAttribArray(slot);
          gl.vertexAttribPointer(slot, 1, gl.FLOAT, false, kept.length * 4, (from * kept.length + place) * 4);
        });
        gl.uniform4f(u.m, kx, ox + x0 * kx, ky, oy - y0 * ky);
        gl.uniform4f(u.box, ...(part.shift ?? [0, 0]), ...(part.pad ?? [0, 0]));
        gl.uniform4f(u.cap, ...(part.cap ?? [0, 0, 0, 0]));
        gl.uniform2f(u.gap, ...(part.gap ?? [0, 0]));
        gl.uniform2f(u.size, gl.canvas.width, gl.canvas.height);
        gl.uniform2f(u.snap, ...((part.snap === true ? [1, 1] : part.snap || [0, 0]) as [number, number]));
        gl.uniform2f(u.share, ...(part.share ?? [1, 1]));
        const a = strength * (blend ? 1 : opacity) * (part.alpha ?? 1);
        const lit = ([r, g, b, alpha = 1]: number[]) =>
          [r! * alpha * a, g! * alpha * a, b! * alpha * a, alpha * a] as const;
        gl.uniform4f(u.color, ...lit(blend ? blend.stops[0]! : [red!, green!, blue!]));
        gl.uniform4f(u.far, ...lit(blend ? blend.stops[1]! : [0, 0, 0, 0]));
        gl.uniform2f(u.ramp, blend ? +blend.upright : -1, +!!blend?.based);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.bindVertexArray(null);
      };
      const once = (draws: () => void) => {
        const over = overhang * dpr;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(left - over, gl.canvas.height - top - height - over, width + 2 * over, height + 2 * over);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        draws();
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.SCISSOR_TEST);
      };
      return { draw, once };
    },
  };
}

/** The runs of rows and their strengths when one row is focused: that row first, so that it is the one a pixel keeps. */
export function focused(
  n: number,
  row: number | undefined,
  rest: number,
): [strength: number, from: number, count: number][] {
  if (row === undefined || row >= n) return [[1, 0, n]];
  return [
    [1, row, 1],
    [rest, 0, row],
    [rest, row + 1, n - row - 1],
  ];
}
