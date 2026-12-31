import type { Migration } from './types';

export const recharts: Migration = {
  id: 'recharts',
  name: 'Recharts',
  intro:
    "Recharts and swiftplot both take an array of rows, so `data` passes as it is, with nothing to reshape: date strings such as `'2026-01-05'` make a time axis. A text field the chart does not name, such as an `id`, has to be left out of the rows: swiftplot reads it as the series of long data and throws. The fields a Recharts chart names with `dataKey` on its children, swiftplot names in `x` and `y` on the chart itself, and the tooltip, the legend, the grid and the axes are there without a child component each.",
  charts: [
    { id: 'line', title: 'A line chart with a tooltip and a legend', ours: 'migrate-line' },
    { id: 'stacked-bar', title: 'Stacked bars', ours: 'migrate-stacked-bar' },
    { id: 'area', title: 'An area over time', ours: 'migrate-area' },
  ],
  options: [
    {
      chart: 'lineChart',
      rows: [
        { theirs: '<LineChart data>', ours: ['data'], note: 'The same rows.' },
        { theirs: '<XAxis dataKey>', ours: ['x'] },
        {
          theirs: '<Line dataKey>',
          ours: ['y'],
          note: "One field, or a list of them for several lines. A path such as `'sales.eu'` is a function, as a string names one field of the row: in `y`, `{ field: (row) => row.sales?.eu, label: 'sales.eu' }` keeps the name Recharts shows; in `x`, the function alone. `?.` leaves a row without `sales` a gap, as Recharts does.",
        },
        { theirs: '<Line name>', ours: ['y'], note: "`{ field: 'desktop', label: 'Desktop' }` in `y`." },
        {
          theirs: '<ResponsiveContainer>',
          ours: false,
          note: 'The chart follows its container when `width` and `height` are left out; a number fixes either.',
        },
        { theirs: '<LineChart width height>', ours: ['width', 'height'] },
        {
          theirs: '<LineChart margin>',
          ours: ['margin'],
          note: "swiftplot's `margin` holds the axis labels too, where Recharts adds it outside them: leave it out to port, or add the labels' room to each side. A side left out is sized from its labels.",
        },
        { theirs: '<Tooltip />', ours: ['tooltip'], note: 'On by default.' },
        {
          theirs: '<Tooltip formatter>',
          ours: ['yAxis.valueFormat', 'tooltip'],
          note: "`yAxis.valueFormat` writes the tooltip's values apart from the ticks, as a function or number format options; `tooltip: { value: (v, axis, label) => … }` writes each one itself.",
        },
        {
          theirs: '<Tooltip labelFormatter>',
          ours: ['tooltip', 'locale'],
          note: "`tooltip: { title: x => … }` writes the title, or `{ prefix: 'Week ' }` goes before the chart's own; dates are written in the chart's `locale`.",
        },
        {
          theirs: '<Tooltip content>',
          ours: ['tooltip'],
          note: "`after` adds rows under the series', such as a total, a `value` that returns `null` leaves a row out and `missing` writes a gap; on the other charts `text` returns a title and rows. For markup of your own, `onHover` reports what is under the pointer and `beside()` puts your box by it, with no measuring.",
        },
        {
          theirs: '<Tooltip cursor>',
          ours: ['crosshair'],
          note: "The line at the row the tooltip reads, on by default; `false` takes it away. Its colour is the theme's `muted`.",
        },
        {
          theirs: '<Legend />',
          ours: ['legend'],
          note: 'On with two or more series; a click hides or shows one.',
        },
        { theirs: '<Legend onClick>', ours: ['hidden', 'onHiddenChange'] },
        {
          theirs: '<Legend verticalAlign>',
          ours: null,
          note: "The legend sits in rows above the plot; on a line or an area chart `text: true` writes the names to its right instead. It needs `import 'swiftplot/text'` once in the app.",
        },
        {
          theirs: '<CartesianGrid />',
          ours: ['grid'],
          note: "On by default with the horizontal lines; `'both'` adds the vertical ones.",
        },
        {
          theirs: '<XAxis tickFormatter>',
          ours: ['xAxis.format'],
          note: 'On numbers and dates; dates are written as `Jan 5` already.',
        },
        {
          theirs: '<YAxis tickFormatter>',
          ours: ['yAxis.format'],
          note: "A function, or number format options such as `{ style: 'currency', currency: 'EUR' }`.",
        },
        {
          theirs: '<YAxis domain>',
          ours: ['yAxis.domain'],
          note: "Recharts starts a y axis at zero and widens it to take in values below zero, where a `lineChart` fits the data: `[0, 'nice']` keeps the zero when no value is below zero. With any value below zero leave `domain` out, as Recharts then fits the data too.",
        },
        {
          theirs: '<YAxis tickCount>',
          ours: ['yAxis.maxTicks'],
          note: 'The most ticks, from 2 up, where Recharts takes a count; left out, as many as have room.',
        },
        {
          theirs: '<YAxis allowDecimals>',
          ours: ['yAxis.integer'],
          note: '`integer: true` keeps the ticks of a count on whole numbers, as `false` does in Recharts.',
        },
        { theirs: '<YAxis scale="log">', ours: ['yAxis.scale'] },
        { theirs: '<XAxis angle>', ours: ['xAxis.rotate'] },
        {
          theirs: '<XAxis hide />',
          ours: ['xAxis'],
          note: '`xAxis: false`, and `yAxis: false` for the y axis.',
        },
        {
          theirs: '<YAxis yAxisId orientation="right">',
          ours: ['y2', 'y2Axis'],
          note: 'The fields in `y2` go on a second axis on the right.',
        },
        {
          theirs: '<Line type>',
          ours: ['curve'],
          note: "`'monotone'` is `'smooth'`, the default; `'linear'`, Recharts' default, is `curve: 'linear'`, and `'stepAfter'` is `'step'`; the other d3 curves are not taken.",
        },
        {
          theirs: '<Line dot>',
          ours: ['points'],
          note: "Recharts draws a dot on each point unless told not to; swiftplot draws none until `points: true`. A symbol, `dot=\"square\"` or `dot={{ symbol: 'square' }}`, is `points: { shape: 'square' }`; `'circle'`, `'triangle'` and `'star'` keep their names too; `'diamond'`, `'cross'` and `'wye'` are not taken.",
        },
        { theirs: '<Line connectNulls>', ours: ['join'] },
        { theirs: '<Line strokeWidth>', ours: ['lineWidth'] },
        {
          theirs: '<Line strokeDasharray>',
          ours: ['dash', 'dashes'],
          note: '`dash` for every line, `dashes` per series.',
        },
        {
          theirs: '<Line stroke>',
          ours: ['colors'],
          note: 'A list in the order of the series, or an object by series name.',
        },
        {
          theirs: '<LabelList>',
          ours: ['text'],
          note: "`text: true` writes each line's name and last value at its end, not a number on each point. It needs `import 'swiftplot/text'` once in the app.",
        },
        { theirs: 'isAnimationActive', ours: ['animate'] },
        {
          theirs: 'syncId',
          ours: ['sync'],
          note: 'The same string on each chart links their pointers, and `{ key, view: true }` their zoom too. Rows meet by their x value, not by index, as `syncMethod="value"` does. Needs `import \'swiftplot/sync\'` once in the app.',
        },
        {
          theirs: '<Brush>',
          ours: ['navigator', 'brush', 'zoom', 'view'],
          note: "`navigator` is the strip under the chart, with a window to drag and resize; it needs `import 'swiftplot/navigator'` once in the app. `brush` marks out a range on the plot itself, reported to `onBrush`, and `zoom` and `view` zoom and pan the plot.",
        },
        { theirs: '<ReferenceLine>', ours: ['rules'] },
        { theirs: '<ReferenceArea>', ours: ['zones'] },
        {
          theirs: '<ReferenceDot>',
          ours: ['notes'],
          note: "`notes: [{ x: 'Feb', y: 305, text: 'Launch', ring: true }]` draws a ring round the point and the text beside it, on the other charts with axes too. Needs `import 'swiftplot/notes'` once in the app.",
        },
        { theirs: '<LineChart onClick>', ours: ['onClick'] },
      ],
    },
    {
      chart: 'barChart',
      rows: [
        {
          theirs: '<Bar stackId>',
          ours: ['stack', 'group'],
          note: '`stack: true` stacks every series; `group` stands several stacks side by side, as different `stackId`s do.',
        },
        {
          theirs: '<Tooltip />',
          ours: ['tooltip'],
          note: "On by default. Anywhere in a category it lists every bar of the category, as Recharts' does, the bar under the pointer in bold; `tooltip: { mode: 'nearest' }` names the one bar nearest the pointer.",
        },
        { theirs: '<BarChart layout="vertical">', ours: ['horizontal'] },
        { theirs: '<Bar maxBarSize>', ours: ['maxBarWidth'] },
        { theirs: '<Bar fill>', ours: ['colors'] },
        {
          theirs: '<Bar activeBar={{ fill }}>',
          ours: ['hoverColor'],
          note: 'One colour for every series. The other bars dim beside it unless `dim` is `false`.',
        },
        {
          theirs: '<Cell fill>',
          ours: ['color'],
          note: 'A field of CSS colours, or `(row, index) => string`. Not with several y stacked, as in the stacked bars above: there `colors` sets the series, and a colour per row needs long-form data with one `y` and `series`.',
        },
        {
          theirs: '<LabelList>',
          ours: ['text'],
          note: 'A stack gets one label, the net sum of its shown series, where Recharts labels each segment.',
        },
      ],
    },
    {
      chart: 'areaChart',
      rows: [
        { theirs: '<Area stackId>', ours: ['stack'], note: 'Stacks every series of an axis.' },
        {
          theirs: '<Area type>',
          ours: ['curve'],
          note: "`'monotone'` is `'smooth'`, the default; `'linear'`, Recharts' default, is `curve: 'linear'`.",
        },
        { theirs: '<Area stroke fill>', ours: ['colors'], note: 'One colour per series.' },
        {
          theirs: '<LabelList>',
          ours: ['text'],
          note: "`text: true` writes each area's name and last value beside its right end, not a number on each point. It needs `import 'swiftplot/text'` once in the app.",
        },
      ],
    },
  ],
  gaps: [
    "Custom React components for shapes, dots, labels and the tooltip's `content`: swiftplot draws its marks on a canvas, and nodes of your own go over the chart with `onLayout`.",
    'SVG you can style with CSS or save as a file: swiftplot draws on a canvas and exports a PNG with `toBlob`.',
    'More than two y axes, or more than one x axis (`yAxisId`, `xAxisId`): swiftplot has `y` and `y2`.',
    "The d3 curves other than straight, step-after and smooth, such as `'natural'`, `'basis'`, `'stepBefore'`, or `'step'`, which changes value halfway between points.",
    'A log or custom scale on x in an easy chart: the explicit API, `plot()`, has a log x axis.',
    'A line or an area laid on its side (`layout="vertical"`): only `barChart` takes `horizontal`.',
    "A number on each point of a line or an area (`<LabelList>`): there `text` writes only the name and the last value of each series, at its end, once `import 'swiftplot/text'` is in the app.",
    'A slanted `<ReferenceLine segment>`: `rules` run straight across the plot.',
    'A `<ReferenceDot>` with no label, or with a size or a shape of its own: a note always has a `text`, and its ring has one size.',
    "A legend beside or below the plot (`verticalAlign`, `align`, `layout`): it sits in rows above the plot. On a line or an area chart `text: true` writes the names to its right instead, once `import 'swiftplot/text'` is in the app.",
    'A flag that turns an axis of numbers or dates over (`reversed`): a fixed `domain` given from high to low turns it, such as `yAxis: { domain: [100, 0] }`, and an automatic one always runs upward.',
    'A curve, line width, dots or gap joining per series (`<Line type>`, `strokeWidth`, `dot`, `connectNulls`) in an easy chart, which sets them for the whole chart, colours and dashes aside: the explicit API, `plot()`, sets them per mark.',
  ],
};
