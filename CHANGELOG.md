# Changelog

## Unreleased

- Strokes: `arcs({ stroke, strokeWidth })` and `pieChart`'s `stroke` and `strokeWidth` outline each slice; a slice coloured `'none'` is not filled, still answers the pointer, and its legend swatch is an outline in the stroke colour. `area({ stroke, strokeWidth })` draws the top edge and a band's lower edge, never the sides or the baseline; a stacked area its top edge only. `ticks({ width })` draws ticks that wide, and one on the plot's edge whole. `strokeWidth` 1 and `width` 1 by default; below 0 throws `strokeWidth takes 0 or more` (`width takes 0 or more` on `ticks`). A mark, or an item of its `entries`, takes a `swatch` for its legend entry: `{ outline }`.
- `grid` takes `'x'`, `'y'` or `'both'` besides `true` and `false`, on the charts with axes, `plot()`, `mount()`, `<Plot>` and `<swift-plot>`: `'x'` draws the vertical lines at the x ticks, `'y'` the horizontal ones at the y ticks. `true` and leaving it out draw the lines of the value axis as before; another string throws `grid takes true, false, 'x', 'y' or 'both'`. A hidden axis takes its lines with it.
- A zero bar keeps its label where a fractional margin, as `--swiftplot-font-size: 11px` gives, put its rounded end a fraction of a pixel outside the plot.
- A label inside a bar, slice, funnel stage, treemap cell or sunburst ring is written in dark ink, the light theme's text `#444` on either theme, where that has more contrast than white, judged on the colour as painted over the theme's surface (its own alpha, the mark's `alpha`, a sunburst's fade by ring or `shade`, a treemap's `shade`, a donut's `sweep`): inside a light colour such as `#fde68a`, a light solid `fill` or a lone sunburst root's grey. Inside a shape with no fill (`'none'`, transparent) it takes the theme's text colour. The colours of both palettes keep white.
- `Internals.row` answers `null` for a negative, fractional or past-the-end row, for every mark, where `box` read another row's geometry.
- A mode-x `tooltip` reads `snap` on every hover, so removing it after mount no longer throws and adding one takes effect.
- A candlestick's row lookup, used by the keyboard and `a11y`, lands inside its wick at a device pixel ratio of 1 when its body is outside the plot.
- A histogram's cumulative share with a `locale` rounds as it does without one: 23 of 160 reads 14.37% either way.
- An unsized chart in a browser takes its size from the host's inline style only under jsdom and happy-dom, told apart by their user agent: a hidden host in a zero-width iframe, or any host in a document whose root is `display: none`, no longer reports that size to `onLayout`.
- Keyboard stepping in mode `'x'` passes over a mark that reads at an x but gives no `rows` and has more than one x or y column, so a key with nowhere to go scrolls the page; the first key names the series it lands on when that is not the first; and Up and Down name series that share a label with their place among them, "Total, 2 of 3".
- A `table` in mode `'x'` leaves out a labelled mark that reads at an x but gives no `rows` and has more than one x or y column, where it gave it a column of blank cells.
- A `table` in mode `'nearest'` with no `key` gives an unlabelled series and one labelled `''` one blank-headed column, where it gave each its own.
- A React or Vue chart rerendered with only `width` or `height` changed takes the new size in jsdom and happy-dom, where it kept its first; an empty `update({})` on an easy chart or `mount()` measures the host again, as it does on `plot()`.

## 0.8.0 - 2026-12-02

- `scatterChart` zooms and pans x and y together by default, where it zoomed x alone; `zoom: { axes: 'x' }` keeps the old behaviour.
- `text: true` on `barChart` writes each bar's value over it, in its axis's `format`, else in the `locale`: past the value end of an upright bar where it fits, else inside; inside a lying one where it fits, else beside it, and a stack's total beside it, either one inside where beside would leave the plot. Where two labels would overlap, the one of the smaller value is left out. A stack gets one label, the net sum of its shown series. A function `(value, source) => string` makes the text, `source` being the row's index in `data` and `undefined` for a stack or a cumulative bar with no row, and an empty string writes none. `bar()` returns the same labels.
- `xAxis: false` and `yAxis: false` on the charts with axes hide an axis, its ticks, tick text and title, and keep its domain; the plot grows into the room its tick text and title took, short of one line's height at the bottom for x, unless `margin` sets that side, and hiding the axis the grid lines belong to, y or on horizontal bars x, takes them with it. `grid: false` leaves out only the grid lines. On `plot()`, an axis's `hidden: true` draws no ticks, tick text, title or grid lines for it, and `grid: false` leaves out the grid lines.
- `xAxis: { rotate }`, and `rotate` on `plot()`'s `x`, turns the bottom axis's tick text by -90 to 90 degrees on any scale, each label ending at its tick, before the labels are thinned, so long category names can all show where the turned names fit the plot's width, and some are still dropped where they do not; the margins that `margin` does not set grow to fit them, and `toBlob` draws them turned. Another value throws.
- `horizontal: true` on `barChart` lays the bars down, dodged and stacked series too: the categories of `x` down the left, the first at the top, and the values of `y` along the bottom, `xAxis` styling the values and `yAxis` the categories. Rules and zones take a number as `x`, zoom and brush act on y, and up and down arrows step the categories. It does not go with `y2` or `y2Axis`, and `comboChart` rejects it. In `plot()`, `band()` takes `reverse`, `bar()` takes `horizontal: true` to lay dodged and stacked bars along a band y, and `valueAxis: 'x'` puts the grid lines at the x ticks and names the chart's values by its categories in its description.
- A fixed `domain` whose ends are equal, or with an end that is not finite, runs one unit up from its finite end, or from 0 when neither is, on `bare()` and linear axes: `[0, 0]` and `[0, Math.max()]` over no values give `[0, 1]`, where `[0, 0]` was widened to `[-0.5, 0.5]` and a bar of 0 floated in the middle, and `[5, 5]` gives `[5, 6]`. An end that adding one does not change, such as `1e300`, is widened by half its size instead. A descending domain is still a reversed axis.
- The hit an easy chart gives `onClick`, `onHover` and the overlay's children has `source`, the index in `data` (for columns, into the columns) of the one row that was hit, `undefined` where it stands for no single row, such as a histogram bin or a stack's total. `row` keeps its meaning, the row's place in its mark.
- A donut centre's caption is drawn in the theme's `muted` colour. `center` takes `{ value, caption, color, font }`: `color` colours the value, the theme's `text` when left out, and `font` is a CSS font family for the value, which it is measured in too. The centre is fitted against the whole chart rather than the plot, and a scaled label's box is as tall as its text, so a share under the value is dropped.
- A chart's text is in the font family of its element, inherited from the page as any text is, on every chart, `plot()` included, where it was `system-ui`: a page that sets no font now gives its charts the browser's default, as it gives its own text. `--swiftplot-font-size`, a length in `px`, sets the size, 12px when unset; another value is 12px with one warning, and the page's `font-size` does not change it. The size scales the measured widths and the gaps and boxes around labels too. A chart measures its text in its own document, and again once a web font it uses has loaded.
- The easy charts, their React and Vue components and `<swift-plot>` take their defaults from CSS variables on their element or any element around it: `--swiftplot-text`, `-muted`, `-grid`, `-surface` and `-border` replace those colours of the theme unless `theme` is a `Theme` object, and `--swiftplot-color-1` to `-8` replace those slots of `palette` or `paletteDark` unless `colors` is given. `<Plot>` and `mount()` read the theme variables; `plot()` reads none. A chart that passes `theme` and `colors` draws as before.
- `refresh()` on the easy charts, `mount()` and `<swift-plot>`, and on the React and Vue refs (`ChartRef`), reads the element's styles again after a change the chart cannot see, such as a class toggled on an element around it: `'auto'`, the font and the `--swiftplot-` variables. It repaints only if something changed, and does nothing after `destroy()` or before a mount. On `plot()`, `update({ theme: { ...theme } })` reads the font again.

## 0.7.0 - 2026-12-01

- Keyboard and screen-reader access, on by default in the easy charts (`a11y: false` turns it off) and `use: [a11y(tip)]` on `plot()`, `mount()` and `<Plot>`: Tab focuses the plot, a group labelled by the chart's description; the arrow keys step along x or through the shapes, Shift one row at a time, Page Up and Page Down jump, Home and End go to the ends and up and down change series; a polite live region reads what the tooltip shows there, and the tooltip, the crosshair, the dimming and `onHover` follow the point until the pointer moves.
- `table: true` on the easy charts, and `table(tip, { label?, x? })` in `use`, add a View data button, hidden until it has focus, that shows the chart's values as a table over the plot, 100 rows a page of the window shown.
- `toBlob(target, { scale?, background? })` from `swiftplot` resolves a PNG of a chart: its marks on the canvas and on WebGL, its axis text, labels, rules and legend, without the tooltip, the table or the overlay's nodes. It takes the chart `plot()` or an easy chart returned, a `<swift-plot>` element, or the ref of a React or Vue component, typed `ChartRef`, which is the same object across rebuilds; it rejects by name with no chart mounted or one made by another copy of swiftplot.
- `<swift-plot>`, a custom element from `swiftplot/element`: `define({ line: lineChart })` registers the charts a `{ chart, props }` spec may name, given as the `spec` property or a JSON `spec` attribute, each spec replacing the last whole. `swiftplot/element/all` registers all sixteen. A bad spec fires `swift-plot-error` and keeps the last chart; the element's children are drawn in the overlay; with no height it fills a sized parent, else is 300 px tall, as the wrappers are.
- A series takes a label apart from its field: `y: [{ field: 'dau', label: 'Daily users' }]`, and the same in `y2`, combo's `lines`, `bars`, `y2Lines` and `y2Bars` and radar's `y`. The legend, the tooltip and the axis title show the label; `hidden` still goes by the field, and `colors` by position.
- `center` on `pieChart` and `arcs()` takes `{ value, caption }`, or a function of the total that returns it: the value larger, over the caption.
- `locale` on the easy charts and on `plot()` writes ticks, tooltip values, bin edges, shares and the ends of a colour strip in that locale's numbers, each to the precision it has without one. Left out, every text is as before.
- Charts mount in jsdom and happy-dom without a canvas backend, given `width` and `height`: they write their axes, legend, labels, live region and table, call `onLayout` and draw nothing, where they threw. So do the React and Vue components given numeric `width` and `height`.
- A React or Vue chart mounted under a hidden parent that has a height fills that parent once it is shown, where it stayed 300 px tall.
- An MCP Apps example in `examples/mcp-app`: a server whose `show_chart` tool checks a `{ chart, props }` spec against `swiftplot/schema.json`, and a one-file view on `<swift-plot>` that draws it in the host. Recipes for json-render and the Vercel AI SDK are guides on the site.

## 0.6.1 - 2026-11-30

- `XAxisProps`, `YAxisProps` and `Y2AxisProps`, the types of the easy charts' `xAxis`, `yAxis` and `y2Axis`, and `ScaledYAxisProps` and `ScaledY2AxisProps`, which add `scale: 'log'` for the line, scatter and combo charts, are exported from `swiftplot/charts`, `@swiftplot/react` and `@swiftplot/vue`, so an axis shared between charts can be typed, as `const y: YAxisProps = { domain: [0, 'nice'] }`, without a cast.
- `<Plot>` in `@swiftplot/react` and `@swiftplot/vue`, and `mount()`, follow the page's light or dark switch as the easy charts do: their `theme` takes `'auto'`, `'light'`, `'dark'` or a theme object, and defaults to `'auto'`, where it was light unless given. A theme object is passed through as before and its CSS variables are read again on a switch. `plot()` is unchanged.

## 0.6.0 - 2026-11-30

- A linear axis's `domain` takes one end fixed and the other automatic, `[0, 'nice']` or `['data', 100]`, on `plot()` and in the easy charts' `xAxis` and `yAxis`; the open end follows the data and never crosses the fixed one. A log, time or band axis throws on it.
- `y2: { align: 'zero' }` on `plot()`, and `y2Axis: { align: 'zero' }` on the easy charts, put zero at the same height on both y axes, widening y2, and y where y2 cannot reach; a number given in `domain` is never moved, and a log, time or band axis throws.
- `zoom({ min, max })`, and `zoom: { min, max }` on the easy charts, limit the x span the wheel and a pinch reach, in axis units (milliseconds on a time axis); `min` also widens a narrower `brush({ zoom })` about its centre. A view already past a limit, such as the whole domain, stays until a gesture moves back inside it, and `min` above `max` throws.
- A mouse click on the plot pins the tooltip, as a tap does: it stays while the pointer moves on, over the legend or off the chart, until a click elsewhere, a press off the chart, `Escape`, or the chart's next resize or update of anything but `pointer` and the callbacks. A click that ends a pan or a brush pins nothing, and `onClick` still gets the click.
- `pieChart` `center`, and `center` on `arcs()`, put text in the middle of a donut: a string, or a function given the total of the positive values. A share it would cover is dropped, and with `inner: 0` it is drawn over the slices.
- An easy chart follows a theme switch on the page's root with no `update`: `'auto'` also reads the class `dark` or `light`, or `data-theme`, `data-mantine-color-scheme`, `data-bs-theme` or `data-color-scheme`, on `<body>` or `<html>`, after a one-word `color-scheme` and before the system setting; and on any change to those elements' attributes every easy chart works its theme out again and reads its CSS variables again, at most once a frame, repainting only when a colour changed.
- A bare `light-dark()` colour draws the side of the `color-scheme` at the chart's element, on the canvas, on WebGL and in gradients, as one in a variable did; the canvas took it for no colour and drew the one before it, and a sankey `blend` threw. `oklch()` and bare channels in `rgb(var(--x))` or `hsl(var(--x))` already drew as written.
- `@swiftplot/react` and `@swiftplot/vue` work under a strict Content-Security-Policy: their height fallback `<style>` takes the nonce of the page's first nonced `<style>` or stylesheet `<link>`, and with no style nonce an app links `@swiftplot/react/styles.css` or `@swiftplot/vue/styles.css`, after which a component adds no `<style>` to that document or shadow root. Before, the policy blocked the `<style>` and a chart with no height of its own was 0 px tall. The core already needed no `'unsafe-inline'` and no `'unsafe-eval'`.
- `swiftplot/schema.json`, a JSON Schema (draft 2020-12) of the easy charts' props: `{ chart: 'line', props }` at the root and one kind's props at `#/$defs/line`. It holds data as rows, columns, numbers, pairs or a tree, fields by name and every setting JSON can hold, and leaves out accessors, callbacks, `format`, `Date`s and typed arrays.
- `cumulative: true` on `lineChart`, `areaChart`, `barChart` and `comboChart` draws each series as its running total in the order drawn, a missing value adding zero, stacked after with `stack`; the tooltip snaps to the nearest row and gives the total, then the row's own value, as `1,240 (+35)`. The total is added up once per data change, not again for a zoom, a pan or a resize. `histogramChart` takes `cumulative: true` for running counts or `'share'` for their share from 0 to 1, and titles its y axis to match. `cumulate(values, out?)` is the running sum on its own, and a mode `'x'` `tooltip()`'s `value` is given the mark's label as a third argument.
- `empty` on every easy chart writes its text in the middle of the frame while there is no data to draw, and goes once data arrives; it takes no legend entry, tooltip or click.

## 0.5.2 - 2026-11-28

- `@swiftplot/react` and `@swiftplot/vue` bundle only the charts an app imports: `LineChart` alone takes 39.3 KB gzipped from React's package where it took 56.2, and 39.8 from Vue's where it took 57.2.
- A chart whose element is in another window, such as a popup, Document Picture-in-Picture or an iframe, works in that window: a drag ends on its release there, resizes and density changes are seen, frames come from it and do not stop when the opener's tab is hidden, and `'auto'` themes read its colour scheme. So does a component of `@swiftplot/react` or `@swiftplot/vue` rendered there through a portal or a teleport. `Internals` has `doc` and `win`.

## 0.5.1 - 2026-11-26

- The packages name https://swiftplot.dev as their homepage and carry keywords for the npm search.

## 0.5.0 - 2026-11-25

- `onLayout(layout)` reports a chart's geometry, with conversions between values and pixels, and `onHover(hover)` the pointer in CSS pixels and what is under it, on `plot()` and every easy chart; `@layout` and `@hover` in Vue.
- `chart.overlay`, an element over the chart for the app's own DOM. The React components render a function given as children into it and the Vue components their default slot, with the layout and the hover. `@swiftplot/react` has `react-dom` as a peer dependency.
- A colour may be a CSS variable, `var(--name)`, in marks, gradients, themes and `colors`. One with no value draws in the theme's `muted` and warns; replacing `theme`, also by an equal object on the easy charts, reads changed variables again.

## 0.4.0 - 2026-11-25

- Hovering a dot of a scatter with one series fades its other dots, as a bar does, on the canvas and on WebGL; and with an x tooltip a bar under the pointer is focused, so hovering the bars of a combo chart fades its other series.

- Pointing inside several overlapping areas focuses the lowest one there, where it always took the one drawn last: each of unstacked areas can now be picked out.

- The easy charts animate by default and take `dim`: marks are revealed on the first paint and move or cross-fade on new data, and everything else fades to 0.3 while one series or part is pointed at. `animate: false` and `dim: false` turn them off.
- Bars, error bars, box plots and candlesticks drawn by WebGL fill their buffer several times faster: 100,000 stacked bars mount in about 10 ms where they took 17.

## 0.3.0 - 2026-11-25

- Label widths are measured where they were taken as 7 px a character: category ticks, the margins beside a text axis, legend entries and the labels on slices, stages, nodes, spokes and rules, so long, capital or CJK names no longer overlap or clip. Plain numbers and the time axis's own labels keep the estimate, as the first measurement on a page costs about 3 ms.
- `scatterChart` draws error bars lying down: `errorBars: { low, high, axis: 'x' }` reads `low` and `high` as values on a number x, and a text `y` implies it.

## 0.2.0 - 2026-11-25

- A second y axis: `y2` in the options draws an axis on the right, and a mark with `yAxis: 'y2'` is drawn against it, so bars and a line in two units share a chart. Each axis fits its own marks; a zoom or a pan on y moves both; `view`, `onViewChange`, `onClick`, `pointer`, `onPointerChange` and the brush's range carry `y2`; a tooltip's `value` is told the axis.
- `swiftplot/charts` draws every chart type from data: `comboChart` (bars and lines together, on one or two y axes), `pieChart`, `funnelChart`, `radialBarChart`, `radarChart`, `heatmapChart`, `histogramChart`, `boxPlotChart`, `candlestickChart`, `sankeyChart`, `treemapChart` and `sunburstChart`, each with `.spec()`, and a component of the same name in `@swiftplot/react` and `@swiftplot/vue`.
- `lineChart`, `areaChart`, `barChart` and `scatterChart` take `y2` with `y2Axis`, `rules`, `zones`, and `brush` with `onBrush`; line and scatter take `scale: 'log'` on a y axis; line, bar and scatter take `errorBars`; line takes `fill`; scatter takes `alpha`, `ring`, `shape: 'tick'` and a text `y`.
- `bar({ x, y, width })` with `stack` or `dodge` sets how much of x the bars of one place take; `tooltip({ mode: 'x', snap })` reads the title and the marks at another x, such as the nearest row's.
- An error bar with a missing end or place no longer stretches an automatic axis, a radar's hit carries the value of its spoke, and a treemap or a sunburst of a single node takes the first colour.
- `candlestick({ x, open, high, low, close })`: a wick and a body per x in a rising and a falling colour (`up`, `down`), answering a pointer anywhere on the candle; drawn by WebGL from 10,000 candles.
- With `zoom({ axes: 'xy' })` a mouse drag pans x alone until it has moved 8 px up or down, and a side a gesture proposes just as it is shown is not held, so a level mouse pan leaves a `fit: 'window'` axis fitting; panning up or down, or zooming y, gives both y axes a window of their own.
- Scatter switches to WebGL at 20,000 points instead of 10,000: below that the canvas mounts sooner.

## 0.1.1 - 2026-11-23

- First version on npm: `swiftplot`, `@swiftplot/react` and `@swiftplot/vue`.

## 0.1.0 - 2026-11-23

- Charts on Canvas 2D and WebGL2, in TypeScript, ESM only, with no dependencies: lines and areas (straight, smooth or stepped), bars, box plots, error bars, heatmaps, tick marks and scatter dots on linear, log, time and category axes.
- Pies, donuts, radars, radial bars, funnels, sankey diagrams, treemaps and sunbursts.
- A hover and touch tooltip, dim-the-others on hover, optional animation, a legend that hides and shows series, zoom and pan, a brush, a click event, and the pointer from code for linked charts.
- Light and dark themes, a palette, reference lines and zones, and tick steps and formats.
- Charts follow their container when no size is given, draw large data with WebGL and fall back to canvas when a WebGL context is lost.
- `swiftplot/charts`: `lineChart`, `areaChart`, `barChart` and `scatterChart` draw a chart from the data alone, guessing the fields and letting every default be overridden; `.spec()` returns the explicit options, and `mount()` runs the explicit API behind the same update controller.
- `@swiftplot/react` and `@swiftplot/vue`: `LineChart`, `AreaChart`, `BarChart`, `ScatterChart` and `Plot` components, with typed props, controlled state, error handling and server rendering.
