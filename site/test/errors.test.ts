// @vitest-environment jsdom
import {
  area,
  bar,
  dots,
  fonts,
  line,
  linked,
  loupe,
  navigator,
  notes,
  onClick,
  onHover,
  plot,
  sankey,
  sharedZero,
  ticked,
  time,
  tooltip,
} from 'swiftplot';
import * as charts from 'swiftplot/charts';
import { describe, expect, onTestFinished, test } from 'vitest';
import guide from '../../llms-full.txt?raw';
import { assign, type Family, type FieldProps } from '../../packages/core/src/charts/fields';
import { registry } from '../../packages/core/src/charts/registry';
import { source, type Data } from '../../packages/core/src/charts/source';
import { notesOn } from '../../packages/core/src/charts/noted';
import { textAtEnds } from '../../packages/core/src/charts/xyNames';
import { chartNames, type ChartName } from '../src/examples/define';
import { byChart, errorsFor, table, xyOnly } from '../src/reference/errors';

type Trigger = { data: Data<never>; props?: FieldProps<never>; family?: Family; name: string };

const triggers: Record<string, Trigger> = {
  'there is no field of numbers for y': { data: [{ a: 'p' }] as never, name: 'a' },
  '"<name>" is text, so the rows look like long data': {
    data: [{ d: 'p', s: 'q', v: 1 }] as never,
    name: 's',
  },
  'there is no field "<name>"': { data: [{ v: 1 }] as never, props: { y: 'w' }, name: 'w' },
  '"<name>" is text, not numbers': { data: [{ v: 1, t: 'a' }] as never, props: { y: 't' }, name: 't' },
  'a scatter chart needs two fields of numbers or dates': {
    data: [{ v: 1 }] as never,
    family: 'scatter',
    name: '',
  },
  'a scatter chart has one y': {
    data: [{ a: 1, b: 2, c: 3 }] as never,
    props: { y: ['b', 'c'] },
    family: 'scatter',
    name: '',
  },
  'with series there is one y': {
    data: [{ x: 1, s: 'a', b: 1, c: 2 }] as never,
    props: { x: 'x', series: 's', y: ['b', 'c'] },
    name: '',
  },
  'Row N is not an [x, y] pair': { data: [[1, 2], [3]] as never, name: '' },
  'Columns differ in length': { data: { a: [1, 2], b: [1] } as never, name: '' },
  'Accessors work on row objects only': { data: { a: [1] } as never, props: { y: () => 1 }, name: '' },
};

const thrown = ({ data, props = {}, family = 'xy' }: Trigger) => {
  try {
    assign(source(data), props, family, 'chart');
  } catch (e) {
    return (e as Error).message;
  }
  return 'nothing thrown';
};

describe('the errors table of llms-full.txt', () => {
  const messages = table.flatMap(row => row.messages);

  test('has every row it is read for', () => {
    expect(messages.sort()).toEqual(Object.keys(triggers).sort());
    for (const m of xyOnly) expect(messages).toContain(m);
  });

  test.each(Object.entries(triggers))('core throws %s', (message, trigger) => {
    expect(thrown(trigger)).toContain(message.replace('<name>', trigger.name).replace('Row N', 'Row 1'));
  });

  test('keeps the scatter rows off the other pages and the long-data rows off the scatter page', () => {
    const of = (chart: Parameters<typeof errorsFor>[0]) => errorsFor(chart).flatMap(r => r.messages);
    expect(of('lineChart').some(m => m.includes('scatter chart'))).toBe(false);
    expect(of('scatterChart')).not.toContain('with series there is one y');
    expect(of('scatterChart')).toContain('a scatter chart has one y');
  });
});

type Given = Record<string, unknown>;

const row = {
  day: '2026-11-01',
  t: 'a',
  s: 'b',
  v: 1,
  open: 1,
  high: 2,
  low: 0,
  close: 1,
};
const part = { label: 't', value: 'v' };
const grid = { x: 't', y: 's', value: 'v' };
const link = { source: 't', target: 's', value: 'v' };
const price = { x: 'day', open: 'open', high: 'high', low: 'low', close: 'close' };
const root = { name: 'all', children: [{ name: 'a', value: 1 }] };
const own: { name: string; children: unknown[] } = { name: 'own', children: [] };
own.children.push(own);

const fine: Record<ChartName, { props: Given; numbers: string }> = {
  lineChart: { props: { x: 't', y: 'v', series: 's' }, numbers: 'y' },
  areaChart: { props: { x: 't', y: 'v', series: 's' }, numbers: 'y' },
  barChart: { props: { x: 't', y: 'v', series: 's' }, numbers: 'y' },
  scatterChart: { props: { x: 'v', y: 'open' }, numbers: 'y' },
  pieChart: { props: part, numbers: 'value' },
  funnelChart: { props: part, numbers: 'value' },
  radialBarChart: { props: part, numbers: 'value' },
  radarChart: { props: { x: 't', y: 'v' }, numbers: 'y' },
  heatmapChart: { props: grid, numbers: 'value' },
  histogramChart: { props: { x: 'v' }, numbers: 'x' },
  boxPlotChart: { props: { x: 't', y: 'v' }, numbers: 'y' },
  candlestickChart: { props: price, numbers: 'close' },
  sankeyChart: { props: link, numbers: 'value' },
  treemapChart: { props: {}, numbers: '' },
  sunburstChart: { props: {}, numbers: '' },
  comboChart: { props: { x: 't', lines: 'v' }, numbers: 'lines' },
};

const columns = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, [v]]));
const flow = (...ends: string[]) => ({
  data: ends.map(e => ({ source: e[0], target: e[1], value: 1 })),
});

const spread = { low: 'low', high: 'high' };

const faults: Record<string, (chart: ChartName) => Given> = {
  "font: <name> takes a number from 1 to 1000, 'normal' or 'bold'": () => ({ font: { tick: { weight: 0 } } }),
  'font: <name> takes a positive number of px': () => ({ font: { size: '12px' } }),
  "font: <name> takes 'normal' or 'italic'": () => ({ font: { style: 'oblique' } }),
  'font takes an object of weight, size and style, and one for each role': () => ({ font: 'bold' }),
  'font: <name> takes an object of weight, size and style': () => ({ font: { legend: 12 } }),
  'font: <name> is not an option': () => ({ font: { family: 'serif' } }),
  "arcs: center.font.weight takes a number from 1 to 1000, 'normal' or 'bold'": () => ({
    center: { value: '1', font: { weight: 0 } },
  }),
  'arcs: center takes a value, a caption or both': () => ({ center: { color: 'red' } }),
  'arcs: center.font.size takes a positive number of px': () => ({
    center: { value: '1', font: { size: 0 } },
  }),
  "arcs: center.font.style takes 'normal' or 'italic'": () => ({
    center: { value: '1', font: { style: 'oblique' } },
  }),
  'arcs: center.font takes a CSS font-family or { family, weight, size, style }': () => ({
    center: { value: '1', font: 7 },
  }),
  'arcs: center.font.<name> is not an option': () => ({
    center: { value: '1', font: { variant: 'small-caps' } },
  }),
  'series and y2 do not go together': () => ({ series: 's', y2: 'open' }),
  'errorBars and y2 do not go together': () => ({ series: undefined, y2: 'close', errorBars: spread }),
  'with errorBars there is one y': () => ({
    data: [{ t: 'a', v: 1, low: 0, high: 2, close: 1 }],
    y: ['v', 'close'],
    series: undefined,
    errorBars: spread,
  }),
  'is named in both y and y2': () => ({ y: 'v', y2: 'v', series: undefined }),
  'is named twice in y2': () => ({ y2: ['close', 'close'], series: undefined }),
  'errorBars do not apply to stacked bars': () => ({
    data: [row, { ...row, s: 'c' }],
    stack: true,
    errorBars: spread,
  }),
  'errorBars do not apply to running totals': () => ({ errorBars: spread, cumulative: true }),
  'compare.days takes a whole number of days above 0': () => ({ compare: { days: 0 } }),
  'compare does not apply with': () => ({ compare: { days: 1 } }),
  'compare needs dates on x': () => ({ data: [{ t: 'a', v: 1 }], series: undefined, compare: { days: 1 } }),
  'compare takes one y, not named previous': () => ({
    data: [{ day: row.day, v: 1, close: 1 }],
    x: 'day',
    y: ['v', 'close'],
    series: undefined,
    compare: { days: 1 },
  }),
  "scale 'log' does not apply, as": () => ({ yAxis: { scale: 'log' } }),
  'errorBars along y do not apply to a text y': () => ({ y: 't', errorBars: { ...spread, axis: 'y' } }),
  'errorBars along x need an x of numbers': () => ({ x: 't', errorBars: { ...spread, axis: 'x' } }),
  'errorBars.axis applies to scatterChart only': () => ({
    errorBars: { ...spread, axis: 'y' },
  }),
  'cap takes a number of pixels from 0 up': () => ({ errorBars: { ...spread, cap: -1 } }),
  'width takes a number of pixels above 0': () => ({ errorBars: { ...spread, width: 0 } }),
  'errorBars.cap takes a percent only on bars': () => ({ errorBars: { ...spread, cap: '50%' } }),
  'errorBars.color takes a colour': () => ({ errorBars: { ...spread, color: 1 } }),
  "yAxis.scale 'log' does not apply to a text y": () => ({ y: 't', yAxis: { scale: 'log' } }),
  "y2Axis.align 'zero' does not apply to a text y": () => ({
    y: 't',
    y2: 'close',
    y2Axis: { align: 'zero' },
  }),
  "does not apply to shape 'tick'": () => ({ shape: 'tick', ring: 1 }),
  "tickWidth applies to shape 'tick' only": () => ({ tickWidth: 2 }),
  'tickWidth takes 0 or more': () => ({ shape: 'tick', tickWidth: -1 }),
  "shape takes 'circle', 'square', 'triangle', 'star' or 'star4'": () => ({ shapes: ['hexagon'] }),
  'dash takes lengths of 0 or more, not all 0': c =>
    c === 'lineChart' || c === 'comboChart' ? { dash: [] } : { rules: [{ y: 1, dash: [] }] },
  'dashFrom takes a finite x': () => ({ dashFrom: 'nowhere' }),
  "curve takes 'linear', 'step' or 'smooth'": () => ({ curve: 'x' }),
  'lineWidth takes 0 or more': () => ({ lineWidth: -1 }),
  'maxBarWidth takes 0 or more': () => ({ maxBarWidth: -1 }),
  'radius takes 0 or more': () => ({ radius: -1 }),
  'hoverColor takes a colour': () => ({ hoverColor: 1 }),
  'hit takes true or false': () => ({ hit: 'no' }),
  'text takes true, false, a function or { format, at, rotate, overlap }': () => ({ text: 'bad' }),
  'text takes number-format options under format': () => ({ text: { maximumFractionDigits: 1 } }),
  'text.<name> is not an option': () => ({ text: { colour: 1 } }),
  'text.format takes a function or number-format options': () => ({ text: { format: 'percent' } }),
  "text.at takes 'end' or 'cap'": () => ({ text: { at: 'top' } }),
  "text takes true, false, 'name', 'value', a list of them or { show, format }": () => ({ text: 1 }),
  "text takes 'name', 'value' or a list of them, each once": () => ({ text: 'share' }),
  "text.show takes false, 'name', 'value' or a list of them, each once": () => ({ text: { show: [] } }),
  'text.<name> is not an option. Pass show or format.': () => ({ text: { only: 'last' } }),
  "text.at takes 'inside', on an areaChart with stack": () => ({ text: { at: 'end' } }),
  "text.at 'inside' writes names alone. Leave out format, and show or pass 'name'.": () => ({
    stack: true,
    text: { show: 'value', at: 'inside' },
  }),
  'text.rotate takes -90 to 90': () => ({ text: { rotate: 91 } }),
  "text.overlap takes 'drop'": () => ({ text: { overlap: 'hide' } }),
  'points.r takes 0 or more': () => ({ points: { r: -1 } }),
  "points.shape takes 'circle', 'square', 'triangle', 'star' or 'star4'": () => ({
    points: { shape: 'hexagon' },
  }),
  'points takes true, false or { r, shape }': () => ({ points: 'false' }),
  'takes a list, or an object by series id': c => (c === 'scatterChart' ? { shapes: 'star' } : { dashes: 4 }),
  'colors takes a CSS colour, not an empty string': () => ({ colors: '' }),
  'colors by id does not apply': () => ({ colors: { a: '#f00' } }),
  'color does not apply to several y stacked': () => ({
    data: [{ t: 'a', v: 1, open: 1 }],
    series: undefined,
    y: ['v', 'open'],
    stack: true,
    color: 't',
  }),
  'not CSS colours as text': () => ({ data: [{ t: 'a', v: 1 }], series: undefined, color: 'v' }),
  'takes x, y or y2': () => ({ rules: [{}] }),
  'takes y2 on a chart with a second y axis': () => ({ zones: [{ y2: [1, 2] }] }),
  'takes only x, in numbers, on a horizontal chart': () => ({ horizontal: true, rules: [{ y: 1 }] }),
  'x takes a number, a string or a Date': c => ({
    ...(c === 'barChart' && { horizontal: true }),
    zones: [{ x: [{}, 3] }],
  }),
  'x takes a pair [from, to]': () => ({ zones: [{ x: {} }] }),
  'y takes a pair [from, to]': () => ({ zones: [{ y: 3 }] }),
  'takes dash, not dashed': () => ({ rules: [{ y: 1, dashed: true }] }),
  'width takes a number above 0': () => ({ rules: [{ y: 1, width: 0 }] }),
  'text takes a string or { value, align, color }': () => ({
    rules: [{ y: 1, text: { value: 'a', verticalAlign: 'top' } }],
  }),
  "text.align takes 'start', 'center' or 'end'": () => ({
    rules: [{ y: 1, text: { value: 'a', align: 'left' } }],
  }),
  'text takes a string or { value, align, verticalAlign, color }': () => ({
    zones: [{ y: [0, 1], text: { value: 'a', side: 'left' } }],
  }),
  "text.verticalAlign takes 'top', 'middle' or 'bottom'": () => ({
    zones: [{ y: [0, 1], text: { value: 'a', verticalAlign: 'center' } }],
  }),
  'hatch takes true or { angle, gap, width }': () => ({ zones: [{ y: [0, 1], hatch: false }] }),
  'hatch.angle takes -90 to 90': () => ({ zones: [{ y: [0, 1], hatch: { angle: 135 } }] }),
  'hatch.gap and hatch.width take a number above 0': () => ({ zones: [{ y: [0, 1], hatch: { gap: 0 } }] }),
  'horizontal does not apply with y2 or y2Axis': () => ({ horizontal: true, y2: 'open' }),
  'yAxis.reverse applies to horizontal bars': () => ({ yAxis: { reverse: true } }),
  'yAxis.reverse applies to a text y': c => ({
    ...(c === 'heatmapChart' && { y: 'day' }),
    yAxis: { reverse: true },
  }),
  "horizontal does not apply, as a combo's bars stand upright": () => ({ horizontal: true }),
  'there is no field of numbers for value': () => ({ data: [{ t: 'a', s: 'b' }], value: undefined }),
  'there is no field of numbers for x': () => ({ data: [{ t: 'a' }], x: undefined }),
  'there is no field of numbers for y': () => ({ data: [{ t: 'a' }], y: undefined }),
  'are all fields of numbers, so value cannot be guessed': () => ({ value: undefined }),
  'are all fields of numbers, so x cannot be guessed': () => ({ x: undefined }),
  'are all fields of numbers, so y cannot be guessed': () => ({ y: undefined }),
  'there is no field "<name>"': c => ({ [fine[c].numbers]: 'lost' }),
  '"<name>" is text, not numbers': c => ({ [fine[c].numbers]: 'lost', data: [{ ...row, lost: 'q' }] }),
  'Row N is not an [x, y] pair': () => ({ data: [['a', 1], ['b']] }),
  'Columns differ in length': () => ({ data: { ...columns, v: [1, 2] } }),
  'Accessors work on row objects only': c => ({ data: columns, [fine[c].numbers]: () => 1 }),
  'use label and value, not x and y': () => ({ x: 't' }),
  'use x and y, not label and value': () => ({ label: 't' }),
  'use x, y and value, not label and value': () => ({ label: 't' }),
  'use x for the values counted, not <name>': () => ({ value: 'v' }),
  'use x, open, high, low and close, not <name>': () => ({ value: 'v' }),
  'use source, target and value, not <name>': () => ({ label: 't' }),
  'use lines, bars, y2Lines and y2Bars, not <name>': () => ({ y: 'v' }),
  '<name> does not apply, as data is a tree': () => ({ value: 'v' }),
  '<name> does not apply, as there are no axes': () => ({ zoom: true }),
  'focused does not apply, as its ids are the parts of one mark': () => ({ focused: 'a' }),
  'focused takes an id, a list of ids or { ids, pin }': () => ({ focused: { ids: 'a' } }),
  'zoom does not apply to a grid of cells': () => ({ zoom: true }),
  'zoom does not apply to boxes': () => ({ zoom: true }),
  'follow does not apply to': () => ({ follow: true }),
  'follow does not apply to a text x': c =>
    c === 'candlestickChart' ? { x: 't', follow: true } : { follow: true },
  'a list of numbers or pairs has no cells': () => ({ data: [1, 2] }),
  'a list of numbers or pairs has no candles': () => ({ data: [1, 2] }),
  'a list of numbers or pairs has no links': () => ({ data: [1, 2] }),
  'a list of numbers or pairs has no fields to name': () => ({ data: [1, 2] }),
  'a list of pairs has no one list of values': () => ({ data: [[1, 2]] }),
  'bins are over the limit of 1,000,000': () => ({ bins: 1_000_001 }),
  'there is no field of text or dates left for <name>': () => ({
    data: [{ t: 'a', v: 1 }],
    x: 't',
    y: undefined,
  }),
  'is over the limit of 10,000,000 cells': () => ({
    data: Array.from({ length: 3163 }, (_, i) => ({ t: `${i}t`, s: `${i}s`, v: i })),
  }),
  'are all fields of text, so x cannot be guessed': () => ({ data: [row], x: undefined }),
  'no value of "<name>" repeats, so every box would hold one row': () => ({
    data: [{ t: 'a', v: 1 }],
    x: undefined,
  }),
  'there is no field called <name>': () => ({
    data: [{ day: row.day, open: 1, high: 2, low: 0, shut: 1 }],
    close: undefined,
  }),
  'are all called <name>, so it cannot be guessed': () => ({
    data: [{ ...row, Close: 1 }],
    close: undefined,
  }),
  'there is no field of dates or text for x': () => ({
    data: [{ open: 1, high: 1, low: 1, close: 1 }],
    x: undefined,
  }),
  'there is no field of text left for <name>': () => ({ data: [{ t: 'a', v: 1 }], target: undefined }),
  'links to itself': () => ({ ...flow('aa'), source: 'source', target: 'target', value: 'value' }),
  "text takes true, false, 'name', 'value', 'share' or a function": () => ({ text: 'percent' }),
  "text takes true, false or 'outside'": () => ({ text: 'inside' }),
  'order takes a list of node names': () => ({ order: 'Paid' }),
  'labels takes an object of names by node id': () => ({ labels: ['Paid'] }),
  'the links go round in a circle through': () => ({
    ...flow('ab', 'ba'),
    source: 'source',
    target: 'target',
    value: 'value',
  }),
  'data must be a root { name, value, children } or a list of roots': () => ({ data: [{ t: 'a' }] }),
  'is among its own children': () => ({ data: own }),
  'none of lines, bars, y2Lines and y2Bars is given': () => ({ lines: undefined }),
  'is named twice in <name>': () => ({ lines: ['v', 'v'] }),
  'is named in both': () => ({ bars: 'v' }),
  'group needs stack: true': () => ({ group: { v: 'a' } }),
  'group as a field needs series': c =>
    c === 'barChart' ? { series: undefined, stack: true, group: 't' } : { stack: true, group: 't' },
  'group does not apply with': c =>
    c === 'barChart'
      ? { stack: true, group: { v: 'a' }, series: undefined, errorBars: spread }
      : { stack: true, group: { v: 'a' }, bars: 'open', y2Bars: 'high' },
  'is in two groups': () => ({ data: [row, { ...row, t: 'c' }], stack: true, group: 't' }),
  'stack does not apply to bars on both y and y2': c =>
    c === 'barChart'
      ? { series: undefined, y2: 'open', stack: true }
      : { bars: 'open', y2Bars: 'high', stack: true },
  "scale 'log' does not apply, as bars start at zero": () => ({ bars: 'open', yAxis: { scale: 'log' } }),
  'step does not apply to a log scale': () => ({ yAxis: { scale: 'log', step: 1 } }),
  'integer does not apply to a log scale': () => ({ yAxis: { scale: 'log', integer: true } }),
  'maxTicks does not apply to a log scale': () => ({ yAxis: { scale: 'log', maxTicks: 5 } }),
  'maxTicks takes a whole number, 2 or more': () => ({ yAxis: { maxTicks: 1 } }),
  'tickPadding takes a number of pixels from 0 up': () => ({ xAxis: { tickPadding: -1 } }),
  'domain must be above zero and finite on a log scale': () => ({ yAxis: { scale: 'log', domain: [0, 1] } }),
  "y2Axis.align 'zero' does not apply to a log": c => ({
    ...(c === 'comboChart' ? { y2Lines: 'close' } : { y2: 'close', series: undefined }),
    y2Axis: { scale: 'log', align: 'zero' },
  }),
  'domain with one open end does not apply to': c =>
    c === 'scatterChart'
      ? { yAxis: { scale: 'log', domain: [1, 'nice'] } }
      : { xAxis: { domain: [0, 'nice'] } },
  'takes two numbers or two dates, each a Date, in ms or as ISO text': () => ({
    view: { x: ['soon', '2026-11-02'] },
  }),
  'with dates does not apply to': c =>
    c === 'candlestickChart'
      ? { x: 't', view: { x: ['2026-11-01', '2026-11-02'] } }
      : { xAxis: { domain: ['2026-11-01', '2026-11-02'] } },
  'view.y takes two numbers': () => ({ view: { y: ['2026-11-01', '2026-11-02'] } }),
  'ticks takes a list of finite values': () => ({ yAxis: { ticks: [Number.NaN] } }),
  'ticks does not apply with': () => ({ yAxis: { ticks: [1], step: 1 } }),
  'ticks applies to numbers and dates': c =>
    c === 'scatterChart'
      ? { y: 't', yAxis: { ticks: [1] } }
      : c === 'candlestickChart'
        ? { x: 't', xAxis: { ticks: [1] } }
        : { xAxis: { ticks: [1] } },
  "ticks does not apply to bars' categories": () => ({ xAxis: { ticks: [1] } }),
  "y2Axis.align 'zero' does not apply with ticks": c => ({
    ...(c === 'comboChart' ? { y2Lines: 'close' } : { y2: 'close', series: undefined }),
    yAxis: { ticks: [1] },
    y2Axis: { align: 'zero' },
  }),
  'takes options Intl.NumberFormat accepts': () => ({ yAxis: { format: { style: 'currency' } } }),
  'format as options does not apply to': c =>
    c === 'scatterChart' ? { y: 't', yAxis: { format: {} } } : { xAxis: { format: {} } },
  'valueFormat as options does not apply to': c =>
    c === 'scatterChart' ? { y: 't', yAxis: { valueFormat: {} } } : { xAxis: { valueFormat: {} } },
  'rotate takes -90 to 90': () => ({ xAxis: { rotate: 180 } }),
  'utc and timeZone do not go together': () => ({ xAxis: { utc: true, timeZone: 'Europe/Paris' } }),
  'is not a time zone': () => ({ xAxis: { timeZone: 'Mars/Base' } }),
  "grid takes true, false, 'x', 'y' or 'both'": () => ({ grid: 'z' }),
  'strokeWidth takes 0 or more': () => ({ strokeWidth: -1 }),
  'reach takes 0 or more': () => ({ reach: -1 }),
  'tooltip takes true, false or an object': () => ({ tooltip: 'x' }),
  "tooltip: mode takes 'x' or 'nearest'": () => ({ tooltip: { mode: 'y' } }),
  'tooltip: title takes a function or { prefix }': () => ({ tooltip: { title: { prefix: 1 } } }),
  'tooltip: <name> takes a function': () => ({ tooltip: { value: 'v' } }),
  'tooltip: interval takes { open, to, close, low, high } as strings': () => ({
    tooltip: { interval: { to: 1 } },
  }),
  'does not apply, as the tooltip reads by x': c =>
    c === 'barChart' ? { tooltip: { mode: 'x', text: String } } : { tooltip: { mode: 'nearest' } },
  'does not apply, as the tooltip shows what is nearest': c =>
    c === 'barChart' ? { tooltip: { mode: 'nearest', title: String } } : { tooltip: { mode: 'x' } },
  'does not apply to horizontal bars, which show what is nearest': () => ({
    horizontal: true,
    tooltip: { mode: 'x' },
  }),
  'sync does not apply, as there is no x axis': () => ({ sync: 'a' }),
  'sync takes a string, a link from sync() or { key, view }': () => ({ sync: { key: 1 } }),
  'by is an option of sync(), not of the sync prop': () => ({ sync: { key: 'a', by: (k: number) => k } }),
  'loupe takes true, false or an object': () => ({ loupe: 'x' }),
  "loupe: mode does not apply, as the tooltip's text gives it": () => ({ loupe: { mode: 'x' } }),
  'navigator takes true, false or an object': () => ({ navigator: 'x' }),
  'navigator does not apply to horizontal bars, which zoom along y': () => ({
    horizontal: true,
    navigator: true,
  }),
  'navigator does not apply to boxes': () => ({ navigator: true }),
  'navigator does not apply to a grid of cells': () => ({ navigator: true }),
  "sync needs import 'swiftplot/sync'": () => ({ sync: 'a' }),
  "loupe needs import 'swiftplot/loupe'": () => ({ loupe: true }),
  "navigator needs import 'swiftplot/navigator'": () => ({ navigator: true }),
  "text needs import 'swiftplot/text'": () => ({ text: true }),
  "notes needs import 'swiftplot/notes'": () => ({ notes: [note] }),
  'notes[0].<name> takes a number, a string or a Date': () => ({ notes: [{ ...note, x: null }] }),
  'notes[0] takes one of y and y2, or series': chart => ({
    ...two,
    ...(chart === 'comboChart' ? { lines: ['a', 'b'] } : { y: ['a', 'b'] }),
    notes: [{ x: 1, text: 'Peak' }],
  }),
  'notes[0] takes x, or series': () => ({
    ...two,
    y: ['a', 'b'],
    horizontal: true,
    notes: [{ y: 1, text: 'Peak' }],
  }),
  'notes[0] takes x beside series, not <name>': () => ({
    notes: [{ x: 'a', series: 'b', y: 1, text: 'Peak' }],
  }),
  'notes[0] takes y beside series, not <name>': () => ({
    horizontal: true,
    notes: [{ x: 'a', series: 'b', text: 'Peak' }],
  }),
  'notes[0].series takes one of': () => ({ notes: [{ x: 'a', series: 'lost', text: 'Peak' }] }),
  'notes[0].series takes a string': () => ({ data: [], notes: [{ x: 'a', series: 2, text: 'Peak' }] }),
  'notes[0].series works on lineChart, areaChart, barChart and comboChart alone': () => ({
    notes: [{ x: 1, series: 'b', text: 'Peak' }],
  }),
  'notes[0] takes y2 on a chart with a second y axis': () => ({ notes: [{ x: 1, y2: 1, text: 'Peak' }] }),
  "onGeometry needs import 'swiftplot/geometry'": () => ({ onGeometry() {} }),
};

const drawn = new Set(['rotate takes -90 to 90', "grid takes true, false, 'x', 'y' or 'both'"]);
// Thrown on a line or an area only once `import 'swiftplot/text'` is there, which would leave none to be missing.
const written = new Set([
  'text.format takes a function or number-format options',
  "text takes 'name', 'value' or a list of them, each once",
  "text.show takes false, 'name', 'value' or a list of them, each once",
  'text.<name> is not an option. Pass show or format.',
  "text.at takes 'inside', on an areaChart with stack",
  "text.at 'inside' writes names alone. Leave out format, and show or pass 'name'.",
]);

const note = { x: 1, y: 1, text: 'Peak' };
const two = { data: [{ x: 1, a: 1, b: 2 }], x: 'x', series: undefined };

// A mark's own error, which no chart's props can reach.
const marks: Record<string, () => unknown> = {
  'strings, and there are': () =>
    sankey({ nodes: ['a', 'b'], source: [0], target: [1], value: [1], colors: [], text: ['a'] }),
  'Mark.reach gives { edges, solve }': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [{ ...dots({ x: [0], y: [0], r: [5], color: 'red' }), reach: () => [] } as never],
    }),
  'Mark.gl needs webgl': () => {
    const d = dots({ x: [0], y: [0], r: [5], color: 'red' });
    return plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [{ ...d, gl: { layer: d.gl!.layer, prepare: d.gl!.prepare } } as never],
    });
  },
  'Mark.arrange needs arranger': () => {
    const { arrange, ...b } = bar({ x: [0], y: [1], stack: 's', color: 'red' });
    const { arranger: _, ...was } = arrange!;
    return plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [{ ...b, arrange: was } as never],
    });
  },
  'plot: onLayout is a feature: use: [onLayout(cb)]': () =>
    plot(document.createElement('div'), { width: 100, height: 100, marks: [], onLayout() {} } as never),
  'plot: onHover is a feature: use: [onHover(cb)]': () =>
    plot(document.createElement('div'), { width: 100, height: 100, marks: [], onHover() {} } as never),
  "onHover: mode takes 'x' or 'nearest'": () => onHover(() => {}, { mode: 'y' as never }),
  "onClick: mode takes 'x' or 'nearest'": () => onClick(() => {}, { mode: 'y' as never }),
  'plot: onClick is a feature: use: [onClick(cb)]': () =>
    plot(document.createElement('div'), { width: 100, height: 100, marks: [], onClick() {} } as never),
  'line: dash takes dashed()': () => line({ x: [0], y: [0], color: 'red', dash: [4, 4] as never }),
  'line: dashFrom is dashed(list, { fromX })': () =>
    line({ x: [0], y: [0], color: 'red', dashFrom: 1 } as never),
  "line: curve 'smooth' is the monotoneX import": () =>
    line({ x: [0], y: [0], color: 'red', curve: 'smooth' as never }),
  "area: curve 'smooth' is the monotoneX import": () =>
    area({ x: [0], y: [0], color: 'red', curve: 'smooth' as never }),
  'line: hit true is the nearestOnLine import': () =>
    line({ x: [0], y: [0], color: 'red', hit: true as never }),
  'line: fill takes a colour or gradient()': () =>
    line({ x: [0], y: [0], color: 'red', fill: true as never }),
  'line: stroke takes a colour or gradient()': () =>
    line({ x: [0], y: [0], color: 'red', stroke: { from: 0.4, to: 0, toward: 'down' } as never }),
  'plot: onPointerChange is a feature: use: [onPointerChange(cb)]': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      onPointerChange() {},
    } as never),
  'linked: takes a string or a link from sync()': () => linked(1 as never),
  'linked: by is an option of sync(), not of linked()': () => linked('a', { by: (k: number) => k } as never),
  'loupe: zoom takes a number of 1 or more': () => loupe({ zoom: 0.5 }),
  'loupe: size takes two positive numbers': () => loupe({ size: [200, 0] }),
  "loupe: mode takes 'x' or 'nearest'": () => loupe({ mode: 'y' as never }),
  "loupe: place takes 'beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right' or a function": () =>
    loupe({ place: 'left' as never }),
  "loupe: parts takes a list of 'line', 'dot', 'grid', 'caption', 'badge' and 'window'": () =>
    loupe({ parts: 'line' as never }),
  "fonts: <name> takes a number from 1 to 1000, 'normal' or 'bold'": () => fonts({ weight: 0 }),
  'fonts: <name> takes a positive number of px': () => fonts({ size: -1 }),
  "fonts: <name> takes 'normal' or 'italic'": () => fonts({ style: 'oblique' as never }),
  'fonts: <name> takes an object of weight, size and style': () => fonts({ tick: 'bold' as never }),
  'fonts: <name> is not an option': () => fonts({ family: 'serif' } as never),
  'notes takes a list of notes': () => notes({} as never),
  'notes[0] takes an object of x, y or y2, and text': () => notes(['Peak'] as never),
  'notes[0].<name> is not an option': () => notes([{ ...note, dx: 4 } as never]),
  'notes[0].text takes a string that is not empty': () => notes([{ ...note, text: '' }]),
  'notes[0] takes one of y and y2': () => notes([{ ...note, y2: 1 } as never]),
  'notes[0].<name> takes a number': () => notes([{ ...note, x: '2008' as never }]),
  'notes[0].<name> takes true or false': () => notes([{ ...note, ring: 1 as never }]),
  "notes[0].at takes 'top', 'right', 'bottom' or 'left'": () => notes([{ ...note, at: 'middle' as never }]),
  'notes[0].color takes a CSS colour': () => notes([{ ...note, color: 0 as never }]),
  'loupe: caption takes a function': () => loupe({ caption: 'x' as never }),
  'loupe: badge takes a function': () => loupe({ badge: 'y' as never }),
  "loupe: needs frame 'axes'": () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      frame: 'polar',
      marks: [],
      use: [loupe()],
    }),
  'navigator: height takes a number of pixels above 0': () => navigator({ height: 0 }),
  "navigator: needs frame 'axes'": () =>
    charts.mount(document.createElement('div'), {
      width: 100,
      height: 100,
      frame: 'polar',
      marks: [],
      navigator: true,
    }),
  'tooltip: missing takes a string or null': () =>
    tooltip({ mode: 'x', title: String, value: String, missing: 0 as never }),
  'tooltip: after takes a function': () =>
    tooltip({ mode: 'x', title: String, value: String, after: 'sum' as never }),
  'fonts: one per chart': () =>
    plot(document.createElement('div'), { width: 100, height: 100, marks: [], use: [fonts(), fonts()] }),
  'notes: one per chart': () =>
    plot(document.createElement('div'), { width: 100, height: 100, marks: [], use: [notes(), notes()] }),
  'navigator: one per chart': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      use: [navigator(), navigator()],
    }),
  'linked: one per chart': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      use: [linked('a'), linked('b')],
    }),
  'plot: step is ticked(axis, { step })': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      x: { domain: [0, 1], label: '', step: 1 } as never,
    }),
  'ticked() with step takes a linear axis': () => ticked(time({ label: '' }), { step: 1 }),
  'ticked() with integer takes a linear axis': () => ticked(time({ label: '' }), { integer: true }),
  'ticked() with maxTicks takes a linear axis': () => ticked(time({ label: '' }), { maxTicks: 5 }),
  'ticked(): maxTicks takes a whole number, 2 or more': () =>
    ticked({ domain: 'nice', label: '' }, { maxTicks: 1 }),
  "plot: y2.align 'zero' is the sharedZero import": () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      y2: { domain: 'nice', label: '', align: 'zero' } as never,
    }),
  'y2.align sharedZero does not apply with a tick list on y': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      y: ticked({ domain: 'nice', label: '' }, [1]),
      y2: { domain: 'nice', label: '', align: sharedZero },
    }),
  'y2.align sharedZero does not apply with a tick list on y2': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      y2: { ...ticked({ domain: 'nice', label: '' }, [1]), align: sharedZero },
    }),
  'y2.align sharedZero does not apply with room for rules on y': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      y: charts.lineChart.spec({ data: [1, 2], rules: [{ y: 3 }] }).y!,
      y2: { domain: 'nice', label: '', align: sharedZero },
    }),
  'y2.align sharedZero does not apply with room for rules on y2': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [],
      y2: { ...charts.lineChart.spec({ data: [1, 2], rules: [{ y: 3 }] }).y!, align: sharedZero },
    }),
  'bar: textRotate takes -90 to 90': () => bar({ x: [0], y: [1], color: 'red', textRotate: -91 }),
  "bar: textOverlap takes 'drop'": () => bar({ x: [0], y: [1], color: 'red', textOverlap: 'hide' as never }),
  'bar: textFormat takes a function': () => bar({ x: [0], y: [1], color: 'red', textFormat: 'en' as never }),
  'Prepared.labels and rules need annotate': () =>
    plot(document.createElement('div'), {
      width: 100,
      height: 100,
      marks: [{ ...bar({ x: [0], y: [1], color: 'red' }), prepare: () => ({ paint() {}, labels: [] }) }],
    }),
};

const names: Record<string, string> = {
  "font: <name> takes a number from 1 to 1000, 'normal' or 'bold'": 'tick.weight',
  'font: <name> takes a positive number of px': 'size',
  "font: <name> takes 'normal' or 'italic'": 'style',
  'font: <name> takes an object of weight, size and style': 'legend',
  'font: <name> is not an option': 'family',
  "fonts: <name> takes a number from 1 to 1000, 'normal' or 'bold'": 'weight',
  'fonts: <name> takes a positive number of px': 'size',
  "fonts: <name> takes 'normal' or 'italic'": 'style',
  'fonts: <name> takes an object of weight, size and style': 'tick',
  'fonts: <name> is not an option': 'family',
  'notes[0].<name> is not an option': 'dx',
  'notes[0].<name> takes a number': 'x',
  'notes[0].<name> takes a number, a string or a Date': 'x',
  'notes[0].<name> takes true or false': 'ring',
  'notes[0] takes x beside series, not <name>': 'y',
  'notes[0] takes y beside series, not <name>': 'x',
  'arcs: center.font.<name> is not an option': 'variant',
  'no value of "<name>" repeats, so every box would hold one row': 't',
  'there is no field "<name>"': 'lost',
  '"<name>" is text, not numbers': 'lost',
  'use source, target and value, not <name>': 'label',
  'use lines, bars, y2Lines and y2Bars, not <name>': 'y',
  '<name> does not apply, as there are no axes': 'zoom',
  'there is no field of text or dates left for <name>': 'y',
  'there is no field called <name>': 'close',
  'are all called <name>, so it cannot be guessed': 'close',
  'there is no field of text left for <name>': 'target',
  'is named twice in <name>': 'lines',
  'text.<name> is not an option': 'colour',
  'text.<name> is not an option. Pass show or format.': 'only',
};

const first: readonly ChartName[] = ['lineChart', 'areaChart', 'barChart', 'scatterChart'];

describe('the errors of each chart', () => {
  const added = chartNames.filter(c => !first.includes(c));

  test('every chart has errors', () => {
    for (const chart of chartNames) expect(errorsFor(chart).length, chart).toBeGreaterThan(0);
  });

  test('every row of both tables of llms-full.txt reaches the page of a chart', () => {
    const sections = guide.split('### Errors and their fixes')[1]!.split('An update that throws')[0]!;
    const lines = sections.split('\n').filter(l => /^\|.*`.*\|$/.test(l));
    expect(table.length + byChart.length).toBe(lines.length);
    const rows = chartNames.flatMap(c => errorsFor(c).flatMap(r => r.messages.map(m => ({ ...r, m }))));
    for (const { messages, cause, fix } of [...table, ...byChart]) {
      expect(messages.length).toBeGreaterThan(0);
      for (const m of messages) expect(rows).toContainEqual(expect.objectContaining({ m, cause, fix }));
    }
  });

  test('a row of a chart reads on its own', () => {
    for (const { cause, fix } of [...table, ...byChart])
      for (const cell of [cause, fix]) expect(cell).not.toMatch(/^$|the same$|as on/);
  });

  test('a chart with fields of its own lists none of the errors of x, y and series', () => {
    const of = (chart: ChartName) => errorsFor(chart).flatMap(r => r.messages);
    for (const chart of added)
      for (const m of ['rows look like long data', 'with series', 'a scatter chart'])
        expect(
          of(chart).filter(x => x.includes(m)),
          chart,
        ).toEqual([]);
  });

  test.each(
    chartNames.flatMap(c =>
      (first.includes(c) ? byChart.filter(r => r.on.includes(c)) : errorsFor(c)).flatMap(r =>
        r.messages.map(m => [c, m] as const),
      ),
    ),
  )('%s throws %s', (chart, message) => {
    const data = ['treemapChart', 'sunburstChart'].includes(chart) ? root : [row];
    const props = { data, ...fine[chart].props, ...faults[message]?.(chart) };
    const { spec } = charts[chart] as unknown as { spec: (p: Given) => unknown };
    if (written.has(message)) {
      registry.text = textAtEnds;
      onTestFinished(() => void delete registry.text);
    }
    if (message.startsWith('notes[0]')) {
      registry.notes = notesOn;
      onTestFinished(() => void delete registry.notes);
    }
    const made =
      marks[message] ??
      (() => (drawn.has(message) ? plot({} as HTMLElement, spec(props) as never) : spec(props)));
    expect(made).toThrow(message.replace('<name>', names[message] ?? 'value').replace('Row N', 'Row 1'));
    expect(() => spec({ data, ...fine[chart].props })).not.toThrow();
  });

  test.each(['lineChart', 'areaChart', 'barChart'] as const)(
    '%s throws takes options Intl.NumberFormat accepts for text.format too',
    chart => {
      registry.text = textAtEnds;
      onTestFinished(() => void delete registry.text);
      const { spec } = charts[chart] as unknown as { spec: (p: Given) => unknown };
      const text = { format: { style: 'currency' } };
      expect(() => spec({ data: [row], ...fine[chart].props, text })).toThrow(
        `${chart}: text.format takes options Intl.NumberFormat accepts`,
      );
    },
  );
});
