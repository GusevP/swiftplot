import type { Migration } from './types';

export const chartjs: Migration = {
  id: 'chartjs',
  name: 'Chart.js',
  intro:
    'Chart.js takes `labels` and an array of values per dataset; swiftplot takes an array of rows, one object per x, so a few lines under each pair below turn `data.labels` and `datasets[].data` into rows. The function you call names the chart (`lineChart`, `barChart`, `areaChart`), `x` and `y` name the fields, and the tooltip, the axes and, with two or more series, the legend are there with nothing to register. With react-chartjs-2 or vue-chartjs, the `data` and `options` you pass map the same way: `@swiftplot/react` and `@swiftplot/vue` have a component for each chart, such as `<LineChart>`, taking the props of its function.',
  charts: [
    {
      id: 'line',
      title: 'A line chart with a tooltip and a legend',
      ours: 'migrate-line',
      reshape: `const rows = data.labels.map((month, i) => ({
  month,
  desktop: data.datasets[0].data[i],
  mobile: data.datasets[1].data[i],
}));`,
    },
    {
      id: 'stacked-bar',
      title: 'Stacked bars',
      ours: 'migrate-stacked-bar',
      reshape: `const rows = data.labels.map((quarter, i) => ({
  quarter,
  online: data.datasets[0].data[i],
  retail: data.datasets[1].data[i],
}));`,
    },
    {
      id: 'area',
      title: 'An area over time',
      ours: 'migrate-area',
      reshape: `const rows = data.labels.map((date, i) => ({
  date,
  sessions: data.datasets[0].data[i],
}));`,
    },
  ],
  options: [
    {
      chart: 'lineChart',
      rows: [
        {
          theirs: "type: 'line'",
          ours: false,
          note: 'The function or component names the chart: `lineChart`, `areaChart`, `barChart`. Datasets of different types, lines over bars, are `comboChart`.',
        },
        {
          theirs: 'data.labels',
          ours: ['x'],
          note: 'A field of each row, after the reshape below each pair.',
        },
        {
          theirs: 'datasets[].data',
          ours: ['data', 'y'],
          note: 'The rows go in `data`; `y` names the field of each series, a list of them for several lines.',
        },
        { theirs: 'datasets[].label', ours: ['y'], note: "`{ field: 'desktop', label: 'Desktop' }` in `y`." },
        {
          theirs: 'parsing',
          ours: ['x', 'y'],
          note: "Data given as objects, `[{ x, y }]` or with `parsing.xAxisKey` and `yAxisKey`, is rows already: pass it as `data` and name the fields in `x` and `y`. That holds for one dataset: several datasets, each with its own `[{ x, y }]`, are joined into long rows with a series field, `{ ...point, series: dataset.label }` for every point of every dataset with `series: 'series'`, or merged on x into one row per x with a field per dataset, where a dataset with no point at that x leaves a gap. Equal labels share one series and a missing one drops its points: where a label is missing or repeated, name each dataset by its index, `String(i)`. A nested key such as `'metrics.sales'` is a function, as a string names one field of the row: in `y`, `{ field: (row) => row.metrics?.sales, label: 'Sales' }` with the dataset's label; in `x`, the function alone. `?.` leaves a row without `metrics` a gap, as Chart.js does. A text field the chart does not name has to be left out of the rows: swiftplot reads it as the series of long data and throws.",
        },
        {
          theirs: 'datasets[].borderColor',
          ours: ['colors'],
          note: 'A list in the order of the series, or an object by series name.',
        },
        {
          theirs: 'datasets[].backgroundColor',
          ours: ['colors', 'fill'],
          note: "A line's points and fill take its colour; `fill` also takes a gradient, `{ from, to, toward: 'down' }`, whose stops are CSS colours or opacities of the line's.",
        },
        { theirs: 'datasets[].borderWidth', ours: ['lineWidth'] },
        {
          theirs: 'datasets[].borderDash',
          ours: ['dash', 'dashes'],
          note: '`dash` for every line, `dashes` per series.',
        },
        {
          theirs: 'datasets[].pointRadius',
          ours: ['points'],
          note: 'Chart.js draws a point of radius 3 on each value; swiftplot draws none until `points: true`, or `{ r }` for another radius.',
        },
        {
          theirs: 'datasets[].pointStyle',
          ours: ['points'],
          note: "`{ shape }`: `'circle'`, `'square'`, `'triangle'`, `'star'` or `'star4'`.",
        },
        {
          theirs: 'datasets[].tension',
          ours: ['curve'],
          note: "Any `tension` above 0 is `curve: 'smooth'`, the default, a monotone curve that does not overshoot the points; its bend is fixed. `tension: 0`, Chart.js's default, is `curve: 'linear'`.",
        },
        { theirs: "cubicInterpolationMode: 'monotone'", ours: ['curve'], note: "`'smooth'`, the default." },
        {
          theirs: 'datasets[].stepped',
          ours: ['curve'],
          note: "`true` and `'before'`, which hold each value until the next point, are `'step'`; `'after'` and `'middle'` are not taken.",
        },
        {
          theirs: 'datasets[].spanGaps',
          ours: ['join'],
          note: '`true` only: a number, the longest gap to span, is not taken.',
        },
        {
          theirs: 'datasets[].fill',
          ours: ['fill'],
          note: "`fill: true` here shades down to the bottom of the plot, as `'start'` does. Down to zero (`'origin'`, or `true` in Chart.js) is `areaChart`, as in the area above.",
        },
        {
          theirs: 'datasets[].hidden',
          ours: ['hidden', 'onHiddenChange'],
          note: 'The series hidden, by id; `onHiddenChange` reports what a legend click changed.',
        },
        {
          theirs: 'datasets[].yAxisID',
          ours: ['y2', 'y2Axis'],
          note: 'The fields in `y2` go on a second axis on the right, with its options in `y2Axis`.',
        },
        {
          theirs: "scales.x.type: 'time'",
          ours: false,
          note: "Dates in `x` make a time axis: ISO strings such as `'2026-01-05'`, as in the area above, or `Date`s. A millisecond timestamp, which a Chart.js time axis takes as it is, is a number here and makes a number axis: turn each into a `Date`, `new Date(ms)`, or an ISO string.",
        },
        {
          theirs: 'chartjs-adapter-luxon',
          ours: false,
          note: 'Dates are read without an adapter. A date with no zone is read in UTC unless `xAxis.utc` is `false` or `xAxis.timeZone` names a zone; the adapters read it in local time.',
        },
        {
          theirs: 'scales.x.time.unit',
          ours: ['xAxis.unit'],
          note: "`'year'`, `'month'`, `'day'`, `'hour'`, `'minute'` or `'second'`; leave it out for `'week'` and `'quarter'`.",
        },
        {
          theirs: 'scales.x.ticks.stepSize',
          ours: ['xAxis.every', 'xAxis.step'],
          note: 'On dates, a tick every this many of `xAxis.unit` is `every`; on numbers, `step`.',
        },
        {
          theirs: 'scales.x.time.displayFormats',
          ours: ['xAxis.format'],
          note: "A function of the date in ms; left out, dates are written as `Jan 5` in the chart's `locale`.",
        },
        {
          theirs: 'scales.x.time.tooltipFormat',
          ours: ['xAxis.unit', 'locale', 'tooltip'],
          note: "The tooltip's title writes the date to `xAxis.unit` in the chart's `locale`; `tooltip: { title: x => … }` writes it yourself.",
        },
        {
          theirs: 'scales.y.min, scales.y.max',
          ours: ['yAxis.domain'],
          note: "`[min, max]`; `[0, 'nice']` fixes one end and fits the other.",
        },
        {
          theirs: 'scales.x.min, scales.x.max',
          ours: ['xAxis.domain'],
          note: 'On numbers, and on dates as ms; text x ignores it.',
        },
        {
          theirs: 'scales.y.beginAtZero',
          ours: ['yAxis.domain'],
          note: "`[0, 'nice']` for values above zero, and `['nice', 0]` for values below it, where Chart.js ends the axis at zero; values on both sides need neither, as Chart.js changes nothing then.",
        },
        {
          theirs: 'scales.y.ticks.callback',
          ours: ['yAxis.format'],
          note: "A function, or number format options such as `{ style: 'currency', currency: 'EUR' }`. It writes the tooltip's values too, unless `yAxis.valueFormat` gives them their own.",
        },
        {
          theirs: 'scales.x.ticks.callback',
          ours: ['xAxis.format'],
          note: 'On numbers and dates; text, as the months above, is written as it is.',
        },
        { theirs: 'scales.y.ticks.stepSize', ours: ['yAxis.step'] },
        {
          theirs: 'scales.y.ticks.maxTicksLimit',
          ours: ['yAxis.maxTicks'],
          note: 'The most ticks, from 2 up; left out, as many as have room.',
        },
        {
          theirs: 'scales.y.ticks.precision: 0',
          ours: ['yAxis.integer'],
          note: '`integer: true` keeps the ticks of a count on whole numbers.',
        },
        {
          theirs: 'scales.x.ticks.minRotation',
          ours: ['xAxis.rotate'],
          note: 'A fixed angle with the opposite sign: `minRotation: 45` is `rotate: -45`.',
        },
        { theirs: 'scales.x.title, scales.y.title', ours: ['xAxis.label', 'yAxis.label'] },
        {
          theirs: 'scales.x.grid.display',
          ours: ['grid'],
          note: "swiftplot draws the horizontal lines, where Chart.js draws both: `'both'` adds the vertical ones, `false` leaves them out.",
        },
        {
          theirs: 'scales.x.display: false',
          ours: ['xAxis'],
          note: '`xAxis: false`, and `yAxis: false` for the y axis.',
        },
        { theirs: "scales.y.type: 'logarithmic'", ours: ['yAxis.scale'], note: "`'log'`." },
        {
          theirs: "interaction: { mode: 'index', intersect: false }",
          ours: ['tooltip'],
          note: "What a line's tooltip does already: it lists every series at the row nearest the pointer's x, or with `curve: 'step'` at the row whose step is under it.",
        },
        {
          theirs: "interaction: { mode: 'nearest' }",
          ours: ['hit'],
          note: "`onHover` and `onClick` get the row of the line nearest the pointer, within 20 px of it, or `reach`, which `Infinity` makes any distance as `intersect: false` does; the tooltip still lists every series at the row it reads by the pointer's x.",
        },
        {
          theirs: 'plugins.tooltip',
          ours: ['tooltip'],
          note: 'On by default; `tooltip: false` turns the box off, and `dim: false` and `crosshair: false` what else the pointer shows.',
        },
        {
          theirs: 'plugins.tooltip.callbacks.label',
          ours: ['yAxis.valueFormat', 'tooltip'],
          note: "`yAxis.valueFormat` writes the tooltip's values apart from the ticks, as a function or number format options; `tooltip: { value: (v, axis, label) => … }` writes each one itself.",
        },
        {
          theirs: 'plugins.tooltip.external',
          ours: ['tooltip'],
          note: "`after` adds rows under the series', such as a total, a `value` that returns `null` leaves a row out and `missing` writes a gap; on the other charts `text` returns a title and rows. For markup of your own, `onHover` reports what is under the pointer and `beside()` puts your box by it, with no measuring.",
        },
        {
          theirs: 'plugins.legend',
          ours: ['legend'],
          note: 'On with two or more series, where Chart.js shows one for a single dataset too; a click hides or shows a series.',
        },
        { theirs: 'plugins.legend.onClick', ours: ['hidden', 'onHiddenChange'] },
        {
          theirs: 'plugins.legend.position',
          ours: null,
          note: "The legend sits in rows above the plot; on a line or an area chart `text: true` writes the names to its right instead. It needs `import 'swiftplot/text'` once in the app.",
        },
        {
          theirs: 'responsive',
          ours: false,
          note: 'The chart follows its container when `width` and `height` are left out; a number fixes either.',
        },
        {
          theirs: 'maintainAspectRatio',
          ours: false,
          note: 'The height comes from the container or `height`, not from the width. In plain JavaScript a container with no height of its own draws nothing until it gets one, so give it a height or pass `height`; the React and Vue components and the custom element are 300 px tall there.',
        },
        {
          theirs: 'layout.padding',
          ours: ['margin'],
          note: "swiftplot's `margin` holds the axis labels too, where Chart.js adds it outside them: leave it out to port, or add the labels' room to each side. A side left out is sized from its labels.",
        },
        { theirs: 'animation', ours: ['animate'], note: '`false` turns it off; `{ duration }` in ms.' },
        { theirs: 'locale', ours: ['locale'] },
        { theirs: 'onClick', ours: ['onClick'] },
        { theirs: 'onHover', ours: ['onHover'] },
        {
          theirs: 'chart.update()',
          ours: ['data', 'dataVersion'],
          note: 'Pass new props: `chart.update({ data })`, or new props to the component. Data changed in place is read again when `dataVersion` changes.',
        },
        {
          theirs: 'Chart.register(...)',
          ours: false,
          note: 'Importing a chart, such as `lineChart`, brings everything it draws.',
        },
        { theirs: 'chartjs-plugin-zoom', ours: ['zoom', 'view'] },
        {
          theirs: 'chartjs-plugin-annotation',
          ours: ['rules', 'zones', 'notes'],
          note: "Lines across the plot in `rules`, bands in `zones`, and points and labels in `notes`, which need `import 'swiftplot/notes'` once in the app.",
        },
      ],
    },
    {
      chart: 'barChart',
      rows: [
        {
          theirs: 'scales.x.stacked, scales.y.stacked',
          ours: ['stack'],
          note: '`stack: true` stacks every series; not with `y2`.',
        },
        {
          theirs: 'datasets[].stack',
          ours: ['stack', 'group'],
          note: '`group`, from series id to stack name, stands several stacks side by side, as different `stack` names do; it needs `stack: true`.',
        },
        { theirs: "indexAxis: 'y'", ours: ['horizontal'] },
        { theirs: 'datasets[].backgroundColor', ours: ['colors'], note: 'One colour per series.' },
        {
          theirs: 'datasets[].backgroundColor: [...]',
          ours: ['color'],
          note: 'A field of CSS colours, or `(row, index) => string`. Not with several y stacked, as in the stacked bars above: there `colors` sets the series, and a colour per row needs long-form data with one `y` and `series`.',
        },
        {
          theirs: 'datasets[].hoverBackgroundColor',
          ours: ['hoverColor'],
          note: 'One colour for every series. The other bars dim beside it unless `dim` is `false`.',
        },
        { theirs: 'datasets[].maxBarThickness', ours: ['maxBarWidth'] },
        {
          theirs: 'barPercentage, categoryPercentage',
          ours: null,
          note: "`maxBarWidth` caps a bar's width in pixels.",
        },
        { theirs: 'scales.y.beginAtZero', ours: false, note: 'Bars start at zero.' },
        {
          theirs: "interaction: { mode: 'index' }",
          ours: ['tooltip'],
          note: "What a bar's tooltip does already: anywhere in a category it lists every bar of the category, the bar under the pointer in bold. `tooltip: { mode: 'nearest' }` names the one bar nearest the pointer.",
        },
        {
          theirs: 'chartjs-plugin-datalabels',
          ours: ['text'],
          note: 'The value over each bar; a stack gets one label, the net sum of its shown series, where datalabels labels each segment.',
        },
      ],
    },
    {
      chart: 'areaChart',
      rows: [
        {
          theirs: "datasets[].fill: 'origin'",
          ours: false,
          note: '`areaChart` fills each series down to zero.',
        },
        {
          theirs: 'scales.y.stacked',
          ours: ['stack'],
          note: 'Stacks every series of an axis; unstacked areas overlap, see-through under their edges.',
        },
        {
          theirs: 'datasets[].borderColor, backgroundColor',
          ours: ['colors'],
          note: 'One colour per series, for its line and its fill.',
        },
        {
          theirs: 'datasets[].tension',
          ours: ['curve'],
          note: "Above 0 is `'smooth'`, the default; `0`, Chart.js's default, is `curve: 'linear'`.",
        },
        { theirs: 'datasets[].pointRadius', ours: ['points'] },
        { theirs: 'scales.y.beginAtZero', ours: false, note: 'Areas start at zero.' },
      ],
    },
  ],
  gaps: [
    "Plugins of your own that draw on the chart's canvas (`plugins: [{ afterDraw }]`): swiftplot takes none, and nodes of your own go over the chart with `onLayout`.",
    "Scriptable options, a function of the context for any option, such as a colour per point: swiftplot takes functions in a few places, such as the axis `format` and a bar's `color`.",
    'More than two y axes, or more than one x axis: swiftplot has `y` and `y2`.',
    "A fill to another dataset (`'-1'`, `'+1'`, an index), to a value or to the top (`'end'`), and different colours above and below (`fill.above`, `fill.below`): a line fills down to the bottom of the plot and an area down to zero.",
    "A fill colour of an area's own, apart from its line's (`backgroundColor` beside `borderColor`): an area takes one colour per series.",
    "`stepped: 'after'` and `'middle'`, and a `tension` you can set: swiftplot's `'step'` holds each value until the next point, and `'smooth'` is one monotone curve.",
    'A log y axis on bars or areas, which swiftplot refuses as they start at zero: `lineChart`, `scatterChart` and an axis of `comboChart` without bars take `yAxis.scale`. A log x axis in an easy chart: the explicit API, `plot()`, has one.',
    'A flag that turns an axis of numbers or dates over (`reverse`): a fixed `domain` given from high to low turns it, such as `yAxis: { domain: [100, 0] }`, and an automatic one always runs upward.',
    'A curve, line width, points, gap spanning or fill per dataset (`tension`, `stepped`, `borderWidth`, `pointRadius`, `spanGaps`, `fill`) in an easy chart, which sets them for the whole chart, colours and dashes aside: the explicit API, `plot()`, sets them per mark.',
    'Bar widths as a share of their category (`barPercentage`, `categoryPercentage`): `maxBarWidth` caps them in pixels.',
    "A legend beside or below the plot (`plugins.legend.position`): it sits in rows above the plot. On a line or an area chart `text: true` writes the names to its right instead, once `import 'swiftplot/text'` is in the app.",
    'A title and a subtitle drawn on the chart (`plugins.title`, `plugins.subtitle`): a heading in the page names the chart, and `description` is what assistive technology reads.',
    'Easing and per-property animations (`animation.easing`, `animations`): `animate` takes a `duration` and how the marks enter.',
    "Point styles other than a circle, square, triangle, star or four-point star, such as `'rectRot'`, `'cross'` or an image.",
  ],
};
