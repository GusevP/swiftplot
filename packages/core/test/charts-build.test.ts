import { afterEach, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import { easyChart } from '../src/charts/build.js';
import { create, type ControllerProps } from '../src/charts/controller.js';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  scatterChart,
  type AreaChartProps,
  type BarChartProps,
  type EasyChart as PublicChart,
  type LineChartProps,
  type ScatterChartProps,
} from '../src/charts/index.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { comboChart } from '../src/charts/combo.js';
import { boxPlotChart, histogramChart } from '../src/charts/distribution.js';
import { kindsOf } from '../src/features/kinds.js';
import '../src/loupe.js';
import '../src/syncing.js';
import { bandTitle, colorsFor, formatNumber, themeOf } from '../src/charts/defaults.js';
import { timeTitle } from '../src/timeTitle.js';
import { assign, type Assigned, type Family, type FieldProps } from '../src/charts/fields.js';
import { source, type Data } from '../src/charts/source.js';
import type { Axes, Base, BarErrorBars } from '../src/charts/types.js';
import { dots, line, onLayout as onLayoutOf, plot, ticked, toBlob, tooltip } from '../src/index.js';
import type { BandAxis } from '../src/scales/band.js';
import type { Col, Layout, Mark, Options } from '../src/types.js';
import { palette, paletteDark } from '../src/paint.js';
import { dark, light, type Theme } from '../src/theme.js';
import {
  click,
  decode,
  doubleClick,
  entriesOf,
  host,
  hover,
  loupeBox,
  nextFrame,
  pixel,
  placesOf,
  reversed,
  snapshot,
  tap,
  reddish,
  bluish,
  shows as boxShows,
  tipOf,
  tipLines,
  tipRowsOf,
  twoFrames,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import {
  A11Y_BOX,
  BARE,
  BLUE,
  BOTH,
  BOX,
  DOMAINS,
  ENDS,
  GREEN,
  LINE_SPANS,
  LOG,
  type Loose,
  PURE,
  RED,
  SIZE,
  SPARK,
  SPREAD,
  TEN,
  TILE,
  type TestProps,
  USD,
  WORDS,
  YELLOW,
  ZERO,
  areaOptions,
  barOptions,
  builds,
  builds_,
  built,
  columnOf,
  days,
  drawn,
  easy,
  errorsOf,
  grabbed,
  hideFirst,
  inkOf,
  inked,
  internalsOf,
  isColor,
  isRed,
  keysOf,
  lastHit,
  lastLayout,
  lineSpans,
  marker,
  mockMedia,
  narrower,
  near,
  numbers,
  optionsOf,
  paints,
  pair,
  prepares,
  ramp,
  rgb,
  schemed,
  shows,
  spans,
  switched,
  tall,
  tallShare,
  testBuild,
  tipColors,
  tipRows,
  zoomIn,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const values = (s: ReturnType<typeof source>, f: string) => Array.from(s.column(f).values);

test('rows give their length, fields and columns', () => {
  const s = source([
    { a: 1, b: 'x' },
    { a: 2, b: 'y' },
  ]);
  expect(s.length).toBe(2);
  expect(s.fields()).toEqual(['a', 'b']);
  expect(s.column('a').kind).toBe('number');
  expect(values(s, 'a')).toEqual([1, 2]);
  expect(s.column('b')).toMatchObject({ kind: 'text', categories: ['x', 'y'] });
  expect(values(s, 'b')).toEqual([0, 1]);
});

test('rows: fields are the keys of the first 100 rows in order of first appearance', () => {
  const rows: Record<string, number>[] = Array.from({ length: 101 }, () => ({ b: 1 }));
  rows[3] = { a: 1, b: 1 };
  rows[99] = { b: 1, late: 1 };
  rows[100] = { b: 1, never: 1 };
  expect(source(rows).fields()).toEqual(['b', 'a', 'late']);
});

test('columns give the same interface and borrow numeric typed arrays', () => {
  const t = new Float64Array([1, 2, 3]);
  const w = new Float32Array([4, 5, 6]);
  const s = source({ t, v: [1, 2, 3], w });
  expect(s.length).toBe(3);
  expect(s.fields()).toEqual(['t', 'v', 'w']);
  expect(s.column('t')).toEqual({ kind: 'number', values: t });
  expect(s.column('t').values).toBe(t);
  expect(s.column('w').values).toBe(w);
  expect(s.column('v').kind).toBe('number');
  expect(values(s, 'v')).toEqual([1, 2, 3]);
});

test('columns of unequal length throw naming both fields and lengths', () => {
  expect(() => source({ t: new Float64Array(3), v: [1, 2] }).column('v')).toThrow(/"t" has 3.*"v" has 2/);
});

test('every plotted column is checked against the length, not only the first', () => {
  const data = { a: [1, 2], b: [3, 4] };
  expect(source(data).length).toBe(2);
  data.a.push(5);
  data.b.push(6);
  expect(source(data).length).toBe(3);
  data.b.push(7);
  expect(() => source(data).column('b')).toThrow(/"a" has 3.*"b" has 4/);
});

test('a number array has the single field value', () => {
  const s = source([3, 5, 2]);
  expect(s.fields()).toEqual(['value']);
  expect(values(s, 'value')).toEqual([3, 5, 2]);
  const f = new Float32Array([1, 2]);
  const typed = source(f);
  expect(typed.fields()).toEqual(['value']);
  expect(typed.column('value').values).toBe(f);
  expect(() => typed.column('nope')).toThrow(/No field "nope"/);
  expect(() => typed.kind('nope')).toThrow(/No field "nope"/);
});

test('an array-like of numbers has the single field value; a column named length is still a column', () => {
  const s = source({ 0: 3, 1: 5, length: 2 });
  expect(s.length).toBe(2);
  expect(s.fields()).toEqual(['value']);
  expect(values(s, 'value')).toEqual([3, 5]);
  const c = source({ length: [1, 2], x: [3, 4] });
  expect(c.fields()).toEqual(['length', 'x']);
  expect(values(c, 'length')).toEqual([1, 2]);
});

test('fields are read only from own properties', () => {
  const rows: Record<string, unknown>[] = [{}, { toString: 7 }];
  const s = source(rows);
  expect(s.fields()).toEqual(['toString']);
  expect(values(s, 'toString')).toEqual([Number.NaN, 7]);
  const cols = Object.assign(Object.create({ t: new Float64Array([1]) }), { a: [1] });
  expect(() => source(cols).column('t')).toThrow(/No field "t"/);
});

test('pairs have the fields x and y', () => {
  const s = source([
    [0, 1],
    [1, 4],
  ]);
  expect(s.fields()).toEqual(['x', 'y']);
  expect(values(s, 'x')).toEqual([0, 1]);
  expect(values(s, 'y')).toEqual([1, 4]);
});

test('a pair of another arity, or a row that is neither an object nor a pair, throws naming the index', () => {
  expect(() =>
    source([
      [0, 1],
      [1, 2, 3],
    ]).column('x'),
  ).toThrow(/Row 1/);
  expect(() => source([{ a: 1 }, 5]).fields()).toThrow(/Row 1/);
  expect(() => source(['a', 'b']).fields()).toThrow(/Row 0/);
  expect(() => pick(['a', 'b'])).toThrow(/^lineChart: Row 0 is neither/);
  expect(() => pick([null, { a: 1, b: 2 }])).toThrow(/^lineChart: Row 0 is neither/);
});

test('an infinite value in a borrowed typed column is missing, as in a plain array', () => {
  expect(values(source({ y: new Float64Array([1, Infinity, -Infinity]) }), 'y')).toEqual([1, NaN, NaN]);
});

test('no data gives length 0 and no fields', () => {
  for (const data of [undefined, null, []]) {
    const s = source(data);
    expect(s.length).toBe(0);
    expect(s.fields()).toEqual([]);
    expect(s.column('x').values.length).toBe(0);
  }
});

test('a typed column holding only NaN has no kind but is still borrowed', () => {
  const t = new Float64Array([Number.NaN, Number.NaN]);
  const s = source({ t });
  expect(s.kind('t')).toBeUndefined();
  expect(s.column('t').values).toBe(t);
});

test('missing values become NaN and do not decide the kind', () => {
  const s = source([
    { n: null, t: undefined, m: '' },
    { n: 1, t: 'a', m: Number.NaN },
    { n: Number.NaN, t: 2, m: 3 },
    { n: '', t: null, m: 'later text' },
  ]);
  expect(s.column('n').kind).toBe('number');
  expect(values(s, 'n')).toEqual([Number.NaN, 1, Number.NaN, Number.NaN]);
  expect(s.column('t')).toMatchObject({ kind: 'text', categories: ['a'] });
  expect(values(s, 't')).toEqual([Number.NaN, 0, Number.NaN, Number.NaN]);
  expect(values(s, 'm')).toEqual([Number.NaN, Number.NaN, 3, Number.NaN]);
});

test('unplottable fields have no kind and throw when read; all-missing fields are NaN numbers', () => {
  const s = source([
    { flag: true, obj: { a: 1 }, empty: null },
    { flag: false, obj: { a: 2 }, empty: '' },
  ]);
  expect(s.kind('flag')).toBeUndefined();
  expect(s.kind('obj')).toBeUndefined();
  expect(() => s.column('flag')).toThrow(/"flag"/);
  expect(() => s.column('obj')).toThrow(/"obj"/);
  expect(s.kind('empty')).toBeUndefined();
  expect(s.column('empty').kind).toBe('number');
  expect(values(s, 'empty')).toEqual([Number.NaN, Number.NaN]);
});

test('Date values are time in milliseconds; an invalid Date is missing', () => {
  const s = source([{ d: new Date(Number.NaN) }, { d: new Date(86_400_000) }]);
  expect(s.kind('d')).toBe('time');
  expect(values(s, 'd')).toEqual([Number.NaN, 86_400_000]);
});

const times = (strings: unknown[], utc?: boolean) =>
  Array.from(source({ t: strings }).column('t', utc === undefined ? undefined : { utc }).values);

test('Dates and ISO strings with a zone are exact whatever the zone setting', () => {
  const d = [new Date(Date.UTC(2026, 10, 22, 10)), '2026-11-22T10:00:00Z', '2026-11-22T10:00+02:00'];
  const want = [Date.UTC(2026, 10, 22, 10), Date.UTC(2026, 10, 22, 10), Date.UTC(2026, 10, 22, 8)];
  expect(source({ t: d }).kind('t')).toBe('time');
  expect(times(d, true)).toEqual(want);
  expect(times(d, false)).toEqual(want);
  expect(times(['2026-11-22T10:00:01.25-05:30'])).toEqual([Date.UTC(2026, 10, 22, 15, 30, 1, 250)]);
});

test('ISO strings without a zone are UTC by default', () => {
  const s = ['2026-11-22', '2026-11-22T10:00', '2026-11-22 10:00'];
  const want = [Date.UTC(2026, 10, 22), Date.UTC(2026, 10, 22, 10), Date.UTC(2026, 10, 22, 10)];
  expect(times(s)).toEqual(want);
  expect(times(s, true)).toEqual(want);
  expect(Date.parse(s[1]!)).not.toBe(want[1]);
  expect(Date.parse(s[2]!)).not.toBe(want[2]);
});

test('with utc false ISO strings without a zone are local time, date-only ones included', () => {
  const local = times(['2026-11-22', '2026-11-22T10:00', '2026-11-22 10:00'], false);
  expect(local).toEqual([
    new Date(2026, 10, 22).getTime(),
    new Date(2026, 10, 22, 10).getTime(),
    new Date(2026, 10, 22, 10).getTime(),
  ]);
  expect(local[0]).not.toBe(Date.UTC(2026, 10, 22));
});

test('ISO years 0000 to 0099 are not read as 1900 to 1999', () => {
  expect(times(['0050-06-01'])).toEqual([new Date(0).setUTCFullYear(50, 5, 1)]);
  expect(times(['0050-06-01T10:00'], false)).toEqual([new Date(50, 5, 1, 10).setFullYear(50)]);
});

test('a column whose length is not a whole number is read to its floor, and one too long is refused unread', () => {
  const x = source({ x: { length: 1.5, 0: 'A', 1: 'B' } }).column('x');
  expect(x.categories).toEqual(['A']);
  expect(x.values).toHaveLength(1);
  let reads = 0;
  const long = (length: number) => ({
    length,
    get 0() {
      reads++;
      return 'A';
    },
  });
  for (const length of [Infinity, 2 ** 32])
    expect(() => source({ x: long(length) }).column('x')).toThrow(RangeError);
  expect(reads).toBe(0);
});

test('other date-like strings are text; impossible dates are missing', () => {
  for (const v of ['22/11/2026', 'Nov 22', '2026', '12.5', '2026-11-22T10', '2026-11-22Z'])
    expect(source({ t: [v] }).kind('t')).toBe('text');
  expect(source({ t: ['2026-13-40'] }).kind('t')).toBeUndefined();
  expect(
    times([
      '2026-13-40',
      '2026-02-29',
      '2026-11-22T24:00',
      '2026-11-22T10:60',
      '2026-11-22T10:00+99:99',
      '2026-11-22T10:00+05:60',
      '2024-02-29',
      'text',
      new Date(Number.NaN),
    ]),
  ).toEqual([
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Date.UTC(2024, 1, 29),
    Number.NaN,
    Number.NaN,
  ]);
  expect(source({ t: ['a', '2026-11-22'] }).column('t')).toMatchObject({ kind: 'text', categories: ['a'] });
});

test('the column cache is per field and keeps dates for the last zone only, numbers and text for every zone', () => {
  const s = source({ t: ['2026-11-22'], n: [1] });
  expect(s.column('t').values).toBe(s.column('t', { utc: true }).values);
  expect(s.column('t', { utc: false }).values).toBe(s.column('t', { utc: false }).values);
  expect(s.column('t', { utc: false }).values).not.toBe(s.column('t').values);
  expect(s.column('n', { utc: false }).values).toBe(s.column('n').values);
  const zones = ['Europe/Paris', 'Asia/Tokyo', 'America/New_York'].map(timeZone => ({ timeZone }));
  const first = s.column('t', zones[0]).values;
  const n = s.column('n', zones[0]).values;
  for (const zone of zones) expect(s.column('t', zone).values).toBe(s.column('t', zone).values);
  expect(s.column('t', zones[0]).values).not.toBe(first);
  expect(s.column('n', zones[2]).values).toBe(n);
});

test('columns are read lazily and cached', () => {
  const row = {
    a: 1,
    get boom(): number {
      throw new Error('read');
    },
  };
  const s = source([row, { a: 2, boom: 0 }]);
  expect(s.fields()).toEqual(['a', 'boom']);
  expect(s.column('a').values).toBe(s.column('a').values);
});

test('an accessor on rows gives a computed column that is not cached', () => {
  const s = source([{ a: 1 }, { a: 2 }]);
  const twice = (d: { a: number }) => d.a * 2;
  expect(Array.from(s.column(twice).values)).toEqual([2, 4]);
  expect(s.column(twice).values).not.toBe(s.column(twice).values);
});

test('an accessor on columns, a number array or pairs throws', () => {
  const f = () => 1;
  expect(() => source({ a: [1] }).column(f)).toThrow(/row objects/);
  expect(() => source([1, 2]).column(f)).toThrow(/row objects/);
  expect(() => source([[0, 1]]).column(f)).toThrow(/row objects/);
});

const sample = {
  time: ['2026-11-01', '2026-11-02', '2026-11-03'],
  number: [1, 2, 3],
  text: ['a', 'b', 'a'],
  boolean: [true, false, true],
  missing: [null, null, null],
  numtext: ['12.5', '3', '4'],
} as const;
type Sample = keyof typeof sample;

const fieldsOf = (spec: string) => spec.split(' ').map(s => s.split(':') as [string, Sample]);
const rowsOf = (spec: string) =>
  sample.time.map((_, i) => Object.fromEntries(fieldsOf(spec).map(([f, k]) => [f, sample[k][i]])));
const columnsOf = (spec: string) =>
  Object.fromEntries(fieldsOf(spec).map(([f, k]) => [f, [...sample[k]] as unknown[]]));

const pick = (data: Data | null | undefined, props: FieldProps<any> = {}, family: Family = 'xy') =>
  assign(source(data), props, family, 'lineChart');
const chosen = (a: Assigned) => ({
  x: a.x.kind === 'index' ? '#' : a.x.label,
  y: a.ys.map(s => s.name),
});

const table: [spec: string, props: FieldProps<any>, result: { x: string; y: string[] } | RegExp][] = [
  ['date:time api:number web:number jobs:number', {}, { x: 'date', y: ['api', 'web', 'jobs'] }],
  ['date:time value:number', {}, { x: 'date', y: ['value'] }],
  ['id:number date:time value:number', {}, { x: 'date', y: ['id', 'value'] }],
  ['name:text value:number', {}, { x: 'name', y: ['value'] }],
  ['t:number v:number', {}, { x: 't', y: ['v'] }],
  ['a:number b:number c:number', {}, { x: 'a', y: ['b', 'c'] }],
  ['value:number', {}, { x: '#', y: ['value'] }],
  ['a:number b:number', { y: 'b' }, { x: 'a', y: ['b'] }],
  ['a:number b:number', { y: ['a', 'b'] }, { x: '#', y: ['a', 'b'] }],
  ['a:number b:number', { x: 'b' }, { x: 'b', y: ['a'] }],
  ['start:time end:time value:number', {}, { x: 'start', y: ['value'] }],
  ['flag:boolean date:time value:number', {}, { x: 'date', y: ['value'] }],
  ['date:time empty:missing value:number', {}, { x: 'date', y: ['value'] }],
  ['date:time empty:missing', { y: 'empty' }, { x: 'date', y: ['empty'] }],
  ['date:time service:text value:number', {}, /long data.*Pass series: 'service'\.$/],
  ['name:text group:text value:number', {}, /long data.*Pass series: 'group'\.$/],
  ['date:time service:text value:number', { series: 'service' }, { x: 'date', y: ['a', 'b'] }],
  ['group:text name:text value:number', { series: 'group' }, { x: 'name', y: ['a', 'b'] }],
  ['date:time service:text region:text value:number', { series: 'service' }, { x: 'date', y: ['a', 'b'] }],
  ['date:time note:text', {}, /no field of numbers for y\. /],
  ['date:time amount:numtext', {}, /no field of numbers for y; "amount" holds numbers as text/],
];

test.each(table)('fields %s with %o', (spec, props, result) => {
  for (const data of [rowsOf(spec), columnsOf(spec)]) {
    if (result instanceof RegExp) expect(() => pick(data, props)).toThrow(result);
    else expect(chosen(pick(data, props))).toEqual(result);
  }
});

test('a named empty y is an empty series; with series, y is labelled by its field', () => {
  const empty = pick(rowsOf('date:time empty:missing'), { y: 'empty' });
  expect(numbers(empty.ys[0]?.y)).toEqual([Number.NaN, Number.NaN, Number.NaN]);
  expect(empty.y.label).toBe('empty');
  const long = pick(rowsOf('date:time service:text value:number'), { series: 'service' });
  expect(long.y.label).toBe('value');
  expect(long.x).toEqual({ label: 'date', kind: 'time' });
});

test('no data chooses nothing and throws nothing, whatever is named', () => {
  for (const data of [undefined, null, []]) {
    expect(pick(data, { x: 'date', y: 'nope' })).toEqual({
      x: { label: '', kind: 'index' },
      y: { label: '' },
      ys: [],
    });
    expect(pick(data, { y: ['a', 'b'] }, 'scatter').ys).toEqual([]);
  }
});

test('positional shapes do not guess: a number array is y over its index, pairs are x and y', () => {
  const n = pick([3, 5, 2], {}, 'scatter');
  expect(chosen(n)).toEqual({ x: '#', y: ['value'] });
  expect(numbers(n.ys[0]?.x)).toEqual([0, 1, 2]);
  expect(chosen(pick(new Float32Array([1, 2])))).toEqual({ x: '#', y: ['value'] });
  expect(
    chosen(
      pick([
        [0, 1],
        [1, 4],
      ]),
    ),
  ).toEqual({ x: 'x', y: ['y'] });
  expect(
    pick([
      ['a', 1],
      ['b', 2],
    ]).x,
  ).toEqual({ label: 'x', kind: 'text', categories: ['a', 'b'] });
  expect(
    pick([
      [null, 1],
      [null, 2],
    ]).ys[0]?.x.length,
  ).toBe(0);
  expect(() => pick([[0, 'a']])).toThrow(/y "y" is text/);
});

test('scatter: x is the first time or number field, y the first number field that is not x', () => {
  expect(chosen(pick(rowsOf('id:number date:time value:number'), {}, 'scatter'))).toEqual({
    x: 'date',
    y: ['id'],
  });
  expect(chosen(pick(rowsOf('a:number b:number c:number'), {}, 'scatter'))).toEqual({ x: 'a', y: ['b'] });
  expect(chosen(pick(rowsOf('name:text a:number b:number'), {}, 'scatter'))).toEqual({ x: 'a', y: ['b'] });
  expect(() => pick(rowsOf('name:text value:number'), {}, 'scatter')).toThrow(/needs two fields/);
  expect(() => pick(rowsOf('date:time'), {}, 'scatter')).toThrow(/needs two fields/);
  expect(() => pick(rowsOf('a:number b:number c:number'), { y: ['b', 'c'] }, 'scatter')).toThrow(/one y/);
});

test('scatter: a named r is taken out of the pool, and each series gets the r of its own rows', () => {
  const rows = [
    { size: 1, height: 10, weight: 100, g: 'a' },
    { size: 2, height: 20, weight: 200, g: 'b' },
    { size: 3, height: 30, weight: 300, g: 'a' },
    { size: 4, height: 40, weight: 400, g: 'b' },
  ];
  const plain = pick(rows, { r: 'size' }, 'scatter');
  expect(chosen(plain)).toEqual({ x: 'height', y: ['weight'] });
  expect(numbers(plain.ys[0]?.r)).toEqual([1, 2, 3, 4]);
  expect(pick(rows, { r: 4 }, 'scatter').ys[0]?.r).toBeUndefined();
  const grouped = pick(rows, { r: 'size', series: 'g' }, 'scatter');
  expect(grouped.ys.map(s => [s.name, numbers(s.x), numbers(s.r)])).toEqual([
    ['a', [10, 30], [1, 3]],
    ['b', [20, 40], [2, 4]],
  ]);
  expect(() => pick(rows, { r: 'g' }, 'scatter')).toThrow(/r "g" is text/);
  const holed = pick([...rows, { size: null, height: 50, weight: 500, g: 'a' }], { r: 'size' }, 'scatter');
  expect(numbers(holed.ys[0]?.x)).toEqual([10, 20, 30, 40]);
});

test('a row with a missing x is dropped with its y values; a missing y keeps its row', () => {
  const a = pick([
    { t: null, v: 1 },
    { t: 1, v: 2 },
    { t: undefined, v: 3 },
    { t: 3, v: null },
  ]);
  expect(numbers(a.ys[0]?.x)).toEqual([1, 3]);
  expect(numbers(a.ys[0]?.y)).toEqual([2, Number.NaN]);
  expect(
    pick(
      [
        { t: null, v: 1 },
        { t: 2, v: 2 },
      ],
      { x: 't', y: 'v' },
    ).ys[0]?.x.length,
  ).toBe(1);
  const none = pick([{ t: null, u: 1, v: 1 }], { x: 't', y: 'v' });
  expect(none.ys.map(s => s.x.length)).toEqual([0]);
});

test('with every x present the source columns are handed on as they are', () => {
  const t = new Float64Array([1, 2]);
  const v = new Float64Array([3, 4]);
  const a = pick({ t, v });
  expect(a.ys[0]?.x).toBe(t);
  expect(a.ys[0]?.y).toBe(v);
});

test('an accessor takes no field out of the pool', () => {
  const rows = [{ date: '2026-11-01', api: 1, web: 2 }];
  const a = pick(rows, { x: (d: (typeof rows)[number]) => d.date });
  expect(chosen(a)).toEqual({ x: '', y: ['api', 'web'] });
  expect(a.x.kind).toBe('time');
});

test('named fields: unknown, of the wrong kind or unplottable throw; a y list keeps its order', () => {
  const rows = [{ date: '2026-11-01', api: 1, web: 2, note: 'n', flag: true }];
  expect(() => pick(rows, { y: 'nope' })).toThrow(
    /no field "nope"\. The fields are date \(time\), api \(number\)/,
  );
  expect(() => pick(rows, { x: 'nope' })).toThrow(/no field "nope"/);
  expect(() => pick(rows, { y: 'note' })).toThrow(/y "note" is text, not numbers/);
  expect(() => pick(rows, { y: 'date' })).toThrow(/y "date" is time, not numbers/);
  expect(() => pick(rows, { x: 'flag', y: 'api' })).toThrow(/"flag" holds values that are not numbers/);
  expect(() => pick(rows, { x: 'flag', y: 'api' })).toThrow(/Pass x as another field\.$/);
  expect(() => pick(rows, { x: 'nope' })).toThrow(/Pass x as one of these fields\.$/);
  expect(() => pick(rows, { r: 'nope' }, 'scatter')).toThrow(/Pass r as one of these fields\.$/);
  expect(() => pick(rows, { r: 'flag' }, 'scatter')).toThrow(/Pass r as another field\.$/);
  expect(() => pick(rows, { r: 'note' }, 'scatter')).toThrow(
    /r "note" is text, not numbers\. .*Pass r as a field of numbers\.$/,
  );
  const long = [{ date: '2026-11-01', note: 'n', label: 'l', value: 1 }];
  expect(() => pick(long, { y: 'note' })).toThrow(/y "note" is text, not numbers/);
  expect(chosen(pick([{ date: '2026-11-01', api: 1, web: 2 }], { y: ['web', 'api'] }))).toEqual({
    x: 'date',
    y: ['web', 'api'],
  });
});

test('a named field first present after the scanned rows is read, earlier rows as missing', () => {
  const rows = Array.from({ length: 150 }, (_, i) => ({
    t: i,
    ...(i >= 120 && { errors: i, group: 'g', size: 2 }),
  }));
  const a = pick(rows, { x: 't', y: 'errors', series: 'group' });
  expect(a.ys.map(s => s.name)).toEqual(['g']);
  expect(numbers(a.ys[0]!.y)).toEqual(rows.slice(120).map(r => r.t));
  const line = pick(rows, { x: 't', y: 'errors' });
  expect(numbers(line.ys[0]!.y).slice(118, 121)).toEqual([Number.NaN, Number.NaN, 120]);
  expect(numbers(pick(rows, { x: 't', y: 'errors', r: 'size' }, 'scatter').ys[0]!.r)).toHaveLength(30);
  expect(() => pick(rows, { y: 'nope' })).toThrow(/no field "nope"/);
});

test('accessors as x, in a y list and as series', () => {
  type Row = { t: number; a: number; b: number; g: string };
  const rows: Row[] = [
    { t: 1, a: 10, b: 20, g: 'p' },
    { t: 2, a: 30, b: 40, g: 'q' },
  ];
  const wide = [
    { t: 1, a: 10, b: 20 },
    { t: 2, a: 30, b: 40 },
  ];
  type Wide = (typeof wide)[number];
  const a = pick(wide, { x: (d: Wide) => d.t * 10, y: [(d: Wide) => d.a + 1, 'b', (d: Wide) => -d.b] });
  expect(a.x).toEqual({ label: '', kind: 'number' });
  expect(a.ys.map(s => [s.name, numbers(s.x), numbers(s.y)])).toEqual([
    ['y1', [10, 20], [11, 31]],
    ['b', [10, 20], [20, 40]],
    ['y3', [10, 20], [-20, -40]],
  ]);
  expect(a.y.label).toBe('');
  const s = pick(rows, { x: 't', y: 'a', series: (d: Row) => d.g.toUpperCase() });
  expect(s.ys.map(v => v.name)).toEqual(['P', 'Q']);
  expect(() => pick(rows, { x: 't', y: (d: Row) => d.g, series: 'g' })).toThrow(
    /the accessor y1 is text, not numbers/,
  );
  const flags = rows.map(r => ({ ...r, note: 'n' }));
  for (const [role, p] of [
    ['y', { x: 't', y: (d: Row) => d.a > 10, series: 'g' }],
    ['x', { x: (d: Row) => d.a > 10, y: 'a', series: 'g' }],
    ['series', { x: 't', y: 'a', series: (d: Row) => d.a > 10 }],
  ] as const) {
    let e: Error | undefined;
    try {
      pick(flags, p);
    } catch (caught) {
      e = caught as Error;
    }
    expect(e?.message).toMatch(
      new RegExp(
        `^lineChart: the accessor ${role}1? cannot be read: .+\\. The fields are t \\(number\\), .+, note \\(text\\)\\. Pass ${role} as another field\\.$`,
      ),
    );
    expect(e?.cause).toBeInstanceOf(Error);
  }
});

test('series splits long rows by first appearance, with one y, and skips a missing series value', () => {
  const rows = [
    { date: '2026-11-01', service: 'web', value: 1 },
    { date: '2026-11-01', service: 'api', value: 2 },
    { date: '2026-11-02', service: null, value: 3 },
    { date: '2026-11-02', service: 'web', value: 4 },
    { date: '2026-11-03', service: 'api', value: 5 },
  ];
  const day = (d: number) => Date.UTC(2026, 10, d);
  const a = pick(rows, { series: 'service' });
  expect(a.ys.map(s => [s.name, numbers(s.x), numbers(s.y)])).toEqual([
    ['web', [day(1), day(2)], [1, 4]],
    ['api', [day(1), day(3)], [2, 5]],
  ]);
  const two = rows.map(r => ({ ...r, other: r.value }));
  expect(() => pick(two, { series: 'service' })).toThrow(
    /with series there is one y\. .*Pass y as one field\.$/,
  );
  expect(() => pick(two, { series: 'service', y: ['value', 'other'] })).toThrow(/with series there is one y/);
  expect(pick(two, { series: 'service', y: 'other' }).ys.length).toBe(2);
  expect(
    pick(
      [
        { x: 1, n: 7, v: 1 },
        { x: 2, n: 7, v: 2 },
      ],
      { x: 'x', y: 'v', series: 'n' },
    ).ys[0]?.name,
  ).toBe('7');
});

test('every error names the chart, lists the fields with their kinds and ends with the props to pass', () => {
  const rows = [{ date: '2026-11-01', note: 'n', flag: true, empty: null }];
  const errors = [
    () => pick(rows),
    () => pick(rows, { y: 'nope' }),
    () => pick(rows, { y: 'flag' }),
    () => pick([...rows, { date: '2026-11-02', note: 'm', flag: false, empty: null, v: 1 }]),
    () => pick(rows, { y: 'note' }),
    () => pick(rows, {}, 'scatter'),
  ];
  for (const fail of errors) {
    let e: unknown;
    try {
      fail();
    } catch (caught) {
      e = caught;
    }
    expect(e).toBeInstanceOf(Error);
    expect((e as Error).message).toMatch(
      /^lineChart: .+\. The fields are date \(time\), note \(text\), flag \(not plottable\), empty \(no values\)(, v \(number\))?\. Pass .+\.$/,
    );
  }
  expect(() => pick({ a: [1, 2], b: [1] }, { y: 'b' })).toThrow(/^lineChart: Columns differ in length/);
  expect(() => pick({ t: [], v: [1] }, { x: 't', y: 'v' })).toThrow(/^lineChart: Columns differ in length/);
  expect(pick({ t: [], v: [] }, { x: 't', y: 'v' }).ys).toEqual([]);
});

test('types: nullable or omitted data, a mixed y list, inferred pairs, a positional r, exact column keys, later updates', () => {
  type Row = { date: string; api: number; lag: number | null; note: string };
  const rows: Row[] = [];
  lineChart.spec({ data: rows, x: 'date' });
  lineChart.spec({ data: rows, y: [d => d.api, 'lag'] });
  lineChart.spec({ data: null as Row[] | null, x: 'date' });
  lineChart.spec({ x: 'date', y: 'nope' });
  const columns = { t: new Float64Array(), v: [] as number[] };
  expectTypeOf<NonNullable<LineChartProps<typeof columns>['x']>>().toEqualTypeOf<'t' | 'v'>();
  lineChart.spec({ data: columns, series: 'v' });
  // @ts-expect-error an accessor works on rows only
  lineChart.spec({ data: columns, series: () => 1 });
  // @ts-expect-error a number array has no fields to name
  lineChart.spec({ data: new Float32Array(), y: 'value' });
  const declared: number[][] = [];
  // @ts-expect-error pairs have no fields to name, even when not inferred as tuples
  lineChart.spec({ data: declared, y: 'length' });
  scatterChart.spec({ data: [] as number[], r: 3 });
  // @ts-expect-error a number array has no field for r
  scatterChart.spec({ data: [] as number[], r: 'value' });
  const known = lineChart(host(), { data: rows });
  // @ts-expect-error not a field of the rows
  known.update({ x: 'nope' });
  const later = lineChart(host(), {});
  later.update({ data: rows, x: 'date', y: 'api' });
  // @ts-expect-error not a field of the rows
  later.update({ data: rows, x: 'nope' });
  const empty = lineChart(host(), { data: [] });
  empty.update({ data: rows, x: 'date', y: 'api' });
  // @ts-expect-error not a field of the rows
  empty.update({ data: rows, x: 'nope' });
  const declaredRows = lineChart(host(), { data: [] as Row[] });
  // @ts-expect-error not a field of the rows
  declaredRows.update({ x: 'nope' });
});

test('types: the public functions check fields as the props types do, spec gives Options', () => {
  type Row = { date: string; api: number; lag: number | null; note: string };
  const rows: Row[] = [];
  const columns = { t: new Float64Array(), v: [] as number[] };
  lineChart.spec({ data: rows, x: 'date', y: 'api' });
  lineChart.spec({ data: rows, y: 'lag' });
  lineChart.spec({ data: rows, y: ['api', 'lag'] });
  // @ts-expect-error not a field of the rows
  lineChart.spec({ data: rows, x: 'nope', y: 'api' });
  // @ts-expect-error a text field is not a y
  lineChart.spec({ data: rows, x: 'date', y: 'note' });
  lineChart.spec({
    data: rows,
    x: d => {
      expectTypeOf(d).toEqualTypeOf<Row>();
      return d.date;
    },
    series: d => d.note,
  });
  lineChart.spec({ data: columns, x: 't', y: 'v' });
  // @ts-expect-error not a column
  lineChart.spec({ data: columns, x: 'w', y: 'v' });
  // @ts-expect-error an accessor works on rows only
  lineChart.spec({ data: columns, x: () => 1, y: 'v' });
  lineChart.spec({ data: [] as number[], tooltip: true });
  // @ts-expect-error a number array has no fields to name
  lineChart.spec({ data: [] as number[], x: 'value' });
  // @ts-expect-error a number array has no fields to name
  lineChart.spec({ data: [] as number[], y: 'value' });
  lineChart.spec({ data: [] as [number, number][], tooltip: true });
  // @ts-expect-error pairs have no fields to name
  lineChart.spec({ data: [] as [number, number][], series: 'x' });
  // @ts-expect-error pairs have no fields to name
  lineChart.spec({ data: [] as [number, number][], x: 'x', y: 'y' });
  areaChart.spec({ data: rows, x: 'date', y: 'api' });
  areaChart.spec({ data: rows, y: 'lag' });
  areaChart.spec({ data: rows, y: ['api', 'lag'] });
  // @ts-expect-error not a field of the rows
  areaChart.spec({ data: rows, x: 'nope', y: 'api' });
  // @ts-expect-error a text field is not a y
  areaChart.spec({ data: rows, x: 'date', y: 'note' });
  areaChart.spec({
    data: rows,
    x: d => {
      expectTypeOf(d).toEqualTypeOf<Row>();
      return d.date;
    },
    series: d => d.note,
  });
  areaChart.spec({ data: columns, x: 't', y: 'v' });
  // @ts-expect-error not a column
  areaChart.spec({ data: columns, x: 'w', y: 'v' });
  // @ts-expect-error an accessor works on rows only
  areaChart.spec({ data: columns, x: () => 1, y: 'v' });
  areaChart.spec({ data: [] as number[], tooltip: true });
  // @ts-expect-error a number array has no fields to name
  areaChart.spec({ data: [] as number[], x: 'value' });
  // @ts-expect-error a number array has no fields to name
  areaChart.spec({ data: [] as number[], y: 'value' });
  areaChart.spec({ data: [] as [number, number][], tooltip: true });
  // @ts-expect-error pairs have no fields to name
  areaChart.spec({ data: [] as [number, number][], series: 'x' });
  // @ts-expect-error pairs have no fields to name
  areaChart.spec({ data: [] as [number, number][], x: 'x', y: 'y' });
  barChart.spec({ data: rows, x: 'date', y: 'api' });
  barChart.spec({ data: rows, y: 'lag' });
  barChart.spec({ data: rows, y: ['api', 'lag'] });
  // @ts-expect-error not a field of the rows
  barChart.spec({ data: rows, x: 'nope', y: 'api' });
  // @ts-expect-error a text field is not a y
  barChart.spec({ data: rows, x: 'date', y: 'note' });
  barChart.spec({
    data: rows,
    x: d => {
      expectTypeOf(d).toEqualTypeOf<Row>();
      return d.date;
    },
    series: d => d.note,
  });
  barChart.spec({ data: columns, x: 't', y: 'v' });
  // @ts-expect-error not a column
  barChart.spec({ data: columns, x: 'w', y: 'v' });
  // @ts-expect-error an accessor works on rows only
  barChart.spec({ data: columns, x: () => 1, y: 'v' });
  barChart.spec({ data: [] as number[], tooltip: true });
  // @ts-expect-error a number array has no fields to name
  barChart.spec({ data: [] as number[], x: 'value' });
  // @ts-expect-error a number array has no fields to name
  barChart.spec({ data: [] as number[], y: 'value' });
  barChart.spec({ data: [] as [number, number][], tooltip: true });
  // @ts-expect-error pairs have no fields to name
  barChart.spec({ data: [] as [number, number][], series: 'x' });
  // @ts-expect-error pairs have no fields to name
  barChart.spec({ data: [] as [number, number][], x: 'x', y: 'y' });
  scatterChart.spec({ data: rows, x: 'date', y: 'api' });
  scatterChart.spec({ data: rows, y: 'lag' });
  // @ts-expect-error one y per scatter chart
  scatterChart.spec({ data: rows, y: ['api', 'lag'] });
  // @ts-expect-error not a field of the rows
  scatterChart.spec({ data: rows, x: 'nope', y: 'api' });
  scatterChart.spec({ data: rows, x: 'date', y: 'note' });
  const mixed = [] as { n: number; text: string | null; gap?: number | null; flag: boolean; at: Date }[];
  scatterChart.spec({ data: mixed, x: 'n', y: 'text' });
  scatterChart.spec({ data: mixed, x: 'n', y: 'gap' });
  scatterChart.spec({ data: mixed, x: 'n', y: d => d.text });
  // @ts-expect-error a boolean field is not a y
  scatterChart.spec({ data: mixed, x: 'n', y: 'flag' });
  // @ts-expect-error a date field is not a y
  scatterChart.spec({ data: mixed, x: 'n', y: 'at' });
  const mixedColumns = { n: [] as number[], text: [] as (string | null)[], flag: [] as boolean[] };
  scatterChart.spec({ data: mixedColumns, x: 'n', y: 'text' });
  // @ts-expect-error a boolean column is not a y
  scatterChart.spec({ data: mixedColumns, x: 'n', y: 'flag' });
  // @ts-expect-error not a field of the rows
  scatterChart.spec({ data: rows, x: 'date', y: 'nope' });
  scatterChart.spec({ data: rows, x: 'date', y: d => d.note, shape: 'tick', r: 10 });
  // @ts-expect-error not a shape
  scatterChart.spec({ data: rows, shape: 'cross' });
  // @ts-expect-error a line has no shape
  lineChart.spec({ data: rows, shape: 'tick' });
  scatterChart.spec({
    data: rows,
    x: d => {
      expectTypeOf(d).toEqualTypeOf<Row>();
      return d.date;
    },
    series: d => d.note,
  });
  scatterChart.spec({ data: columns, x: 't', y: 'v' });
  // @ts-expect-error not a column
  scatterChart.spec({ data: columns, x: 'w', y: 'v' });
  // @ts-expect-error an accessor works on rows only
  scatterChart.spec({ data: columns, x: () => 1, y: 'v' });
  scatterChart.spec({ data: [] as number[], tooltip: true });
  // @ts-expect-error a number array has no fields to name
  scatterChart.spec({ data: [] as number[], x: 'value' });
  // @ts-expect-error a number array has no fields to name
  scatterChart.spec({ data: [] as number[], y: 'value' });
  scatterChart.spec({ data: [] as [number, number][], tooltip: true });
  // @ts-expect-error pairs have no fields to name
  scatterChart.spec({ data: [] as [number, number][], series: 'x' });
  // @ts-expect-error pairs have no fields to name
  scatterChart.spec({ data: [] as [number, number][], x: 'x', y: 'y' });
  scatterChart.spec({ data: rows, r: 'api' });
  // @ts-expect-error not a field of the rows
  scatterChart.spec({ data: rows, r: 'nope' });
  // @ts-expect-error a text field is not an r
  scatterChart.spec({ data: rows, r: 'note' });
  lineChart.spec({ data: [1, null, 3] });
  // @ts-expect-error a number array with gaps has no fields to name
  lineChart.spec({ data: [1, null, 3], y: v => v });
  expectTypeOf(lineChart.spec({ data: rows })).toEqualTypeOf<Options>();
  const known = lineChart(host(), { data: rows });
  expectTypeOf(known).toEqualTypeOf<PublicChart<LineChartProps<Row[]>>>();
  expectTypeOf<Parameters<typeof known.update>[0]>().toEqualTypeOf<Partial<LineChartProps<Row[]>>>();
  expectTypeOf(areaChart(host(), { data: rows })).toEqualTypeOf<PublicChart<AreaChartProps<Row[]>>>();
  expectTypeOf(barChart(host(), { data: rows })).toEqualTypeOf<PublicChart<BarChartProps<Row[]>>>();
  expectTypeOf(scatterChart(host(), { data: rows })).toEqualTypeOf<PublicChart<ScatterChartProps<Row[]>>>();
});

test('the number format groups thousands and keeps at most two decimals', () => {
  expect(formatNumber(1234.5)).toBe('1,234.5');
  expect(formatNumber(1 / 3)).toBe('0.33');
  expect(formatNumber(12)).toBe('12');
});

test('the time title is a date when the rows are a day apart or one, else a date and time', () => {
  const utcDay = Date.UTC(2026, 10, 22);
  const utcTen = Date.UTC(2026, 10, 22, 10);
  expect(timeTitle([[utcDay, NaN, utcDay + 864e5]], true)(utcDay)).toBe('2026-11-22');
  expect(timeTitle([[utcDay, utcTen]], true)(utcTen)).toBe('2026-11-22 10:00');
  expect(timeTitle([[utcDay]], false)(utcDay)).toBe('2026-11-21');
  expect(timeTitle([[utcDay], [utcTen]], true)(utcTen)).toBe('2026-11-22 10:00');
  const localDay = new Date(2026, 10, 22).getTime();
  const localTen = new Date(2026, 10, 22, 10).getTime();
  expect(timeTitle([[localDay]], false)(localDay)).toBe('2026-11-22');
  expect(timeTitle([[localDay, localTen]], false)(localTen)).toBe('2026-11-22 10:00');
  expect(timeTitle([[localDay]], true)(localDay)).toBe('2026-11-22');
  const lmtDay = new Date(1850, 0, 1).getTime();
  expect(timeTitle([[lmtDay]], false)(lmtDay)).toBe('1850-01-01');
  const farDay = new Date(10000, 0, 1).getTime();
  expect(timeTitle([[farDay]], false)(farDay)).toBe('10000-01-01');
  const fold = [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)];
  const titles = (ts: number[], utc: boolean) => ts.map(timeTitle([ts], utc, true));
  expect(titles(fold, false)).toEqual(['2026-11-01 01:30 UTC-04:00', '2026-11-01 01:30 UTC-05:00']);
  expect(titles(fold, true)).toEqual(['2026-11-01 05:30', '2026-11-01 06:30']);
  expect(titles([fold[0]!, fold[1]! + 6e4], false)).toEqual(['2026-11-01 01:30', '2026-11-01 01:31']);
  expect(titles([fold[0]!, fold[0]! + 1e3, fold[1]!], false)).toEqual([
    '2026-11-01 01:30:00 UTC-04:00',
    '2026-11-01 01:30:01 UTC-04:00',
    '2026-11-01 01:30:00 UTC-05:00',
  ]);
  // Paris kept local mean time, UTC+00:09:21, until 1911: the minutes of the wall clock are not those of UTC.
  const paris = (ts: number[]) => ts.map(timeTitle([ts], 'Europe/Paris', true));
  const lmt = Date.UTC(1900, 0, 1);
  expect(paris([lmt + 59e3, lmt + 61e3])).toEqual(['1900-01-01 00:10:20', '1900-01-01 00:10:22']);
  expect(paris([lmt + 30e3, lmt + 45e3])).toEqual(['1900-01-01 00:09', '1900-01-01 00:10']);
});

test('the time title reads no rows when the unit settles it, and stops at the first two that are not daily', () => {
  const hourly = (n: number) => {
    const col = { reads: 0, length: n } as { reads: number; length: number; [i: number]: number };
    const start = Date.UTC(2026, 10, 22);
    return new Proxy(col, {
      get: (c, k) =>
        typeof k === 'string' && /^\d+$/.test(k) ? (c.reads++, start + Number(k) * 36e5) : c[k as 'length'],
    });
  };
  const at = Date.UTC(2026, 10, 22, 10);
  let col = hourly(1e4);
  expect(timeTitle([col], true, false, undefined, 'hour')(at)).toBe('2026-11-22 10:00');
  expect(timeTitle([col], true, false, undefined, 'day')(at)).toBe('2026-11-22');
  expect(timeTitle([col], 'Europe/Paris', true, undefined, 'month')(at)).toBe('2026-11-22');
  expect(col.reads).toBe(0);
  expect(timeTitle([col], true)(at)).toBe('2026-11-22 10:00');
  expect(col.reads).toBeLessThan(10);
  col = hourly(3);
  expect(timeTitle([col], 'Europe/Paris', true, undefined, 'hour')(at)).toBe('2026-11-22 11:00');
  expect(col.reads).toBeGreaterThanOrEqual(3);
  const days = [Date.UTC(2026, 10, 22), Date.UTC(2026, 10, 22), NaN, Date.UTC(2026, 10, 23)];
  expect(timeTitle([days], true)(days[0]!)).toBe('2026-11-22');
  expect(timeTitle([[], []], true)(days[0]!)).toBe('2026-11-22');
});

test('the band title rounds to the nearest category and clamps to the ends', () => {
  const c = ['a', 'b', 'c'];
  expect([-0.4, 0.4, -0.6, -5].map(x => bandTitle(c, x))).toEqual(['a', 'a', 'a', 'a']);
  expect([c.length - 0.6, c.length - 0.4, 9].map(x => bandTitle(c, x))).toEqual(['c', 'c', 'c']);
  expect(bandTitle(c, 1.2)).toBe('b');
});

test("theme 'auto' follows the element's computed color-scheme", () => {
  const { spy } = mockMedia(true);
  for (const [scheme, theme] of [
    ['dark', dark],
    ['only dark', dark],
    ['normal', light],
    ['light', light],
  ] as const) {
    const el = schemed(scheme);
    expect(themeOf(el, 'auto', () => {}).theme).toBe(theme);
    expect(themeOf(el, undefined, () => {}).theme).toBe(theme);
    el.remove();
  }
  expect(spy).not.toHaveBeenCalled();
});

test("theme 'auto' on 'light dark' follows prefers-color-scheme and calls back when it changes", () => {
  const { spy, flip } = mockMedia(false);
  const el = schemed('light dark');
  const seen: Theme[] = [];
  expect(themeOf(el, 'auto', t => seen.push(t)).theme).toBe(light);
  expect(spy).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
  flip(true);
  flip(false);
  expect(seen).toEqual([dark, light]);
  expect(seen[0]).toBe(dark);
  el.remove();
});

test("a media change on a page switched from 'light dark' to 'light' reports light", () => {
  const { flip } = mockMedia(false);
  const el = schemed('light dark');
  const seen: Theme[] = [];
  themeOf(el, 'auto', t => seen.push(t));
  el.style.colorScheme = 'light';
  flip(true);
  expect(seen).toEqual([light]);
  el.remove();
});

test('the media listener is removed on dispose', () => {
  const { flip, media } = mockMedia(true);
  const el = schemed('light dark');
  let calls = 0;
  const t = themeOf(el, 'auto', () => calls++);
  expect(t.theme).toBe(dark);
  expect(media.listeners.size).toBe(1);
  t.dispose();
  expect(media.listeners.size).toBe(0);
  flip(false);
  expect(calls).toBe(0);
  el.remove();
});

test("'light' and 'dark' give the singletons and a Theme object is passed through", () => {
  const el = schemed('dark');
  expect(themeOf(el, 'light', () => {}).theme).toBe(light);
  expect(themeOf(el, 'dark', () => {}).theme).toBe(dark);
  const own: Theme = { ...dark };
  expect(themeOf(el, own, () => {}).theme).toBe(own);
  el.remove();
});

test('a computed color-scheme of one word wins over a marker on the root', () => {
  marker('dark');
  for (const [scheme, theme] of [
    ['light', light],
    ['only light', light],
    ['dark', dark],
  ] as const) {
    const el = schemed(scheme);
    const t = themeOf(el, 'auto', () => {});
    expect(t.theme).toBe(theme);
    t.dispose();
    el.remove();
  }
});

test("under 'light dark' a marker wins over prefers-color-scheme, which decides again once it is gone", async () => {
  const { spy } = mockMedia(true);
  const off = marker('data-theme', 'light');
  const el = schemed('light dark');
  const seen: Theme[] = [];
  const t = themeOf(el, 'auto', th => seen.push(th));
  expect(t.theme).toBe(light);
  expect(spy).not.toHaveBeenCalled();
  off();
  await twoFrames();
  expect(seen).toEqual([dark]);
  t.dispose();
  el.remove();
});

test('dispose disconnects the watch on the root', async () => {
  const el = schemed('normal');
  let calls = 0;
  for (const prop of ['auto', 'light', { ...dark }] as const) themeOf(el, prop, () => calls++).dispose();
  marker('dark');
  await twoFrames();
  expect(calls).toBe(0);
  el.remove();
});

test('the palette is the dark one exactly on the dark theme, colors override it, and colours wrap', () => {
  expect(colorsFor(dark, undefined, 8)).toEqual(paletteDark);
  expect(colorsFor(light, undefined, 8)).toEqual(palette);
  expect(colorsFor({ ...dark }, undefined, 8)).toEqual(palette);
  expect(colorsFor(undefined, undefined, 2)).toEqual(palette.slice(0, 2));
  expect(colorsFor(dark, ['red', 'blue'], 3)).toEqual(['red', 'blue', 'red']);
  expect(colorsFor(dark, [], 1)).toEqual([paletteDark[0]]);
  expect(colorsFor(light, undefined, 9)[8]).toBe(palette[0]);
});

test('a builder passed through easyChart mounts, updates, and gives its options from spec()', () => {
  const toyChart = easyChart('line', (p: TestProps, context) => {
    const b = testBuild(p, context);
    return { ...b, options: { ...b.options, description: context.theme.text } };
  });
  const el = host();
  const props = { data: ramp(2, () => 0.5), colors: [RED], yAxis: { domain: [0, 1] as [number, number] } };
  const c = toyChart(el, props);
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  c.update({ colors: [BLUE] });
  expect(pixel(el, 50, 50)).toEqual([0, 0, 255, 255]);
  for (const theme of [undefined, 'auto'] as const) {
    const plain = toyChart.spec({ ...props, theme });
    expect(plain.description).toBe(light.text);
    expect(plain).not.toHaveProperty('theme');
  }
  const darkChart = easyChart('line', (p: TestProps, context) => {
    const b = testBuild(p, context);
    return { ...b, options: { ...b.options, theme: dark } };
  });
  for (const theme of [undefined, 'auto'] as const)
    expect(darkChart.spec({ ...props, theme }).theme).toBe(dark);
  const spec = toyChart.spec({ ...props, theme: 'dark', tooltip: true, hidden: ['b'] });
  expect(spec).toMatchObject({ width: 100, height: 100, y: { domain: [0, 1] }, theme: dark, hidden: ['b'] });
  expect(spec.marks.map(m => m.key)).toEqual(['a', 'counted']);
  expect(spec.use).toHaveLength(3);
  expect(kindsOf(spec.use![0]!)).toEqual(['fonts']);
  c.destroy();
  expect(el.childElementCount).toBe(0);
});

test('types: easyChart takes a builder only of props its kind supplies', () => {
  // @ts-expect-error no line chart gives a suffix
  easyChart('line', (p: TestProps & { suffix: string }, context) => testBuild(p, context));
  // @ts-expect-error the rows may be of any type
  easyChart('line', (p: TestProps & { data?: readonly string[] | null }, context) => testBuild(p, context));
});

test('nested data, an object or a list of roots, mounts and gives a new source only for new data, a new dataVersion or a changed length', () => {
  const root = (value: number) => ({ name: 'root', children: [{ name: 'a', value, children: [] }] });
  for (const tree of [root, (v: number) => [root(v), root(1)]]) {
    const sources: unknown[] = [];
    const data = tree(1);
    const el = host();
    const c = create<ControllerProps>(el, { data }, (p, { source: s, theme }) => {
      sources.push(s);
      return {
        options: { ...BOX, theme, description: p.description, marks: [] },
        features: null,
        use: () => [],
      };
    });
    expect(el.querySelector('canvas')).not.toBeNull();
    const update = (p: Partial<ControllerProps>) => {
      c.update(p);
      return sources.at(-1);
    };
    const first = sources[0];
    expect(update({ description: 'again', data })).toBe(first);
    expect(sources).toHaveLength(2);
    (Array.isArray(data) ? data[0]! : data).children[0]!.value = 2;
    expect(update({ data, description: 'mutated' })).toBe(first);
    const bumped = update({ dataVersion: 1 });
    expect(bumped).not.toBe(first);
    expect(update({ data: tree(2) })).not.toBe(bumped);
    expect(sources).toHaveLength(5);
    const grown = tree(3);
    const before = update({ data: grown });
    if (Array.isArray(grown)) grown.push(root(4));
    else grown.children.push({ name: 'b', value: 4, children: [] });
    const longer = update({ data: grown });
    expect(longer).not.toBe(before);
    expect(update({ data: grown, description: 'same length' })).toBe(longer);
    expect(sources).toHaveLength(8);
    c.destroy();
  }
});

test('the controller draws, merges partial props, draws new data and is gone after destroy', () => {
  const { el, c } = easy({ data: ramp(2, () => 0.5), colors: [RED], yAxis: { domain: [0, 1] } });
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  c.update({ data: ramp(2, () => 0.25) });
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 50)).not.toEqual([255, 0, 0, 255]);
  c.update({ zoom: true });
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  c.destroy();
  expect(el.childElementCount).toBe(0);
  c.update({ data: ramp(2) });
  expect(el.childElementCount).toBe(0);
});

test('an update that changes nothing sends nothing, and one of colors sends only the marks', () => {
  const props: TestProps = { data: pair(), y: ['a', 'b'], yAxis: { label: 'v' } };
  const { c } = easy(props);
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props);
  c.update({ ...props, y: ['a', 'b'], yAxis: { label: 'v' } });
  expect(spy).not.toHaveBeenCalled();
  c.update({ colors: [RED, BLUE] });
  expect(keysOf(spy)).toEqual([['marks']]);
});

test('a tooltip held by a tap stays through an update with an equal copy of the props', () => {
  const props: TestProps = { data: ramp(11), tooltip: true };
  const { el, c } = easy(props);
  tap(el, 50, 50);
  const shown = tipOf(el);
  expect(shown()).toBe(true);
  c.update({ ...props });
  expect(shown()).toBe(true);
  c.update({ colors: [RED] });
  expect(shown()).toBe(false);
});

test('unchanged data and fields keep the very same column arrays and prepare no mark again', () => {
  const props: TestProps = { data: pair(), y: ['a', 'b'] };
  const { c } = easy(props);
  const before = built.map(m => m.options as { x: unknown; y: unknown });
  const count = prepares;
  c.update({ ...props, y: ['a', 'b'] });
  c.update({ colors: [RED, BLUE] });
  built.forEach((m, i) => {
    expect((m.options as { x: unknown }).x).toBe(before[i]!.x);
    expect((m.options as { y: unknown }).y).toBe(before[i]!.y);
  });
  expect(prepares).toBe(count);

  const index = easy({ data: [3, 1, 2] }).c;
  const x = (built[0]!.options as { x: unknown }).x;
  index.update({ colors: [RED] });
  expect((built[0]!.options as { x: unknown }).x).toBe(x);
});

test('a pointer-only or onClick-only update builds nothing, reads no column and sends only that key', () => {
  let reads = 0;
  const v = (d: Record<string, number>) => (reads++, d.a);
  const { c } = easy({ data: ramp(11), x: 'x', y: [v] });
  const [r, b] = [reads, builds];
  expect(r).toBeGreaterThan(0);
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ pointer: { x: 5 } });
  c.update({ onClick: () => {} });
  expect([reads, builds]).toEqual([r, b]);
  expect(keysOf(spy)).toEqual([['pointer']]);
});

test('uncontrolled, a zoomed window and a hidden series stay through updates that send no state', async () => {
  const { el, c } = easy({ data: pair(), y: ['a', 'b'], zoom: true, legend: true });
  const spy = vi.spyOn(c.chart, 'update');
  await zoomIn(el);
  const zoomed = grabbed.view().x;
  narrower(zoomed, grabbed.domain().x);
  c.update({ colors: [RED, BLUE] });
  expect(grabbed.view().x).toEqual(zoomed);
  hideFirst(el);
  expect(grabbed.hidden()).toEqual(['a']);
  c.update({ colors: [BLUE, RED] });
  expect(grabbed.hidden()).toEqual(['a']);
  expect(grabbed.view().x).toEqual(zoomed);
  expect(spy).toHaveBeenCalledTimes(2);
  for (const [o] of spy.mock.calls)
    for (const k of ['view', 'hidden', 'selected', 'pointer']) expect(o).not.toHaveProperty(k);
});

test('controlled, view, hidden, selected and pointer reach the core and the callbacks are called', async () => {
  const [onViewChange, onHiddenChange, onPointerChange, onClick] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const { el, c } = easy({
    data: pair(),
    y: ['a', 'b'],
    zoom: true,
    legend: true,
    view: { x: [2, 6] },
    hidden: ['b'],
    pointer: { x: 5 },
    onViewChange,
    onHiddenChange,
    onPointerChange,
    onClick,
  });
  expect(grabbed.view().x).toEqual([2, 6]);
  expect(grabbed.hidden()).toEqual(['b']);
  expect(grabbed.pointer()).not.toBeNull();
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ view: { x: [3, 7] }, selected: [{ id: 'a', rows: [1] }] });
  expect(grabbed.view().x).toEqual([3, 7]);
  expect(keysOf(spy)).toEqual([['selected', 'view']]);
  c.update({ view: { x: [3, 7] }, selected: [{ id: 'a', rows: [1] }] });
  expect(spy).toHaveBeenCalledTimes(1);

  await zoomIn(el);
  expect(onViewChange).toHaveBeenCalled();
  hideFirst(el);
  expect(onHiddenChange).toHaveBeenCalled();
  hover(el, 50, 60);
  expect(onPointerChange).toHaveBeenCalled();
  click(el, 50, 60);
  expect(onClick).toHaveBeenCalled();

  const [p, q] = [prepares, paints];
  c.update({ onViewChange: vi.fn(), onHiddenChange: vi.fn(), onPointerChange: vi.fn(), onClick: vi.fn() });
  expect([prepares, paints]).toEqual([p, q]);
});

test('a feature change recreates the chart, keeps the window and the hidden series, and destroys first', async () => {
  const { el, c } = easy({ data: pair(), y: ['a', 'b'], zoom: true, legend: true });
  await zoomIn(el);
  const zoomed = grabbed.view().x;
  hideFirst(el);
  const [canvas, old] = [el.querySelector('canvas'), c.chart];
  const destroy = old.destroy.bind(old);
  let roots = -1;
  old.destroy = () => ((roots = el.childElementCount), destroy());
  c.update({ legend: { rows: 1 } });
  expect(roots).toBe(1);
  expect(c.chart).not.toBe(old);
  expect(el.childElementCount).toBe(1);
  expect(el.querySelector('canvas')).not.toBe(canvas);
  expect(grabbed.view().x).toEqual(zoomed);
  expect(grabbed.hidden()).toEqual(['a']);
  const now = c.chart;
  c.update({ legend: { rows: 1 } });
  expect(c.chart).toBe(now);
});

test('a builder error on a feature change leaves the old chart on screen and rethrows', () => {
  const el = host();
  const c = create<TestProps>(el, { data: pair(), y: ['a', 'b'] }, (p, ctx) => {
    if (p.colors) throw new Error('boom');
    return testBuild(p, ctx);
  });
  const [canvas, old] = [el.querySelector('canvas'), c.chart];
  const destroy = vi.spyOn(old, 'destroy');
  expect(() => c.update({ zoom: true, colors: [RED] })).toThrow('boom');
  expect(destroy).not.toHaveBeenCalled();
  expect(c.chart).toBe(old);
  expect(el.querySelector('canvas')).toBe(canvas);
  c.update({ zoom: true });
  expect(c.chart).not.toBe(old);
});

test('state given again after a release is sent even when it equals the last value sent', async () => {
  const { el, c } = easy({
    data: pair(),
    y: ['a', 'b'],
    zoom: true,
    legend: true,
    hidden: ['a'],
    view: { x: [2, 6] },
  });
  c.update({ hidden: undefined, view: undefined });
  hideFirst(el);
  await zoomIn(el);
  expect(grabbed.hidden()).toEqual([]);
  c.update({ hidden: ['a'], view: { x: [2, 6] } });
  expect(grabbed.hidden()).toEqual(['a']);
  expect(grabbed.view().x).toEqual([2, 6]);

  c.update({ hidden: undefined });
  c.update({ legend: { rows: 1 } });
  expect(grabbed.hidden()).toEqual(['a']);
  hideFirst(el);
  c.update({ hidden: ['a'] });
  expect(grabbed.hidden()).toEqual(['a']);
});

test('a plot error on a feature change restores the old chart, and the same features retried recreate', () => {
  const el = host();
  const c = lineChart(el, { data: [1, 2, 3] });
  const old = c.chart;
  const boom = () => {
    throw new Error('boom');
  };
  expect(() => c.update({ zoom: true, yAxis: { format: boom } })).toThrow('boom');
  expect(el.children).toHaveLength(1);
  const restored = c.chart;
  expect(restored).not.toBe(old);
  c.update({ zoom: true, yAxis: {} });
  expect(c.chart).not.toBe(restored);
  expect(el.children).toHaveLength(1);
});

test('a plot error on a feature change restores the old tooltip formatters', () => {
  const el = host();
  const c = lineChart(el, { data: [1, 2, 3], pointer: { x: 1 }, ...BOX });
  const boom = () => {
    throw new Error('boom');
  };
  expect(() => c.update({ zoom: true, yAxis: { format: boom } })).toThrow('boom');
  expect(el.children).toHaveLength(1);
  expect(tipRows(el)).toEqual(['1', 'value: 2']);
});

test('a failed restore after a plot error leaves no root behind and rethrows the plot error', () => {
  const el = host();
  let calls = 0;
  const c = create<TestProps>(el, { data: pair(), y: ['a', 'b'] }, (p, ctx) => {
    const b = testBuild(p, ctx);
    return {
      ...b,
      use: () => {
        if (!p.zoom && !calls++) return b.use();
        return [
          () => {
            throw new Error(p.zoom ? 'boom' : 'again');
          },
        ];
      },
    };
  });
  expect(() => c.update({ zoom: true })).toThrow('boom');
  expect(el.children).toHaveLength(0);
  c.destroy();
});

test('a feature factory that throws leaves the old chart on screen, and the same props retried recreate', () => {
  const el = host();
  let fail = true;
  const c = create<TestProps>(el, { data: pair(), y: ['a', 'b'] }, (p, ctx) => {
    const b = testBuild(p, ctx);
    return {
      ...b,
      use: () => {
        if (p.zoom && fail) throw new Error('boom');
        return b.use();
      },
    };
  });
  const [canvas, old] = [el.querySelector('canvas'), c.chart];
  const destroy = vi.spyOn(old, 'destroy');
  expect(() => c.update({ zoom: true })).toThrow('boom');
  expect(destroy).not.toHaveBeenCalled();
  expect(el.querySelector('canvas')).toBe(canvas);
  fail = false;
  c.update({ zoom: true });
  expect(c.chart).not.toBe(old);
});

test("a create that throws stops listening to the page's color scheme", () => {
  const { media } = mockMedia(false);
  expect(() => easy({ data: pair(), y: 'nope' }, schemed('light dark'))).toThrow(/no field "nope"/);
  expect(media.listeners.size).toBe(0);
});

test('after an x-only zoom and a recreate an automatic y still grows, and after a y-only zoom x does', async () => {
  const x = easy({ data: ramp(11), zoom: true });
  await zoomIn(x.el);
  x.c.update({ legend: true });
  x.c.update({ data: ramp(11, i => (i === 5 ? 10 : i / 10)) });
  expect(grabbed.view().y[1]).toBeGreaterThanOrEqual(10);

  const y = easy({ data: ramp(11), zoom: { axes: 'y' } });
  await zoomIn(y.el);
  narrower(grabbed.view().y, grabbed.domain().y);
  y.c.update({ legend: true });
  y.c.update({ data: ramp(21, i => i / 20) });
  expect(grabbed.view().x[1]).toBeGreaterThanOrEqual(20);
});

test('after a recreate a y fitted to the window refits to new data', async () => {
  const { el, c } = easy({ data: ramp(11, i => i), zoom: true, yAxis: { fit: 'window' } });
  await zoomIn(el);
  const xs = grabbed.view().x;
  c.update({ legend: true });
  const fitted = grabbed.view().y;
  c.update({ data: ramp(11, i => 2 * i) });
  expect(grabbed.view().x).toEqual(xs);
  expect(grabbed.view().y).not.toEqual(fitted);
  expect(grabbed.view().y[1]).toBeGreaterThanOrEqual(2 * Math.floor(xs[1]));
});

test('a y domain with one open end reaches the plot, and the x window fits that end alone', async () => {
  expect(lineChart.spec({ data: [1, 2], yAxis: { domain: [0, 'nice'] } }).y).toMatchObject({
    domain: [0, 'nice'],
  });
  const { el } = easy({
    data: ramp(11, i => 10 + i),
    zoom: true,
    yAxis: { domain: [0, 'nice'], fit: 'window' },
  });
  expect(grabbed.domain().y).toEqual([0, 20]);
  await zoomIn(el);
  narrower(grabbed.view().x, grabbed.domain().x);
  expect(grabbed.view().y[0]).toBe(0);
  expect(grabbed.view().y[1]).toBeLessThan(20);
});

test('an easy chart rejects a domain with one open end on categories, dates and a log scale', () => {
  const rows = [
    { t: 'a', d: new Date(0), v: 1, w: 2 },
    { t: 'b', d: new Date(1e9), v: 3, w: 4 },
  ];
  const open: [number, 'nice'] = [0, 'nice'];
  const timed = rows.map(({ d, v, w }) => ({ d, v, w }));
  const plain = rows.map(({ v, w }) => ({ v, w }));
  const fails: [() => unknown, string][] = [
    [
      () => lineChart.spec({ data: rows, x: 't', y: 'v', xAxis: { domain: open } }),
      'lineChart: xAxis.domain',
    ],
    [() => barChart.spec({ data: rows, x: 't', y: 'v', xAxis: { domain: open } }), 'barChart: xAxis.domain'],
    [
      () => lineChart.spec({ data: timed, x: 'd', y: 'v', xAxis: { domain: ['nice', 0] } }),
      'lineChart: xAxis.domain',
    ],
    [
      () => scatterChart.spec({ data: rows, x: 'v', y: 't', yAxis: { domain: open } }),
      'scatterChart: yAxis.domain',
    ],
    [
      () => lineChart.spec({ data: plain, x: 'v', y: 'w', yAxis: { scale: 'log', domain: [1, 'nice'] } }),
      'lineChart: yAxis.domain',
    ],
    [
      () =>
        lineChart.spec({
          data: plain,
          x: 'v',
          y: 'w',
          y2: 'v',
          y2Axis: { scale: 'log', domain: ['nice', 9] },
        }),
      'lineChart: y2Axis.domain',
    ],
    [
      () =>
        candlestickChart.spec({
          data: timed,
          x: 'd',
          open: 'v',
          high: 'w',
          low: 'v',
          close: 'w',
          xAxis: { domain: open },
        }),
      'candlestickChart: xAxis.domain',
    ],
    [
      () =>
        candlestickChart.spec({
          data: rows,
          x: 't',
          open: 'v',
          high: 'w',
          low: 'v',
          close: 'w',
          xAxis: { domain: open },
        }),
      'candlestickChart: xAxis.domain',
    ],
  ];
  for (const [f, start] of fails) expect(f).toThrow(`${start} with one open end does not apply to`);
  expect(() => lineChart.spec({ data: plain, x: 'v', y: 'w', xAxis: { domain: open } })).not.toThrow();
});

test('a recreate uses a view and hidden given in the same update over the carried ones', async () => {
  const { el, c } = easy({ data: pair(), y: ['a', 'b'], zoom: true, legend: true });
  await zoomIn(el);
  hideFirst(el);
  c.update({ zoom: false, view: { x: [1, 3] }, hidden: ['b'] });
  expect(grabbed.view().x).toEqual([1, 3]);
  expect(grabbed.hidden()).toEqual(['b']);
});

test('after a zoom reset a recreate carries no window', async () => {
  const { el, c } = easy({ data: ramp(11), zoom: true });
  await zoomIn(el);
  doubleClick(el, 50, 50);
  await nextFrame();
  expect(grabbed.view().x).toEqual(grabbed.domain().x);
  c.update({ legend: true });
  c.update({ data: ramp(21) });
  expect(grabbed.view().x).toEqual(grabbed.domain().x);
  expect(grabbed.view().x[1]).toBeGreaterThanOrEqual(20);
});

test('data is read again for a new array, a new length or a new dataVersion, and keeps the window', async () => {
  let reads = 0;
  const v = (d: Record<string, number>) => (reads++, d.a);
  const data = ramp(11);
  const { el, c } = easy({ data, x: 'x', y: [v], zoom: true });
  let seen = reads;
  const more = () => reads > seen && ((seen = reads), true);
  c.update({ data: [...data] });
  expect(more()).toBe(true);
  data.push({ x: 11, a: 1 });
  c.update({ data });
  expect(more()).toBe(true);
  data[0]!.a = 5;
  c.update({ data });
  expect(more()).toBe(false);
  c.update({ data, dataVersion: 1 });
  expect(more()).toBe(true);

  await zoomIn(el);
  const zoomed = grabbed.view().x;
  c.update({ data: ramp(11) });
  expect(grabbed.view().x).toEqual(zoomed);
});

test('a dataVersion bump redraws borrowed columns written in place', () => {
  const data = { x: new Float64Array([0, 5, 10]), y: new Float64Array([0, 1, 0]) };
  const { el, c } = easy({ data, colors: [RED] });
  data.y.set([0, 1, 4]);
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ data });
  expect(spy).not.toHaveBeenCalled();
  c.update({ data, dataVersion: 1 });
  expect(grabbed.domain().y[1]).toBeGreaterThanOrEqual(4);
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
});

test('a length change of length-tracking typed columns redraws them', () => {
  type Resizable = ArrayBuffer & { resize(bytes: number): void };
  const Buffer = ArrayBuffer as unknown as new (bytes: number, o: { maxByteLength: number }) => Resizable;
  const grow = (v: number[]) => {
    const a = new Float64Array(new Buffer(v.length * 8, { maxByteLength: 64 }));
    a.set(v);
    return a;
  };
  const data = { x: grow([0, 5, 10]), y: grow([0, 1, 0]) };
  const { c } = easy({ data });
  (data.x.buffer as Resizable).resize(32);
  (data.y.buffer as Resizable).resize(32);
  data.x[3] = 15;
  data.y[3] = 4;
  c.update({ data });
  expect(grabbed.domain().x[1]).toBeGreaterThanOrEqual(15);
});

test('a dataVersion bump redraws borrowed columns passed in a new wrapper object', () => {
  const [x, y] = [new Float64Array([0, 5, 10]), new Float64Array([0, 1, 0])];
  const { el, c } = easy({ data: { x, y }, colors: [RED] });
  y.set([0, 1, 4]);
  c.update({ data: { x, y }, dataVersion: 1 });
  expect(grabbed.domain().y[1]).toBeGreaterThanOrEqual(4);
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
});

test('a view given as a prop and then dropped is carried by a recreate', () => {
  const { c } = easy({ data: ramp(11), zoom: true, view: { x: [2, 6] } });
  c.update({ view: undefined });
  c.update({ legend: true });
  expect(grabbed.view().x).toEqual([2, 6]);
  c.update({ view: { x: [3, 7] } });
  c.update({ view: undefined });
  c.update({ legend: { rows: 1 } });
  expect(grabbed.view().x).toEqual([3, 7]);
});

test.each([
  ['the class dark on html', 'dark', undefined, 'html'],
  ['the class dark on body', 'dark', undefined, 'body'],
  ['data-theme', 'data-theme', 'dark', 'html'],
  ['data-mantine-color-scheme', 'data-mantine-color-scheme', 'dark', 'html'],
] as const)(
  "theme 'auto' follows %s with no update, and turns light again when it goes",
  async (_, name, value, on) => {
    const { c } = easy({ data: pair(), y: ['a', 'b'] });
    expect(grabbed.theme()).toBe(light);
    const off = marker(name, value, on === 'html' ? document.documentElement : document.body);
    await twoFrames();
    expect(grabbed.theme()).toBe(dark);
    expect(built[0]!.color).toBe(paletteDark[0]);
    off();
    await twoFrames();
    expect(grabbed.theme()).toBe(light);
    expect(built[0]!.color).toBe(palette[0]);
    c.destroy();
  },
);

test("a variable redefined under .dark is read again on the switch, with 'light', a Theme object and one object shared by two charts", async () => {
  switched();
  const shared = { ...light };
  const themes: Base['theme'][] = [light, 'light', { ...light }, shared, shared];
  const charts = themes.map(theme =>
    lineChart(host(), { ...BOX, data: BOTH, y: ['sun', 'rain'], colors: ['var(--s)'], theme }),
  );
  const first = charts.map(c => c.chart);
  const swatches = () =>
    charts.map(
      c => getComputedStyle(entriesOf(c.chart.overlay.parentElement!)[0]!.firstElementChild!).backgroundColor,
    );
  expect(new Set(swatches())).toEqual(new Set(['rgb(0, 255, 0)']));
  marker('dark');
  await twoFrames();
  expect(new Set(swatches())).toEqual(new Set(['rgb(0, 0, 255)']));
  expect(charts.map(c => c.chart)).toEqual(first);
  for (const c of charts) c.destroy();
});

test('several changes on the root in one frame repaint once, a change of no colour repaints nothing, and destroy stops the watch', async () => {
  switched();
  const { el, c } = easy({
    data: ramp(2, () => 0.5),
    colors: ['var(--s)'],
    theme: 'light',
    yAxis: { domain: [0, 1] },
  });
  const whys: string[] = [];
  grabbed.onPaint((draw, why) => (whys.push(why), draw()));
  const update = vi.spyOn(c.chart, 'update');
  marker('dark');
  await Promise.resolve();
  marker('data-other', '1');
  await Promise.resolve();
  marker('data-again', '1', document.body);
  await twoFrames();
  expect(update).toHaveBeenCalledTimes(1);
  expect(whys).toHaveLength(1);
  expect(pixel(el, 50, 50)).toEqual([0, 0, 255, 255]);
  marker('data-unrelated', '1');
  await twoFrames();
  expect(whys).toHaveLength(1);
  c.destroy();
  update.mockClear();
  marker('light');
  await twoFrames();
  expect(update).not.toHaveBeenCalled();
});

test('no data, null and [] draw an empty frame, and later data draws', () => {
  for (const props of [{}, { data: null }, { data: [] }] satisfies TestProps[]) {
    const { el, c } = easy(props);
    expect(el.querySelector('canvas')).not.toBeNull();
    expect(grabbed.listed()).toHaveLength(0);
    c.update({ data: ramp(2, () => 0.5), colors: [RED], yAxis: { domain: [0, 1] } });
    expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  }
});

test("theme 'auto' follows a media change with the theme and its palette, and destroy stops listening", () => {
  const { flip, media } = mockMedia(false);
  const { c } = easy({ data: pair(), y: ['a', 'b'] }, schemed('light dark'));
  expect(grabbed.theme()).toBe(light);
  const spy = vi.spyOn(c.chart, 'update');
  flip(true);
  expect(keysOf(spy)).toEqual([['marks', 'theme']]);
  expect(grabbed.theme()).toBe(dark);
  expect(built[0]!.color).toBe(paletteDark[0]);
  c.destroy();
  expect(media.listeners.size).toBe(0);
});

test('an easy chart animates and dims the rest on hover unless told not to', () => {
  const data = days(5, () => ({ api: 0.5, web: 0.25 }));
  const lively = lineChart.spec({ data });
  const still = lineChart.spec({ data, animate: false, dim: false });
  expect(lively.dim).toBe(0.3);
  expect(still.dim).toBe(1);
  expect(lineChart.spec({ data, dim: 0.6 }).dim).toBe(0.6);
  expect(lively.use!.length).toBe(still.use!.length + 1);
});

test('lineChart guesses the fields and draws two lines with a legend and an x tooltip', () => {
  const el = host();
  const data = days(5, () => ({ api: 0.5, web: 0.25 }));
  lineChart(el, { data, ...BOX, yAxis: { domain: [0, 1] } });
  expect(shows(el, palette[0]!)).toBe(true);
  expect(shows(el, palette[1]!)).toBe(true);
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['api', 'web']);
  const spec = lineChart.spec({ data });
  expect(spec.x).toMatchObject({ label: 'date', utc: true });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['Jan 3, 2024', 'api: 0.5', 'web: 0.25']);
});

test("lineChart's box writes each row's label and value in two cells; the live region and the table read the same values", async () => {
  const el = host();
  lineChart(el, {
    data: days(5, () => ({ api: 0.5, web: 0.25 })),
    ...BOX,
    table: true,
    yAxis: { domain: [0, 1] },
  });
  hover(el, 50, 50);
  expect(tipRowsOf(el).map(r => [...r.children].map(c => c.textContent))).toEqual([
    [],
    ['api', '0.5'],
    ['web', '0.25'],
  ]);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['Jan 1, 2024', 'api: 0.5', 'web: 0.25']);
  expect(tipLines(el)).toEqual(said(el));
  viewData(el).click();
  expect(dataOf(el)!.body[0]).toEqual(['2024-01-01', '0.5', '0.25']);
});

test('lineChart.spec gives the options plot() draws the same, with keys and labels and no auto theme', () => {
  const props = { data: days(5, i => ({ api: i, web: 4 - i })), ...BOX };
  const a = host();
  const b = host();
  lineChart(a, props);
  const spec = lineChart.spec(props);
  plot(b, spec);
  expect(drawn(a)).toBe(drawn(b));
  expect(spec.marks.map(m => [m.key, m.label])).toEqual([
    ['series:api', 'api'],
    ['series:web', 'web'],
  ]);
  expect(lineChart.spec({ ...props, theme: 'auto' })).not.toHaveProperty('theme');
  expect(spec).not.toHaveProperty('theme');
  expect(spec.marks.map(m => m.color)).toEqual(palette.slice(0, 2));
  expect(lineChart.spec({ ...props, theme: 'dark' })).toMatchObject({ theme: dark });
});

test('lineChart: one series has no legend, a number array is "value", and the features follow the props', async () => {
  const one = host();
  lineChart(one, { data: days(3, i => ({ api: i })), ...BOX });
  expect(entriesOf(one)).toEqual([]);

  const numbers = host();
  lineChart(numbers, { data: [1, 2, 3], ...BOX, yAxis: { domain: [0, 4] } });
  expect(lineChart.spec({ data: [1, 2, 3] }).marks.map(m => m.label)).toEqual(['value']);
  hover(numbers, 50, 50);
  expect(tipRows(numbers)).toEqual(['1', 'value: 2']);

  const data = days(3, i => ({ api: i, web: i + 1 }));
  const off = host();
  lineChart(off, { data, ...BOX, legend: false, tooltip: false });
  hover(off, 50, 50);
  expect(entriesOf(off)).toEqual([]);
  expect(tipRows(off)).toBeUndefined();

  const many = host();
  const long = Array.from({ length: 60 }, (_, i) => ({ s: `series ${i % 30}`, x: i % 2, v: 0.5 }));
  lineChart(many, { data: long, series: 's', width: 300, height: 600, legend: { rows: 1 } });
  expect(new Set(entriesOf(many).map(s => s.parentElement)).size).toBe(1);

  const yAfterZoom = async (zoom: Axes['zoom']) => {
    const onViewChange = vi.fn();
    const el = host();
    lineChart(el, { data, ...BOX, zoom, onViewChange });
    await zoomIn(el);
    return onViewChange.mock.calls.at(-1)![0].y;
  };
  narrower(await yAfterZoom({ axes: 'xy' }), await yAfterZoom(true));
});

test('lineChart: a legend appears when an update brings a second series, by recreating the chart', () => {
  const el = host();
  const c = lineChart(el, BOX);
  const canvas = el.querySelector('canvas');
  expect(entriesOf(el)).toEqual([]);
  c.update({ data: days(3, i => ({ api: i, web: i + 1 })) });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['api', 'web']);
  expect(el.querySelector('canvas')).not.toBe(canvas);
});

test('lineChart x kinds: text is a band axis with a clamped nearest-category title, numbers and the index are linear', () => {
  const data = ['a', 'b', 'c'].map(name => ({ name, v: 0.5 }));
  const spec = lineChart.spec({ data });
  expect(spec.x).toMatchObject({ label: 'name', categories: ['a', 'b', 'c'] });
  const ticked = host();
  lineChart(ticked, { data, width: 300, height: 200 });
  expect(ticked.textContent).toContain('abc');

  const el = host();
  lineChart(el, { data, ...BOX });
  const titleAt = (px: number) => (hover(el, px, 50), tipRows(el)![0]);
  const px = (x: number) => ((x + 0.5) * 100) / 3;
  expect(titleAt(px(1))).toBe('b');
  expect(titleAt(px(1.4))).toBe('b');
  expect(titleAt(px(1.6))).toBe('c');
  expect(titleAt(0.5)).toBe('a');
  expect(titleAt(99.5)).toBe('c');

  const numeric = lineChart.spec({ data: [0, 5, 9].map(t => ({ t, v: t * 2 })) }).x!;
  expect(numeric).toMatchObject({ label: 't', domain: ['nice', -Infinity] });
  expect(numeric).not.toHaveProperty('categories');
  expect(numeric).not.toHaveProperty('utc');
  const index = lineChart.spec({ data: [1, 2, 3] }).x!;
  expect(index).toMatchObject({ label: '', domain: ['nice', -Infinity] });
  expect(index).not.toHaveProperty('categories');
  for (const x of [numeric, index]) expect(x.scale!(x, () => [0, 11])).toMatchObject({ lo: 0, hi: 11 });
});

test('lineChart over categories reads its values between columns as before its title took the column, on a log y too', () => {
  const data = ['a', 'b', 'c'].map((name, i) => ({ name, v: 10 ** i, w: i + 1 }));
  const px = (x: number) => ((x + 0.5) * 100) / 3;
  const read = (yAxis?: { scale: 'log' }) => {
    const el = host();
    lineChart(el, { data, ...BOX, curve: 'linear', tooltip: { snap: x => x }, ...(yAxis && { yAxis }) });
    return [1, 1.4, 1.6].map(x => (hover(el, px(x), 50), tipRows(el)));
  };
  expect(read()).toEqual([
    ['b', 'v: 10', 'w: 2'],
    ['b', 'v: 46', 'w: 2.4'],
    ['c', 'v: 64', 'w: 2.6'],
  ]);
  expect(read({ scale: 'log' })).toEqual([
    ['b', 'v: 10', 'w: 2'],
    ['b', 'v: 25.12', 'w: 2.35'],
    ['c', 'v: 39.81', 'w: 2.55'],
  ]);
});

test('lineChart: the tooltip follows new categories and a new y format without a recreate', () => {
  const el = host();
  const rows = (names: string[]) => names.map(name => ({ name, v: 0.5 }));
  const c = lineChart(el, { data: rows(['a', 'b', 'c']), ...BOX });
  const chart = c.chart;
  c.update({ data: rows(['p', 'q', 'r']) });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['q', 'v: 0.5']);
  c.update({ yAxis: { format: v => `${v * 100}%` } });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['q', 'v: 50%']);
  expect(c.chart).toBe(chart);
});

test('lineChart identity: an equal copy sends nothing; categories and formats stay the same objects', () => {
  const format = (v: number) => `${v}`;
  const props = { data: ['a', 'b'].map(name => ({ name, v: 1 })), xAxis: { label: 'n' }, yAxis: { format } };
  const { c, seen } = builds_(props);
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ ...props, xAxis: { label: 'n' }, yAxis: { format } });
  expect(spy).not.toHaveBeenCalled();
  c.update({ colors: [RED] });
  c.update({ colors: [BLUE] });
  expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
  const [first, last] = [seen[0]!, seen.at(-1)!];
  expect((last.x as BandAxis).categories).toBe((first.x as BandAxis).categories);
  expect(last.y!.format).toBe(format);
  expect(first.y!.format).toBe(format);
});

test('lineChart sorts rows by x, stably, and keeps the sorted and per-series arrays across updates', () => {
  const sorted = days(6, i => ({ v: (i * 7) % 5 }));
  const props = (data: typeof sorted) => ({ data, ...BOX });
  const a = host();
  const b = host();
  const c = host();
  lineChart(a, props(sorted));
  lineChart(b, props([...sorted].reverse()));
  lineChart(c, props([3, 0, 5, 1, 4, 2].map(i => sorted[i]!)));
  expect(drawn(b)).toBe(drawn(a));
  expect(drawn(c)).toBe(drawn(a));

  const ties = lineChart.spec({
    data: [
      { x: 1, v: 5 },
      { x: 0, v: 1 },
      { x: 1, v: 7 },
    ],
  });
  expect(Array.from(optionsOf(ties.marks[0]!).x)).toEqual([0, 1, 1]);
  expect(Array.from(optionsOf(ties.marks[0]!).y)).toEqual([1, 5, 7]);

  const shuffled = builds_({ data: [...sorted].reverse() });
  shuffled.c.update({ colors: [RED] });
  const [s0, s1] = shuffled.seen.map(o => optionsOf(o.marks[0]!));
  expect(s1!.x).toBe(s0!.x);
  expect(s1!.y).toBe(s0!.y);

  const long = [
    { s: 'a', x: 2, v: 1 },
    { s: 'b', x: 1, v: 2 },
    { s: 'a', x: 0, v: 3 },
    { s: 'b', x: 0, v: 4 },
  ];
  const grouped = builds_({ data: long, series: 's' });
  grouped.c.update({ colors: [RED, BLUE] });
  const [g0, g1] = grouped.seen.map(o => o.marks.map(m => optionsOf(m)));
  for (const i of [0, 1]) {
    expect(g1![i]!.x).toBe(g0![i]!.x);
    expect(g1![i]!.y).toBe(g0![i]!.y);
  }
});

test('lineChart axis props reach the axes by x kind, and the chart props reach plot()', () => {
  const xFormat = (v: number) => `x${v}`;
  const yFormat = (v: number) => `${v} ms`;
  const numeric = lineChart.spec({
    data: [0, 5, 9].map(t => ({ t, v: t })),
    xAxis: { label: 'T', domain: [0, 10], step: 2, format: xFormat },
  });
  expect(numeric.x).toEqual(ticked({ label: 'T', domain: [0, 10], format: xFormat }, { step: 2 }));

  const timed = lineChart.spec({
    data: days(3, i => ({ v: i })),
    xAxis: { label: 'D', domain: [0, 1e9], format: xFormat, utc: false, unit: 'day', every: 2, step: 5 },
  });
  expect(timed.x).toMatchObject({
    label: 'D',
    domain: [0, 1e9],
    format: xFormat,
    utc: false,
    unit: 'day',
    every: 2,
  });
  for (const k of ['step', 'tickStep']) expect(timed.x).not.toHaveProperty(k);

  const yAxis = { label: 'Y', domain: [0, 2] as [number, number], step: 0.5, format: yFormat };
  const spec = lineChart.spec({
    data: [0, 1, 2].map(t => ({ t, v: 1 })),
    yAxis,
    colors: [RED],
    curve: 'step',
    join: true,
    width: 120,
    height: 80,
    margin: ZERO,
    description: 'Latency',
  });
  const { step, ...stepless } = yAxis;
  expect(spec.y).toEqual(ticked(stepless, { step }));
  expect(optionsOf(spec.marks[0]!)).toMatchObject({ color: RED, curve: 'step', join: true });
  expect(spec).toMatchObject({ width: 120, height: 80, margin: ZERO, description: 'Latency' });

  const el = host();
  lineChart(el, { data: [0, 1, 2].map(t => ({ t, v: 1 })), yAxis, ...BOX, description: 'Latency' });
  expect(el.innerHTML).toContain('Latency');
  const root = el.firstElementChild!.getBoundingClientRect();
  expect([root.width, root.height]).toEqual([100, 100]);
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 1 ms']);
});

test('lineChart long data draws a line per series over its own x; a missing y is a gap that join bridges', () => {
  const long = [
    { s: 'a', x: 0, v: 1 },
    { s: 'a', x: 1, v: 2 },
    { s: 'b', x: 1, v: 3 },
    { s: 'a', x: 2, v: 1 },
    { s: 'b', x: 3, v: 4 },
  ];
  const spec = lineChart.spec({ data: long, series: 's' });
  expect(spec.marks.map(m => [m.label, Array.from(optionsOf(m).x)])).toEqual([
    ['a', [0, 1, 2]],
    ['b', [1, 3]],
  ]);

  const data = [1.2, 1.2, null, 1.2, 1.2].map((v, t) => ({ t, v }));
  const props = { data, ...BOX, grid: false, yAxis: { domain: [0, 2] as [number, number] } };
  const gap = host();
  lineChart(gap, props);
  expect(pixel(gap, 10, 40)[3]).toBeGreaterThan(0);
  expect(pixel(gap, 50, 40)[3]).toBe(0);
  const joined = host();
  lineChart(joined, { ...props, join: true });
  expect(pixel(joined, 50, 40)[3]).toBeGreaterThan(0);
});

test('one areaChart fades from its edge to zero, either side of it, under a 2 px edge, on light and dark', () => {
  for (const theme of ['light', 'dark'] as const) {
    const up = host();
    areaChart(up, {
      ...BOX,
      theme,
      colors: [RED],
      legend: false,
      data: days(5, () => ({ v: 0.5 })),
      yAxis: { domain: [0, 1] },
    });
    expect(pixel(up, 50, 50), theme).toEqual([255, 0, 0, 255]);
    expect(pixel(up, 50, 53)[3]).toBeGreaterThan(110);
    expect(pixel(up, 50, 53)[3]).toBeLessThan(130);
    expect(pixel(up, 50, 97)[3]).toBeGreaterThan(28);
    expect(pixel(up, 50, 97)[3]).toBeLessThan(42);
    expect(pixel(up, 50, 25)[3]).toBe(0);
  }
  const down = host();
  areaChart(down, { ...BOX, colors: [RED], data: days(5, () => ({ v: -0.5 })), yAxis: { domain: [-1, 0] } });
  expect(pixel(down, 50, 50)).toEqual([255, 0, 0, 255]);
  expect(pixel(down, 50, 47)[3]).toBeGreaterThan(110);
  expect(pixel(down, 50, 3)[3]).toBeLessThan(42);
  expect(pixel(down, 50, 75)[3]).toBe(0);
});

test("an areaChart edge keeps its outer half past a margin at its domain ends; a plain sparkline keeps 0.18.1's plot, filled to every canvas edge, its edge cut at the plot, and one with room keeps it whole", () => {
  const edge = (el: HTMLElement) => tall(columnOf(el, 50), RED) / devicePixelRatio;
  const props = { ...BOX, colors: [RED], legend: false };
  const top = host();
  areaChart(top, {
    ...props,
    margin: { ...ZERO, top: 10 },
    data: days(5, () => ({ v: 1 })),
    yAxis: { domain: [0, 1] },
  });
  expect(edge(top)).toBe(2);
  const bottom = host();
  areaChart(bottom, {
    ...props,
    margin: { ...ZERO, bottom: 10 },
    data: days(5, () => ({ v: -1 })),
    yAxis: { domain: [-1, 0] },
  });
  expect(edge(bottom)).toBe(2);
  const spark = host();
  areaChart(spark, {
    width: 100,
    height: 100,
    animate: false,
    sparkline: true,
    colors: [RED],
    data: [3, 3, 3],
  });
  expect(edge(spark)).toBe(1);
  expect(Math.min(pixel(spark, 0, 99)[3]!, pixel(spark, 99, 99)[3]!)).toBeGreaterThan(0);
  // Where the plot already has room, from a margin on every side or a dot of 1 px or more, the edge is whole.
  const sparked = {
    width: 100,
    height: 100,
    animate: false,
    sparkline: true,
    colors: [RED],
    data: [3, 3, 3],
  };
  const at25 = (el: HTMLElement) => tall(columnOf(el, 25), RED) / devicePixelRatio;
  for (const [extra, want] of [
    [{ margin: { ...ZERO, top: 10 } }, 2],
    [{ margin: ZERO }, 1],
    [{ margin: { top: 10 } }, 1],
    [{ sparkline: { last: true } }, 2],
    [{ sparkline: { last: false } }, 1],
    [{ points: { r: 1 } }, 2],
    [{ points: { r: 0 } }, 1],
  ] as const) {
    const el = host();
    areaChart(el, { ...sparked, ...extra });
    expect(at25(el), JSON.stringify(extra)).toBe(want);
  }
  const corners = (el: HTMLElement, y: number) => [pixel(el, 0, y)[3]!, pixel(el, 119, y)[3]!];
  const cases: [(el: HTMLElement) => unknown, number][] = [
    [el => areaChart(el, { ...TILE, sparkline: true, data: [2, 5, 3] }), 31],
    [el => areaChart(el, { ...TILE, sparkline: true, data: [-2, -5, -3] }), 0],
    [el => areaChart(el, { ...TILE, sparkline: true, data: [0, 5, 0] }), 31],
    [el => areaChart(el, { ...TILE, sparkline: true, data: SPARK, x: 'x', y: ['a', 'b'] }), 31],
  ];
  for (const [make, y] of cases) {
    const el = host();
    make(el);
    const { box, edges } = inkOf(el);
    expect(box, String(make)).toEqual(edges);
    expect(Math.min(...corners(el, y)), String(make)).toBeGreaterThan(0);
  }
  // The last dot keeps its own margin and stays whole; the plot stays where the dot puts it, and the edge reaches past it.
  const dotted = host();
  areaChart(dotted, { ...TILE, data: [2, 5, 3], sparkline: { last: true } });
  expect(inkOf(dotted).box).toEqual([2, 2, 119, 28]);
  const stacked = host();
  areaChart(stacked, { ...TILE, sparkline: true, data: SPARK, x: 'x', y: ['a', 'b'], stack: true });
  expect(Math.min(...corners(stacked, 31))).toBeGreaterThan(0);
  const toggled = host();
  const c = areaChart(toggled, {
    ...props,
    margin: { ...ZERO, top: 10 },
    data: days(5, () => ({ v: 1 })),
    yAxis: { domain: [0, 1] },
  });
  c.update({ sparkline: true });
  expect(edge(toggled)).toBe(2);
  c.update({ sparkline: false });
  expect(edge(toggled)).toBe(2);
  const fresh = (p: object) => {
    const f = host();
    areaChart(f, p as never);
    return drawn(f);
  };
  const live = host();
  const s = areaChart(live, sparked);
  let now: Record<string, unknown> = sparked;
  for (const change of [
    { margin: { ...ZERO, top: 10 } },
    { margin: undefined },
    { sparkline: { last: true } },
    { sparkline: true },
    { points: { r: 1 } },
    { points: { r: 0 } },
    { points: undefined },
    { sparkline: false },
    { sparkline: true },
  ]) {
    s.update(change as never);
    now = { ...now, ...change };
    expect(drawn(live), JSON.stringify(change)).toBe(fresh(now));
  }
});

test('an areaChart with no rows, one row, zeros, gaps, steps or join builds and draws its edge where it has one', () => {
  for (const data of [[], [3], [0, 0, 0], [1, null, 2, 3], [-1, 2, -3]]) {
    for (const extra of [{}, { curve: 'step' as const }, { join: true }]) {
      const el = host();
      expect(
        () => areaChart(el, { ...BOX, colors: [RED], data, ...extra }),
        JSON.stringify([data, extra]),
      ).not.toThrow();
    }
  }
  const el = host();
  areaChart(el, { ...BOX, colors: [RED], data: [1, null, 1, 1], join: false, yAxis: { domain: [0, 2] } });
  expect(columnOf(el, 90).some(p => isColor(p, RED))).toBe(true);
});

test('overlapping areas fill flat at 0.35 under a full 2 px edge; stacked ones stay solid with no edge; the legend keeps the plain colour', () => {
  const data = days(5, () => ({ a: 0.75, b: 0.25 }));
  const props = {
    ...BOX,
    grid: false,
    colors: [RED, BLUE],
    data,
    yAxis: { domain: [0, 1] as [number, number] },
  };
  const two = host();
  areaChart(two, { ...props, legend: false });
  expect(pixel(two, 50, 25)).toEqual([255, 0, 0, 255]);
  expect(pixel(two, 50, 75)).toEqual([0, 0, 255, 255]);
  expect(near(pixel(two, 50, 30), [255, 0, 0, 89])).toBe(true);
  expect(near(pixel(two, 50, 70), [255, 0, 0, 89])).toBe(true);
  expect(pixel(two, 50, 90)[3]).toBeGreaterThan(89);
  expect(pixel(two, 50, 90)[3]).toBeLessThan(255);

  const stacked = host();
  areaChart(stacked, { ...props, legend: false, stack: true });
  const column = columnOf(stacked, 50);
  expect(column.filter(p => p[3]! > 0 && p[3]! < 250)).toEqual([]);
  // @ts-expect-error stacking is for areas
  lineChart.spec({ data, stack: true });

  const legend = host();
  areaChart(legend, props);
  expect(entriesOf(legend).map(e => getComputedStyle(e.firstElementChild!).backgroundColor)).toEqual([
    'rgb(255, 0, 0)',
    'rgb(0, 0, 255)',
  ]);
});

test('areaChart update between one and two areas, and to stacked and back, draws each as built fresh', () => {
  const start = {
    ...BOX,
    data: days(5, i => ({ a: 0.25 + i / 10, b: 0.25 })),
    y: 'a',
    yAxis: { domain: [0, 1] },
  };
  const fresh = (p: object) => {
    const f = host();
    areaChart(f, p as never);
    return drawn(f);
  };
  const el = host();
  const c = areaChart(el, start as never);
  let props: Record<string, unknown> = start;
  for (const change of [
    { y: ['a', 'b'] },
    { y: 'a' },
    { y: ['a', 'b'], stack: true },
    { stack: undefined },
    { y: 'a' },
  ]) {
    c.update(change as never);
    props = { ...props, ...change };
    expect(drawn(el), JSON.stringify(change)).toBe(fresh(props));
  }
});

test('an areaChart fits its y axis to include zero, positive, negative and as a sparkline', () => {
  const y = (p: object) => internalsOf(areaChart(host(), { ...BOX, ...p } as never)).domain().y;
  for (const sparkline of [false, true]) {
    expect(y({ data: [2, 5, 3], sparkline })[0]).toBeLessThanOrEqual(0);
    expect(y({ data: [-2, -5, -3], sparkline })[1]).toBeGreaterThanOrEqual(0);
  }
});

test('areaChart stack: true lays the second on the first, hiding the first re-lays it, and the tooltip shows own values', () => {
  const el = host();
  const props = { data: days(5, () => ({ a: 0.25, b: 0.5 })), ...BOX, height: 200 };
  areaChart(el, { ...props, stack: true, colors: [RED, BLUE], yAxis: { domain: [0, 1] } });
  const before = columnOf(el, 50);
  const [a, b] = [tall(before, RED), tall(before, BLUE)];
  expect(b / a).toBeCloseTo(2, 1);
  expect(before.findLastIndex(p => near(p, [...rgb(BLUE), 255]))).toBeLessThan(
    before.findIndex(p => near(p, [...rgb(RED), 255])),
  );
  hover(el, 50, 150);
  expect(tipRows(el)).toEqual(['Jan 3, 2024', 'a: 0.25', 'b: 0.5']);
  hideFirst(el);
  const after = columnOf(el, 50);
  expect(tall(after, RED)).toBe(0);
  expect(Math.abs(tall(after, BLUE) - b)).toBeLessThanOrEqual(2);
  expect(after.findLastIndex(p => p[3]! > 0)).toBe(before.findLastIndex(p => p[3]! > 0));
  expect(areaChart.spec({ ...props, stack: true }).marks.map(m => areaOptions(m).alpha)).toEqual([
    undefined,
    undefined,
  ]);
});

test('areaChart stacks long data over the sorted union of x, a missing value stacking as zero', () => {
  const long = [
    { s: 'b', x: 2, v: 0.5 },
    { s: 'a', x: 1, v: 0.25 },
    { s: 'a', x: 0, v: 0.25 },
    { s: 'b', x: 0, v: 0.5 },
    { s: 'a', x: 2, v: 0.25 },
  ];
  const spec = areaChart.spec({ data: long, series: 's', stack: true });
  const [b, a] = spec.marks.map(m => areaOptions(m));
  expect(spec.marks.map(m => m.label)).toEqual(['b', 'a']);
  expect(Array.from(a!.x)).toEqual([0, 1, 2]);
  expect(b!.x).toBe(a!.x);
  expect(Array.from(a!.y)).toEqual([0.25, 0.25, 0.25]);
  expect(Array.from(b!.y)).toEqual([0.5, Number.NaN, 0.5]);
  expect(b!.stack).toBe(a!.stack);

  const el = host();
  areaChart(el, {
    data: long,
    series: 's',
    stack: true,
    colors: [BLUE, RED],
    legend: false,
    ...BOX,
    yAxis: { domain: [0, 1] },
  });
  const column = columnOf(el, 50);
  expect(tall(column, BLUE)).toBeLessThanOrEqual(2 * devicePixelRatio);
  expect(tall(column, RED) / column.length).toBeCloseTo(0.25, 1);
  expect(tall(columnOf(el, 1), BLUE) / column.length).toBeCloseTo(0.5, 1);

  const { c, seen } = builds_({ data: long, series: 's', stack: true }, host(), 'area');
  c.update({ colors: [RED, BLUE] });
  const [s0, s1] = seen.map(o => o.marks.map(m => areaOptions(m)));
  for (const i of [0, 1]) {
    expect(s1![i]!.x).toBe(s0![i]!.x);
    expect(s1![i]!.y).toBe(s0![i]!.y);
  }
});

test('areaChart keeps its marks for a label-only update and builds them again for colors, stack and data', () => {
  const data = days(5, () => ({ a: 0.25, b: 0.5 }));
  const { c, seen } = builds_({ data, stack: true }, host(), 'area');
  const marks = () => seen.at(-1)!.marks;
  const first = marks();
  c.update({ yAxis: { label: 'share' } });
  expect(marks()).toBe(first);
  for (const p of [{ colors: [RED, BLUE] }, { stack: false }, { data: [...data] }]) {
    const before = marks();
    c.update(p);
    expect(marks()).not.toBe(before);
  }
});

test("lineChart takes xAxis.step, yAxis.step and y2Axis.step, with y2Axis.align 'zero' too, and draws the stepped ticks", () => {
  const data = [0, 4, 9].map(t => ({ t, v: t - 2, w: t * 10 }));
  const onLayout = vi.fn<(layout: Layout) => void>();
  lineChart(host(), {
    data,
    y: 'v',
    y2: 'w',
    ...BOX,
    height: 300,
    xAxis: { step: 3 },
    yAxis: { step: 3 },
    y2Axis: { step: 40, align: 'zero' },
    onLayout,
  });
  const { x, y, y2, yPx } = onLayout.mock.lastCall![0];
  expect(x!.ticks.map(t => t.value)).toEqual([0, 3, 6, 9]);
  expect([y!.domain, y!.ticks.map(t => t.value)]).toEqual([
    [-3, 9],
    [-3, 0, 3, 6, 9],
  ]);
  expect(y2!.ticks.map(t => t.value)).toEqual([-40, 0, 40, 80, 120]);
  expect(yPx!(0, 'y2')).toBeCloseTo(yPx!(0));
  expect(() => lineChart.spec({ data, y: 'v', xAxis: { step: 3, ticks: [1] } })).toThrow(
    'lineChart: xAxis.ticks does not apply with step',
  );
});

test('integer and maxTicks tick the number axes of an easy chart, at build and on update, at any height', () => {
  const rows = (top: number) => [0, top / 2, top].map((v, i) => ({ t: `t${i}`, n: i, v, w: v }));
  const onLayout = vi.fn<(layout: Layout) => void>();
  const values = (k: 'x' | 'y' | 'y2') => onLayout.mock.lastCall![0][k]!.ticks.map(t => t.value);
  const twenties = Array.from({ length: 10 }, (_, i) => i * 20);
  for (const height of [160, 400]) {
    const bars = barChart(host(), {
      data: rows(3),
      x: 't',
      y: 'v',
      ...BOX,
      width: 400,
      height,
      margin: { top: 10, right: 10, bottom: 20, left: 40 },
      yAxis: { integer: true },
      onLayout,
    });
    expect(values('y')).toEqual([0, 1, 2, 3]);
    bars.update({ data: rows(175) });
    expect(values('y')).toEqual(height === 160 ? [0, 60, 120, 180] : twenties);
    bars.update({ yAxis: { maxTicks: 5 } });
    expect(values('y')).toEqual([0, 50, 100, 150, 200]);
    bars.update({ yAxis: { maxTicks: 3 } });
    expect(values('y')).toEqual([0, 100, 200]);
    bars.update({ data: rows(0), yAxis: { integer: true } });
    expect(values('y')).toEqual([-1, 0, 1]);
    const before = onLayout.mock.lastCall![0];
    expect(() => bars.update({ yAxis: { maxTicks: 1 } })).toThrow(
      'barChart: yAxis.maxTicks takes a whole number, 2 or more',
    );
    expect(onLayout.mock.lastCall![0]).toBe(before);
    bars.destroy();
  }
  lineChart(host(), {
    data: rows(2),
    x: 'n',
    y: 'v',
    y2: 'w',
    ...BOX,
    width: 800,
    height: 400,
    xAxis: { integer: true },
    yAxis: { maxTicks: 3 },
    y2Axis: { integer: true, align: 'zero' },
    onLayout,
  });
  expect([values('x'), values('y'), values('y2')]).toEqual([
    [0, 1, 2],
    [0, 1, 2],
    [0, 1, 2],
  ]);
});

test('integer and maxTicks throw with ticks and on a log scale, and are ignored on dates and categories', () => {
  const data = [1, 2].map(v => ({ v, w: v, n: v }));
  for (const [k, v] of [
    ['integer', true],
    ['maxTicks', 5],
  ] as const) {
    for (const role of ['xAxis', 'yAxis', 'y2Axis'] as const)
      expect(() =>
        lineChart.spec({ data, x: 'n', y: 'v', y2: 'w', [role]: { ticks: [1], [k]: v } } as never),
      ).toThrow(`lineChart: ${role}.ticks does not apply with ${k}`);
    for (const role of ['yAxis', 'y2Axis'] as const)
      expect(() =>
        lineChart.spec({ data, x: 'n', y: 'v', y2: 'w', [role]: { scale: 'log', [k]: v } } as never),
      ).toThrow(`lineChart: ${role}.${k} does not apply to a log scale`);
    const xAxis = { [k]: v };
    expect(lineChart.spec({ data: days(3, i => ({ v: i })), xAxis }).x).toEqual(
      lineChart.spec({ data: days(3, i => ({ v: i })) }).x,
    );
    const bars = { data: [{ t: 'a', v: 1 }], x: 't', y: 'v' } as const;
    expect(barChart.spec({ ...bars, xAxis }).x).toEqual(barChart.spec(bars).x);
    expect(barChart.spec({ ...bars, horizontal: true, yAxis: xAxis }).y).toEqual(
      barChart.spec({ ...bars, horizontal: true }).y,
    );
  }
  for (const yAxis of [{ ticks: [1], integer: false }, { scale: 'log', integer: false } as const])
    expect(() => lineChart.spec({ data, x: 'n', y: 'v', yAxis })).not.toThrow();
  const plain = (yAxis?: object) => lineChart.spec({ data: [0.5, 2], yAxis }).y;
  expect(plain({ integer: false })).toMatchObject(plain()!);
  expect(plain({ integer: false })).not.toHaveProperty('scale');
});

type Axes3 = 'x' | 'y' | 'y2';
/** A chart 600 px each way with the values of its ticks and the ends of its axes, as last laid out. */
const tickedBy = (chart: unknown, props: object) => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = (chart as (el: HTMLElement, p: object) => PublicChart<object>)(host(), {
    ...BOX,
    width: 600,
    height: 600,
    legend: false,
    ...props,
    onLayout,
  });
  const on = (k: Axes3) => onLayout.mock.lastCall![0][k]!;
  return { c, ticks: (k: Axes3) => on(k).ticks.map(t => t.value), ends: (k: Axes3) => on(k).domain };
};
const HALVES = [0, 0.5, 1, 1.5, 2, 2.5, 3];
const named3 = (vs: readonly (number | null)[]) => vs.map((v, i) => ({ c: `c${i}`, v }));

test('whole values are ticked at whole numbers, unless integer, step or ticks is given, and update() reads them again', () => {
  const { c, ticks, ends } = tickedBy(barChart, { data: named3([1, 3, 2]), x: 'c', y: 'v' });
  expect(ticks('y')).toEqual([0, 1, 2, 3]);
  for (const [yAxis, want] of [
    [{ integer: false }, HALVES],
    [{ step: 0.5 }, HALVES],
    [{ ticks: [0.5, 2.5] }, [0.5, 2.5]],
    [{ maxTicks: 7 }, [0, 1, 2, 3]],
    [{ maxTicks: 7, integer: false }, HALVES],
    [{ domain: [0, 2.5] }, [0, 1, 2]],
    [undefined, [0, 1, 2, 3]],
  ] as const) {
    c.update({ yAxis });
    expect(ticks('y'), JSON.stringify(yAxis)).toEqual(want);
  }
  c.update({ data: named3([1, 2, 3.5]) });
  expect(ticks('y')).toContain(0.5);
  c.update({ data: named3([1, 2, 3]) });
  expect(ticks('y')).toEqual([0, 1, 2, 3]);
  c.update({ data: named3([0, 0, 0]) });
  expect([ticks('y'), ends('y')]).toEqual([
    [-1, 0, 1],
    [-1, 1],
  ]);
  c.update({ data: named3([...Array<number>(50).fill(1), 0.5]) });
  expect(ticks('y')).toContain(0.5);
  c.update({ data: named3([null, 2, null]) });
  expect(ticks('y')).toEqual([0, 1, 2]);
  c.update({ data: [] });
  expect(ticks('y')).toContain(0.5);
  const empty = tickedBy(lineChart, { data: [0, 1].map(n => ({ n, v: null })), x: 'n', y: 'v', fill: false });
  expect(empty.ticks('y')).toContain(0.5);
});

test('whole ticks give way to the usual step in a window with fewer than two of them, and a given integer does not', () => {
  const data = [2019, 2020, 2021, 2023].map((year, i) => ({ year, v: i }));
  const { c, ticks } = tickedBy(lineChart, { data, x: 'year', y: 'v' });
  const years = [2019, 2020, 2021, 2022, 2023];
  expect([ticks('x'), ticks('y')]).toEqual([years, [0, 1, 2, 3]]);
  c.update({ view: { x: [2020.2, 2020.8], y: [1.5, 2.4] } });
  expect(ticks('x').length).toBeGreaterThan(2);
  expect(ticks('y').length).toBeGreaterThan(2);
  c.update({ view: { x: [2020.8, 2022.2], y: [0.9, 2.1] } });
  expect([ticks('x'), ticks('y')]).toEqual([
    [2021, 2022],
    [1, 2],
  ]);
  c.update({ view: { x: [2020.2, 2020.8] }, xAxis: { integer: true } });
  expect(ticks('x')).toEqual([]);
  c.update({ view: {}, xAxis: undefined });
  expect([ticks('x'), ticks('y')]).toEqual([years, [0, 1, 2, 3]]);
  const counts = tickedBy(histogramChart, { data: [1, 2, 2, 3, 3, 3] });
  expect(counts.ticks('y')).toEqual([0, 1, 2, 3, 4, 5]);
  counts.c.update({ view: { y: [1.2, 1.8] } });
  expect(counts.ticks('y').length).toBeGreaterThan(2);
});

test('the counts of a histogram with no rows are ticked at whole numbers, unless integer, step, ticks or a share is given', () => {
  for (const cumulative of [undefined, true] as const) {
    const { c, ticks } = tickedBy(histogramChart, { data: [], cumulative });
    expect([ticks('y'), ticks('x').includes(0.5)]).toEqual([[0, 1], true]);
    for (const [yAxis, want] of [
      [{ integer: false }, true],
      [{ step: 0.5 }, true],
      [{ ticks: [0.5] }, true],
      [{ maxTicks: 7 }, false],
      [{ integer: true }, false],
      [undefined, false],
    ] as const) {
      c.update({ yAxis });
      expect(ticks('y').includes(0.5), JSON.stringify(yAxis)).toBe(want);
    }
    c.update({ data: [1, 2, 2] });
    expect(ticks('y')).toEqual([0, 1, 2, ...(cumulative ? [3] : [])]);
    c.update({ data: [] });
    expect(ticks('y')).toEqual([0, 1]);
    c.update({ view: { y: [0.2, 0.8] } });
    expect(ticks('y').length).toBeGreaterThan(2);
  }
  const share = tickedBy(histogramChart, { data: [], cumulative: 'share' });
  expect(share.ticks('y')).toContain(0.5);
});

test('whole values whose usual step is 1 or more have the ticks and the ends they had', () => {
  for (const low of [0, -7, 3, 1950])
    for (const span of [10, 11, 47, 175, 999, 12_345, 1e6])
      for (const chart of [lineChart, scatterChart]) {
        const props = { data: [low, low + 1, low + span].map(v => ({ n: v, v })), x: 'n', y: 'v' };
        const [auto, off] = [undefined, { integer: false }].map(a =>
          tickedBy(chart, { ...props, xAxis: a, yAxis: a }),
        );
        for (const k of ['x', 'y'] as const)
          expect([auto!.ticks(k), auto!.ends(k)], `${low} + ${span}`).toEqual([off!.ticks(k), off!.ends(k)]);
      }
});

test('whole numbers are looked for on each axis apart, with error bars, in stacks, running totals, candles and boxes', () => {
  const rows = [0, 1, 2].map(i => ({ n: i, c: `c${i}`, v: i + 1, w: i / 4, lo: i, hi: i + 2, mid: i + 1.5 }));
  const whole = (chart: unknown, props: object, k: Axes3) =>
    tickedBy(chart, { data: rows, x: 'c', ...props })
      .ticks(k)
      .every(Number.isInteger);
  const line = { x: 'n', y: 'v', y2: 'w' };
  expect((['x', 'y', 'y2'] as const).map(k => whole(lineChart, line, k))).toEqual([true, true, false]);
  expect((['y', 'y2'] as const).map(k => whole(lineChart, { y: 'w', y2: 'v' }, k))).toEqual([false, true]);
  const aligned = tickedBy(lineChart, { data: rows, ...line, y: 'w', y2: 'v', y2Axis: { align: 'zero' } });
  expect(aligned.ticks('y2')).toEqual([0, 1, 2, 3]);
  const upright = (high: string) => ({ y: 'v', errorBars: { low: 'lo', high } });
  for (const chart of [lineChart, barChart])
    expect([whole(chart, upright('hi'), 'y'), whole(chart, upright('mid'), 'y')]).toEqual([true, false]);
  const along = (high: string) => ({ x: 'n', y: 'v', errorBars: { low: 'lo', high, axis: 'x' } });
  expect([whole(scatterChart, along('hi'), 'x'), whole(scatterChart, along('mid'), 'x')]).toEqual([
    true,
    false,
  ]);
  expect(whole(scatterChart, along('mid'), 'y')).toBe(true);
  const both = { y: ['v', 'lo'], stack: true };
  expect([whole(areaChart, both, 'y'), whole(barChart, both, 'y')]).toEqual([true, true]);
  expect(whole(areaChart, { ...both, y: ['v', 'w'] }, 'y')).toBe(false);
  expect(whole(lineChart, { y: 'v', cumulative: true }, 'y')).toBe(true);
  expect(whole(barChart, { y: 'v', horizontal: true }, 'x')).toBe(true);
  expect(whole(barChart, { y: 'mid', horizontal: true }, 'x')).toBe(false);
  expect(whole(comboChart, { x: 'n', lines: 'v', bars: 'hi' }, 'x')).toBe(true);
  const prices = { open: 'v', high: 'hi', low: 'lo', close: 'v' };
  expect([whole(candlestickChart, prices, 'y'), whole(candlestickChart, { ...prices, x: 'n' }, 'x')]).toEqual(
    [true, true],
  );
  expect(whole(candlestickChart, { ...prices, close: 'mid' }, 'y')).toBe(false);
  const box = (data: number[]) => whole(boxPlotChart, { data, x: undefined }, 'y');
  expect([box([1, 2, 3, 4]), box([1, 1.5, 4])]).toEqual([true, false]);
  const histogram = (data: number[], props = {}) =>
    whole(histogramChart, { data, x: undefined, ...props }, 'x');
  expect([histogram([1, 2, 2, 3]), histogram([1, 2, 2, 3], { bins: 4 })]).toEqual([true, false]);
  expect(whole(histogramChart, { data: [5, 5], x: undefined, cumulative: 'share' }, 'y')).toBe(false);
});

test('whole numbers are found in borrowed columns, beside one with no value or an infinity, and again once written in place', () => {
  const nans = new Float64Array(3).fill(Number.NaN);
  const parted = (v: ArrayLike<number>, w?: ArrayLike<number>) =>
    tickedBy(lineChart, {
      data: { n: Float64Array.of(0, 1, 2), v, ...(w && { w }) },
      x: 'n',
      y: w ? ['v', 'w'] : 'v',
      fill: false,
    })
      .ticks('y')
      .some(t => !Number.isInteger(t));
  for (const v of [Float64Array.of(0, 1, 2), Float32Array.of(0, NaN, 2), Int32Array.of(0, 1, 2)]) {
    expect(parted(v)).toBe(false);
    expect([parted(v, nans), parted(nans, v)]).toEqual([false, false]);
    expect([parted(v, Float64Array.of(0, 0.5, 2)), parted(Float64Array.of(NaN, 2, 1.5), v)]).toEqual([
      true,
      true,
    ]);
  }
  expect(parted(nans)).toBe(true);
  for (const end of [Infinity, -Infinity]) {
    expect([parted(Float64Array.of(end, 0, 2)), parted(Float64Array.of(0, 2, end))]).toEqual([false, false]);
    expect([parted(Float64Array.of(end, 0.5, 2)), parted(Float64Array.of(0.5, 2, end))]).toEqual([
      true,
      true,
    ]);
  }

  const v = Float64Array.of(0, 1, 2);
  const data = { n: Float64Array.of(0, 1, 2), v };
  const { c, ticks } = tickedBy(lineChart, { data, x: 'n', y: 'v', fill: false });
  expect(ticks('y')).toEqual([0, 1, 2]);
  v[1] = 0.5;
  c.update({ data, dataVersion: 1 });
  expect(ticks('y').every(Number.isInteger)).toBe(false);
  v[1] = 1;
  c.update({ data: { ...data } });
  expect(ticks('y')).toEqual([0, 1, 2]);
});

test('whole values in percent are ticked at whole numbers too, and hidden series count', () => {
  const data = [0, 1, 1].map((v, i) => ({ c: `c${i}`, v, w: v / 2 }));
  const yAxis = { format: { style: 'percent' } };
  const { c, ticks } = tickedBy(barChart, { data, x: 'c', y: ['v'], yAxis });
  expect(ticks('y')).toEqual([0, 1]);
  c.update({ y: ['v', 'w'] });
  expect(ticks('y')).toContain(0.5);
  c.update({ hidden: ['w'] });
  expect(ticks('y')).toContain(0.5);
});

test("lineChart and areaChart take curve: 'smooth' and draw it with monotoneX, stacked areas too", () => {
  const data = [0, 10, 0].map((v, t) => ({ t, v, w: v }));
  const sampled = (o: Options) => o.marks.map(m => m.sampleAtX!(0.5));
  expect(sampled(lineChart.spec({ data, y: 'v', curve: 'smooth' }))).toEqual([6.25]);
  expect(sampled(lineChart.spec({ data, y: 'v', curve: 'linear' }))).toEqual([5]);
  expect(sampled(lineChart.spec({ data, y: 'v' }))).toEqual([6.25]);
  expect(sampled(areaChart.spec({ data, y: 'v' }))).toEqual([{ y1: 0, y2: 6.25, band: false }]);
  expect(sampled(areaChart.spec({ data, y: 'v', curve: 'smooth' }))).toEqual([
    { y1: 0, y2: 6.25, band: false },
  ]);
  const stacked = { data, y: ['v', 'w'], stack: true, ...BOX } as const;
  const [smooth, straight] = [host(), host()];
  areaChart(smooth, { ...stacked, curve: 'smooth' });
  areaChart(straight, { ...stacked, curve: 'linear' });
  expect(drawn(smooth)).not.toBe(drawn(straight));
  const unsaid = host();
  areaChart(unsaid, stacked);
  expect(drawn(unsaid)).toBe(drawn(smooth));
});

test('areaChart unstacked: a missing y is a gap that join bridges; curve, sorting and long data are as for lineChart', () => {
  const data = [1.2, 1.2, null, 1.2, 1.2].map((v, t) => ({ t, v }));
  const props = { data, ...BOX, grid: false, yAxis: { domain: [0, 2] as [number, number] } };
  const gap = host();
  areaChart(gap, props);
  expect(pixel(gap, 10, 80)[3]).toBeGreaterThan(0);
  expect(pixel(gap, 50, 80)[3]).toBe(0);
  const joined = host();
  areaChart(joined, { ...props, join: true });
  expect(pixel(joined, 50, 80)[3]).toBeGreaterThan(0);

  const sorted = days(6, i => ({ v: (i * 7) % 5 }));
  const [a, b] = [host(), host()];
  areaChart(a, { data: sorted, ...BOX });
  areaChart(b, { data: [...sorted].reverse(), ...BOX });
  expect(drawn(b)).toBe(drawn(a));

  const long = [
    { s: 'a', x: 2, v: 1 },
    { s: 'b', x: 3, v: 2 },
    { s: 'a', x: 0, v: 3 },
    { s: 'b', x: 1, v: 4 },
  ];
  const marks = (o: Options) =>
    o.marks.map(m => [Array.from(optionsOf(m).x), Array.from(optionsOf(m).y), optionsOf(m).curve]);
  const grouped = { data: long, series: 's' as const, curve: 'step' as const };
  expect(marks(areaChart.spec(grouped))).toEqual(marks(lineChart.spec(grouped)));
  const shuffled = { data: [...sorted].reverse() };
  expect(marks(areaChart.spec(shuffled))).toEqual(marks(lineChart.spec(shuffled)));
});

test('barChart draws one bar per row from zero on a band axis whose ticks are the names', () => {
  const data = [
    { name: 'a', value: 1 },
    { name: 'b', value: 2 },
    { name: 'c', value: 3 },
  ];
  const spec = barChart.spec({ data });
  const x = spec.x as BandAxis;
  expect(x).toMatchObject({ label: 'name', categories: ['a', 'b', 'c'] });
  expect(x.scale!(x, () => [0, 0]).ticks.map(t => t.label)).toEqual(['a', 'b', 'c']);
  expect(spec.marks.map(m => [m.label, Array.from(barOptions(m).x), Array.from(barOptions(m).y)])).toEqual([
    ['value', [0, 1, 2], [1, 2, 3]],
  ]);
  const el = host();
  barChart(el, { data, ...BOX, colors: [RED], yAxis: { domain: [0, 4] } });
  expect(tallShare(el, 16, RED)).toBeCloseTo(0.25, 1);
  expect(tallShare(el, 83, RED)).toBeCloseTo(0.75, 1);
  expect(near(pixel(el, 16, 99), [...rgb(RED), 255])).toBe(true);
  expect(pixel(el, 16, 70)[3]).toBe(0);
});

test('barChart tooltip names the category, the series under the pointer and its own value', () => {
  const one = host();
  barChart(one, {
    data: [
      { name: 'a', value: 1 },
      { name: 'b', value: 2 },
      { name: 'c', value: 3 },
    ],
    ...BOX,
    yAxis: { domain: [0, 4] },
  });
  hover(one, 50, 90);
  expect(tipRows(one)).toEqual(['b', 'value: 2']);

  const data = [
    { name: 'a', p: 1, q: 3 },
    { name: 'b', p: 2, q: 1 },
  ];
  const props = { data, ...BOX, legend: false, yAxis: { domain: [0, 4] as [number, number] } };
  for (const tooltip of [true, { mode: 'nearest' as const }]) {
    const near = tooltip !== true;
    const side = host();
    barChart(side, { ...props, tooltip });
    hover(side, 15, 95);
    expect(tipRows(side)).toEqual(near ? ['a · p: 1'] : ['a', 'p: 1', 'q: 3']);
    hover(side, 35, 95);
    expect(tipRows(side)).toEqual(near ? ['a · q: 3'] : ['a', 'p: 1', 'q: 3']);
    const stacked = host();
    barChart(stacked, { ...props, stack: true, tooltip });
    hover(stacked, 25, 50);
    expect(tipRows(stacked)).toEqual(near ? ['a · q: 3'] : ['a', 'p: 1', 'q: 3']);
    hover(stacked, 25, 90);
    expect(tipRows(stacked)).toEqual(near ? ['a · p: 1'] : ['a', 'p: 1', 'q: 3']);
  }
});

test('barChart draws two y side by side within each category, and stack: true stacks them', () => {
  const data = [
    { name: 'a', p: 1, q: 3 },
    { name: 'b', p: 2, q: 1 },
  ];
  const props = {
    data,
    ...BOX,
    legend: false,
    colors: [RED, BLUE],
    yAxis: { domain: [0, 4] as [number, number] },
  };
  const side = host();
  barChart(side, props);
  expect(tallShare(side, 15, RED)).toBeCloseTo(0.25, 1);
  expect(tallShare(side, 15, BLUE)).toBe(0);
  expect(tallShare(side, 35, BLUE)).toBeCloseTo(0.75, 1);
  expect(tallShare(side, 35, RED)).toBe(0);
  const stacked = host();
  barChart(stacked, { ...props, stack: true });
  expect(tallShare(stacked, 25, RED)).toBeCloseTo(0.25, 1);
  expect(tallShare(stacked, 25, BLUE)).toBeCloseTo(0.75, 1);
  expect(barChart.spec(props).marks.map(m => [barOptions(m).dodge, barOptions(m).stack])).toEqual([
    ['dodge', undefined],
    ['dodge', undefined],
  ]);
  // @ts-expect-error curves are for lines and areas
  barChart.spec({ data, curve: 'step' });
});
const GROUPS = [{ c: 'a', p: 1, q: 2, r: 3, s: 1 }];
const stacksOf = (o: Options) => o.marks.map(m => [m.label, barOptions(m).stack, barOptions(m).dodge]);

test('barChart group stands the stacks of its groups side by side, by series id or by a field with series', () => {
  const wide = { data: GROUPS, x: 'c', y: ['p', 'q', 'r', 's'], stack: true } as const;
  const el = host();
  barChart(el, {
    ...wide,
    ...BARE,
    colors: [RED, BLUE, GREEN, YELLOW],
    group: { p: 'one', q: 'one', r: 'two', s: 'two' },
  });
  expect([
    tallShare(el, 30, RED),
    tallShare(el, 30, BLUE),
    tallShare(el, 70, GREEN),
    tallShare(el, 70, YELLOW),
  ]).toEqual([0.25, 0.5, 0.75, 0.25]);
  expect([tallShare(el, 30, GREEN), tallShare(el, 70, BLUE), tallShare(el, 5, RED)]).toEqual([0, 0, 0]);
  hover(el, 30, 50);
  expect(tipRows(el)).toEqual(['a', 'p: 1', 'q: 2', 'r: 3', 's: 1']);
  hover(el, 70, 10);
  expect(tipRows(el)).toEqual(['a', 'p: 1', 'q: 2', 'r: 3', 's: 1']);

  expect(stacksOf(barChart.spec({ ...wide, group: { p: 'one', r: 'one', constructor: 'two' } }))).toEqual([
    ['p', 'group:one', 'dodge'],
    ['q', 'series:q', 'dodge'],
    ['r', 'group:one', 'dodge'],
    ['s', 'series:s', 'dodge'],
  ]);
  expect(stacksOf(barChart.spec(wide))).toEqual(['p', 'q', 'r', 's'].map(id => [id, 'stack', undefined]));

  const long = [
    { c: 'a', s: 'p', g: 'one', v: 1 },
    { c: 'a', s: 'q', g: 'one', v: 2 },
    { c: 'b', s: 'r', g: 'two', v: 3 },
    { c: 'b', s: 'q', g: 'one', v: 2 },
    { c: 'a', s: 'n', g: null, v: 1 },
  ];
  const byField = barChart.spec({ data: long, x: 'c', y: 'v', series: 's', group: 'g', stack: true });
  expect(stacksOf(byField)).toEqual([
    ['p', 'group:one', 'dodge'],
    ['q', 'group:one', 'dodge'],
    ['r', 'group:two', 'dodge'],
    ['n', 'series:n', 'dodge'],
  ]);
  expect(
    stacksOf(
      barChart.spec({ data: long, x: 'c', y: 'v', series: 's', group: { r: 'one', n: 'one' }, stack: true }),
    ),
  ).toEqual([
    ['p', 'series:p', 'dodge'],
    ['q', 'series:q', 'dodge'],
    ['r', 'group:one', 'dodge'],
    ['n', 'group:one', 'dodge'],
  ]);

  const listed = host();
  barChart(listed, { ...wide, ...BOX, width: 400, group: { p: 'one', q: 'one', r: 'two', s: 'two' } });
  expect(entriesOf(listed).map(e => e.textContent)).toEqual(['p', 'q', 'r', 's']);
});

test('barChart group lies down with horizontal, the tooltip naming the member', () => {
  const el = host();
  barChart(el, {
    data: GROUPS,
    x: 'c',
    y: ['p', 'q', 'r', 's'],
    stack: true,
    group: { p: 'one', q: 'one', r: 'two', s: 'two' },
    horizontal: true,
    ...BOX,
    legend: false,
    grid: false,
    yAxis: false,
    xAxis: { domain: [0, 4] },
    colors: [RED, BLUE, GREEN, YELLOW],
  });
  hover(el, 50, 30);
  expect(tipRows(el)).toEqual(['a · q: 2']);
  hover(el, 90, 70);
  expect(tipRows(el)).toEqual(['a · s: 1']);
});

test('barChart group throws without stack, as a field without series, with errorBars or y2, and for a series in two groups, on build and on update, and draws with color', () => {
  const rows = [
    { c: 'a', s: 'p', g: 'one', v: 1, w: 2, low: 0, high: 2, ink: RED },
    { c: 'b', s: 'p', g: 'two', v: 1, w: 2, low: 0, high: 2, ink: RED },
  ];
  const wide = rows.map(({ c, v, w, low, high }) => ({ c, v, w, low, high }));
  const ok = { data: wide, x: 'c', y: 'v', stack: true, group: { v: 'one' } } as const;
  const faults: [Record<string, unknown>, RegExp][] = [
    [{ stack: undefined }, /^barChart: group needs stack: true\. Pass stack: true, or leave out group\.$/],
    [
      { group: 'g' },
      /^barChart: group as a field needs series\. Pass group as an object by series id, or series\.$/,
    ],
    [
      { errorBars: { low: 'low', high: 'high' } },
      /^barChart: group does not apply with errorBars\. Leave out group or errorBars\.$/,
    ],
    [{ y2: 'w' }, /^barChart: group does not apply with y2\. Leave out group or y2\.$/],
    [
      { data: rows, series: 's', group: 'g' },
      /^barChart: series "p" is in two groups, "one" and "two"\. The fields are .*\. Pass group as a field with one value per series\.$/,
    ],
  ];
  for (const [change, error] of faults) {
    expect(() => barChart.spec({ ...ok, ...change } as never)).toThrow(error);
    if (!('series' in change))
      expect(() => barChart.spec({ ...ok, data: null, ...change } as never)).toThrow(error);
  }
  expect(() => barChart.spec(ok)).not.toThrow();
  expect(() =>
    barChart.spec({ ...ok, data: rows.slice(0, 1), series: 's', group: 'g' } as never),
  ).not.toThrow();

  const el = host();
  const chart = barChart(el, { ...ok, ...BOX });
  onTestFinished(() => chart.destroy());
  const before = drawn(el);
  for (const [change, error] of faults) {
    expect(() => chart.update(change as never)).toThrow(error);
    expect(drawn(el)).toBe(before);
  }
  chart.update({ y: ['v', 'w'], group: { v: 'one', w: 'two' } });
  expect(drawn(el)).not.toBe(before);
  const inked = rows.map(({ c, v, w, ink }) => ({ c, v, w, ink }));
  expect(() => barChart.spec({ ...ok, data: inked, color: 'ink' } as never)).not.toThrow();
  const grouped = drawn(el);
  chart.update({ data: inked, y: 'v', group: { v: 'one' }, color: 'ink' } as never);
  expect(drawn(el)).not.toBe(grouped);
});

test('comboChart bars take group; it throws without stack and with y2Bars', () => {
  const data = [{ c: 'a', p: 1, q: 2, r: 3, l: 1 }];
  const props = {
    data,
    x: 'c',
    bars: ['p', 'q', 'r'],
    lines: 'l',
    stack: true,
    group: { p: 'one', q: 'two', r: 'one' },
  } as const;
  expect(stacksOf(comboChart.spec(props)).filter(([, stack]) => stack)).toEqual([
    ['p', 'group:one', 'dodge'],
    ['q', 'group:two', 'dodge'],
    ['r', 'group:one', 'dodge'],
  ]);
  expect(() => comboChart.spec({ ...props, stack: false })).toThrow(/^comboChart: group needs stack: true\./);
  expect(() => comboChart.spec({ ...props, bars: ['p', 'q'], y2Bars: 'r' })).toThrow(
    /^comboChart: group does not apply with y2Bars\. Leave out group or y2Bars\.$/,
  );
  expect(() => comboChart.spec({ ...props, group: 'c' } as never)).toThrow(
    /^comboChart: group as a field needs series\. Pass group as an object by series id\.$/,
  );
  expect(() => comboChart.spec({ ...props, bars: ['p', 'q'], y2Lines: 'r' })).not.toThrow();
});

test('barChart group: an equal copy sends nothing, and a change re-lays the bars', () => {
  const props = () =>
    ({
      data: GROUPS,
      x: 'c',
      y: ['p', 'q', 'r', 's'],
      stack: true,
      group: { p: 'one', q: 'one', r: 'two', s: 'two' },
    }) as const;
  const el = host();
  const c = barChart(el, { ...BARE, ...props(), colors: [RED, BLUE, GREEN, YELLOW] });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  c.update({ group: { p: 'one', q: 'two', r: 'two', s: 'two' } });
  expect(update).toHaveBeenCalledTimes(1);
  expect(Object.keys(update.mock.calls[0]![0])).toEqual(['marks']);
  expect([tallShare(el, 30, RED), tallShare(el, 70, BLUE)]).toEqual([0.25, 0.5]);
});

test('barChart wide data: one category per row in row order, labelled with the ISO date or the number', () => {
  const categories = (o: Options) => (o.x as BandAxis).categories;
  const dated = barChart.spec({
    data: [
      { date: '2024-01-02', v: 1 },
      { date: '2024-01-01', v: 2 },
      { date: '2024-01-02', v: 3 },
    ],
  });
  expect(categories(dated)).toEqual(['2024-01-02', '2024-01-01', '2024-01-02']);
  expect(Array.from(barOptions(dated.marks[0]!).x)).toEqual([0, 1, 2]);
  expect(Array.from(barOptions(dated.marks[0]!).y)).toEqual([1, 2, 3]);
  const numbered = barChart.spec({
    data: [
      { year: 2020, v: 1 },
      { year: 2019, v: 2 },
    ],
  });
  expect(categories(numbered)).toEqual(['2020', '2019']);
  expect(numbered.x).toMatchObject({ label: 'year' });
});

test('barChart long data: one category per distinct x in order of first appearance, over the union', () => {
  const data = [
    { s: 'a', x: 20, v: 1 },
    { s: 'b', x: 10, v: 2 },
    { s: 'a', x: 30, v: 3 },
    { s: 'a', x: 20, v: 4 },
  ];
  const spec = barChart.spec({ data, series: 's' });
  expect((spec.x as BandAxis).categories).toEqual(['20', '10', '30']);
  const [a, b] = spec.marks.map(m => barOptions(m));
  expect(Array.from(a!.x)).toEqual([0, 1, 2]);
  expect(b!.x).toBe(a!.x);
  expect(Array.from(a!.y)).toEqual([4, Number.NaN, 3]);
  expect(Array.from(b!.y)).toEqual([Number.NaN, 2, Number.NaN]);

  const props = {
    data,
    series: 's' as const,
    ...BOX,
    legend: false,
    colors: [RED, BLUE],
    yAxis: { domain: [0, 5] as [number, number] },
  };
  const side = host();
  barChart(side, props);
  expect(tallShare(side, 43, RED)).toBe(0);
  expect(tallShare(side, 57, BLUE)).toBeCloseTo(0.4, 1);
  const stacked = host();
  barChart(stacked, { ...props, stack: true });
  expect(tallShare(stacked, 50, BLUE)).toBeCloseTo(0.4, 1);
  expect(near(pixel(stacked, 50, 99), [...rgb(BLUE), 255])).toBe(true);
  expect(tallShare(stacked, 16, RED)).toBeCloseTo(0.8, 1);
});

test('barChart ignores xAxis.utc: the same categories and grouping either way', () => {
  const data = [
    { s: 'a', t: '2024-01-02T00:00:00Z', v: 1 },
    { s: 'b', t: '2024-01-01', v: 2 },
    { s: 'a', t: '2024-01-01T00:00:00Z', v: 3 },
  ];
  const specs = [undefined, true, false].map(utc =>
    barChart.spec({ data, series: 's', ...(utc !== undefined && { xAxis: { utc } }) }),
  );
  for (const spec of specs) {
    expect((spec.x as BandAxis).categories).toEqual(['2024-01-02', '2024-01-01']);
    expect(spec.marks.map(m => Array.from(barOptions(m).y))).toEqual([
      [1, 3],
      [Number.NaN, 2],
    ]);
  }
});

test('barChart: a missing or NaN y draws no bar and the others keep their places; negatives go below zero', () => {
  const data = [
    { name: 'a', v: 1 },
    { name: 'b', v: null },
    { name: 'c', v: Number.NaN },
    { name: 'd', v: -1 },
  ];
  const el = host();
  barChart(el, { data, ...BOX, colors: [RED], yAxis: { domain: [-2, 2] } });
  expect(near(pixel(el, 12, 40), [...rgb(RED), 255])).toBe(true);
  expect(pixel(el, 12, 60)[3]).toBe(0);
  expect(tallShare(el, 37, RED)).toBe(0);
  expect(tallShare(el, 62, RED)).toBe(0);
  expect(near(pixel(el, 87, 60), [...rgb(RED), 255])).toBe(true);
  expect(pixel(el, 87, 40)[3]).toBe(0);
});

test('barChart identity: the index column and the categories stay the same objects across non-data updates', () => {
  const data = [
    { s: 'a', x: 'q1', v: 1 },
    { s: 'b', x: 'q2', v: 2 },
  ];
  const { c, seen } = builds_({ data, series: 's' }, host(), 'bar');
  c.update({ colors: [RED, BLUE] });
  c.update({ stack: true });
  c.update({ yAxis: { label: 'v' } });
  const [first, ...rest] = seen;
  for (const o of rest) {
    expect((o.x as BandAxis).categories).toBe((first!.x as BandAxis).categories);
    o.marks.forEach((m, i) => expect(barOptions(m).x).toBe(barOptions(first!.marks[i]!).x));
  }
  c.update({ data: [...data] });
  expect((seen.at(-1)!.x as BandAxis).categories).not.toBe((first!.x as BandAxis).categories);
});

const dotOptions = (m: Mark) => m.options as { x: Col; y: Col; r: Col; color: string };
const columns = (o: Options) =>
  o.marks.map(m => [
    m.label,
    Array.from(dotOptions(m).x),
    Array.from(dotOptions(m).y),
    Array.from(dotOptions(m).r),
  ]);

test('scatterChart draws a dot of radius 4 at each row in row order, both axes labelled', () => {
  const data = [
    { height: 7, weight: 3 },
    { height: 3, weight: 7 },
  ];
  const spec = scatterChart.spec({ data });
  expect(spec.x).toMatchObject({ label: 'height' });
  expect(spec.y).toMatchObject({ label: 'weight' });
  expect(columns(spec)).toEqual([['weight', [7, 3], [3, 7], [4, 4]]]);
  const el = host();
  scatterChart(el, { data, ...BOX, ...DOMAINS, colors: [RED] });
  for (const [x, y] of [
    [70, 70],
    [30, 30],
  ] as const) {
    expect(isRed(el, x, y)).toBe(true);
    expect(isRed(el, x + 2, y)).toBe(true);
    expect(isRed(el, x + 5, y)).toBe(false);
  }
  expect(isRed(el, 30, 70)).toBe(false);
});

test('scatterChart and plot() with dots() fit the same margins to dots at the corners', () => {
  const data = [0, 10].flatMap(x => [0, 10].map(y => ({ x, y })));
  const margins = (draw: (el: HTMLElement, onLayout: (l: Layout) => void) => unknown) => {
    const onLayout = vi.fn<(l: Layout) => void>();
    draw(host(), onLayout);
    return onLayout.mock.lastCall![0].margin;
  };
  const props = {
    data,
    x: 'x',
    y: 'y',
    r: 32,
    ...BOX,
    ...DOMAINS,
    margin: undefined,
    legend: false,
  } as const;
  const easy = margins((el, onLayout) => scatterChart(el, { ...props, onLayout }));
  const spec = scatterChart.spec(props);
  const own = margins((el, onLayout) =>
    plot(el, {
      ...spec,
      use: [onLayoutOf(onLayout)],
      marks: [dots({ x: [0, 0, 10, 10], y: [0, 10, 0, 10], r: [32, 32, 32, 32], color: RED })],
    }),
  );
  expect(own).toEqual(easy);
  expect(Math.min(easy.top, easy.right, easy.bottom, easy.left)).toBeGreaterThanOrEqual(32);
});

test('scatterChart r: a number, a field or an accessor, per group with series; the constant column is kept', () => {
  const data = [
    { s: 'a', h: 2, w: 2, size: 2 },
    { s: 'b', h: 5, w: 5, size: 6 },
    { s: 'a', h: 8, w: 8, size: 3 },
  ];
  const el = host();
  scatterChart(el, { data: [{ h: 5, w: 5 }], ...BOX, ...DOMAINS, colors: [RED], r: 8 });
  expect(isRed(el, 56, 50)).toBe(true);
  expect(isRed(el, 59, 50)).toBe(false);
  expect(() => scatterChart(host(), { data, ...BOX, ...DOMAINS, r: -2 })).not.toThrow();
  const grouped = [
    ['a', [2, 8], [2, 8], [2, 3]],
    ['b', [5], [5], [6]],
  ];
  expect(columns(scatterChart.spec({ data, series: 's', r: 'size' }))).toEqual(grouped);
  expect(columns(scatterChart.spec({ data, series: 's', r: d => d.size }))).toEqual(grouped);
  expect(scatterChart.spec({ data, r: 'size' }).x).toMatchObject({ label: 'h' });

  const { c, seen } = builds_({ data, series: 's' }, host(), 'scatter');
  c.update({ colors: [RED, BLUE] });
  c.update({ yAxis: { label: 'w' } });
  const [first, ...rest] = seen;
  for (const o of rest)
    o.marks.forEach((m, i) => expect(dotOptions(m).r).toBe(dotOptions(first!.marks[i]!).r));
  c.update({ r: 8 });
  expect(Array.from(dotOptions(seen.at(-1)!.marks[1]!).r)).toEqual([8]);
});

test('scatterChart series draws one coloured group per value with a legend', () => {
  const data = [
    { species: 'a', h: 2, w: 2 },
    { species: 'b', h: 5, w: 5 },
    { species: 'a', h: 8, w: 8 },
  ];
  const el = host();
  scatterChart(el, { data, series: 'species', ...BOX, ...DOMAINS, colors: [RED, BLUE] });
  expect(shows(el, RED)).toBe(true);
  expect(shows(el, BLUE)).toBe(true);
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['a', 'b']);
});

test('scatterChart answers onHover, onClick and the tooltip anywhere inside a dot of radius 32, and not past it', () => {
  const onClick = vi.fn();
  const onHover = vi.fn();
  const el = host();
  scatterChart(el, { data: [{ h: 5, w: 5 }], x: 'h', y: 'w', r: 32, ...BOX, ...DOMAINS, onClick, onHover });
  hover(el, 50, 80);
  expect(tipRows(el)).toEqual(['w: 5, 5']);
  expect(onHover).toHaveBeenLastCalledWith(
    expect.objectContaining({ hit: expect.objectContaining({ distance: 30 }) }),
  );
  hover(el, 50, 83);
  expect(onHover).toHaveBeenLastCalledWith(expect.objectContaining({ hit: null }));
  click(el, 50, 80);
  click(el, 50, 83);
  expect(onClick.mock.calls.map(([hit]) => hit && hit.distance)).toEqual([30, null]);
});

test("scatterChart tooltip is the nearest dot's series, x and y in the axis formats", () => {
  const data = [
    { s: 'a', h: 2, w: 2.5 },
    { s: 'b', h: 7, w: 1234 },
  ];
  const props = {
    data,
    series: 's' as const,
    ...BOX,
    legend: false,
    yAxis: { domain: [0, 2000] as [number, number] },
  };
  const plain = host();
  scatterChart(plain, { ...props, xAxis: { domain: [0, 10] } });
  hover(plain, 71, 39);
  expect(tipRows(plain)).toEqual(['b: 7, 1,234']);
  const formatted = host();
  scatterChart(formatted, {
    ...props,
    xAxis: { domain: [0, 10], format: v => `${v} cm` },
    yAxis: { ...props.yAxis, format: v => `${v} kg` },
  });
  hover(formatted, 20, 99);
  expect(tipRows(formatted)).toEqual(['a: 2 cm, 2.5 kg']);
  const dated = host();
  scatterChart(dated, { data: [{ t: '2024-01-02', v: 5 }], ...BOX, yAxis: { domain: [0, 10] } });
  hover(dated, 50, 50);
  expect(tipRows(dated)).toEqual(['v: 2024-01-02, 5']);
  const named = host();
  scatterChart(named, {
    data: [{ c: 'east', v: 5 }],
    x: 'c',
    ...BOX,
    xAxis: { format: v => `${v} cm` },
    yAxis: { domain: [0, 10] },
  });
  hover(named, 50, 50);
  expect(tipRows(named)).toEqual(['v: east, 5']);
});

test('errorBars add one unlabelled mark at the x of the series and leave the guessing pool', () => {
  for (const [spec, types] of [
    [lineChart.spec({ data: spans, errorBars: SPREAD }), ['errorBars', 'line']],
    [barChart.spec({ data: spans, errorBars: SPREAD }), ['bar', 'errorBars']],
    [scatterChart.spec({ data: spans, x: 'dose', errorBars: SPREAD }), ['errorBars', 'dots']],
  ] as const) {
    expect(spec.marks.map(m => m.type)).toEqual(types);
    expect((spec.x as BandAxis).categories).toEqual(['none', 'some', 'much']);
    expect(errorsOf(spec)).toEqual([['mean', [0, 1, 2], [4, 5, 2], [6, 8, 3.5]]]);
    expect(spec.marks.map(m => m.label).filter(l => l !== undefined)).toEqual(['mean']);
  }
  const styled = lineChart.spec({
    data: spans,
    y: 'mean',
    colors: [RED],
    errorBars: { low: d => d.mean - 1, high: 'high', cap: 0, width: 3 },
  });
  expect(styled.marks[0]!.options).toMatchObject({ cap: 0, width: 3, color: RED });
  expect(
    errorsOf(
      lineChart.spec({ data: spans, y: 'mean', errorBars: { low: d => d.mean - 1, high: 'high' } }),
    )[0]![2],
  ).toEqual([4, 6, 2]);
  expect(barChart.spec({ data: spans, errorBars: SPREAD }).marks[1]!.color).toBe(light.text);
});

test('errorBars follow a sorted line, a series split and a dropped row, and an end missing draws none', () => {
  const data = [
    { t: 3, s: 'a', v: 3, low: 2.5, high: 3.5 },
    { t: 1, s: 'b', v: 1, low: null, high: 1.5 },
    { t: null, s: 'a', v: 9, low: 8, high: 10 },
    { t: 1, s: 'a', v: 2, low: 1.5, high: 2.5 },
  ];
  const series = { data, x: 't', y: 'v', series: 's', errorBars: SPREAD } as const;
  expect(errorsOf(lineChart.spec(series))).toEqual([
    ['a', [1, 3], [1.5, 2.5], [2.5, 3.5]],
    ['b', [1], [Number.NaN], [1.5]],
  ]);
  expect(errorsOf(scatterChart.spec(series))).toEqual([
    ['a', [3, 1], [2.5, 1.5], [3.5, 2.5]],
    ['b', [1], [Number.NaN], [1.5]],
  ]);
  expect(errorsOf(barChart.spec(series))).toEqual([
    ['a', [0, 1], [2.5, 1.5], [3.5, 2.5]],
    ['b', [0, 1], [Number.NaN, Number.NaN], [Number.NaN, 1.5]],
  ]);
});

test('an automatic y domain leaves out the end left of an incomplete error bar', () => {
  const rows = (high: number | null, low: number | null = null) => [
    { q: 'one', s: 'a', v: 5, low: 4, high: 7 },
    { q: 'two', s: 'a', v: 6, low, high },
    { q: 'one', s: 'b', v: 4, low: 3, high: 5 },
  ];
  for (const chart of [lineChart, barChart, scatterChart])
    for (const count of [2, 3]) {
      const show = (data: ReturnType<typeof rows>) => {
        const el = host();
        chart(el, {
          data: data.slice(0, count),
          x: 'q',
          y: 'v',
          series: 's',
          errorBars: SPREAD,
          width: 200,
          height: 200,
        });
        return el.innerText;
      };
      const none = show(rows(null));
      expect(show(rows(1e6))).toBe(none);
      expect(show(rows(null, -1e6))).toBe(none);
      expect(show(rows(1e6, 5))).not.toBe(none);
    }
});

test('errorBars of one series and another series named like them each keep their own mark on update', () => {
  const spec = (v: number) =>
    lineChart.spec({
      data: ['a', 'errorBars:a', 'series:a'].flatMap(s =>
        [0, 1].map(t => ({ t, s, v: v + t, low: v - 1, high: v + 2 })),
      ),
      x: 't',
      y: 'v',
      series: 's',
      errorBars: SPREAD,
      ...BOX,
    });
  const [before, after] = [spec(1), spec(2)];
  const names = ['a', 'errorBars:a', 'series:a'];
  expect(before.marks.map(m => m.group)).toEqual(names.concat(names));
  const c = plot(host(), before);
  const prepared = after.marks.map(m => vi.spyOn(m, 'prepare'));
  c.update({ marks: after.marks });
  prepared.forEach((p, i) => expect(p.mock.calls[0]![1]).toBe(before.marks[i]));
});

test('errorBars errors name the chart, the field and the prop; areaChart takes none', () => {
  const two = spans.map(d => ({ ...d, other: 1 }));
  const bad =
    (errorBars: object, data: object[] = spans, y?: string) =>
    () =>
      lineChart.spec({ data, y, errorBars } as never);
  expect(bad({ low: 'nope', high: 'high' })).toThrow(
    /^lineChart: there is no field "nope".*Pass errorBars.low as one of these fields\.$/,
  );
  expect(bad({ low: 'low', high: 'dose' })).toThrow(/errorBars.high "dose" is text/);
  expect(bad({ low: 'low', high: (d: { dose: string }) => d.dose }, spans, 'mean')).toThrow(
    /accessor errorBars.high is text/,
  );
  expect(bad(SPREAD, two)).toThrow(/with errorBars there is one y\..*Pass y as one field\.$/);
  expect(() => barChart.spec({ data: two, y: ['mean', 'other'], errorBars: SPREAD })).toThrow(
    /there is one y/,
  );
  expect(() =>
    barChart.spec({ data: spans, x: 'mean', y: 'mean', series: 'dose', stack: true, errorBars: SPREAD }),
  ).toThrow(/^barChart: errorBars do not apply to stacked bars/);
  expect(() => barChart.spec({ data: spans, stack: true, errorBars: SPREAD })).not.toThrow();
  expect(() => lineChart.spec({ data: null, errorBars: { low: 'nope', high: 'nope' } })).not.toThrow();
  expect(areaChart.spec({ data: spans, errorBars: SPREAD } as never).marks.map(m => m.label)).toEqual([
    'mean',
    'low',
    'high',
  ]);
});

test('errorBars on dodged bars stand on their own bar and move with it as a series is hidden', () => {
  const data = [
    { q: 'one', s: 'a', v: 4, low: 2, high: 8 },
    { q: 'one', s: 'b', v: 4, low: 2, high: 8 },
  ];
  const el = host();
  const c = barChart(el, {
    data,
    y: 'v',
    series: 's',
    x: 'q',
    errorBars: { ...SPREAD, width: 2 },
    ...BOX,
    legend: false,
    theme: { ...light, text: PURE },
    colors: [RED, BLUE],
    yAxis: { domain: [0, 10] },
  });
  const green = (x: number) => near(pixel(el, x, 50), [...rgb(PURE), 255]);
  expect([30, 50, 70].map(green)).toEqual([true, false, true]);
  c.update({ hidden: ['b'] });
  expect([30, 50, 70].map(green)).toEqual([false, true, false]);
});

test('errorBars and alpha and ring: an equal copy sends nothing and a change redraws', () => {
  const props = () =>
    ({
      data: spans,
      x: 'dose',
      errorBars: { ...SPREAD, cap: 4 },
      alpha: 0.5,
      ring: 2,
      yAxis: { integer: false },
    }) as const;
  const el = host();
  const c = scatterChart(el, { ...BOX, ...props() });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  for (const change of [
    { errorBars: { ...SPREAD, cap: 0 } },
    { alpha: 0.2 },
    { ring: 3 },
    { errorBars: undefined },
  ]) {
    c.update(change);
    expect(update).toHaveBeenCalledTimes(1);
    expect(Object.keys(update.mock.calls[0]![0])).toEqual(['marks']);
    update.mockClear();
  }
});

const imageOf = (el: HTMLElement, nth = 0) => {
  const source = el.querySelectorAll('canvas')[nth]!;
  const copy = Object.assign(document.createElement('canvas'), {
    width: source.width,
    height: source.height,
  });
  const ctx = copy.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  return ctx.getImageData(0, 0, source.width, source.height);
};
/** The runs of device pixels `is` picks along one device row of the nth canvas, or down one column: each its first and one past its last. */
const deviceRuns = (el: HTMLElement, at: number, is: (p: number[]) => boolean, down = false, nth = 0) =>
  runsIn(imageOf(el, nth), at, is, down);
const runsIn = (
  { data: d, width, height }: ImageData,
  at: number,
  is: (p: number[]) => boolean,
  down = false,
) => {
  const runs: number[][] = [];
  for (let v = 0, n = down ? height : width; v < n; v++) {
    const i = ((down ? v : at) * width + (down ? at : v)) * 4;
    if (!is([...d.subarray(i, i + 4)])) continue;
    if (runs.at(-1)?.[1] === v) runs.at(-1)![1] = v + 1;
    else runs.push([v, v + 1]);
  }
  return runs;
};
const greenish = (p: number[]) => p[1]! > 128 && p[0]! < 128 && p[3]! > 128;
const blackish = (p: number[]) => p[3]! > 128 && Math.max(p[0]!, p[1]!, p[2]!) < 60;
const atDpr = async (dpr: number, run: () => unknown) => {
  const was = devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
  try {
    await run();
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
};
/** One row per series in each category: bars from 0 to 4 of 10, their error bars from 6 to 8 above them. */
const shared = (series: number, categories = 1) =>
  Array.from({ length: categories }, (_, c) =>
    ['a', 'b', 'c'].slice(0, series).map(s => ({ q: 'c' + c, s, v: 4, low: 6, high: 8 })),
  ).flat();
const shareProps = (horizontal: boolean, cap: string | number, more: object = {}) =>
  ({
    ...BOX,
    x: 'q',
    y: 'v',
    series: 's',
    legend: false,
    grid: false,
    radius: 0,
    colors: [RED, BLUE, '#000000'],
    errorBars: { ...SPREAD, cap, width: 2, color: PURE },
    ...(horizontal
      ? { horizontal, xAxis: { domain: [0, 10] as [number, number] }, yAxis: false as const }
      : { yAxis: { domain: [0, 10] as [number, number] }, xAxis: false as const }),
    ...more,
  }) as Record<string, unknown>;
/** Each bar's run across, read 1 of 10 from zero, and each cap's, read at 8 on its stem's side, in device pixels. */
const barsAndCaps = (el: HTMLElement, horizontal: boolean, nth = 0, high = 8) => {
  const bar = Math.round((horizontal ? 10 : 90) * devicePixelRatio);
  const across = horizontal
    ? Math.round(high * 10 * devicePixelRatio) - 1
    : Math.floor((100 - high * 10) * devicePixelRatio);
  const image = imageOf(el, nth);
  return {
    bars: [reddish, bluish, blackish]
      .flatMap(is => runsIn(image, bar, is, horizontal))
      .sort((a, b) => a[0]! - b[0]!),
    caps: runsIn(image, across, greenish, horizontal),
  };
};
/** Each cap is `share` of its bar's width about the bar's middle, within the pixel its rounding takes; touching bars' whole caps touch too. */
const sharesOf = (el: HTMLElement, horizontal: boolean, share: number, nth = 0, high = 8) => {
  const { bars, caps } = barsAndCaps(el, horizontal, nth, high);
  return sharesIn(bars, caps, share);
};
const sharesIn = (bars: number[][], caps: number[][], share: number) => {
  if (share === 1) {
    const touching = bars.reduce<number[][]>(
      (runs, [l, r]) => (runs.at(-1)?.[1] === l ? (runs.at(-1)![1] = r!) : runs.push([l!, r!]), runs),
      [],
    );
    expect(caps).toEqual(touching);
    return bars;
  }
  expect(caps).toHaveLength(bars.length);
  bars.forEach(([l, r], i) => {
    const [a, b] = caps[i]!;
    expect(Math.abs((a! + b!) / 2 - (l! + r!) / 2)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(b! - a! - Math.max(share * (r! - l!), 2 * devicePixelRatio))).toBeLessThanOrEqual(1);
  });
  return bars;
};

test.each([false, true])(
  "barChart errorBars cap '50%' and '100%' is that share of each bar as drawn, one series, a dodge of three and under maxBarWidth, at 1x and 2x, lying: %s",
  async horizontal => {
    for (const dpr of [1, 2])
      await atDpr(dpr, () => {
        for (const [series, more] of [
          [1, {}],
          [3, {}],
          [1, { maxBarWidth: 20 }],
          [3, { maxBarWidth: 15 }],
        ] as const)
          for (const [cap, share] of [
            ['50%', 0.5],
            ['100%', 1],
            ['12.5%', 0.125],
          ] as const) {
            const el = host();
            barChart(el, { data: shared(series), ...shareProps(horizontal, cap, more) } as never);
            const bars = sharesOf(el, horizontal, share);
            expect(bars, `${series} ${cap} ${JSON.stringify(more)} at ${dpr}x`).toHaveLength(series);
          }
      });
  },
);

test.each([false, true])(
  "barChart errorBars cap '0%' and cap 0 draw stems alone, and a stem stands on its bar's middle, lying: %s",
  horizontal => {
    for (const cap of ['0%', 0]) {
      const el = host();
      barChart(el, { data: shared(3), ...shareProps(horizontal, cap) } as never);
      const { bars, caps } = barsAndCaps(el, horizontal);
      expect(caps).toHaveLength(3);
      for (const [a, b] of caps) expect(b! - a!).toBeLessThanOrEqual(2 * devicePixelRatio);
      if (cap === '0%')
        caps.forEach(([a, b], i) =>
          expect(Math.abs((a! + b!) / 2 - (bars[i]![0]! + bars[i]![1]!) / 2)).toBeLessThanOrEqual(0.5),
        );
    }
  },
);

test.each([false, true])(
  "barChart errorBars cap '100%' and '50%' end on each bar's edges after a fractional pan that rounds neighbours apart, a zoom widens the caps with the bars, one series and a dodge, on canvas and WebGL, at 1x and 2x, lying: %s",
  async horizontal => {
    const axis = horizontal ? 'y' : 'x';
    for (const dpr of [1, 2])
      await atDpr(dpr, () => {
        for (const [series, more] of [
          [1, {}],
          [3, {}],
          [3, { maxBarWidth: 6 }],
        ] as const)
          for (const [categories, nth] of [
            [4, 0],
            // The bars and their error bars count together to the 10,000 rows WebGL draws from.
            [Math.ceil(5000 / series), 1],
          ] as const) {
            const widths: number[] = [];
            for (const view of [
              [-0.43, 3.57],
              [-0.43, 2.57],
            ])
              for (const [cap, share] of [
                ['100%', 1],
                ['50%', 0.5],
              ] as const) {
                const el = host();
                const props = shareProps(horizontal, cap, {
                  ...more,
                  ...(nth && { view: { [axis]: view } }),
                });
                const c = barChart(el, { data: shared(series, categories), ...(props as object) } as never);
                if (!nth) c.update({ view: { [axis]: view } });
                const at = `${series} series, ${categories} rows, ${cap}, ${dpr}x, view ${view.join()}`;
                expect(!!el.querySelectorAll('canvas')[1]?.getContext('webgl2'), at).toBe(!!nth);
                const bars = sharesOf(el, horizontal, share, nth);
                if (cap === '100%' && series === 1 && view[1] === 2.57)
                  expect(new Set(bars.map(([l, r]) => r! - l!)).size, at).toBeGreaterThan(1);
                widths.push(bars[0]![1]! - bars[0]![0]!);
              }
            if (!('maxBarWidth' in more))
              expect(widths[2]!, `${series} series, ${categories} rows`).toBeGreaterThan(widths[0]!);
          }
      });
  },
  60_000,
);

/** The runs across of the loupe's bars wholly inside it, along the line most of them cross, and of their caps, along the line that crosses most green. */
const lensBarsAndCaps = (el: HTMLElement, horizontal: boolean) => {
  const lens = loupeBox(el)!.firstElementChild as HTMLCanvasElement;
  const image = lens.getContext('2d')!.getImageData(0, 0, lens.width, lens.height);
  const [across, along] = horizontal ? [lens.height, lens.width] : [lens.width, lens.height];
  const widest = (is: (p: number[]) => boolean) => {
    let best: number[][] = [];
    for (let v = 0; v < along; v++) {
      const runs = runsIn(image, v, is, horizontal);
      if (runs.reduce((s, [a, b]) => s + b! - a!, 0) > best.reduce((s, [a, b]) => s + b! - a!, 0))
        best = runs;
    }
    return best;
  };
  const bars = widest(reddish).filter(([l, r]) => l! > 0 && r! < across);
  const caps = widest(greenish).filter(([a, b]) => bars.some(([l, r]) => a! < r! && b! > l!));
  return { bars, caps };
};

test.each([false, true])(
  "barChart errorBars cap '50%' and '100%' end on the magnified bar's edges in the loupe, over a chart on canvas and on WebGL, at 1x and 2x, as on the chart, and a cap of 4 pixels stays 8 wide, lying: %s",
  async horizontal => {
    const axis = horizontal ? 'y' : 'x';
    for (const dpr of [1, 2])
      await atDpr(dpr, async () => {
        for (const [categories, nth] of [
          [8, 0],
          [10_000, 1],
        ] as const)
          for (const [cap, share] of [
            ['50%', 0.5],
            ['100%', 1],
            [4, 0],
          ] as const) {
            const el = host();
            barChart(el, {
              data: shared(1, categories),
              ...shareProps(horizontal, cap, {
                width: 600,
                height: 400,
                loupe: { zoom: 2 },
                view: { [axis]: [-0.5, 7.5] },
              }),
            } as never);
            const at = `${categories} categories, cap ${cap}, ${dpr}x`;
            expect(!!el.querySelectorAll('canvas')[1]?.getContext('webgl2'), at).toBe(!!nth);
            const main = deviceRuns(el, Math.round((horizontal ? 60 : 360) * dpr), reddish, horizontal, nth);
            const across = Math.round((horizontal ? 480 : 80) * dpr) - (horizontal ? 1 : 0);
            if (share) sharesIn(main, deviceRuns(el, across, greenish, horizontal, nth), share);
            // The second category's bar, at 2 of 10.
            const [x, y] = horizontal ? [120, 75] : [112, 320];
            hover(el, x, y);
            await nextFrame();
            const { bars, caps } = lensBarsAndCaps(el, horizontal);
            expect(main, at).toHaveLength(8);
            expect(bars.length, at).toBeGreaterThan(0);
            expect(bars[0]![1]! - bars[0]![0]!, at).toBeGreaterThan(1.5 * (main[1]![1]! - main[1]![0]!));
            if (share) sharesIn(bars, caps, share);
            else {
              expect(caps.length, at).toBeGreaterThan(0);
              for (const [a, b] of caps) expect(Math.abs(b! - a! - 2 * 4 * dpr), at).toBeLessThanOrEqual(1);
            }
          }
      });
  },
);

test("barChart errorBars cap '100%' on a bar one device pixel wide is that pixel, and on the first and the last category is not clipped", () => {
  for (const categories of [3, 64]) {
    const el = host();
    // A 1 px line at 8.05 fills its row, as a 2 px stem would be wider than the bar.
    const data = shared(1, categories).map(r => ({ ...r, high: 8.05 }));
    const errorBars = { ...SPREAD, cap: '100%', width: 1, color: PURE };
    barChart(el, { data, ...shareProps(false, '100%', { errorBars }) } as never);
    const bars = sharesOf(el, false, 1, 0, 8.05);
    if (categories === 64) expect(bars.some(([l, r]) => r! - l! === 1)).toBe(true);
    else
      expect([bars.length, bars[0]![0]! > 0, bars.at(-1)![1]! < 100 * devicePixelRatio]).toEqual([
        3,
        true,
        true,
      ]);
  }
});

const painted = (el: HTMLElement) => {
  const c = el.querySelector('canvas')!;
  return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.join();
};

test("barChart errorBars: a change of cap or color by update() draws as a chart mounted with it, '25%' to '75%' and stack false, true, false at '100%' too", () => {
  let props = { data: shared(1, 3), ...(shareProps(false, '25%') as object) };
  const el = host();
  const c = barChart(el, props as never);
  for (const change of [
    { errorBars: { ...SPREAD, cap: '75%', width: 2, color: PURE } },
    { errorBars: { ...SPREAD, cap: '75%', width: 2, color: 'rgba(0,0,0,0.6)' } },
    { errorBars: { ...SPREAD, cap: '100%', width: 2, color: PURE } },
    { stack: true },
    { stack: false },
    { errorBars: { ...SPREAD, cap: 3, width: 2, color: 'rgba(0,0,0,0.6)' } },
  ]) {
    c.update(change as never);
    props = { ...props, ...change };
    const fresh = host();
    barChart(fresh, props as never);
    expect(painted(el) === painted(fresh), JSON.stringify(change)).toBe(true);
  }
});

test('errorBars color takes any CSS colour, its alpha on canvas, WebGL, toBlob and the loupe, and the hit keeps the bar colour', async () => {
  const props = (rows: number) =>
    ({
      ...BOX,
      data: shared(1, rows),
      x: 'q',
      y: 'v',
      series: 's',
      legend: false,
      grid: false,
      xAxis: false,
      colors: [RED],
      yAxis: { domain: [0, 10] as [number, number] },
      errorBars: { ...SPREAD, width: 4, color: 'rgba(0,0,0,0.6)' },
      // Three categories in view draw on WebGL where there are many.
      view: { x: [-0.5, rows > 1 ? 2.5 : 0.5] as [number, number] },
    }) as const;
  // The stem of the first bar, from 6 to 8 of 10, over nothing.
  for (const [rows, nth, x] of [
    [1, 0, 50],
    [10_000, 1, 16],
  ] as const) {
    const onHover = vi.fn();
    const el = host();
    const c = barChart(el, { ...props(rows), onHover });
    expect(!!el.querySelectorAll('canvas')[1]?.getContext('webgl2')).toBe(!!nth);
    expect(pixel(el, x, 30, nth)[3], `${rows} rows`).toBeGreaterThanOrEqual(150);
    expect(pixel(el, x, 30, nth)[3], `${rows} rows`).toBeLessThanOrEqual(156);
    expect(pixel(el, x, 30, nth).slice(0, 3)).toEqual([0, 0, 0]);
    if (nth) continue;
    // The picture is on the theme's surface, which the whisker lets 0.4 of through.
    const png = await decode(await toBlob(c, { scale: 1 }));
    const ground = png.at(5, 5).slice(0, 3);
    expect(
      png
        .at(50, 30)
        .slice(0, 3)
        .every((v, k) => Math.abs(v - ground[k]! * 0.4) <= 3),
    ).toBe(true);
    hover(el, 50, 30);
    expect(lastHit(onHover)).toMatchObject({ mark: { type: 'errorBars' }, color: RED });
  }
  const el = host();
  barChart(el, { ...props(1), width: 600, height: 400, loupe: { zoom: 2 } } as never);
  hover(el, 300, 120);
  await nextFrame();
  expect(boxShows(loupeBox(el))).toBe(true);
  const lens = loupeBox(el)!.firstElementChild as HTMLCanvasElement;
  const d = lens.getContext('2d')!.getImageData(0, 0, lens.width, lens.height).data;
  // The lens is transparent off the marks, so a blank lens counts no whisker pixel.
  let [whisker, bar] = [0, 0];
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b, alpha] = d.subarray(i, i + 4);
    if (!r && !g && !b && alpha! >= 150 && alpha! <= 156) whisker++;
    if (r === 255 && !g && !b && alpha === 255) bar++;
  }
  expect([whisker > 0, bar > 0]).toEqual([true, true]);
});

test('errorBars color on a line and a scatter replaces the series colour, and left out keeps it', () => {
  const line = lineChart.spec({
    data: spans,
    y: 'mean',
    colors: [RED],
    errorBars: { ...SPREAD, color: BLUE },
  });
  const dotted = scatterChart.spec({
    data: spans,
    x: 'dose',
    colors: [RED],
    errorBars: { ...SPREAD, color: BLUE },
  });
  const bars = barChart.spec({ data: spans, colors: [RED], errorBars: { ...SPREAD, color: BLUE } });
  for (const spec of [line, dotted, bars])
    expect(spec.marks.find(m => m.type === 'errorBars')!.color).toBe(BLUE);
  expect(
    scatterChart.spec({ data: spans, x: 'dose', colors: [RED], errorBars: SPREAD }).marks[0]!.color,
  ).toBe(RED);
});

test("errorBars cap and width throw unless a number of pixels, a percent on bars alone, at build and at update(), leaving the chart as it was; 0.18's throws come first", () => {
  const pixels = /takes a number of pixels from 0 up, or a percent from '0%' to '100%'$/;
  type Cap = BarErrorBars<never>['cap'];
  const typed: Cap[] = [
    0,
    4,
    '0%',
    '05%',
    '50%',
    '12.5%',
    '0.05%',
    '1.505%',
    '99.999%',
    '100%',
    '100.0%',
    '100.00%',
  ];
  const untyped: Cap[] = [
    // @ts-expect-error
    '.5%',
    // @ts-expect-error
    '1e1%',
    // @ts-expect-error
    '-0%',
    // @ts-expect-error
    '-5%',
    // @ts-expect-error
    '0x1%',
    // @ts-expect-error
    '150%',
    // @ts-expect-error
    '101%',
    // @ts-expect-error
    '+50%',
  ];
  // Past the point the type takes any text, as its JSDoc says: these throw only at build.
  const decimals: Cap[] = ['50.%', '1.-5%', '1. 5%', '1.5e1%', '100.5%', '100.05%'];
  const caps = [NaN, -1, Infinity, '50', ' 50%', '50 %', ...untyped, ...decimals, true];
  for (const cap of typed)
    expect(() => barChart.spec({ data: spans, errorBars: { ...SPREAD, cap } } as never)).not.toThrow();
  const widths = [NaN, -1, 0, Infinity, '2', true];
  for (const cap of caps) {
    expect(() => barChart.spec({ data: spans, errorBars: { ...SPREAD, cap } } as never), String(cap)).toThrow(
      new RegExp(`^barChart: errorBars.cap ${pixels.source}`),
    );
    expect(
      () => lineChart.spec({ data: spans, errorBars: { ...SPREAD, cap } } as never),
      String(cap),
    ).toThrow(/^lineChart: errorBars.cap takes a number of pixels from 0 up$/);
  }
  for (const width of widths)
    for (const [name, spec] of [
      ['barChart', barChart.spec],
      ['lineChart', lineChart.spec],
      ['scatterChart', (p: object) => scatterChart.spec({ x: 'dose', ...p } as never)],
    ] as const)
      expect(() => spec({ data: spans, errorBars: { ...SPREAD, width } } as never), String(width)).toThrow(
        `${name}: errorBars.width takes a number of pixels above 0`,
      );
  for (const cap of [0, 4, 12.5, '0%', '50%', '12.5%', '100%', '100.0%'])
    expect(() => barChart.spec({ data: spans, errorBars: { ...SPREAD, cap } } as never)).not.toThrow();
  for (const [name, spec] of [
    ['lineChart', lineChart.spec],
    ['scatterChart', (p: object) => scatterChart.spec({ x: 'dose', ...p } as never)],
    ['scatterChart', (p: object) => scatterChart.spec({ x: 'mean', y: 'dose', ...p } as never)],
  ] as const)
    expect(() => spec({ data: spans, errorBars: { ...SPREAD, cap: '50%' } } as never)).toThrow(
      `${name}: errorBars.cap takes a percent only on bars`,
    );
  const two = spans.map(r => ({ ...r, other: 1 }));
  expect(() =>
    barChart.spec({
      data: two,
      y: ['mean', 'other'],
      stack: true,
      errorBars: { ...SPREAD, cap: '150%' },
    } as never),
  ).toThrow(/^barChart: with errorBars there is one y/);
  expect(() =>
    barChart.spec({
      data: spans,
      x: 'mean',
      y: 'mean',
      series: 'dose',
      stack: true,
      errorBars: { ...SPREAD, cap: '50%' },
    }),
  ).toThrow(/^barChart: errorBars do not apply to stacked bars/);
  expect(() =>
    barChart.spec({
      data: spans,
      stack: true,
      group: { mean: 'a' },
      errorBars: { ...SPREAD, cap: -1 },
    } as never),
  ).toThrow(/^barChart: group does not apply with errorBars/);
  for (const [name, draw, own] of [
    ['barChart', barChart, { errorBars: { ...SPREAD, cap: '50%', width: 4 } }],
    ['lineChart', lineChart, { y: 'mean', errorBars: { ...SPREAD, width: 4 } }],
    ['scatterChart', scatterChart, { x: 'dose', errorBars: { ...SPREAD, width: 4 } }],
  ] as const) {
    const el = host();
    const c = (draw as typeof barChart)(el, { data: spans, ...BOX, ...own } as never);
    const was = painted(el);
    const rejected = (errorBars: object, thrown: string | RegExp) => {
      expect(
        () => c.update({ errorBars: { ...SPREAD, ...errorBars } } as never),
        String(Object.values(errorBars)),
      ).toThrow(thrown);
      expect(painted(el), `${name} ${String(Object.values(errorBars))}`).toBe(was);
    };
    for (const cap of caps)
      rejected(
        { cap },
        name === 'barChart'
          ? new RegExp(`^barChart: errorBars.cap ${pixels.source}`)
          : new RegExp(`^${name}: errorBars.cap takes a number of pixels from 0 up$`),
      );
    for (const width of widths)
      rejected({ width }, `${name}: errorBars.width takes a number of pixels above 0`);
    if (name !== 'barChart') rejected({ cap: '50%' }, `${name}: errorBars.cap takes a percent only on bars`);
    for (const color of [5, true, {}, [PURE]]) {
      const wrong = `${name}: errorBars.color takes a colour`;
      expect(() => draw.spec({ data: spans, ...own, errorBars: { ...SPREAD, color } } as never)).toThrow(
        wrong,
      );
      rejected({ color }, wrong);
    }
    for (const color of ['', 'no colour'])
      expect(() =>
        draw.spec({ data: spans, ...own, errorBars: { ...SPREAD, color } } as never),
      ).not.toThrow();
  }
});

test("barChart errorBars cap '100%' on one series with stack: true is its bar's width, as wide as the stack lays it", () => {
  const el = host();
  barChart(el, { data: shared(1), ...shareProps(false, '100%', { stack: true }) } as never);
  const [bar] = sharesOf(el, false, 1);
  expect(bar![1]! - bar![0]!).toBe(Math.round(80 * devicePixelRatio));
});

test("errorBars cap as a percent: the stroke answers the pointer along the whole cap, its reach and overhang are the bar's, and text at 'cap' stands where a cap of pixels puts it", () => {
  const onHover = vi.fn();
  const el = host();
  barChart(el, { data: shared(1), ...shareProps(false, '100%', { onHover }) } as never);
  hover(el, 22, 20);
  expect(lastHit(onHover)).toMatchObject({ mark: { type: 'errorBars' }, row: 0 });
  const px = host();
  barChart(px, { data: shared(1), ...shareProps(false, 4, { onHover }) } as never);
  hover(px, 22, 20);
  expect(lastHit(onHover)).toBeNull();
  const spec = barChart.spec({ data: shared(1), ...shareProps(false, '100%') } as never);
  const errors = spec.marks.find(m => m.type === 'errorBars')!;
  expect(errors.overhang).toBe(1);
  const [lo, hi] = errors.drawnX!({ ox: 0, kx: 100, dpr: 1 });
  expect([lo![0], hi![0]]).toEqual([-0.31, 0.31]);
  const labelled = (cap: string | number) => {
    const el = host();
    barChart(el, {
      data: shared(1),
      ...shareProps(false, cap, { text: { at: 'cap' } }),
      errorBars: { ...SPREAD, cap, color: 'transparent' },
    } as never);
    const c = el.querySelector('canvas')!;
    const ids = /swiftplot-\w+/g;
    return (
      el.innerHTML.replace(ids, '') + c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.join()
    );
  };
  expect(labelled('50%') === labelled(4)).toBe(true);
});

test('scatterChart passes alpha and ring to the dots of every series', () => {
  const data = [
    { s: 'a', h: 2, w: 2 },
    { s: 'b', h: 5, w: 5 },
  ];
  for (const m of scatterChart.spec({ data, series: 's', alpha: 0.6, ring: 2 }).marks)
    expect(m.options).toMatchObject({ alpha: 0.6, ring: 2 });
  expect(scatterChart.spec({ data, series: 's' }).marks[0]!.options).not.toHaveProperty('ring');
});

const DELIVERIES = [
  { courier: 'North', minutes: 2, late: 1 },
  { courier: 'East', minutes: 8, late: 3 },
  { courier: 'North', minutes: 5, late: 2 },
];

test('scatterChart puts a text y on a band axis in order of first appearance, by name or accessor', () => {
  const spec = scatterChart.spec({ data: DELIVERIES, x: 'minutes', y: 'courier' });
  expect(spec.x).toMatchObject({ label: 'minutes' });
  expect(spec.y).toMatchObject({ label: 'courier', categories: ['North', 'East'] });
  expect(columns(spec)).toEqual([['courier', [2, 8, 5], [0, 1, 0], [4, 4, 4]]]);
  expect(scatterChart.spec({ data: DELIVERIES, x: 'minutes', y: d => d.courier }).y).toMatchObject({
    label: '',
    categories: ['North', 'East'],
  });
  expect(scatterChart.spec({ data: DELIVERIES, y: 'courier', yAxis: { label: 'Who' } }).y).toMatchObject({
    label: 'Who',
  });
  const grouped = scatterChart.spec({ data: DELIVERIES, x: 'minutes', y: 'courier', series: 'courier' });
  expect(columns(grouped)).toEqual([
    ['North', [2, 5], [0, 0], [4, 4]],
    ['East', [8], [1], [4]],
  ]);
  const both = scatterChart.spec({ data: DELIVERIES, x: 'minutes', y: 'courier', y2: 'late' });
  expect(both.y2).toMatchObject({ label: 'late' });
  expect(both.y2).not.toHaveProperty('categories');
  expect(both.marks[1]!.yAxis).toBe('y2');
});

test('scatterChart tooltip names the category of a text y, and a y2 value stays a number', () => {
  const el = host();
  scatterChart(el, {
    data: DELIVERIES,
    x: 'minutes',
    y: 'courier',
    y2: 'late',
    ...BOX,
    legend: false,
    xAxis: { domain: [0, 10] },
    yAxis: { format: v => `${v} no` },
    y2Axis: { domain: [0, 10] },
  });
  hover(el, 80, 75);
  expect(tipRows(el)).toEqual(['courier: 8, East']);
  hover(el, 80, 70);
  expect(tipRows(el)).toEqual(['late: 8, 3']);
});

test('a text y is never guessed, and is scatterChart alone', () => {
  expect(scatterChart.spec({ data: DELIVERIES }).y).toMatchObject({ label: 'late' });
  expect(() =>
    scatterChart.spec({ data: DELIVERIES.map(({ courier, minutes }) => ({ courier, minutes })) }),
  ).toThrow(/^scatterChart: a scatter chart needs two fields/);
  for (const chart of [lineChart, areaChart, barChart]) {
    expect(() => chart.spec({ data: DELIVERIES, x: 'minutes', y: 'courier' } as never)).toThrow(
      /: y "courier" is text, not numbers\./,
    );
    expect(() =>
      chart.spec({ data: DELIVERIES, x: 'minutes', y: d => d.courier, series: 'courier' }),
    ).toThrow(/: the accessor y1 is text, not numbers\./);
  }
  const dated = [{ at: '2026-01-02', n: 1 }];
  expect(() => scatterChart.spec({ data: dated, x: 'n', y: 'at' })).toThrow(
    /^scatterChart: y "at" is time, not numbers or text/,
  );
  const bad = (props: object) => () =>
    scatterChart.spec({ data: DELIVERIES, x: 'minutes', y: 'courier', ...props } as never);
  expect(bad({ yAxis: LOG })).toThrow(/^scatterChart: yAxis.scale 'log' does not apply to a text y/);
  expect(bad({ errorBars: { low: 'late', high: 'late', axis: 'y' } })).toThrow(
    /^scatterChart: errorBars along y do not apply to a text y/,
  );
});

test('scatterChart errorBars lie down along x with a text y or axis x, and only there', () => {
  const lying = (o: Options) =>
    o.marks
      .filter(m => m.type === 'errorBars')
      .map(m => {
        const { y, x1, x2 } = m.options as { y: Col; x1: Col; x2: Col };
        return [numbers(y), numbers(x1), numbers(x2)];
      });
  const flat = [
    [0, 1, 2],
    [4, 5, 2],
    [6, 8, 3.5],
  ];
  expect(lying(scatterChart.spec({ data: spans, x: 'mean', y: 'dose', errorBars: SPREAD }))).toEqual([flat]);
  const numeric = {
    data: spans,
    x: 'mean',
    y: 'high',
    errorBars: { low: 'low', high: 'high', axis: 'x' },
  } as const;
  expect(lying(scatterChart.spec(numeric))).toEqual([[[6, 8, 3.5], flat[1], flat[2]]]);
  expect(lying(scatterChart.spec({ ...numeric, yAxis: { scale: 'log' } }))[0]!.slice(1)).toEqual(
    flat.slice(1),
  );
  expect(() => scatterChart.spec({ ...numeric, x: 'dose' })).toThrow(
    /^scatterChart: errorBars along x need an x of numbers/,
  );
  expect(() =>
    lineChart.spec({ data: spans, y: 'mean', errorBars: { ...SPREAD, axis: 'y' } } as never),
  ).toThrow(/^lineChart: errorBars.axis applies to scatterChart only/);
});

test("scatterChart shape 'tick' draws ticks r long that answer the tooltip, and an update switches the shape", () => {
  const props = {
    data: DELIVERIES,
    x: 'minutes' as const,
    y: 'courier' as const,
    ...BOX,
    xAxis: { domain: [0, 10] as [number, number] },
    colors: [RED],
  };
  const spec = scatterChart.spec({ ...props, shape: 'tick', r: 10, alpha: 0.6 });
  expect(spec.marks.map(m => [m.type, m.options])).toEqual([
    ['ticks', expect.objectContaining({ size: 10, alpha: 0.6, label: 'courier', color: RED })],
  ]);
  expect(scatterChart.spec({ ...props, shape: 'tick' }).marks[0]!.options).toMatchObject({ size: 4 });
  expect(scatterChart.spec({ ...props, shape: 'dot' }).marks[0]!.type).toBe('dots');
  for (const wrong of [{ r: 'late' }, { ring: 2 }])
    expect(() => scatterChart.spec({ ...props, ...wrong, shape: 'tick' } as never)).toThrow(
      /^scatterChart: .* does not apply to shape 'tick'/,
    );

  const el = host();
  const c = scatterChart(el, { ...props, r: 10 });
  hover(el, 20, 25);
  expect(tipRows(el)).toEqual(['courier: 2, North']);
  expect(isRed(el, 26, 25)).toBe(true);
  c.update({ shape: 'tick' });
  hover(el, 35, 55);
  expect(tipOf(el)()).toBe(false);
  hover(el, 20, 18);
  expect(tipOf(el)()).toBe(true);
  expect(tipRows(el)).toEqual(['courier: 2, North']);
  expect(isRed(el, 26, 25)).toBe(false);
  const inked = (y: number) => [19, 20].some(x => pixel(el, x, y)[3]! > 0);
  expect([33, 25, 17].map(inked)).toEqual([true, true, true]);
  expect([39, 12].map(inked)).toEqual([false, false]);
  c.update({ r: 4 });
  expect([33, 25, 17].map(inked)).toEqual([false, true, false]);
});

test('scatterChart tickWidth paints a tick that wide, redraws on update, and an equal value sends nothing', () => {
  const props = {
    data: DELIVERIES,
    x: 'minutes' as const,
    y: 'late' as const,
    ...BOX,
    grid: false,
    xAxis: { domain: [0, 10] as [number, number] },
    yAxis: { domain: [0, 4] as [number, number] },
    colors: [RED],
    shape: 'tick' as const,
    r: 10,
  };
  expect(scatterChart.spec({ ...props, tickWidth: 4 }).marks[0]!.options).toMatchObject({ width: 4 });
  expect(scatterChart.spec(props).marks[0]!.options).not.toHaveProperty('width');
  const el = host();
  const c = scatterChart(el, props);
  const inked = (x: number) => pixel(el, x, 75)[3]! > 0;
  const across = () => [16, 17, 18, 19, 20, 21, 22, 23].map(inked);
  expect(across()).toEqual([false, false, false, true, true, false, false, false]);
  const update = vi.spyOn(c.chart, 'update');
  c.update({ tickWidth: 4 });
  expect(keysOf(update)).toEqual([['marks']]);
  expect(across()).toEqual([false, false, true, true, true, true, false, false]);
  expect([18, 19, 20, 21].every(x => isRed(el, x, 75))).toBe(true);
  c.update({ tickWidth: 4 });
  expect(update).toHaveBeenCalledTimes(1);
  c.update({ tickWidth: undefined });
  expect(across()).toEqual([false, false, false, true, true, false, false, false]);
});

test("scatterChart tickWidth: only a given width reaches past the plot's edge, and the default margins hold a 5 px tick whole", () => {
  const props = {
    data: [{ x: 10, y: 1 }],
    ...BOX,
    margin: { ...ZERO, right: 10 },
    xAxis: { domain: [0, 10] as [number, number] },
    yAxis: { domain: [0, 2] as [number, number] },
    colors: [RED],
    shape: 'tick' as const,
    r: 10,
  };
  const el = host();
  const c = scatterChart(el, props);
  const inked = (x: number) => pixel(el, x, 50)[3]! > 0;
  expect([89, 90, 91].map(inked)).toEqual([true, false, false]);
  c.update({ tickWidth: 1 });
  expect([89, 90, 91].map(inked)).toEqual([true, true, false]);
  c.update({ tickWidth: 5 });
  expect([87, 88, 89, 90, 91, 92, 93].map(inked)).toEqual([true, true, true, true, true, true, false]);

  let layout: Layout | undefined;
  const own = host();
  scatterChart(own, {
    ...props,
    margin: undefined,
    tickWidth: 5,
    onLayout: l => {
      layout = l;
    },
  });
  const [at, mid] = [layout!.xPx!(10), layout!.yPx!(1)];
  expect(layout!.margin.right).toBeGreaterThanOrEqual(3);
  expect([-3, -2, -1, 0, 1, 2].map(d => pixel(own, Math.floor(at) + d, Math.round(mid))[3]! > 0)).toEqual([
    true,
    true,
    true,
    true,
    true,
    true,
  ]);
});

test("scatterChart tickWidth takes shape 'tick' and 0 or more, at build and on update, with data or none", () => {
  const props = {
    data: DELIVERIES,
    x: 'minutes' as const,
    y: 'late' as const,
    ...BOX,
    xAxis: { domain: [0, 10] as [number, number] },
  } as const;
  const shapeless = /^scatterChart: tickWidth applies to shape 'tick' only$/;
  const wide = /^scatterChart: tickWidth takes 0 or more$/;
  for (const shape of ['dot', 'star', undefined] as const)
    expect(() => scatterChart.spec({ ...props, shape, tickWidth: 2 })).toThrow(shapeless);
  for (const data of [DELIVERIES, []])
    for (const tickWidth of [-1, Number.NaN, Infinity, '2'])
      expect(() => scatterChart.spec({ ...props, data, shape: 'tick', tickWidth } as never)).toThrow(wide);

  const el = host();
  const c = scatterChart(el, { ...props, shape: 'tick', tickWidth: 4 });
  const before = drawn(el);
  expect(() => c.update({ shape: 'dot' })).toThrow(shapeless);
  expect(() => c.update({ tickWidth: -1 })).toThrow(wide);
  expect(drawn(el)).toBe(before);
  const dots = scatterChart(host(), props);
  expect(() => dots.update({ tickWidth: 2 })).toThrow(shapeless);
  const empty = scatterChart(host(), { ...props, data: [] as typeof DELIVERIES, shape: 'tick' });
  expect(() => empty.update({ tickWidth: Number.NaN })).toThrow(wide);
  expect(() =>
    scatterChart(host(), { ...props, data: [] as typeof DELIVERIES, shape: 'tick', tickWidth: -2 }),
  ).toThrow(wide);
});

test('scatterChart tickWidth 0 draws no tick and answers the pointer as a 1 px tick does, from its edge', () => {
  const props = {
    data: DELIVERIES,
    x: 'minutes' as const,
    y: 'late' as const,
    ...BOX,
    grid: false,
    xAxis: { domain: [0, 10] as [number, number] },
    yAxis: { domain: [0, 4] as [number, number] },
    shape: 'tick' as const,
    r: 10,
  };
  const hits = (tickWidth?: number) => {
    const el = host();
    const onHover = vi.fn();
    scatterChart(el, { ...props, tickWidth, onHover });
    hover(el, 21, 75);
    const { row, distance } = lastHit(onHover)!;
    return { row, distance, ink: [19, 20].some(x => pixel(el, x, 75)[3]! > 0) };
  };
  expect(hits()).toEqual({ row: 0, distance: 0.5, ink: true });
  expect(hits(0)).toEqual({ row: 0, distance: 0.5, ink: false });
});

test("scatterChart shape 'tick' answers onHover and onClick with the row's source", () => {
  const [onHover, onClick] = [vi.fn(), vi.fn()];
  const el = host();
  scatterChart(el, {
    data: DELIVERIES,
    x: 'minutes',
    y: 'courier',
    ...BOX,
    xAxis: { domain: [0, 10] },
    shape: 'tick',
    onHover,
    onClick,
  });
  hover(el, 21, 25);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, distance: 0.5 });
  click(el, 49, 23);
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 2, source: 2 });
  hover(el, 35, 55);
  expect(lastHit(onHover)).toBeNull();
});

test('errorBars on a scatter answer with the tooltip, the colour and the source their point has, by the series label', () => {
  const onHover = vi.fn();
  const el = host();
  scatterChart(el, {
    data: spans,
    x: 'dose',
    y: { field: 'mean', label: 'Mean' },
    errorBars: SPREAD,
    ...BOX,
    ...TEN,
    colors: [RED],
    onHover,
  });
  hover(el, 50, 30);
  const [text, color] = [tipRows(el), tipColors(el)];
  expect(text).toEqual(['Mean: some, 7 (5 – 8)']);
  hover(el, 50, 45);
  expect([tipRows(el), tipColors(el)]).toEqual([text, color]);
  const hit = lastHit(onHover)!;
  expect(hit).toMatchObject({ row: 1, source: 1, y: 7, mark: { type: 'errorBars' } });
  expect(hit).not.toHaveProperty('value');
});

test('errorBars lying on a scatter with a text y or a log y answer x as the observation, as their point', () => {
  const onHover = vi.fn();
  const el = host();
  scatterChart(el, {
    data: spans,
    x: 'mean',
    y: 'dose',
    errorBars: SPREAD,
    ...BOX,
    xAxis: { domain: [0, 10] },
    onHover,
  });
  hover(el, 70, 50);
  const text = tipRows(el);
  expect(text).toEqual(['dose: 7 (5 – 8), some']);
  hover(el, 55, 50);
  expect(tipRows(el)).toEqual(text);
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 1, x: 7, mark: { type: 'errorBars' } });
  expect(lastHit(onHover)).not.toHaveProperty('value');

  const logged = host();
  scatterChart(logged, {
    data: spans,
    x: 'mean',
    y: 'high',
    errorBars: { low: 'low', high: 'high', axis: 'x' },
    ...BOX,
    xAxis: { domain: [0, 10] },
    yAxis: { scale: 'log', domain: [1, 10] },
    onHover,
  });
  hover(logged, 70, 10);
  const dot = tipRows(logged);
  expect(dot).toEqual(['high: 7 (5 – 8), 8']);
  hover(logged, 55, 10);
  expect(tipRows(logged)).toEqual(dot);
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 1, x: 7, mark: { type: 'errorBars' } });
});

test('errorBars on dodged bars answer with the tooltip and colour of their bar, y the observation, and the source', () => {
  const onHover = vi.fn();
  const el = host();
  barChart(el, {
    data: [
      { q: 'one', s: 'a', v: 7, low: 5, high: 8 },
      { q: 'one', s: 'b', v: 4, low: 2, high: 6 },
    ],
    y: 'v',
    series: 's',
    x: 'q',
    errorBars: SPREAD,
    ...BOX,
    ...TEN,
    legend: false,
    colors: [RED, BLUE],
    onHover,
  });
  hover(el, 30, 60);
  const [text, color] = [tipRows(el), tipColors(el)];
  expect(text).toEqual(['one', 'a: 7 (5 – 8)', 'b: 4 (2 – 6)']);
  expect(color).toEqual([undefined, 'rgb(255, 0, 0)', 'rgb(0, 0, 255)']);
  hover(el, 30, 25);
  expect([tipRows(el), tipColors(el)]).toEqual([text, color]);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, y: 7, mark: { type: 'errorBars' } });
  expect(lastHit(onHover)).not.toHaveProperty('value');
});

test("a bar coloured by color keeps its row's colour in the tooltip over its cap, and a row with no value answers at the middle of its ends", () => {
  const onHover = vi.fn();
  const el = host();
  barChart(el, {
    data: [
      { c: 'a', v: null, low: 2, high: 6, ink: RED },
      { c: 'b', v: 5, low: 4, high: 9, ink: '#00ff00' },
    ],
    x: 'c',
    y: 'v',
    color: 'ink',
    errorBars: SPREAD,
    ...BOX,
    ...TEN,
    onHover,
  });
  hover(el, 77, 10);
  expect(tipColors(el)).toEqual([undefined, 'rgb(0, 255, 0)']);
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 1, mark: { type: 'errorBars' } });
  hover(el, 25, 60);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, y: 4, mark: { type: 'errorBars' } });
  // A column with no bar has the row of its ends, in its row's colour; the bar nearest still names the error bar's row.
  expect(tipRows(el)).toEqual(['a', 'v: – (2 – 6)']);
  expect(tipColors(el)).toEqual([undefined, 'rgb(255, 0, 0)']);
});

test('on a log y, an error bar with no value answers at the middle of its ends as written', () => {
  const onHover = vi.fn();
  const el = host();
  scatterChart(el, {
    data: [{ x: 5, mean: null, low: 1, high: 9 }],
    x: 'x',
    y: 'mean',
    errorBars: SPREAD,
    ...BOX,
    xAxis: { domain: [0, 10] },
    yAxis: { scale: 'log', domain: [1, 10] },
    onHover,
  });
  hover(el, 50, 50);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, mark: { type: 'errorBars' } });
  expect(lastHit(onHover)!.y).toBeCloseTo(5, 9);
  expect(tipRows(el)).toEqual(['mean: 5, –']);
});

test('on a log y, an error bar over a value the axis cannot plot shows its value as a gap', () => {
  for (const mean of [0, -3]) {
    const onHover = vi.fn();
    const el = host();
    scatterChart(el, {
      data: [{ x: 5, mean, low: 1, high: 9 }],
      x: 'x',
      y: 'mean',
      errorBars: SPREAD,
      ...BOX,
      xAxis: { domain: [0, 10] },
      yAxis: { scale: 'log', domain: [1, 10] },
      onHover,
    });
    hover(el, 50, 50);
    expect(lastHit(onHover)!.y).toBeCloseTo(5, 9);
    expect(tipRows(el)).toEqual(['mean: 5, –']);
  }
});

test('an error bar with no value between ends near the largest double answers at their middle, not Infinity', () => {
  const onHover = vi.fn();
  const el = host();
  scatterChart(el, {
    data: [{ x: 5, mean: null, low: 1e308, high: 1.6e308 }],
    x: 'x',
    y: 'mean',
    errorBars: SPREAD,
    ...BOX,
    xAxis: { domain: [0, 10] },
    yAxis: { scale: 'log', domain: [1e308, 1.7e308] },
    onHover,
  });
  hover(el, 50, 50);
  expect(lastHit(onHover)!.y / 1.3e308).toBeCloseTo(1, 9);
});

test("a lineChart's error bar gives onHover its row, snaps the x-mode tooltip to the row with its ends and leaves the focus", () => {
  const onHover = vi.fn();
  const data = [0, 1, 2].flatMap(t => [
    { t, s: 'a', v: 2, low: 1, high: 5.5 },
    { t, s: 'b', v: 9.5, low: null, high: null },
  ]);
  const shown = (errorBars?: typeof SPREAD) => {
    const el = host();
    lineChart(el, {
      data,
      x: 't',
      y: 'v',
      series: 's',
      errorBars,
      ...BOX,
      ...TEN,
      xAxis: { domain: [0, 2] },
      colors: [RED, BLUE],
      legend: false,
      onHover,
    });
    hover(el, 52, 45);
    return { tip: tipRows(el), b: pixel(el, 10, 5) };
  };
  const plain = shown();
  expect(lastHit(onHover)).toBeNull();
  expect(plain.tip).toEqual(['1', 'a: 2', 'b: 9.5']);
  expect(shown(SPREAD)).toEqual({ ...plain, tip: ['1', 'a: 2 (1 – 5.5)', 'b: 9.5'] });
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 2, y: 2, mark: { type: 'errorBars' } });
});

test("a red line's error bars are still red, and a bar chart's take the text colour", () => {
  const el = host();
  lineChart(el, {
    data: spans,
    y: 'mean',
    errorBars: { ...SPREAD, width: 2 },
    colors: [RED],
    ...BOX,
    ...TEN,
  });
  expect(isRed(el, 50, 45)).toBe(true);
  const spec = barChart.spec({ data: spans, errorBars: SPREAD, colors: [RED] });
  expect(spec.marks[1]!.color).toBe(light.text);
});

test('on one series, a pointer on the stem inside a bar or dot dims the other rows as over its body', () => {
  const bars = host();
  barChart(bars, { data: spans, errorBars: SPREAD, ...BOX, ...TEN });
  const lit = pixel(bars, 16, 80);
  hover(bars, 55, 70);
  const body = pixel(bars, 16, 80);
  expect(body).not.toEqual(lit);
  hover(bars, 50, 40);
  expect(pixel(bars, 16, 80)).toEqual(body);

  const dotted = host();
  scatterChart(dotted, { data: spans, x: 'dose', r: 10, errorBars: SPREAD, ...BOX, ...TEN });
  const full = pixel(dotted, 12, 50);
  hover(dotted, 56, 30);
  const dot = pixel(dotted, 12, 50);
  expect(dot).not.toEqual(full);
  hover(dotted, 50, 36);
  expect(pixel(dotted, 12, 50)).toEqual(dot);
});

test("a pointer on dot A's stem, nearer to dot B of another series, names A and dims B", () => {
  const el = host();
  scatterChart(el, {
    data: [
      { x: 5, y: 5, s: 'a', low: 1, high: 9 },
      { x: 6.2, y: 2.5, s: 'b', low: null, high: null },
    ],
    x: 'x',
    y: 'y',
    series: 's',
    errorBars: SPREAD,
    ...BOX,
    ...TEN,
    xAxis: { domain: [0, 10] },
    colors: [RED, BLUE],
    legend: false,
  });
  const b = pixel(el, 62, 75);
  expect(b).toEqual([0, 0, 255, 255]);
  hover(el, 50, 75);
  expect(tipRows(el)).toEqual(['a: 5, 5 (1 – 9)']);
  expect(pixel(el, 62, 75)).not.toEqual(b);
});
const usd = (v: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v);

test('error bar ends: a scatter writes them after the value it observes, in the format of the axis the bar runs along', () => {
  const data = [{ x: 5, d: 'p', m: 5, lo: 2, hi: 8.5 }];
  const tip = (props: object, at: [number, number][]) => {
    const el = host();
    (scatterChart as unknown as Loose)(el, { data, ...BOX, ...props });
    return at.map(([x, y]) => (hover(el, x, y), tipRows(el)));
  };
  const hash = { domain: [0, 10] as [number, number], format: (v: number) => `#${v}` };
  const upright = `Mean: #5, ${usd(5)} (${usd(2)} – ${usd(8.5)})`;
  expect(
    tip(
      {
        x: 'x',
        y: { field: 'm', label: 'Mean' },
        errorBars: ENDS,
        xAxis: hash,
        yAxis: { domain: [0, 10], format: USD },
      },
      [
        [50, 50],
        [50, 25],
      ],
    ),
  ).toEqual([[upright], [upright]]);
  const across = `Mean: #5 (#2 – #8.5), ${usd(5)}`;
  expect(
    tip(
      {
        x: 'x',
        y: { field: 'm', label: 'Mean' },
        errorBars: { ...ENDS, axis: 'x' },
        xAxis: hash,
        yAxis: { domain: [0, 10], format: USD },
      },
      [
        [50, 50],
        [30, 50],
      ],
    ),
  ).toEqual([[across], [across]]);
  const text = `d: ${usd(5)} (${usd(2)} – ${usd(8.5)}), p`;
  expect(
    tip(
      {
        x: 'm',
        y: 'd',
        errorBars: ENDS,
        xAxis: { domain: [0, 10], format: USD },
        yAxis: { format: () => 'nope' },
      },
      [
        [50, 50],
        [30, 50],
      ],
    ),
  ).toEqual([[text], [text]]);
  expect(
    tip(
      {
        data: [{ x: 5, m: 5.5, lo: 2.25, hi: 1234.5 }],
        x: 'x',
        y: 'm',
        errorBars: ENDS,
        locale: 'de-DE',
        xAxis: { domain: [0, 10] },
        yAxis: { domain: [0, 10] },
      },
      [[50, 45]],
    ),
  ).toEqual([['m: 5, 5,5 (2,25 – 1.234,5)']]);
});

test('error bar ends: bars alone, dodged and horizontal write them after the value, in the value axis format', () => {
  const one = [{ c: 'a', v: 5, lo: 2, hi: 8.5 }];
  const value = `v: ${usd(5)} (${usd(2)} – ${usd(8.5)})`;
  const written = `a · ${value}`;
  const upright = host();
  barChart(upright, {
    data: one,
    x: 'c',
    y: 'v',
    errorBars: ENDS,
    ...BOX,
    yAxis: { domain: [0, 10], format: USD },
  });
  hover(upright, 50, 80);
  expect(tipRows(upright)).toEqual(['a', value]);
  hover(upright, 50, 16);
  expect(tipRows(upright)).toEqual(['a', value]);
  const lying = host();
  barChart(lying, {
    data: one,
    x: 'c',
    y: 'v',
    horizontal: true,
    errorBars: ENDS,
    ...BOX,
    xAxis: { domain: [0, 10], format: USD },
  });
  hover(lying, 25, 50);
  expect(tipRows(lying)).toEqual([written]);
  hover(lying, 84, 50);
  expect(tipRows(lying)).toEqual([written]);
  const dodged = host();
  barChart(dodged, {
    data: [
      { q: 'one', s: 'a', v: 7, lo: 5, hi: 8 },
      { q: 'one', s: 'b', v: 4, lo: 2, hi: 6 },
    ],
    x: 'q',
    y: 'v',
    series: 's',
    errorBars: ENDS,
    ...BOX,
    ...TEN,
    legend: false,
  });
  hover(dodged, 30, 60);
  expect(tipRows(dodged)).toEqual(['one', 'a: 7 (5 – 8)', 'b: 4 (2 – 6)']);
  hover(dodged, 70, 80);
  expect(tipRows(dodged)).toEqual(['one', 'a: 7 (5 – 8)', 'b: 4 (2 – 6)']);
});

const SPANS2 = [
  { x: 1, c: 'p', s: 'a', m: 5, lo: 4, hi: 6 },
  { x: 2, c: 'q', s: 'a', m: 2, lo: 1, hi: 3 },
  { x: 1, c: 'p', s: 'b', m: 5, lo: 3, hi: 7 },
];
const readOut = async (chart: Loose, props: object) => {
  const el = host();
  chart(el, { data: SPANS2, series: 's', legend: false, table: true, ...A11Y_BOX, ...props });
  viewData(el).click();
  const table = dataOf(el);
  groupOf(el).focus();
  await keys('{Home}');
  return { table, said: said(el) };
};

test('error bar ends: the live region and the table cell of two series read them, upright and lying', async () => {
  const scatter = scatterChart as unknown as Loose;
  const upright = await readOut(scatter, { x: 'x', y: 'm', errorBars: ENDS });
  expect(upright.table).toMatchObject({
    head: ['x', 'a', 'low', 'high', 'b', 'low', 'high'],
    body: [
      ['1', '5', '4', '6', '5', '3', '7'],
      ['2', '2', '1', '3', '', '', ''],
    ],
  });
  expect(upright.said).toEqual(['a: 1, 5 (4 – 6)']);
  const lying = await readOut(scatter, { x: 'm', y: 'c', errorBars: ENDS });
  expect(lying.table).toMatchObject({
    head: ['m', 'low', 'high', 'a', 'b'],
    body: [
      ['5', '4', '6', 'p', ''],
      ['2', '1', '3', 'q', ''],
      ['5', '3', '7', '', 'p'],
    ],
  });
  expect(lying.said).toEqual(['a: 5 (4 – 6), p']);
  for (const horizontal of [false, true]) {
    const bars = await readOut(barChart as unknown as Loose, { x: 'c', y: 'm', horizontal, errorBars: ENDS });
    expect(bars.table).toMatchObject({
      head: ['c', 'a', 'low', 'high', 'b', 'low', 'high'],
      body: [
        ['p', '5', '4', '6', '5', '3', '7'],
        ['q', '2', '1', '3', '', '', ''],
      ],
    });
    expect(bars.said).toEqual(horizontal ? ['p · a: 5 (4 – 6)'] : ['p', 'a: 5 (4 – 6)', 'b: 5 (3 – 7)']);
  }
});

test('error bar ends: update() with new ends and the same values rewrites the hovered tooltip, the focused row and the open table', async () => {
  const data = [
    { x: 5, s: 'a', m: 5, lo: 4, hi: 6 },
    { x: 5, s: 'b', m: 2, lo: 1, hi: 3 },
  ];
  const props = {
    data,
    x: 'x' as const,
    y: 'm' as const,
    series: 's' as const,
    legend: false,
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
  };
  const moved = [
    { ...data[0]!, lo: 3, hi: 7 },
    { ...data[1]!, lo: 0.5, hi: 3.5 },
  ];
  const hovered = host();
  const pointed = scatterChart(hovered, { ...props, xAxis: { domain: [0, 10] } });
  hover(hovered, 50, 50);
  expect(tipRows(hovered)).toEqual(['a: 5, 5 (4 – 6)']);
  pointed.update({ data: moved });
  expect(tipRows(hovered)).toEqual(['a: 5, 5 (3 – 7)']);

  const el = host();
  const c = scatterChart(el, { ...props, xAxis: { domain: [0, 10] } });
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([['5', '5', '4', '6', '2', '1', '3']]);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['a: 5, 5 (4 – 6)']);
  c.update({ data: moved });
  expect(dataOf(el)!.body).toEqual([['5', '5', '3', '7', '2', '0.5', '3.5']]);
  expect(said(el)).toEqual(['a: 5, 5 (3 – 7)']);
});

test('error bar ends: a low end of 0 on a log y is written as 0 over the marker, in the live region and in the table', async () => {
  const el = host();
  scatterChart(el, {
    data: [{ x: 5, m: 5, lo: 0, hi: 9 }],
    x: 'x',
    y: 'm',
    errorBars: ENDS,
    table: true,
    ...BOX,
    xAxis: { domain: [0, 10] },
    yAxis: { scale: 'log', domain: [1, 10] },
  });
  hover(el, 50, 30);
  expect(tipRows(el)).toEqual(['m: 5, 5 (0 – 9)']);
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([['5', '5', '0', '9']]);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['m: 5, 5 (0 – 9)']);
});

test('error bar ends: two series at one x on a lying scatter are table rows of their own, and update() regroups them each way', async () => {
  const el = host();
  const props = {
    data: SPANS2,
    x: 'm' as const,
    y: 'x' as const,
    series: 's' as const,
    legend: false,
    table: true,
    ...BOX,
    ...TEN,
    xAxis: { domain: [0, 10] as [number, number] },
  };
  const c = scatterChart(el, { ...props, errorBars: { ...ENDS, axis: 'x' } });
  viewData(el).click();
  const lying = {
    head: ['m', 'low', 'high', 'a', 'b'],
    body: [
      ['5', '4', '6', '1', ''],
      ['2', '1', '3', '2', ''],
      ['5', '3', '7', '', '1'],
    ],
  };
  expect(dataOf(el)).toMatchObject(lying);
  c.update({ errorBars: ENDS });
  const upright = {
    head: ['m', 'a', 'low', 'high', 'b', 'low', 'high'],
    body: [
      ['2', '2', '1', '3', '', '', ''],
      ['5', '1', '4', '6', '1', '3', '7'],
    ],
  };
  expect(dataOf(el)).toMatchObject(upright);
  c.update({ errorBars: { ...ENDS, axis: 'x' } });
  expect(dataOf(el)).toMatchObject(lying);
  c.update({ errorBars: undefined });
  expect(dataOf(el)).toMatchObject({
    head: ['m', 'a', 'b'],
    body: [
      ['2', '2', ''],
      ['5', '1', '1'],
    ],
  });
});

test('error bar ends: a row without its value or an end, or a lying row without x, writes what it wrote', () => {
  const lying = host();
  barChart(lying, {
    data: [
      { c: 'a', v: null, lo: 2, hi: 6 },
      { c: 'b', v: 5, lo: 4, hi: 9 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    errorBars: ENDS,
    ...BOX,
    xAxis: { domain: [0, 10] },
  });
  hover(lying, 40, 25);
  expect(tipRows(lying)).toEqual(['a · v: –']);

  const half = host();
  scatterChart(half, {
    data: [{ x: 5, m: 5, lo: null, hi: 8 }],
    x: 'x',
    y: 'm',
    errorBars: ENDS,
    ...BOX,
    ...TEN,
    xAxis: { domain: [0, 10] },
  });
  hover(half, 50, 50);
  expect(tipRows(half)).toEqual(['m: 5, 5']);

  const props = {
    data: [
      { c: 'p', m: 5, lo: 4, hi: 6 },
      { c: 'q', m: null, lo: 1, hi: 3 },
      { c: 'r', m: 2, lo: 1, hi: 3 },
    ],
    x: 'm' as const,
    y: 'c' as const,
    errorBars: ENDS,
    table: true,
    ...BOX,
    xAxis: { domain: [0, 10] as [number, number] },
  };
  expect(scatterChart.spec(props).y).toMatchObject({ categories: ['p', 'q', 'r'] });
  const el = host();
  scatterChart(el, props);
  hover(el, 20, 50);
  expect(tipRows(el) ?? []).toEqual([]);
  viewData(el).click();
  const shown = dataOf(el)!.body.map(r => r.at(-1));
  expect(shown).toHaveLength(2);
  expect(shown).toEqual(expect.arrayContaining(['p', 'r']));
});

test("acceptance: ctsim's forest plot is one scatterChart, its rows on the centres of the HTML rows beside it and the middle study empty", () => {
  const ROW = 80;
  const margin = { top: 0, right: 10, bottom: 30, left: 20 };
  const page = host();
  page.style.cssText = 'display: grid; grid-template-columns: auto 1fr; align-items: start';
  const rows = page.appendChild(document.createElement('div'));
  rows.style.cssText = `display: grid; grid-template-rows: repeat(3, ${ROW}px); line-height: ${ROW}px`;
  for (const name of ['A', 'B', 'C']) rows.appendChild(document.createElement('div')).textContent = name;
  const el = page.appendChild(document.createElement('div'));
  const onLayout = vi.fn();
  scatterChart(el, {
    data: [
      { study: 'A', est: 2, lo: 1, hi: 3 },
      { study: 'B', est: null, lo: 4, hi: 6 },
      { study: 'C', est: 8, lo: 7, hi: 9 },
    ],
    x: 'est',
    y: 'study',
    shape: 'tick',
    tickWidth: 4,
    errorBars: ENDS,
    yAxis: false,
    xAxis: { domain: [0, 10] },
    colors: [RED],
    legend: false,
    width: 300,
    height: 3 * ROW + margin.bottom,
    margin,
    animate: false,
    onLayout,
  });
  const layout = lastLayout(onLayout);
  expect(layout.y!.domain).toEqual([2.5, -0.5]);
  const top = el.querySelector('canvas')!.getBoundingClientRect().top;
  const centres = [...rows.children].map(r => {
    const box = r.getBoundingClientRect();
    expect(box.height).toBe(ROW);
    return box.top + box.height / 2 - top;
  });
  [0, 1, 2].forEach(i => expect(layout.yPx!(i)).toBeCloseTo(centres[i]!, 6));
  expect(isRed(el, layout.xPx!(2), centres[0]!)).toBe(true);
  expect(isRed(el, layout.xPx!(8), centres[2]!)).toBe(true);
  const across = Array.from({ length: 300 - margin.left - margin.right }, (_, i) => margin.left + i);
  expect(across.filter(x => inked(el, x, centres[1]!))).toEqual([]);

  hover(el, layout.xPx!(5), centres[1]!);
  expect(tipRows(el) ?? []).toEqual([]);
  hover(el, layout.xPx!(2), centres[0]!);
  expect(tipRows(el)).toEqual(['study: 2 (1 – 3), A']);
  hover(el, layout.xPx!(8), centres[2]!);
  expect(tipRows(el)).toEqual(['study: 8 (7 – 9), C']);
});

test('a dashed line and a shaped scatter with errorBars keep their legend swatch; the table and keys read the rows they did, with the ends', async () => {
  const swatch = (chart: typeof lineChart | typeof scatterChart, props: object) => {
    const el = host();
    const data = ['a', 'b'].flatMap(s => spans.map(r => ({ ...r, s })));
    (chart as unknown as Loose)(el, { data, series: 's', ...A11Y_BOX, ...props });
    return entriesOf(el)[0]!.innerHTML;
  };
  for (const [chart, props] of [
    [lineChart, { y: 'mean', dash: [4, 4] }],
    [scatterChart, { x: 'dose', shape: 'star' }],
  ] as const)
    expect(swatch(chart, { ...props, errorBars: SPREAD })).toBe(swatch(chart, props));

  const read = async (errorBars?: typeof SPREAD) => {
    const el = host();
    lineChart(el, { data: spans, y: 'mean', errorBars, table: true, ...A11Y_BOX });
    viewData(el).click();
    const table = dataOf(el);
    groupOf(el).focus();
    await keys('{Home}');
    const first = said(el);
    await keys('{ArrowRight}');
    return [table, first, said(el)];
  };
  const [table, first, next] = (await read()) as [ReturnType<typeof dataOf>, string[], string[]];
  expect(await read(SPREAD)).toEqual([
    {
      ...table,
      head: [...table!.head, 'low', 'high'],
      body: table!.body.map((r, i) => [...r, String(spans[i]!.low), String(spans[i]!.high)]),
    },
    [first[0], `${first[1]} (4 – 6)`],
    [next[0], `${next[1]} (5 – 8)`],
  ]);
  expect(first).toEqual(['none', 'mean: 5']);
});
const ringOf = (el: HTMLElement) => {
  const ring = groupOf(el).querySelector<HTMLElement>('div[style*="border-radius"]')!;
  return [parseFloat(ring.style.left), parseFloat(ring.style.top)];
};

test('error bar ends on a lineChart: it snaps to its rows and writes the ends there, one end writes none, and snap reads between rows', () => {
  const { el } = lineSpans();
  hover(el, 28, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 4 (3 – 5)']);
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 4 (3 – 5)']);
  hover(el, 74, 50);
  expect(tipRows(el)).toEqual(['3', 'v: 6']);
  hover(el, 52, 50);
  expect(tipRows(el)).toEqual(['2', 'v: – (5 – 8)']);

  const free = lineSpans({ tooltip: { snap: (x: number) => x } }).el;
  hover(free, 12.5, 50);
  expect(tipRows(free)).toEqual(['0.5', 'v: 3']);
  hover(free, 25, 50);
  expect(tipRows(free)).toEqual(['1', 'v: 4 (3 – 5)']);
});

test('error bar ends on a lineChart: a row with both ends and no value reads them in the box, the live region and the table, and the keys stop on it at their middle', async () => {
  const { el } = lineSpans();
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['2', 'v: – (5 – 8)']);
  hover(el, 200, 200);
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['t', 'v', 'low', 'high'],
    body: [
      ['0', '2', '1', '3'],
      ['1', '4', '3', '5'],
      ['2', '–', '5', '8'],
      ['3', '6', '', ''],
      ['4', '5', '4', '6'],
    ],
  });
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['0', 'v: 2 (1 – 3)']);
  await keys('{ArrowRight}');
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['2', 'v: – (5 – 8)']);
  expect(ringOf(el)).toEqual([50, 35]);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['3', 'v: 6']);
});

test('error bar ends on a lineChart: missing null writes the ends alone, and after() sees the row shown with no y', () => {
  const after = vi.fn(() => []);
  const { el } = lineSpans({ tooltip: { missing: null, after } });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['2', 'v: (5 – 8)']);
  expect(after).toHaveBeenLastCalledWith(2, [{ label: 'v', y: null, axis: 'y', visible: true }]);
  hover(el, 25, 50);
  expect(after).toHaveBeenLastCalledWith(1, [{ label: 'v', y: 4, axis: 'y', visible: true }]);
});

test('error bar ends on a joined lineChart: an interior row with ends and no value reads its own, under the pointer, the keys and after()', async () => {
  const after = vi.fn(() => []);
  const { el } = lineSpans({ join: true, tooltip: { after } });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['2', 'v: – (5 – 8)']);
  expect(after).toHaveBeenLastCalledWith(2, [{ label: 'v', y: null, axis: 'y', visible: true }]);
  groupOf(el).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['2', 'v: – (5 – 8)']);

  // With no ends there, the joined line reads across its gap as before.
  const plain = lineSpans({ join: true, data: LINE_SPANS.map(r => (r.t === 2 ? { ...r, lo: null } : r)) }).el;
  hover(plain, 50, 50);
  expect(tipRows(plain)).toEqual(['2', 'v: 5']);
});

test('error bar ends on a log y: an end the axis cannot draw is still written after a value, and a row with no value and that end is a gap the keys and table pass', async () => {
  const { el } = lineSpans({
    data: [
      { t: 0, v: 5, lo: 0, hi: 9 },
      { t: 1, v: null, lo: 0, hi: 9 },
      { t: 2, v: null, lo: 2, hi: 8 },
      { t: 3, v: 4, lo: 2, hi: 8 },
    ],
    xAxis: { domain: [0, 3] },
    yAxis: { scale: 'log', domain: [1, 10] },
  });
  hover(el, 0, 50);
  expect(tipRows(el)).toEqual(['0', 'v: 5 (0 – 9)']);
  hover(el, 100 / 3, 50);
  expect(tipRows(el)).toEqual(['1', 'v: –']);
  hover(el, 200 / 3, 50);
  expect(tipRows(el)).toEqual(['2', 'v: – (2 – 8)']);
  hover(el, 200, 200);
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([
    ['0', '5', '0', '9'],
    ['2', '–', '2', '8'],
    ['3', '4', '2', '8'],
  ]);
  groupOf(el).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['2', 'v: – (2 – 8)']);
  const [left, top] = ringOf(el);
  expect(left).toBeCloseTo(200 / 3, 3);
  expect(top).toBeCloseTo(100 - 100 * Math.log10(5), 3);
});

test('error bar ends on an upright barChart: a category with ends and no value has its line, a key stop and a table row', async () => {
  const el = host();
  barChart(el, {
    data: [
      { c: 'p', v: 5, lo: 4, hi: 6 },
      { c: 'q', v: null, lo: 1, hi: 3 },
    ],
    x: 'c',
    y: 'v',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
  });
  hover(el, 75, 50);
  expect(tipRows(el)).toEqual(['q', 'v: – (1 – 3)']);
  hover(el, 200, 200);
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['c', 'v', 'low', 'high'],
    body: [
      ['p', '5', '4', '6'],
      ['q', '–', '1', '3'],
    ],
  });
  groupOf(el).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['q', 'v: – (1 – 3)']);
  expect(ringOf(el)).toEqual([75, 80]);
});

test.each([false, true])(
  "error bar ends on a dodged barChart: the keys ring a category with ends and no value on its series' own error bar, capped and after a series is hidden, on WebGL: %s",
  async gl => {
    const el = host();
    const rest = gl
      ? Array.from({ length: 4_000 }, (_, i) => ({ c: 'c' + i, s: 'a', v: 1, lo: 0, hi: 2 }))
      : [];
    const c = barChart(el, {
      data: [
        { c: 'p', s: 'a', v: 5, lo: 4, hi: 6 },
        { c: 'p', s: 'b', v: 6, lo: 5, hi: 7 },
        { c: 'q', s: 'a', v: null, lo: 1, hi: 3 },
        { c: 'q', s: 'b', v: null, lo: 2, hi: 4 },
        ...rest,
      ],
      x: 'c',
      y: 'v',
      series: 's',
      errorBars: { ...ENDS, width: 2 },
      maxBarWidth: 10,
      legend: false,
      theme: { ...light, text: PURE },
      ...BOX,
      ...TEN,
      ...(gl && { view: { x: [-0.5, 1.5] as [number, number] } }),
    });
    const stem = () => {
      const [x, y] = ringOf(el) as [number, number];
      return gl || near(pixel(el, x, y), [...rgb(PURE), 255]);
    };
    groupOf(el).focus();
    await keys('{Home}');
    expect(ringOf(el)[0]).toBe(20);
    await keys('{ArrowRight}');
    expect(said(el)).toEqual(['q', 'a: – (1 – 3)', 'b: – (2 – 4)']);
    expect(ringOf(el)).toEqual([70, 80]);
    expect(stem()).toBe(true);
    await keys('{ArrowDown}');
    expect(ringOf(el)).toEqual([80, 70]);
    expect(stem()).toBe(true);
    c.update({ hidden: ['b'] });
    await keys('{Home}', '{ArrowRight}');
    expect(said(el)).toEqual(['q', 'a: – (1 – 3)']);
    expect(ringOf(el)).toEqual([75, 80]);
    expect(stem()).toBe(true);
    c.update({ hidden: [] });
    expect(ringOf(el)).toEqual([70, 80]);
    expect(stem()).toBe(true);
    c.update({ width: 200 });
    expect(ringOf(el)).toEqual([145, 80]);
    expect(stem()).toBe(true);
  },
);

test('error bar ends on a dodged barChart: the keys stop on a category with ends and no value where its own error bar is in the view, not where its middle is', async () => {
  const el = host();
  const c = barChart(el, {
    data: [
      { c: 'p', s: 'a', v: 5, lo: 4, hi: 6 },
      { c: 'p', s: 'b', v: 6, lo: 5, hi: 7 },
      { c: 'q', s: 'a', v: null, lo: 1, hi: 3 },
      { c: 'q', s: 'b', v: null, lo: 2, hi: 4 },
    ],
    x: 'c',
    y: 'v',
    series: 's',
    errorBars: { ...ENDS, width: 2 },
    maxBarWidth: 10,
    legend: false,
    ...BOX,
    ...TEN,
    view: { x: [-0.5, 1] },
  });
  groupOf(el).focus();
  await keys('{Home}', '{ArrowRight}');
  expect(said(el)).toEqual(['q', 'a: – (1 – 3)', 'b: – (2 – 4)']);
  expect(ringOf(el)).toEqual([95, 80]);
  await keys('{ArrowDown}');
  expect(said(el).slice(0, 2)).toEqual(['b', 'p']);
  c.update({ view: { x: [1.02, 1.5] } });
  await keys('{Home}');
  expect(said(el)).toEqual(['q', 'a: – (1 – 3)', 'b: – (2 – 4)']);
  expect(ringOf(el)).toEqual([expect.closeTo(0.833, 2), 70]);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['q', 'a: – (1 – 3)', 'b: – (2 – 4)']);
  expect(ringOf(el)[1]).toBe(70);
  // With cap '100%' the stem stands on its bar's box as drawn, which snaps to the pixels, not on its fractional middle.
  const rings = new Map<number, number[]>();
  for (const gl of [false, true])
    for (const [d, drawn] of [
      [0.008, true],
      [0.07, true],
      [0.175, true],
      [0.22, false],
    ] as const) {
      const el = host();
      const rest = Array.from({ length: gl ? 10_000 : 5 }, (_, i) => ({
        c: 'c' + i,
        s: 'a',
        v: 1,
        lo: 0,
        hi: 2,
      }));
      barChart(el, {
        data: [
          { c: 'p', s: 'a', v: 5, lo: 4, hi: 6 },
          { c: 'p', s: 'b', v: 6, lo: 5, hi: 7 },
          { c: 'q', s: 'a', v: null, lo: 1, hi: 3 },
          { c: 'q', s: 'b', v: null, lo: 2, hi: 4 },
          ...rest,
        ],
        x: 'c',
        y: 'v',
        series: 's',
        errorBars: { ...ENDS, width: 2, cap: '100%' },
        maxBarWidth: 10,
        legend: false,
        theme: { ...light, text: PURE },
        ...BOX,
        ...TEN,
        view: { x: [1 + d, 4.5 + d] },
      });
      expect(!!el.querySelectorAll('canvas')[1]?.getContext('webgl2')).toBe(gl);
      const stem = [...Array(20).keys()].filter(x => near(pixel(el, x, 70, +gl), [...rgb(PURE), 255]));
      groupOf(el).focus();
      await keys('{Home}');
      const at = `${d}, WebGL: ${gl}`;
      if (!drawn) {
        expect(said(el)[0], at).not.toBe('q');
        if (!gl) expect(stem, at).toEqual([]);
        continue;
      }
      expect(said(el)[0], at).toBe('q');
      // A stem 2 px wide stands between its two columns, the first of them cut off at the plot's edge.
      if (!gl) rings.set(d, [stem.at(-1)!, 70]);
      expect(ringOf(el), at).toEqual(rings.get(d));
    }
});

test('error bar ends: a series named low keeps its value and its own ends apart in the nearest table', async () => {
  const el = host();
  scatterChart(el, {
    data: [
      { x: 1, s: 'low', m: 5, lo: 4, hi: 6 },
      { x: 1, s: 'b', m: 2, lo: 1, hi: 3 },
    ],
    x: 'x',
    y: 'm',
    series: 's',
    errorBars: ENDS,
    table: true,
    legend: false,
    ...BOX,
    ...TEN,
  });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['x', 'low', 'low', 'high', 'b', 'low', 'high'],
    body: [['1', '5', '4', '6', '2', '1', '3']],
  });
});

test('error bar ends: update() taking errorBars away and back rewrites the open table and the focused row', async () => {
  const { el, chart } = lineSpans();
  viewData(el).click();
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['0', 'v: 2 (1 – 3)']);
  chart.update({ errorBars: undefined });
  expect(dataOf(el)!.head).toEqual(['t', 'v']);
  expect(said(el)).toEqual(['0', 'v: 2']);
  chart.update({ errorBars: ENDS });
  expect(dataOf(el)!.head).toEqual(['t', 'v', 'low', 'high']);
  expect(said(el)).toEqual(['0', 'v: 2 (1 – 3)']);
});

test("mount() and tooltip() take no chart's error bar ends from an app's options", () => {
  const el = host();
  const tip = {
    mode: 'x',
    title: String,
    value: String,
    snap: Math.round,
    spans: () => ({ ends: ['3', '5'] }),
    interval: () => WORDS,
  } as never;
  const truthy = { ...(tip as object), spans: true } as never;
  mount(el, {
    marks: [line({ x: [0, 1, 2], y: [2, 4, 6], label: 'v', color: RED })],
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 10], label: '' },
    animate: false,
    ...SIZE,
    tooltip: tip,
    table: { tip },
  });
  hover(el, 52, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 4']);
  viewData(el).click();
  expect(dataOf(el)!.head).toEqual(['', 'v']);
  const core = host();
  plot(core, {
    marks: [line({ x: [0, 1, 2], y: [2, 4, 6], label: 'v', color: RED })],
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 10], label: '' },
    ...SIZE,
    use: [tooltip(tip)],
  });
  hover(core, 52, 50);
  expect(tipRows(core)).toEqual(['1', 'v: 4']);
  const loose = host();
  mount(loose, {
    marks: [line({ x: [0, 1, 2], y: [2, 4, 6], label: 'v', color: RED })],
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 10], label: '' },
    animate: false,
    ...SIZE,
    tooltip: truthy,
    table: { tip: truthy },
  });
  hover(loose, 52, 50);
  expect(tipRows(loose)).toEqual(['1', 'v: 4']);
  viewData(loose).click();
  expect(dataOf(loose)!.head).toEqual(['', 'v']);
});

test("tooltip interval on a lineChart: to alone reads the same in the box and the live region, and low and high head the table's columns", async () => {
  const { el } = lineSpans({ tooltip: { interval: { to: ' to ' } } });
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 4 (3 to 5)']);
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['2', 'v: – (5 to 8)']);
  hover(el, 200, 200);
  groupOf(el).focus();
  await keys('{Home}', '{ArrowRight}');
  expect(said(el)).toEqual(['1', 'v: 4 (3 to 5)']);
  (document.activeElement as HTMLElement).blur();
  viewData(el).click();
  expect(dataOf(el)!.head).toEqual(['t', 'v', 'low', 'high']);

  const named = lineSpans({ tooltip: { interval: { low: 'min', high: 'max', to: undefined } } }).el;
  hover(named, 25, 50);
  expect(tipRows(named)).toEqual(['1', 'v: 4 (3 – 5)']);
  hover(named, 200, 200);
  viewData(named).click();
  expect(dataOf(named)).toMatchObject({
    head: ['t', 'v', 'min', 'max'],
    body: expect.arrayContaining([['2', '–', '5', '8']]),
  });
});

test('lineChart on a turned y2 has its labels at their values, and the grid stays that of y', () => {
  const drawn = (domain: [number, number]) => {
    const el = host();
    const onLayout = vi.fn();
    lineChart(el, {
      data: [0, 1, 2].map(x => ({ x, a: 0, b: 0 })),
      x: 'x',
      y: 'a',
      y2: 'b',
      width: 300,
      height: 220,
      margin: { top: 10, right: 50, bottom: 10, left: 50 },
      animate: false,
      legend: false,
      yAxis: { domain: [0, 3], step: 1 },
      y2Axis: { domain },
      onLayout,
    });
    const root = el.firstElementChild!;
    const corner = root.getBoundingClientRect();
    const labels = [...root.querySelector(':scope > div')!.children]
      .map(d => ({ text: d.textContent!, box: d.getBoundingClientRect() }))
      .filter(d => d.text && d.box.left - corner.left >= 250)
      .map(({ text, box }) => ({ text, y: (box.top + box.bottom) / 2 - corner.top }));
    // Between the ends, where the lines at zero of both series are.
    const at = snapshot(el);
    const grid = Array.from({ length: 190 }, (_, i) => i + 15).filter(y => at(75, y)[3]! > 0);
    return { labels, grid, layout: onLayout.mock.lastCall![0] as Layout };
  };
  const [up, down] = [drawn([0, 100]), drawn([100, 0])];
  expect(down.labels.map(l => l.text)).toEqual(up.labels.map(l => l.text).reverse());
  expect(down.labels.length).toBeGreaterThan(5);
  for (const { text, y } of down.labels)
    expect(Math.abs(y - down.layout.yPx!(+text, 'y2')), text).toBeLessThanOrEqual(1);
  expect(down.layout.yPx!(100, 'y2')).toBeGreaterThan(down.layout.yPx!(0, 'y2'));
  expect(down.grid.length).toBeGreaterThan(0);
  expect(down.grid).toEqual(up.grid);
});

test('lineChart on turned axes writes the ticks of the ascending ones, mirrored in the plot', () => {
  const margin = { top: 20, right: 40, bottom: 30, left: 50 };
  const [width, height] = [450, 250];
  const day = 864e5;
  const from = Date.UTC(2024, 0, 1);
  for (const [name, data, x] of [
    ['numbers', ramp(5), [0, 4]],
    ['dates', ramp(5).map(r => ({ ...r, x: new Date(from + r.x * day) })), [from, from + 4 * day]],
  ] as [string, { x: number | Date; a: number }[], [number, number]][]) {
    const ticksOf = (xs: [number, number], ys: [number, number]) => {
      const el = host();
      lineChart(el, {
        data,
        x: 'x',
        y: 'a',
        width,
        height,
        margin,
        animate: false,
        grid: 'both',
        xAxis: { domain: xs },
        yAxis: { domain: ys },
      });
      return placesOf(el).sort((p, q) => (p.text < q.text ? -1 : p.text > q.text ? 1 : p.y - q.y));
    };
    const up = ticksOf(x, [0, 100]);
    const down = ticksOf(reversed(x), [100, 0]);
    expect(
      down.map(p => p.text),
      name,
    ).toEqual(up.map(p => p.text));
    expect(up.length, name).toBeGreaterThan(8);
    down.forEach((p, i) => {
      const { text, x: at, y } = up[i]!;
      const below = y > height - margin.bottom;
      expect(
        Math.abs(p.x - (below ? margin.left + width - margin.right - at : at)),
        text,
      ).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y - (below ? y : margin.top + height - margin.bottom - y)), text).toBeLessThanOrEqual(
        1,
      );
    });
  }
});
