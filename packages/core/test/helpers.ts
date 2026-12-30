import { expect, onTestFinished } from 'vitest';

import { captures } from '../src/chart.js';
import { barChart, lineChart } from '../src/charts/index.js';
import { xy as shared } from '../src/charts/xy.js';
import { build as barBuild } from '../src/charts/xyBars.js';
import { dotParts } from '../src/charts/xyDots.js';
import { areaParts, lineParts } from '../src/charts/xyLines.js';
import type { Internals, Span } from '../src/types.js';

const parts = { line: lineParts, area: areaParts, scatter: dotParts };

/** The builder of a chart of one x and its y, with the parts its kind brings. */
export const xy = (name: string, kind: 'line' | 'area' | 'bar' | 'scatter' = 'line') =>
  kind === 'bar' ? barBuild : shared(name, kind, parts[kind]);

export function host() {
  const el = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => el.remove());
  return el;
}

/** A host in 12px system-ui, the font textWidth() measures in. */
export function uiHost() {
  const el = host();
  el.style.fontFamily = 'system-ui,sans-serif';
  return el;
}

/** A same-origin iframe with a host in it; the library stays loaded in this window. */
export async function other() {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'display:block;width:200px;height:150px;border:0';
  iframe.srcdoc = '<!doctype html><body style="margin:0">';
  const loaded = new Promise(r => (iframe.onload = r));
  document.body.append(iframe);
  onTestFinished(() => iframe.remove());
  await loaded;
  const view = iframe.contentWindow as Window & typeof globalThis;
  const doc = iframe.contentDocument!;
  const el = doc.body.appendChild(doc.createElement('div'));
  el.style.cssText = 'width:100%;height:100px';
  return { iframe, view, doc, el };
}

/** RGBA of the CSS pixel (x, y) of the nth canvas. A WebGL canvas must be read in the task that drew it. */
export function pixel(el: HTMLElement, x: number, y: number, nth = 0) {
  const source = el.querySelectorAll('canvas')[nth]!;
  const copy = document.createElement('canvas').getContext('2d')!;
  copy.drawImage(source, x * devicePixelRatio, y * devicePixelRatio, 1, 1, 0, 0, 1, 1);
  return [...copy.getImageData(0, 0, 1, 1).data];
}

const rgba = (source: HTMLCanvasElement) => {
  const { width, height } = source;
  const copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  copy.drawImage(source, 0, 0);
  return copy.getImageData(0, 0, width, height).data;
};

/** One readback of the nth canvas: RGBA of a CSS pixel (x, y), for scans too long for pixel() per point. */
export function snapshot(el: HTMLElement, nth = 0) {
  const source = el.querySelectorAll('canvas')[nth]!;
  const data = rgba(source);
  return (x: number, y: number) => {
    const i = (Math.round(y * devicePixelRatio) * source.width + Math.round(x * devicePixelRatio)) * 4;
    return [...data.subarray(i, i + 4)];
  };
}

/** The canvas a chart draws its rules on: the 2D canvas after its first, made at its first rule. */
export function ruleCanvas(el: HTMLElement) {
  return [...el.firstElementChild!.querySelectorAll<HTMLCanvasElement>(':scope > canvas')]
    .slice(1)
    .find(c => c.getContext('2d'));
}

/** A rule read back from its canvas, in CSS px: its box, its colour, and the painted stretches along its middle. */
export type RuleLine = {
  left: number;
  top: number;
  width: number;
  height: number;
  color: string;
  runs: [number, number][];
};

/**
 * The rules a chart shows, read from the pixels of their canvas: a band of rows painted along 8 px or more is a level
 * rule, a band of columns an upright one, level ones first, each from the top or the left.
 */
export function rulesOf(el: HTMLElement): RuleLine[] {
  const c = ruleCanvas(el);
  if (!c?.isConnected || !c.width || !c.height) return [];
  const { width: w, height: h } = c;
  const k = w / parseFloat(c.style.width);
  const data = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const found: RuleLine[] = [];
  const bands = (level: boolean) => {
    const [n, m] = level ? [h, w] : [w, h];
    const at = (i: number, j: number) => data[(level ? i * w + j : j * w + i) * 4 + 3]! > 0;
    let from = -1;
    for (let i = 0; i <= n; i++) {
      let count = 0;
      for (let j = 0; i < n && j < m; j++) if (at(i, j)) count++;
      if (count >= 8 * k) {
        if (from < 0) from = i;
        continue;
      }
      if (from < 0) continue;
      const mid = (from + i - 1) >> 1;
      const runs: [number, number][] = [];
      for (let j = 0, s = -1; j <= m; j++) {
        const lit = j < m && at(mid, j);
        if (lit && s < 0) s = j;
        else if (!lit && s >= 0) [runs[runs.length], s] = [[s, j], -1];
      }
      let [lo, hi] = [m, 0];
      for (let r = from; r < i; r++)
        for (let j = 0; j < m; j++) if (at(r, j)) [lo, hi] = [Math.min(lo, j), Math.max(hi, j + 1)];
      const along = (runs[0]![0] + runs[0]![1]) >> 1;
      const p = (level ? mid * w + along : along * w + mid) * 4;
      const [a, b] = [
        [from / k, (i - from) / k],
        [lo / k, (hi - lo) / k],
      ] as const;
      const [[left, width], [top, height]] = level ? [b, a] : [a, b];
      found.push({
        left,
        top,
        width,
        height,
        color: `rgb(${data[p]}, ${data[p + 1]}, ${data[p + 2]})`,
        runs: runs.map(([s, e]) => [s / k, e / k]),
      });
      from = -1;
    }
  };
  bands(true);
  bands(false);
  return found;
}

export const reddish = (p: number[]) => p[0]! > 128 && p[2]! < 128 && p[3]! > 128;
export const bluish = (p: number[]) => p[2]! > 128 && p[0]! < 128 && p[3]! > 128;

/** The run of CSS pixels `is` picks along a row of the nth canvas (or of a snapshot()), or down a column: its first and the one past its last. */
export function runOf(
  el: HTMLElement | ReturnType<typeof snapshot>,
  at: number,
  nth = 0,
  is = reddish,
  down = false,
  length = 100,
) {
  const read = typeof el === 'function' ? el : (x: number, y: number) => pixel(el, x, y, nth);
  const on = Array.from({ length }, (_, v) => is(read(down ? at : v, down ? v : at)));
  return [on.indexOf(true), on.lastIndexOf(true) + 1];
}

export function hover(el: HTMLElement, x: number, y: number) {
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  root.dispatchEvent(
    new PointerEvent('pointermove', { pointerType: 'mouse', clientX: box.left + x, clientY: box.top + y }),
  );
  return root;
}

/** What a finger lifted from target sends: the leave reaches every element it was over. */
export function touch(target: Element, clientX = 0, clientY = 0, pointerType = 'touch') {
  const init = { bubbles: true, composed: true, pointerType, clientX, clientY };
  target.dispatchEvent(new PointerEvent('pointerdown', init));
  target.dispatchEvent(new PointerEvent('pointerup', init));
  for (let e: Element | null = target; e; e = e.parentElement) {
    e.dispatchEvent(new PointerEvent('pointerleave', { ...init, bubbles: false }));
  }
}

/** Event fields for the CSS pixel (x, y) of the chart in el. */
export function at(el: HTMLElement, x: number, y: number) {
  const box = el.firstElementChild!.getBoundingClientRect();
  return { bubbles: true, composed: true, cancelable: true, clientX: box.left + x, clientY: box.top + y };
}

export function wheel(el: HTMLElement, x: number, y: number, deltaY: number, init: WheelEventInit = {}) {
  const e = new WheelEvent('wheel', { ...at(el, x, y), deltaY, ...init });
  el.firstElementChild!.dispatchEvent(e);
  return e;
}

export function press(el: HTMLElement, type: string, x: number, y: number, init: PointerEventInit = {}) {
  el.firstElementChild!.dispatchEvent(
    new PointerEvent(type, { ...at(el, x, y), pointerType: 'mouse', pointerId: 1, ...init }),
  );
}

/** A release, and the click a browser sends after it to what is under the pointer. */
export function release(el: HTMLElement, x: number, y: number, init: PointerEventInit = {}) {
  press(el, 'pointerup', x, y, init);
  clickUnder(el, x, y, init);
}

export function clickUnder(el: HTMLElement, x: number, y: number, init: MouseEventInit = {}) {
  const e = at(el, x, y);
  const under = document.elementFromPoint(e.clientX, e.clientY) ?? el.firstElementChild!;
  under.dispatchEvent(new MouseEvent('click', { ...e, ...init }));
}

export function drag(el: HTMLElement, [x0, y0]: number[], [x1, y1]: number[], init: PointerEventInit = {}) {
  press(el, 'pointerdown', x0!, y0!, init);
  press(el, 'pointermove', (x0! + x1!) / 2, (y0! + y1!) / 2, init);
  press(el, 'pointermove', x1!, y1!, init);
  release(el, x1!, y1!, init);
}

export function click(el: HTMLElement, x: number, y: number) {
  press(el, 'pointerdown', x, y);
  release(el, x, y);
}

export function doubleClick(el: HTMLElement, x: number, y: number) {
  click(el, x, y);
  click(el, x, y);
  el.firstElementChild!.dispatchEvent(new MouseEvent('dblclick', { ...at(el, x, y), detail: 2 }));
}

/** Two fingers landing at a0 and b0, moving to a1 and b1, and lifting. */
export function pinch(el: HTMLElement, a0: number[], b0: number[], a1: number[], b1: number[]) {
  const finger = (pointerId: number) => ({ pointerType: 'touch', pointerId });
  press(el, 'pointerdown', a0[0]!, a0[1]!, finger(1));
  press(el, 'pointerdown', b0[0]!, b0[1]!, finger(2));
  press(el, 'pointermove', a1[0]!, a1[1]!, finger(1));
  press(el, 'pointermove', b1[0]!, b1[1]!, finger(2));
  press(el, 'pointerup', a1[0]!, a1[1]!, finger(1));
  press(el, 'pointerup', b1[0]!, b1[1]!, finger(2));
}

export function tap(el: HTMLElement, x: number, y: number) {
  const { clientX, clientY } = at(el, x, y);
  touch(el.firstElementChild!, clientX, clientY);
  clickUnder(el, x, y);
}

export const entriesOf = (el: HTMLElement) => [...el.querySelectorAll('span')].filter(s => s.children.length);
export const middleOf = (e: Element) => {
  const spot = e.getBoundingClientRect();
  return {
    bubbles: true,
    composed: true,
    pointerType: 'mouse',
    clientX: spot.left + spot.width / 2,
    clientY: spot.top + spot.height / 2,
  };
};

/** A PNG decoded, with the RGBA of a pixel and of every pixel. */
export async function decode(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const ctx = Object.assign(document.createElement('canvas'), {
    width: bitmap.width,
    height: bitmap.height,
  }).getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  const all = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
  return {
    width: bitmap.width,
    height: bitmap.height,
    all,
    at: (x: number, y: number) => [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data],
  };
}

/** Each leader line's segments, in the order drawn: a run of turned divs ends at its label's div. */
export const leaderRuns = (el: HTMLElement) => {
  const runs: HTMLElement[][] = [];
  let run: HTMLElement[] = [];
  for (const d of el.querySelectorAll('div'))
    if (d.style.transform.startsWith('rotate')) run.push(d);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  return runs;
};
export const nextFrame = () => new Promise(requestAnimationFrame);

export const twoFrames = async () => {
  for (let i = 0; i < 2; i++) await nextFrame();
};

export const callsWith = (spy: { mock: { calls: unknown[][] } }, x: unknown) =>
  spy.mock.calls.filter(c => c[0] === x).length;

/** A wrapper's Mount that records its calls, the host's height when created, and marks the host with one element. */
export function fake<P>() {
  const calls = {
    create: [] as { el: HTMLElement; props: P; height: number }[],
    update: [] as Partial<P>[],
    destroy: 0,
  };
  const mount = (el: HTMLElement, props: P) => {
    calls.create.push({ el, props, height: el.clientHeight });
    const mark = el.appendChild(document.createElement('i'));
    mark.dataset.fake = '';
    return {
      overlay: document.createElement('div'),
      update: (partial: Partial<P>) => void calls.update.push(partial),
      refresh() {},
      destroy() {
        calls.destroy++;
        mark.remove();
      },
    };
  };
  return { mount, calls };
}

/** Every tooltip box in the chart, to count them. */
export const tipBoxesOf = (el: ParentNode) =>
  [...el.querySelectorAll('div')].filter(d => d.style.zIndex === '100');
/** The tooltip's box, if the chart has one. */
export const tipBoxOf = (el: ParentNode) => tipBoxesOf(el)[0];
/** The opacities of a box's two shadows, as set on it. */
export const shadowAlphas = (e: HTMLElement) =>
  [...e.style.boxShadow.matchAll(/rgba\(0,\s*0,\s*0,\s*([\d.]+)\)/g)].map(m => m[1]);
/** shadowAlphas() of the tooltip's and the loupe's box on a light surface and on a dark one. */
export const [LIGHT_SHADOW, DARK_SHADOW] = [
  ['0.06', '0.1'],
  ['0.3', '0.5'],
];
/** The tooltip's rows, in order; empty when it has none. */
export const tipRowsOf = (el: ParentNode) => [...(tipBoxOf(el)?.children ?? [])] as HTMLElement[];
/** Whether a tooltip row's shown cells are bold. */
export const isBold = (r: HTMLElement) =>
  (r.firstElementChild as HTMLElement | null)?.style.fontWeight === 'bold';
/** The labels of the tooltip's bold rows, the title not among them. */
export const boldRows = (el: ParentNode) =>
  tipRowsOf(el)
    .filter(r => r.style.display === 'contents' && isBold(r))
    .map(r => r.children[0]!.textContent);
/** A tooltip row as one line: "label: value" from its two cells, else its text. */
export const lineOfRow = (row: HTMLElement) =>
  row.style.display === 'contents'
    ? `${row.children[0]!.textContent}: ${row.children[1]!.textContent}`
    : row.textContent;
/** The tooltip's rows, each as one line. */
export const tipLines = (el: ParentNode) => tipRowsOf(el).map(lineOfRow);
/** The dots shown where an easy chart's lines are read: each one's place, rounded, and its fill. */
export const readDotsIn = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>('div > div')]
    .filter(d => d.style.borderRadius === '50%' && d.style.width === '10px' && d.style.display !== 'none')
    .map(d => [
      Math.round(parseFloat(d.style.left)),
      Math.round(parseFloat(d.style.top)),
      d.style.backgroundColor,
    ]);
/**
 * What a wrapper's LineChart and BarChart with no options are checked against: the rows, the frame, and per case the
 * props it is given, the defaults spelled out and the props that each move off them, with draw() for core's canvas.
 */
export const easyDefaults = () => {
  const data = [
    { x: 0, a: 1, b: 2 },
    { x: 1, a: 3, b: 1 },
    { x: 2, a: 2, b: 3 },
    { x: 3, a: 4, b: 2 },
  ];
  const bars = data.map(r => ({ ...r, c: `c${r.x}` }));
  const box = {
    width: 300,
    height: 200,
    animate: false,
    legend: false as const,
    xAxis: false as const,
    yAxis: false as const,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  const one = { data, x: 'x', y: 'a' } as const;
  const two = { data, x: 'x', y: ['a', 'b'] } as const;
  const bar = { data: bars, x: 'c', y: 'a' } as const;
  const cases = [
    [
      lineChart,
      { ...one, curve: 'smooth', lineWidth: 2, fill: true },
      [{ curve: 'linear' }, { lineWidth: 1.5 }, { fill: false }],
    ],
    [
      lineChart,
      { ...two, curve: 'smooth', lineWidth: 2, fill: false },
      [{ curve: 'linear' }, { lineWidth: 1.5 }],
    ],
    [barChart, { ...bar, radius: 4 }, [{ radius: 0 }]],
  ] as const;
  const draw = (chart: typeof lineChart | typeof barChart, props: object) => {
    const div = document.body.appendChild(document.createElement('div'));
    const c = (chart as typeof lineChart)(div, { ...box, ...props } as never);
    const url = div.querySelector('canvas')!.toDataURL();
    c.destroy();
    div.remove();
    return url;
  };
  return { data, bars, box, one, two, bar, cases, draw };
};
/** The tooltip's row that reads text. */
export const tipRow = (el: ParentNode, text: string) => tipRowsOf(el).find(r => lineOfRow(r) === text);
/** The swatch of the series' colour before a tooltip row's text, if it has one. */
export const swatchOf = (row: Element | undefined) =>
  row?.querySelector<HTMLElement>(':scope > span, :scope > div > span') ?? undefined;

const hidden = (e: HTMLElement) => e.style.display === 'none' || e.style.visibility === 'hidden';
/**
 * Whether a box that follows the pointer, the tooltip's or a loupe's, shows: neither it nor the loupe's layer it is laid
 * out in is hidden or fading out. None shows no box.
 */
export const shows = (box: Element | null | undefined) => {
  const layer = box?.parentElement;
  return !!box && !hidden(box as HTMLElement) && !(layer?.style.position === 'absolute' && hidden(layer));
};

/** A box in its parent, the overlay for a card put on a chart: left, top, width and height. */
export const rectInParent = (el: HTMLElement): [number, number, number, number] => {
  const [r, p] = [el.getBoundingClientRect(), el.parentElement!.getBoundingClientRect()];
  return [r.left - p.left, r.top - p.top, r.width, r.height];
};

/** Each tick label with the middle of its box, in CSS pixels from the chart's corner. */
export const placesOf = (el: HTMLElement) => {
  const root = el.firstElementChild!;
  const from = root.getBoundingClientRect();
  return [...root.querySelector(':scope > div')!.children]
    .filter(d => d.textContent)
    .map(d => {
      const r = d.getBoundingClientRect();
      return {
        text: d.textContent!,
        x: (r.left + r.right) / 2 - from.left,
        y: (r.top + r.bottom) / 2 - from.top,
      };
    });
};
export const reversed = ([a, b]: Span): Span => [b, a];

/** The loupe's box in el: the box beside the tooltip that holds its canvas. */
export const loupeBox = (el: ParentNode) =>
  [...el.querySelectorAll('div')].find(
    d => d.style.zIndex === '99' && d.firstElementChild?.tagName === 'CANVAS',
  );

/**
 * Waits until the loupe has drawn the hover just made, which after a paint slower than a frame is once the mouse rests.
 * Call it before any other await: it wipes the canvas, so that the ink it waits for is not the last hover's.
 */
export const loupeDrawn = async (el: ParentNode) => {
  const canvas = loupeBox(el)!.querySelector('canvas')!;
  canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
  await nextFrame();
  await expect.poll(() => rgba(canvas).some(v => v > 0)).toBe(true);
};

/** The navigator's canvas, undefined where there is none or it is left out for want of room. */
export const stripOf = (el: ParentNode) =>
  [...el.querySelectorAll('canvas')].find(
    k => k.style.bottom === '0px' && !k.style.top && k.style.display !== 'none',
  );
/** What a screen reader is told of the navigator's window: its start, the whole and its end. */
export const rangeOf = (el: ParentNode) =>
  [...el.querySelectorAll('[role=slider]')].map(e => e.getAttribute('aria-valuetext'));

/** The loupe's DOM parts, each undefined where it is not made. */
export const loupeBits = (el: ParentNode) => {
  const kids = [...loupeBox(el)!.children].slice(1) as HTMLElement[];
  const find = (f: (s: CSSStyleDeclaration) => boolean) => kids.find(k => f(k.style));
  return {
    rule: find(s => s.width === '1px'),
    dot: find(s => s.borderRadius === '50%'),
    badge: find(s => s.top === '2px'),
    caption: find(s => s.padding === '2px 6px'),
  };
};
/** A part's text while it shows, null where it is hidden. */
export const shownText = (e: HTMLElement | undefined) =>
  e && e.style.display !== 'none' ? e.textContent : null;

/** The loupe's caption and badge, each null where hidden. */
export const loupeTexts = (el: ParentNode) => {
  const { caption, badge } = loupeBits(el);
  return [shownText(caption), shownText(badge)];
};

/** Whether the tooltip shows; a box fading out reads as hidden. */
export const tipOf = (el: ParentNode) => {
  const tip = tipBoxOf(el)!;
  return () => shows(tip);
};

/** A fake whose update throws for every partial that sets label to 'B'. */
export function failingOnB<P extends { label?: string }>() {
  const { mount: inner, calls } = fake<P>();
  const chart = (el: HTMLElement, props: P) => {
    const c = inner(el, props);
    return {
      overlay: c.overlay,
      update(partial: Partial<P>) {
        c.update(partial);
        if (partial.label === 'B') throw new Error('B');
      },
      refresh: () => c.refresh(),
      destroy: () => c.destroy(),
    };
  };
  return { chart, calls };
}

/** A host maker under an element that sets --swiftplot-text, -surface and -border. */
export const varied = () => {
  const outer = document.body.appendChild(document.createElement('div'));
  outer.style.cssText =
    '--swiftplot-text: #102030; --swiftplot-surface: #fedcba; --swiftplot-border: #abcdef';
  onTestFinished(() => outer.remove());
  return () => outer.appendChild(document.createElement('div'));
};
export const texts = (el: HTMLElement) => [...el.querySelectorAll('div')].map(d => d.style.color);
export const themeIn = (el: HTMLElement) =>
  ([...el.querySelectorAll('div')].map(d => captures.get(d)).find(Boolean)!() as Internals).theme();
