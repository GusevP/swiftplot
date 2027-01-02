import { afterEach, expect, test, vi } from 'vitest';
import {
  create,
  without,
  type Build,
  type ControllerProps,
  type EasyChart,
} from '../src/charts/controller.js';
import { barChart, lineChart, mount, mountBare } from '../src/charts/index.js';
import { sankeyChart } from '../src/charts/flow.js';
import { build as comboBuild } from '../src/charts/combo.js';
import '../src/endText.js';
import '../src/loupe.js';
import '../src/notes.js';
import '../src/syncing.js';
import { sameData } from '../src/equal.js';
import { line, sync } from '../src/index.js';
import type { Options } from '../src/types.js';
import { click, drag, host, hover } from './helpers.js';
import schema from '../schema.json';
import { CHARTS, PLACED } from './acceptance.js';
import { BOTH, BOX, TEXT_BOX, barTexts, hideFirst, internalsOf, tipRows, zoomIn } from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

// What the options of the schema take where a chart of PLACED does not have them.
const TAKEN: Record<string, unknown> = {
  navigator: true,
  alpha: 0.5,
  animate: false,
  a11y: false,
  blend: true,
  brush: true,
  center: { value: '7' },
  color: 'c',
  colors: ['#ff0000', '#00ff00', '#0000ff'],
  compare: { days: 1 },
  crosshair: false,
  cumulative: true,
  curve: 'smooth',
  dash: [4, 2],
  dashFrom: 1,
  dashes: [[4, 2]],
  description: 'told',
  dim: 0.5,
  down: '#ff0000',
  empty: 'none',
  errorBars: { low: 'lo', high: 'hi' },
  fill: '#ff0000',
  focused: 'v',
  follow: true,
  font: { weight: 700 },
  grid: false,
  group: { v: 'g', w: 'g' },
  height: 100,
  hidden: ['v'],
  hit: false,
  horizontal: true,
  hoverColor: '#00ff00',
  inner: 0.5,
  join: true,
  labels: { p: 'P' },
  legend: true,
  lineWidth: 4,
  locale: 'de-DE',
  loupe: { size: [60, 40] },
  margin: { left: 50 },
  max: 20,
  maxBarWidth: 10,
  notes: [{ x: 1, y: 2, text: 'n', ring: true }],
  order: ['q', 'p'],
  points: true,
  r: 6,
  radius: 2,
  reach: 10,
  ring: '#ff0000',
  rules: [{ y: 2 }],
  series: 'c',
  shade: false,
  shape: 'star',
  shapes: ['star'],
  sparkline: true,
  stack: true,
  stroke: '#ff0000',
  strokeWidth: 3,
  sweep: 0.5,
  sync: 'nulls',
  table: true,
  text: true,
  theme: 'dark',
  tickWidth: 2,
  tooltip: false,
  up: '#00ff00',
  width: 200,
  xAxis: { label: 'n' },
  y2: 'w',
  y2Axis: { label: 'n' },
  y2Bars: 'w',
  y2Lines: 'w',
  yAxis: { label: 'n' },
  zones: [{ y: [1, 3] }],
  zoom: true,
};
const HANDLERS = [
  'onBrush',
  'onClick',
  'onGeometry',
  'onHiddenChange',
  'onHover',
  'onLayout',
  'onPointerChange',
  'onViewChange',
  'use',
  'dataVersion',
  'view',
];
// What an option needs beside it, on every kind that takes it or on one.
const BESIDE: Record<string, object> = {
  compare: {
    data: [1, 2, 3].map(d => ({ d: new Date(2024, 0, d), v: d })),
    x: 'd',
    y: 'v',
    errorBars: undefined,
  },
  cumulative: { errorBars: undefined },
  dashFrom: { dash: [4, 2] },
  group: { stack: true, errorBars: undefined },
  tickWidth: { shape: 'tick' },
  y2: { y: 'v', errorBars: undefined },
  y2Axis: { y: 'v', y2: 'w', errorBars: undefined },
  'area follow': { x: 'x', y: 'v', series: 'c' },
  'area series': { y: 'v' },
  'area xAxis': { x: 'x', y: 'v', series: 'c' },
  'bar xAxis': { horizontal: true },
  'combo follow': { x: 'x' },
  'combo xAxis': { x: 'x' },
  'combo group': { bars: ['v', 'w'], lines: undefined, stack: true },
  'combo y2Axis': { lines: undefined, y2Lines: 'w' },
  'combo y2Bars': { lines: undefined },
  'combo y2Lines': { lines: undefined },
  'histogram x': { data: PLACED.line.props['data' as never], x: 'v' },
  'line follow': { x: 'x', series: 'c', errorBars: undefined },
  'line xAxis': { x: 'x', series: 'c', errorBars: undefined },
  'radar y': { data: ['p', 'q', 'r'].map((f, i) => ({ f, v: i + 1, w: 3 - i })), x: 'f', y: ['v', 'w'] },
  'sankey source': { source: 'source' },
  'sankey target': { target: 'target' },
  'sankey value': { value: 'value' },
};
// The fields and options an object holds by need, so that a null beside them is read.
const HELD: Record<string, object> = {
  center: { value: '7' },
  compare: { days: 1 },
  errorBars: { low: 'lo', high: 'hi' },
  fill: { from: '#ff0000', to: '#0000ff' },
  focused: { ids: ['v'] },
  'xAxis format': { style: 'percent' },
  'yAxis format': { style: 'percent' },
  'y2Axis format': { style: 'percent' },
  'text format': { style: 'percent' },
  sync: { key: 'nulls' },
  notes: { x: 1, y: 2, text: 'n' },
  rules: { y: 2 },
  zones: { y: [1, 3] },
  'rules text': { value: 'n' },
  'zones text': { value: 'n' },
  'tooltip title': { prefix: 'n' },
  y: { field: 'v', label: 'v' },
  y2: { field: 'w', label: 'w' },
  lines: { field: 'w', label: 'w' },
  bars: { field: 'v', label: 'v' },
  y2Lines: { field: 'w', label: 'w' },
  y2Bars: { field: 'w', label: 'w' },
};
/** Every option the schema gives a kind, its nested ones by path: `rules[].text`, and `colors.*` for one by series id. */
const optionsIn = (kind: string) => {
  type Node = {
    $ref?: string;
    properties?: Record<string, Node>;
    items?: Node;
    anyOf?: Node[];
    additionalProperties?: Node | boolean;
  };
  const defs = schema.$defs as unknown as Record<string, Node>;
  const found = new Set<string>();
  const walk = (n: Node, at: string) => {
    if (n.$ref) walk(defs[n.$ref.split('/').at(-1)!]!, at);
    for (const o of n.anyOf ?? []) walk(o, at);
    if (n.items && typeof n.items === 'object') walk(n.items, at + '[]');
    const more = typeof n.additionalProperties === 'object' ? { '*': n.additionalProperties } : {};
    for (const [k, v] of Object.entries({ ...n.properties, ...more })) {
      const path = at ? at + '.' + k : k;
      if (/^data\b|^\$/.test(path)) continue;
      found.add(path);
      walk(v, path);
    }
  };
  walk(defs[kind]!, '');
  return [...found];
};
const KEPT_NULL = /^(focused|tooltip\.missing)$/;
type Setting = (o: object, k: string) => object;
const holding =
  (value: unknown): Setting =>
  (o, k) => ({ ...o, [k]: value });
const lacking: Setting = (o, k) => Object.fromEntries(Object.entries(o).filter(([e]) => e !== k));
/** `props` with the option at `path` as `set` puts it, in objects holding what they need. */
const placing = (props: object, path: string, set: Setting, under = ''): object => {
  const [key, ...rest] = path.split('.');
  const k = key === '*' ? (under === 'labels ' ? 'p' : 'v') : key!.replace('[]', '');
  if (!rest.length) return set(props, k);
  const inner = placing(HELD[`${under}${k}`] ?? {}, rest.join('.'), set, k + ' ');
  return { ...props, [k]: key!.endsWith('[]') ? [inner] : inner };
};
/** The plain objects an option can be null in, each beside the same one without it. */
const NULLED: Record<string, [given: Setting, left: Setting]> = {
  'a plain object': [holding(null), lacking],
  'a frozen object': [(o, k) => Object.freeze({ ...o, [k]: null }), lacking],
  'an object of no prototype': [
    (o, k) => Object.assign(Object.create(null) as object, o, { [k]: null }),
    (o, k) => Object.assign(Object.create(null) as object, lacking(o, k)),
  ],
};
/** A null that is no plain data property: 0.20.0's own guards read it. */
const UNREAD: Record<string, Setting> = {
  'a getter': (o, k) => Object.defineProperty({ ...o }, k, { get: () => null, enumerable: true }),
  'a class instance': (o, k) => Object.assign(Object.create({}) as object, o, { [k]: null }),
};

/** `v` as a lookup of each key reads it: undefined for a key it lacks, whatever its prototype. */
const seenIn = (v: unknown, seen = new Map<unknown, unknown>()): unknown => {
  if (!/Object|Array/.test({}.toString.call(v)) || ArrayBuffer.isView(v)) return v;
  if (seen.has(v)) return seen.get(v);
  const read: Record<string, unknown> = {};
  seen.set(v, read);
  for (const [k, e] of Object.entries(v as object)) if (e !== undefined) read[k] = seenIn(e, seen);
  return read;
};
const outcomeOf = (run: () => unknown) => {
  try {
    return run();
  } catch (e) {
    return (e as Error).message;
  }
};
const drawnIn = (el: HTMLElement) => [
  el.innerHTML.replace(/"swiftplot-\w+"/g, ''),
  ...[...el.querySelectorAll('canvas')].map(c => c.toDataURL()),
];
type Kind = keyof typeof CHARTS;
const kinds = Object.keys(CHARTS) as Kind[];
const besides = (kind: Kind, path: string) => {
  const k = path.split(/[.[]/)[0]!;
  return { ...PLACED[kind].props, ...(BESIDE[`${kind} ${k}`] ?? BESIDE[k]) } as Record<string, unknown>;
};

test.each(kinds)('%s: a null option reads as left out in the spec, nested ones too', kind => {
  const chart = CHARTS[kind] as unknown as { spec(props: object): Options };
  const wrong = optionsIn(kind)
    .concat(HANDLERS)
    .filter(path => !KEPT_NULL.test(path) && !(kind === 'boxPlot' && path === 'x'))
    .flatMap(path =>
      Object.entries(NULLED).flatMap(([where, sets]) => {
        const props = besides(kind, path);
        const [given, left] = sets.map(set => outcomeOf(() => seenIn(chart.spec(placing(props, path, set)))));
        const said = typeof given === 'string' ? given : 'differs';
        return sameData(given, left) ? [] : [`${path} in ${where}: ${said}`];
      }),
    );
  expect(wrong).toEqual([]);
});

test.each(kinds)('%s: update() with a null option clears it as undefined does', kind => {
  const el = host();
  const easy = CHARTS[kind] as unknown as (el: HTMLElement, props: object) => EasyChart<object>;
  const wrong: string[] = [];
  for (const k of optionsIn(kind)
    .filter(p => !/[.[]/.test(p))
    .concat(HANDLERS)) {
    if (k === 'focused' || (kind === 'boxPlot' && k === 'x')) continue;
    const props = besides(kind, k);
    const value = props[k] ?? TAKEN[k];
    const [given, left] = [null, undefined].map(cleared => {
      let c: EasyChart<object> | undefined;
      try {
        const made = (c = easy(el, props));
        if (!HANDLERS.includes(k)) {
          expect(value, k).toBeDefined();
          made.update({ [k]: value });
        }
        return outcomeOf(() => {
          made.update({ [k]: cleared });
          return drawnIn(el);
        });
      } catch (e) {
        wrong.push(k + ' refused: ' + (e as Error).message);
        return undefined;
      } finally {
        c?.destroy();
      }
    });
    if (!sameData(given, left)) wrong.push(k + ': ' + (typeof given === 'string' ? given : 'differs'));
  }
  expect(wrong).toEqual([]);
});

// A value of each nested option that its default is not, by its path, else by its own name.
const NESTED: Record<string, unknown> = {
  ...TAKEN,
  align: 'end',
  'y2Axis.align': 'zero',
  angle: 0,
  at: 'cap',
  axes: 'y',
  'errorBars.axis': 'x',
  border: '#ff0000',
  caption: 'told',
  cap: 12,
  color: '#ff0000',
  'colors.*': '#ff0000',
  compactDisplay: 'long',
  currency: 'EUR',
  currencyDisplay: 'code',
  currencySign: 'accounting',
  'dashes.*': [8, 8],
  days: 2,
  domain: [-7, 23],
  drag: 'shift',
  duration: 5,
  enter: 'fade',
  every: 2,
  family: 'monospace',
  field: 'v',
  fit: 'all',
  'font.annotation': { size: 20 },
  'font.axisTitle': { size: 20 },
  'font.dataLabel': { size: 20 },
  'font.legend': { size: 20 },
  'font.tick': { size: 20 },
  'center.font': { size: 20 },
  format: { style: 'percent' },
  from: '#00ff00',
  gap: 12,
  'group.*': 'g',
  grid: '#ff0000',
  hatch: true,
  high: 'hi',
  ids: ['v'],
  integer: false,
  key: 'nulls',
  label: 'told',
  'labels.*': 'P',
  last: true,
  left: 30,
  bottom: 30,
  right: 30,
  top: 30,
  low: 'lo',
  max: 3,
  maxTicks: 2,
  maximumFractionDigits: 3,
  maximumSignificantDigits: 1,
  min: 2,
  minimumFractionDigits: 2,
  minimumIntegerDigits: 3,
  minimumSignificantDigits: 4,
  localeMatcher: 'lookup',
  mode: 'x',
  'y2.field': 'w',
  'lines.field': 'w',
  'y2Lines.field': 'w',
  'y2Bars.field': 'w',
  muted: '#ff0000',
  notation: 'scientific',
  'notes.at': 'left',
  'notes.leader': true,
  'notes.ring': true,
  numberingSystem: 'arab',
  open: '<',
  to: '-',
  'fill.to': '#ff00ff',
  close: '>',
  overlap: 'drop',
  parts: ['grid'],
  pin: true,
  place: 'top-left',
  prefix: 'told ',
  reverse: true,
  rotate: 45,
  roundingIncrement: 1,
  roundingMode: 'ceil',
  roundingPriority: 'morePrecision',
  rows: 1,
  scale: 'log',
  'shapes.*': 'star',
  show: 'name',
  signDisplay: 'always',
  size: 20,
  'loupe.size': [60, 40],
  step: 3,
  style: 'italic',
  surface: '#ff0000',
  text: 'told',
  'theme.text': '#ff0000',
  tickPadding: 20,
  ticks: [1],
  timeZone: 'Asia/Tokyo',
  title: { prefix: 'told ' },
  toggle: false,
  toward: 'left',
  trailingZeroDisplay: 'stripIfInteger',
  unit: 'day',
  unitDisplay: 'long',
  useGrouping: false,
  utc: false,
  value: 'told',
  valueFormat: { style: 'percent' },
  verticalAlign: 'bottom',
  view: true,
  weight: 700,
  wheel: 'plain',
  width: 5,
  y: 2,
  'zones.y': [1, 3],
  y2: 2,
  'zones.y2': [1, 3],
  x: 1,
  'zones.x': [0, 1],
  zoom: 4,
};
const valueAt = (kind: Kind, path: string) => {
  const p = path.replaceAll('[]', '');
  if (kind === 'area' && p === 'text.at') return 'inside';
  const own = p.endsWith('ormat.style') ? 'percent' : p.endsWith('ormat.unit') ? 'meter' : undefined;
  return NESTED[p] ?? own ?? NESTED[p.split('.').at(-1)!];
};
/** What is drawn, at rest and with the pointer at three places. */
const reading = (el: HTMLElement) => [
  drawnIn(el),
  ...[20, 50, 80].map(x => {
    hover(el, x, 60);
    return drawnIn(el);
  }),
];
const shownBy = new Map<string, boolean>();
// What a value of draws nothing of its own on any chart of PLACED: a gesture, a motion, a field of dates, a text or a
// second axis these have not, or a format's key that says nothing of a percent.
const UNSEEN = [
  /^y2Axis\.integer$/,
  /Axis\.fit$/,
  /^xAxis\.(utc|timeZone|unit|every)$/,
  /ormat\.(?!style|minimum|numberingSystem|notation|signDisplay)/,
  /^text\.format\.minimumIntegerDigits$/,
  /^(zoom|brush)\./,
  /^theme\.grid$/,
  /^legend\.rows$/,
  /^animate\.duration$/,
  /^font\.annotation/,
  /^sync\.view$/,
  /^tooltip\.interval(\.low|\.high)?$/,
  /^(rules|zones|notes)\[\]\.y2$/,
  /^rules\[\]\.text\.align$/,
  /^loupe\.zoom$/,
  /^group\./,
  /^text\.overlap$/,
  /^bars(\[\])?\.hit$/,
];
// Refused with their values by the kinds they do not apply to, or beside the height of the note, before a null comes.
const REFUSED = /^(yAxis\.(reverse|scale)|tooltip\.mode|notes\[\]\.(y2|series))$/;

test.each(kinds)('%s: update() with a null inside an option clears it as leaving it out does', kind => {
  const el = host();
  const easy = CHARTS[kind] as unknown as (el: HTMLElement, props: object) => EasyChart<object>;
  const wrong: string[] = [];
  const refused: string[] = [];
  for (const path of optionsIn(kind).filter(p => /[.[]/.test(p) && !KEPT_NULL.test(p))) {
    const top = path.split(/[.[]/)[0]!;
    const props = besides(kind, path);
    const having = (set: Setting) => ({ [top]: (placing(props, path, set) as Record<string, unknown>)[top] });
    const prior = having(holding(valueAt(kind, path)));
    const after = (next: object) => {
      const c = easy(el, props);
      try {
        c.update(prior);
      } catch {
        refused.push(path);
      }
      try {
        return outcomeOf(() => (c.update(next), reading(el)));
      } finally {
        c.destroy();
      }
    };
    const left = after(having(lacking));
    for (const where of ['a plain object', 'a frozen object'])
      if (!sameData(after(having(NULLED[where]![0])), left)) wrong.push(`${path} in ${where}`);
    shownBy.set(path, !!shownBy.get(path) || !sameData(after(prior), left));
  }
  expect(wrong).toEqual([]);
  expect(refused.filter(p => !REFUSED.test(p))).toEqual([]);
});

test('the values the nested options are cleared of show in what is drawn, but for the ones listed', ctx => {
  if (
    new Set(kinds.flatMap(optionsIn).filter(p => /[.[]/.test(p) && !KEPT_NULL.test(p))).size !== shownBy.size
  )
    ctx.skip('the tests of every kind above fill the map');
  const unseen = [...shownBy].filter(([, shown]) => !shown).map(([path]) => path);
  expect(unseen.filter(p => !UNSEEN.some(r => r.test(p)))).toEqual([]);
});

test('update() with a null callback ends what the one before it did', async () => {
  const fired: string[] = [];
  const said = (k: string) => () => void fired.push(k);
  const ends = async (k: string, props: object, act: (el: HTMLElement) => unknown) => {
    const el = host();
    const c = lineChart(el, {
      ...BOX,
      data: { x: [0, 1, 2, 3], v: [1, 3, 2, 4], w: [2, 1, 3, 1] },
      x: 'x',
      y: ['v', 'w'],
      ...props,
      [k]: said(`${k} at build`),
    } as never);
    const acted = async () => {
      fired.length = 0;
      await act(el);
      c.update({ width: el.firstElementChild!.clientWidth + 1 });
      return [...new Set(fired)];
    };
    expect(await acted()).toEqual([`${k} at build`]);
    c.update({ [k]: null } as never);
    expect(await acted(), k).toEqual([]);
    c.update({ [k]: said(`${k} again`) });
    expect(await acted()).toEqual([`${k} again`]);
    c.update({ [k]: null } as never);
    expect(await acted(), k).toEqual([]);
  };
  let x = 40;
  await ends('onClick', {}, el => click(el, 50, 60));
  await ends('onPointerChange', {}, el => hover(el, ++x, 60));
  await ends('onHover', {}, el => hover(el, ++x, 60));
  await ends('onLayout', {}, () => {});
  await ends('onHiddenChange', { legend: true }, hideFirst);
  await ends('onViewChange', { zoom: true }, zoomIn);
  await ends('onBrush', { brush: true }, el => drag(el, [20, 50], [80, 50]));
});

const NUMBERED = { ...BOX, data: { x: [0, 1, 2], v: [1, 3, 2], w: [2, 1, 3] }, x: 'x' };
const SMALL_FLOWS = { ...BOX, data: [{ source: 'p', target: 'q', value: 2 }] };
test.each([
  ['line', 'tooltip', { ...NUMBERED, y: 'v' }],
  ['line', 'sync', { ...NUMBERED, y: 'v' }],
  ['line', 'points', { ...NUMBERED, y: 'v' }],
  ['line', 'compare', { ...NUMBERED, y: 'v' }],
  ['line', 'font', { ...NUMBERED, y: 'v' }],
  ['line', 'reach', { ...NUMBERED, y: 'v' }],
  ['line', 'dashes', { ...NUMBERED, y: 'v' }],
  ['bar', 'group', { ...NUMBERED, y: ['v', 'w'], stack: true }],
  ['combo', 'curve', { ...NUMBERED, bars: 'v', lines: 'w' }],
  ['radar', 'tooltip', { ...NUMBERED, y: 'v', x: undefined }],
  ['sankey', 'labels', SMALL_FLOWS],
  ['sankey', 'order', SMALL_FLOWS],
] as [Kind, string, object][])(
  '%s: a null %s from a getter or a class instance draws as left out, at build, in the spec and by update()',
  (kind, k, props) => {
    const easy = CHARTS[kind] as unknown as {
      (el: HTMLElement, props: object): EasyChart<object>;
      spec(props: object): Options;
    };
    const drawing = (first: object, next?: object) => {
      const el = host();
      const c = easy(el, first);
      if (next) c.update(next);
      return drawnIn(el);
    };
    for (const [where, set] of Object.entries(UNREAD)) {
      expect(sameData(seenIn(easy.spec(set(props, k))), seenIn(easy.spec(props))), where).toBe(true);
      expect(drawing(set(props, k)), where).toEqual(drawing(props));
      const before = ['tooltip', 'sync', 'points'].includes(k) ? { ...props, [k]: TAKEN[k] } : props;
      expect(drawing(before, set({}, k)), where).toEqual(drawing(props));
    }
  },
);

test('a null from a getter or a class instance throws where it threw, at build and at update(), and keeps the chart', () => {
  const props = { ...NUMBERED, y: 'v' };
  const cases: [k: string, inner: string | undefined, said: string][] = [
    ['lineWidth', undefined, 'lineChart: lineWidth takes 0 or more'],
    ['hit', undefined, 'lineChart: hit takes true or false'],
    ['loupe', undefined, 'lineChart: loupe takes true, false or an object'],
    ['tooltip', 'title', 'lineChart: tooltip: title takes a function or { prefix }'],
    ['tooltip', 'interval', 'lineChart: tooltip: interval takes'],
    ['sync', 'view', 'lineChart: sync takes a string, a link from sync() or { key, view }'],
    ['xAxis', 'maxTicks', 'maxTicks takes a whole number, 2 or more'],
  ];
  const el = host();
  const c = lineChart(el, props as never);
  const before = drawnIn(el);
  for (const [k, inner, said] of cases)
    for (const [where, set] of Object.entries(UNREAD)) {
      const patch = inner ? { [k]: set(HELD[k] ?? {}, inner) } : set({}, k);
      const first = inner ? { ...props, ...patch } : set(props, k);
      const at = `${k} ${inner} in ${where}`;
      expect(() => lineChart.spec(first as never), at).toThrow(said);
      expect(() => lineChart(host(), first as never), at).toThrow(said);
      expect(() => c.update(patch as never), at).toThrow(said);
      expect(drawnIn(el), at).toEqual(before);
    }
});

test('an instance of a class is handed on as it is, a null in it or not, and given again keeps the chart', () => {
  class Legend {
    #rows = 2;
    align = null;
    get rows() {
      return this.#rows;
    }
  }
  class Zoom {
    get axes() {
      return 'x';
    }
  }
  class Loupe {
    get zoom() {
      return 4;
    }
  }
  class Animate {
    get duration() {
      return 5;
    }
  }
  class Tooltip {
    #calls = 0;
    after = undefined;
    get calls() {
      return this.#calls;
    }
    value(y: number) {
      this.#calls++;
      return `${y}u`;
    }
  }
  const tooltip = new Tooltip();
  const given = {
    legend: new Legend(),
    zoom: new Zoom(),
    loupe: new Loupe(),
    animate: new Animate(),
    tooltip,
  };
  const read = without({ ...given, dim: null }, 'lineChart');
  for (const k of Object.keys(given) as (keyof typeof given)[]) expect(read[k], k).toBe(given[k]);
  const el = host();
  const props = { ...NUMBERED, y: ['v', 'w'], ...given };
  const c = lineChart(el, props as never);
  const made = c.chart;
  c.update({ ...given } as never);
  c.update({ ...given, dim: null } as never);
  expect(c.chart).toBe(made);
  hover(el, internalsOf(c).xPx(1), 50);
  expect(tipRows(el)).toContain('v: 3u');
  expect(tooltip.calls).toBeGreaterThan(0);
});

test('a null beside a getter the chart never reads runs no getter, whatever its name', () => {
  const read = vi.fn(() => {
    throw new Error('read');
  });
  for (const name of ['other', 'join', 'send', 'key']) {
    const format = Object.defineProperty({ style: 'percent', currency: null }, name, {
      get: read,
      enumerable: true,
    });
    const el = host();
    const c = barChart(el, { ...TEXT_BOX, data: [{ c: 'a', p: 0.5 }], x: 'c', y: 'p' });
    c.update({ text: { format: format as never } });
    expect(barTexts(el).map(l => l.text)).toEqual(['50%']);
  }
  expect(read).not.toHaveBeenCalled();
});

test('only the null goes: an undefined key beside one fails as it does without it', () => {
  const interval = { open: undefined, shut: undefined };
  const labels = { visit: undefined };
  for (const more of [{}, { other: null }]) {
    expect(() => sankeyChart.spec({ ...SMALL_FLOWS, labels: { ...labels, ...more } } as never)).toThrow(
      'sankeyChart: labels takes an object of names by node id',
    );
    expect(() =>
      lineChart.spec({ ...NUMBERED, y: 'v', tooltip: { interval: { ...interval, ...more } } } as never),
    ).toThrow('lineChart: tooltip: interval takes');
  }
  const read = without({ labels: { ...labels, other: null } }, 'sankeyChart');
  expect(Object.keys(read.labels)).toEqual(['visit']);
});

test('a locale and a function beside a null are handed on as they are', () => {
  const format = (v: number) => `${v}!`;
  const seen: Record<string, unknown>[] = [];
  const locale = new Intl.Locale('de-DE');
  create(
    host(),
    { ...BOX, data: BOTH, lines: ['sun'], locale, yAxis: { format, label: null } } as never,
    ((p: never, context: never) => (seen.push(p), comboBuild(p, context))) as Build<ControllerProps>,
    'comboChart',
  );
  expect(seen[0]!.locale).toBe(locale);
  expect((seen[0]!.yAxis as { format: unknown }).format).toBe(format);
});

test('a null walks no list of data: selected rows, marks, ticks, bins and hidden are never read', () => {
  const list = (of: unknown[]) =>
    new Proxy(of, {
      get: (_, k) => {
        throw new Error(`read ${String(k)}`);
      },
      getOwnPropertyDescriptor: () => {
        throw new Error('walked');
      },
      ownKeys: () => {
        throw new Error('walked');
      },
    });
  const rows = list([1]);
  const given = {
    dim: null,
    selected: [{ id: 'a', rows }],
    data: list([]),
    marks: list([]),
    bins: list([]),
    hidden: list([]),
    use: list([]),
    colors: list([]),
    order: list([]),
    focused: { ids: list([]), pin: null },
    xAxis: { ticks: list([]), domain: list([]), label: null },
    y: { ticks: list([]), label: null },
    zones: [{ x: list([]), text: null }],
  };
  const read = without(given, 'chart');
  expect(read).not.toBe(given);
  for (const k of ['selected', 'data', 'marks', 'bins', 'hidden', 'use', 'colors', 'order'] as const)
    expect(read[k], k).toBe(given[k]);
  expect(read.focused.ids).toBe(given.focused.ids);
  expect(read.xAxis.ticks).toBe(given.xAxis.ticks);
  expect(read.y.ticks).toBe(given.y.ticks);
  expect(read.zones[0]!.x).toBe(given.zones[0]!.x);
});

test('a nested null given by update() reads as left out, and adding or removing one keeps the chart', () => {
  const el = host();
  const c = lineChart(el, { ...PLACED.line.props, xAxis: { label: 'n' } } as never);
  const [made, before] = [c.chart, drawnIn(el)];
  for (const xAxis of [{ label: 'n', rotate: null, tickPadding: null }, { label: 'n' }])
    c.update({ xAxis } as never);
  expect(c.chart).toBe(made);
  expect(drawnIn(el)).toEqual(before);
});

test('a null leaves the objects beside it, a link, the data and what the app gave as they were', () => {
  const data = [
    { x: 0, v: null },
    { x: 1, v: 2 },
  ];
  const link = Object.assign(sync(), { note: null });
  const yAxis = { domain: [0, NaN] };
  const given = {
    ...BOX,
    data,
    x: 'x',
    lines: ['v'],
    sync: link,
    xAxis: { label: null },
    yAxis,
    colors: { v: null },
  };
  const seen: Record<string, unknown>[] = [];
  const c = create(
    host(),
    given as never,
    ((p: never, context: never) => {
      seen.push(p);
      return comboBuild({ ...(p as object), yAxis: undefined } as never, context);
    }) as Build<ControllerProps>,
    'comboChart',
  );
  c.update({ dim: null } as never);
  const [first, last] = [seen[0]!, seen.at(-1)!];
  expect(first).toMatchObject({ xAxis: {}, colors: {} });
  expect(Object.keys(first.xAxis as object).concat(Object.keys(first.colors as object))).toEqual([]);
  for (const p of [first, last]) {
    expect(p.data).toBe(data);
    expect(p.sync).toBe(link);
    expect(p.yAxis).toBe(yAxis);
  }
  expect(given.xAxis).toEqual({ label: null });
  const shared = without({ sync: { key: link, view: null } }, 'comboChart').sync;
  expect(shared).toEqual({ key: link });
  expect(shared.key).toBe(link);
});

test.each([
  ['focused', 'v'],
  ['selected', [{ id: 'v', rows: [1] }]],
  ['pointer', { x: 1 }],
])('update() with %s null still clears it, where undefined keeps it', (k, value) => {
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    data: { x: [0, 1, 2], v: [1, 3, 2], w: [2, 1, 3] },
    x: 'x',
    y: ['v', 'w'],
  });
  const plain = drawnIn(el);
  c.update({ [k]: value });
  const set = drawnIn(el);
  expect(set).not.toEqual(plain);
  c.update({ [k]: undefined });
  expect(drawnIn(el)).toEqual(set);
  c.update({ [k]: null });
  expect(drawnIn(el)).not.toEqual(set);
});

test("a rule's x of null reads as left out, at build and by update(), as a zone's does", () => {
  const props = { ...BOX, data: BOTH, y: 'sun', y2: 'rain' };
  const c = lineChart(host(), props as never);
  for (const k of ['rules', 'zones']) {
    const spec = (o: object) => lineChart.spec({ ...props, [k]: [o] } as never);
    const y = k === 'rules' ? 2 : [1, 3];
    for (const at of ['y', 'y2'])
      expect(sameData(spec({ x: null, [at]: y }), spec({ [at]: y })), `${k} ${at}`).toBe(true);
    for (const o of [{ x: null }, { x: null, y: null, y2: null }, {}]) {
      const said = `lineChart: ${k}[0] takes x, y or y2`;
      expect(() => spec(o)).toThrow(said);
      expect(() => c.update({ [k]: [o] } as never)).toThrow(said);
    }
  }
});

/** Every name a null is kept under somewhere, each chart's own among them, one with a path in it, and one that is none. */
const NAMES = 'data focused pointer selected missing x tooltip table tip a.tooltip.missing p'
  .split(' ')
  .concat(kinds.map(kind => `${kind}Chart`));

test.each(kinds)('%s: a null is kept where a type takes it, and under the same name nowhere else', kind => {
  const name = `${kind}Chart`;
  const tip = { missing: null };
  const taken: object = {
    data: null,
    focused: null,
    pointer: null,
    selected: null,
    tooltip: tip,
    a11y: tip,
    ...(kind === 'boxPlot' && { x: null }),
  };
  for (const table of [tip, { tip, missing: null }]) {
    const props = { ...taken, table };
    expect(without(props, name)).toBe(props);
  }
  if (kind !== 'boxPlot') expect(without({ x: null }, name)).toEqual({ x: undefined });
  const nested = optionsIn(kind).filter(p => /[.[]/.test(p));
  const holders = new Set([
    ...nested.map(p => p.slice(0, p.lastIndexOf('.'))),
    'labels',
    'colors',
    'dashes',
    'shapes',
    'group',
  ]);
  const wrong = [...holders].flatMap(at =>
    NAMES.filter(k => !k.includes('.') && `${at}.${k}` !== 'tooltip.missing')
      .filter(k => {
        const [given, left] = [holding(null), lacking].map(set =>
          without(placing({}, `${at}.${k}`, set), name),
        );
        return !sameData(given, left);
      })
      .map(k => `${at}.${k}`),
  );
  expect(wrong).toEqual([]);
});

test('a series, a node and a field of any name take a null for it as left out, in the spec and by update()', () => {
  const values = Object.fromEntries(NAMES.map((k, i) => [k, [i + 1, i + 2]]));
  const byName = { ...BOX, data: { at: [0, 1], ...values }, x: 'at', y: NAMES };
  const bySeries = { ...BOX, data: NAMES.map((c, i) => ({ c, at: i, v: i })), x: 'at', y: 'v', series: 'c' };
  const flows = { ...BOX, data: NAMES.map(source => ({ source, target: 'q', value: 2 })) };
  const cases: [Kind, string, object, string][] = [
    ['line', 'colors', byName, '#ff0000'],
    ['line', 'dashes', byName, [8, 8] as never],
    ['scatter', 'shapes', bySeries, 'star'],
    ['bar', 'group', { ...byName, stack: true }, 'g'],
    ['sankey', 'colors', flows, '#ff0000'],
    ['sankey', 'labels', flows, 'told'],
  ];
  for (const [kind, option, props, value] of cases) {
    const easy = CHARTS[kind] as unknown as {
      (el: HTMLElement, props: object): EasyChart<object>;
      spec(props: object): Options;
    };
    const drawing = (given: object) => {
      const el = host();
      const c = easy(el, { ...props, [option]: { q: value } });
      c.update({ [option]: given });
      return drawnIn(el);
    };
    const nulls = Object.fromEntries(NAMES.map(k => [k, null]));
    const spec = (given: object) => seenIn(easy.spec({ ...props, [option]: given }));
    expect(sameData(spec({ ...nulls, q: value }), spec({ q: value })), `${kind} ${option}`).toBe(true);
    expect(drawing(nulls), `${kind} ${option}`).toEqual(drawing({}));
  }
});

test('mount() and mountBare() read a null option as left out, at build and by update()', () => {
  const base = {
    ...BOX,
    x: { domain: [0, 2], label: 'n' },
    y: { domain: [0, 4] },
    marks: [line({ key: 'a', label: 'a', x: [0, 1, 2], y: [1, 3, 2], color: 'red' })],
  };
  const options: Record<string, unknown> = {
    a11y: false,
    animate: true,
    crosshair: false,
    defaults: false,
    description: 'told',
    dim: 0.5,
    focus: false,
    font: { weight: 700 },
    hidden: ['a'],
    legend: true,
    locale: 'de-DE',
    loupe: { size: [60, 40] },
    margin: { left: 50 },
    onHover: () => {},
    reach: 10,
    sync: 'nulls',
    table: true,
    theme: 'dark',
    tooltip: false,
    use: [],
    y2: { domain: [0, 1] },
    zoom: true,
  };
  const wrong: string[] = [];
  for (const [name, make] of [
    ['mount', mount],
    ['mountBare', mountBare],
  ] as const)
    for (const [k, value] of Object.entries(options)) {
      const el = host();
      const drawing = (first: object, ...next: object[]) =>
        outcomeOf(() => {
          const c = make(el, first as never);
          try {
            for (const p of next) c.update(p as never);
            return drawnIn(el);
          } finally {
            c.destroy();
          }
        });
      // A first draw that animates depends on the time it is read at.
      const [given, absent] = [null, undefined].map(v => drawing({ ...base, [k]: v }));
      if (k !== 'animate' && !sameData(given, absent)) wrong.push(`${name} ${k}`);
      if (name === 'mountBare' && ['tooltip', 'a11y', 'zoom', 'legend', 'loupe', 'table'].includes(k))
        continue;
      const [cleared, left] = [null, undefined].map(v => drawing(base, { [k]: value }, { [k]: v }));
      if (!sameData(cleared, left)) wrong.push(`${name} ${k} by update()`);
    }
  expect(wrong).toEqual([]);
  const nested = (x: object) => {
    const el = host();
    mount(el, { ...base, x, font: { weight: null } } as never);
    return drawnIn(el);
  };
  expect(nested({ ...base.x, tickPadding: null, ticks: null })).toEqual(nested(base.x));
  for (const set of Object.values(UNREAD)) expect(nested(set(base.x, 'tickPadding'))).toEqual(nested(base.x));
  for (const k of ['tooltip', 'a11y', 'zoom'])
    for (const [where, set] of Object.entries(UNREAD)) {
      const [given, left] = [set(base, k), base].map(props => {
        const el = host();
        mount(el, { ...(props as typeof base), animate: false } as never);
        return drawnIn(el);
      });
      expect(given, `${k} in ${where}`).toEqual(left);
    }
});
