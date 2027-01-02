# swiftplot

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/GusevP/swiftplot/main/assets/logo-dark.svg" />
    <img src="https://raw.githubusercontent.com/GusevP/swiftplot/main/assets/logo.svg" alt="swiftplot" height="64" />
  </picture>
</p>

Small, fast charts on Canvas 2D and WebGL2. MIT, TypeScript, ESM only, no dependencies.

Examples, guides and the reference for every chart and option are at [swiftplot.dev](https://swiftplot.dev). Where the
project stands, what it lacks and what 1.0 needs: [swiftplot.dev/status](https://swiftplot.dev/status). Questions go to
[Discussions](https://github.com/GusevP/swiftplot/discussions).

**For AI coding assistants:** [`llms-full.txt`](https://swiftplot.dev/llms-full.txt) is a guide to writing code with
swiftplot, and [`llms.txt`](https://swiftplot.dev/llms.txt) its index. The guide for the version installed ships in the
package, at `node_modules/swiftplot/llms-full.txt`. `swiftplot/schema.json` is a JSON Schema of the
easy charts' props, for a model that answers with a chart as JSON; the recipes
[Charts for json-render](https://swiftplot.dev/guides/json-render) and [Vercel AI SDK](https://swiftplot.dev/guides/ai-sdk)
put it to work in those libraries.

<img src="https://raw.githubusercontent.com/GusevP/swiftplot/main/assets/pan.gif" alt="Panning and zooming a line of a million points" width="640" />

```sh
npm install swiftplot                     # plain JavaScript
npm install swiftplot @swiftplot/react    # React 18.3 or 19
npm install swiftplot @swiftplot/vue      # Vue 3.4 or later
```

```ts
// <div id="chart" style="height: 320px"></div>
import { lineChart } from 'swiftplot/charts';

const rows = [
  { date: '2026-11-01', api: 120, web: 80 },
  { date: '2026-11-02', api: 132, web: 95 },
];
lineChart(document.getElementById('chart')!, { data: rows });
```

A loupe beside the tooltip draws the lines again, eight times wider, round the point read: `loupe: true` on most charts with axes ([which ones](https://swiftplot.dev/guides/interaction#a-closer-look-the-loupe)), once `import 'swiftplot/loupe'` is in the app.

```ts
import 'swiftplot/loupe';

lineChart(document.getElementById('chart')!, { data: rows, loupe: true });
```

A navigator, or range slider, draws the whole data small under the chart, with a window to drag and resize: `navigator: true`, once `import 'swiftplot/navigator'` is in the app ([how](https://swiftplot.dev/guides/interaction#navigator)).

Names and last values at the ends of lines, or beside the layers of an area chart, in place of the legend: `text: true`, once `import 'swiftplot/text'` is in the app. Names inside the layers of a stacked area chart, where the legend stays: `text: { show: 'name', at: 'inside' }`, with the same import ([how](https://swiftplot.dev/guides/default-look#names-at-the-ends-of-lines)).

Notes, or annotations, write your own words at a point of the chart, with a ring round it and a line to the text: `notes: [{ x, series, text }]`, or `y` in place of `series`, once `import 'swiftplot/notes'` is in the app ([how](https://swiftplot.dev/guides/marks-and-plot#notes-text-at-a-point)).

```ts
import 'swiftplot/notes';

lineChart(document.getElementById('chart')!, {
  data: rows,
  notes: [{ x: '2026-11-02', series: 'api', text: 'Launch', ring: true, leader: true }],
});
```

Charts given the same `sync` share the pointer and, if asked, the zoom, once `import 'swiftplot/sync'` is in the app ([linked charts](https://swiftplot.dev/guides/interaction#linked-charts)).

To stand a label or a button of your own on a bar, a dot or a cell, `import 'swiftplot/geometry'` and take `onGeometry`: `geometry.box(series, row)` is where the chart drew that row, in CSS pixels ([how](https://swiftplot.dev/guides/interaction#where-a-mark-drew-a-row)).

A prop given without its import throws and names the line to add. `import 'swiftplot/all'` turns on all six: use it while you try things out, and in an app that draws JSON specs from outside.

A page that shows one line can load less: [Small charts](https://swiftplot.dev/guides/small-charts) builds it from `plot()`, with a tooltip and keyboard access.

```tsx
import { LineChart } from '@swiftplot/react';

<LineChart data={rows} />;
```

```vue
<script setup lang="ts">
import { LineChart } from '@swiftplot/vue';
</script>

<template>
  <LineChart :data="rows" />
</template>
```

## Why it is fast

Each point comes from profiling uPlot, the fastest of the other twelve libraries in [chart-bench](https://github.com/gusevp/chart-bench) with the CPU slowed 4×, and timing the alternative.

- **Axis text is DOM, not canvas text.** uPlot's axis drawing cost 17–21 ms at 4× CPU slowdown at every data size.
- **Each mark has its own x column.** No aligned table, so no join step.
- **Lines and areas are reduced to one min/max per pixel column** before the path is built, and only the rows the window shows are read.
- **Typed-array columns in, scale maths inlined** in the draw loops.
- **Scatter switches to WebGL2 at 20,000 points, bars, error bars, box plots and candlesticks at 10,000, and a sankey at 1,000 nodes and links together.** Setting WebGL2 up has a fixed cost, so a scatter on Canvas 2D mounts sooner below roughly 20,000 points. Points are drawn as point sprites from one buffer in one draw call, and rectangles are instanced. When the browser takes a WebGL context away, as it does with many WebGL charts on one page, that chart falls back to Canvas 2D.
- **Paths and GPU buffers are kept,** so a hover repaint never touches the data again.

## Measured

Mount time in chart-bench, median ms, 2026-12-09, swiftplot 0.13.1 and uPlot 1.6.32, Apple M3 Pro that was not idle. Each cell is one run of nine loads, each load a new page. The 3 × 200, 6 × 1,000, 500 and 10,000 rows come from the run of all fourteen arms, whose [full table](https://github.com/gusevp/chart-bench#results) has the other libraries; the 10 × 10,000 and 100,000 rows from a [separate run of the two libraries](https://github.com/gusevp/chart-bench#large-data-swiftplot-and-uplot) straight after it. 4× is Chrome's CPU slowdown.

| case                     | swiftplot | uPlot | swiftplot, 4× | uPlot, 4× |
| ------------------------ | --------: | ----: | ------------: | --------: |
| survival, 3 × 200 points |      28.3 |  21.6 |          46.2 |      55.1 |
| survival, 6 × 1,000      |      28.3 |  27.2 |          59.1 |      73.2 |
| survival, 10 × 10,000    |      31.2 |  52.8 |          98.8 |     205.4 |
| scatter, 500             |      26.7 |  22.2 |          44.7 |      50.2 |
| scatter, 10,000          |      26.8 |  28.4 |          54.9 |      61.4 |
| scatter, 100,000         |      27.1 |  33.6 |          71.9 |     148.5 |

An empty page measured 20.2–29.5 ms at native speed and 13.9–20.8 ms at 4×, and the clock stops two frames after the chart is done, so a gap under one frame (16.7 ms) is a tie, and so, as chart-bench reads it, is a gap under 20% on a heavy chart. At native speed the two tie on every case but the 10 × 10,000 survival chart, where swiftplot is ahead. At 4× swiftplot is ahead on the two largest cases, the 10 × 10,000 survival chart and the 100,000-point scatter, and the other four are ties.

Time until the chart's own code has finished, which leaves out the wait for the next frame:

| case                     | swiftplot | uPlot | swiftplot, 4× | uPlot, 4× |
| ------------------------ | --------: | ----: | ------------: | --------: |
| survival, 3 × 200 points |       6.6 |  12.2 |          26.9 |      43.8 |
| survival, 6 × 1,000      |       9.2 |  14.0 |          37.8 |      61.0 |
| survival, 10 × 10,000    |      19.9 |  48.9 |          77.0 |     191.0 |
| scatter, 500             |       5.6 |   8.7 |          23.8 |      39.1 |
| scatter, 10,000          |       8.5 |  12.3 |          34.7 |      49.5 |
| scatter, 100,000         |      17.2 |  29.1 |          53.1 |     127.0 |

- Every load is the first chart on a new page. The clock starts when the harness asks the loaded page to mount the chart, so loading and evaluating the library's code is not counted: these are first-mount times, not page startup.
- The 100k scatter runs on WebGL, where the draw call returns before the GPU finishes, so its numbers flatter swiftplot.
- uPlot has no built-in scatter, so its scatter numbers include circle-drawing code written for the benchmark.
- Only these two chart types are in the benchmark. Bars, areas, the time axis, the legend and animation are not measured against uPlot.

Gzip size of the minified bundle of each entry in `site/scripts/size/`, built from the packages' `dist` with Vite, and of the files in the package's `dist/cdn/`, measured by `pnpm size` into `site/scripts/size/sizes.json`, in KB. Each entry uses what it imports, so nothing it names is shaken out. CI holds `plot-line`, the three files of `dist/cdn/` and every row of the charts' table below to budgets in bytes, `site/scripts/size/budget.json`. That of `plot-line` a change may raise only as a correctness fix or a measured speed fix the owner approves, named in the changelog ([CONTRIBUTING.md](CONTRIBUTING.md#the-size-of-plot-line)); any other a change may raise by naming it there ([CONTRIBUTING.md](CONTRIBUTING.md#the-size-of-a-chart)).

| entry                          | imports                                                                  |    KB |
| ------------------------------ | ------------------------------------------------------------------------ | ----: |
| plot-line                      | `plot` and `line` from `swiftplot`                                       |  14.4 |
| plot-line-features             | the same with `tooltip`, `legend`, `zoom` and `animate`                  |  26.4 |
| small-line                     | the line chart of the guide Small charts, with `tooltip` and `a11y`      |  23.3 |
| geometry                       | `barChart` with `geometry` and `geometryOf` from `swiftplot/geometry`    |  86.5 |
| line-navigator                 | `lineChart` with `import 'swiftplot/navigator'`                          |  85.4 |
| line-notes                     | `lineChart` with `import 'swiftplot/notes'`                              |  89.8 |
| line-text                      | `lineChart` with `import 'swiftplot/text'`                               |  87.9 |
| line-all                       | `lineChart` with `import 'swiftplot/all'`                                | 119.2 |
| react-line-chart               | `LineChart` from `@swiftplot/react`, React not counted                   |  83.4 |
| react-bare-plot                | `BarePlot` from `@swiftplot/react/bare`, React not counted               |  36.7 |
| react-plot                     | `Plot` from `@swiftplot/react`, React not counted                        |  43.2 |
| vue-line-chart                 | `LineChart` from `@swiftplot/vue`, Vue not counted                       |  84.2 |
| vue-bare-plot                  | `BarePlot` from `@swiftplot/vue/bare`, Vue not counted                   |  37.3 |
| vue-plot                       | `Plot` from `@swiftplot/vue`, Vue not counted                            |  43.9 |
| element-line                   | `define` from `swiftplot/element` with `lineChart`                       |  82.9 |
| element-all                    | `swiftplot/element/all`, every chart as `<swift-plot>`                   | 150.6 |
| cdn/swiftplot.js               | everything in `swiftplot`, as a module; 256.0 before gzip                | 105.5 |
| cdn/swiftplot.charts.js        | that, `swiftplot/charts` and the element, as a module; 386.6 before gzip | 157.2 |
| cdn/swiftplot.charts.global.js | the same as `window.swiftplot`; 386.6 before gzip                        | 157.3 |

The charts of `swiftplot/charts`, each on a page that imports nothing else, measured the same way:

| entry             | imports                    |    KB |
| ----------------- | -------------------------- | ----: |
| line-chart        | `lineChart`                |  81.1 |
| area-chart        | `areaChart`                |  79.9 |
| bar-chart         | `barChart`                 |  82.1 |
| scatter-chart     | `scatterChart`             |  76.6 |
| pie-chart         | `pieChart`                 |  54.0 |
| funnel-chart      | `funnelChart`              |  52.9 |
| radial-bar-chart  | `radialBarChart`           |  52.1 |
| radar-chart       | `radarChart`               |  51.9 |
| heatmap-chart     | `heatmapChart`             |  54.0 |
| histogram-chart   | `histogramChart`           |  62.5 |
| box-plot-chart    | `boxPlotChart`             |  57.7 |
| candlestick-chart | `candlestickChart`         |  58.3 |
| combo-chart       | `comboChart`               |  88.2 |
| sankey-chart      | `sankeyChart`              |  56.6 |
| treemap-chart     | `treemapChart`             |  52.3 |
| sunburst-chart    | `sunburstChart`            |  52.2 |
| line-bar-charts   | `lineChart` and `barChart` |  89.2 |
| all-charts        | every chart                | 117.5 |

On chart-bench's page, which bundles `plot`, `line`, `area`, `ticks`, `dots`, `tooltip` and `animate`, swiftplot 0.13.1 adds 24.0 KB and uPlot 23.9 KB (`results/bundle.json`: the arm's page less the same page with no chart). uPlot ships more in its size: it is one module that comes whole, with its legend, cursor, selection and series types whether a page uses them or not.

Script time of one pan step, `propose()` of a window moved by a hundredth of its width (at the whole domain, one narrowed by a thousandth), median ms of 50, on an 800 × 400 chart, 2026-11-22, Apple M3 Pro, Chrome on Metal. Before → after is the remedy of the same date: a line or an area reads only the rows its window shows, and points on the canvas skip those that cannot reach the plot. The line, whole cell at 1,000,000 points is from 2026-12-09 with 0.13.2; on the same page that day 0.13.1 measured 8.5 ms and 0.9.1 5.6. The other rows, and the table below, were not measured again.

| case               |    100,000 |   1,000,000 |
| ------------------ | ---------: | ----------: |
| line, whole        |        0.9 |         5.5 |
| line, 10×          |        0.2 |         0.8 |
| line, 5000×        |  3.5 → 0.1 |  40.0 → 0.1 |
| area, whole        |        0.8 |         5.0 |
| area, 10×          |        0.2 |         0.8 |
| area, 5000×        |  5.0 → 0.0 |  55.8 → 0.1 |
| filled line, whole |        0.9 |         5.0 |
| filled line, 10×   |        0.2 |         0.9 |
| filled line, 5000× |        0.1 |         0.1 |
| filled area, whole |        0.8 |         4.9 |
| filled area, 10×   |        0.2 |         0.8 |
| filled area, 5000× |        0.0 |         0.1 |
| bars, whole        |        0.1 |         0.0 |
| bars, 10×          |        0.0 |         0.1 |
| bars, 5000×        |        4.9 |        61.0 |
| points, whole      |        0.1 |         0.0 |
| points, 10×        |        0.0 |         0.0 |
| points, 5000×      | 13.3 → 0.2 | 156.9 → 1.9 |

- Bars of 10,000 rows or more and points of 20,000 or more are drawn by WebGL, whose draw call returns before the GPU finishes, so their whole and 10× cells leave the drawing out. Magnified past 4096 times every mark is drawn on the canvas.
- A million bars at 5000× is over the 16 ms budget: the canvas still walks every bar.

The same step at 1,000,000 points with `fit: 'window'` on the y axis, 2026-11-22, beside the step without it in the same run (mean of two runs each). At the whole domain two windows narrowed by a thousandth and by two take turns, since one window repeated would be fitted once and kept.

| case          | without | with fit |
| ------------- | ------: | -------: |
| line, whole   |     4.8 |      7.0 |
| line, 10×     |     0.8 |      1.3 |
| line, 5000×   |     0.1 |      0.1 |
| area, whole   |     4.8 |      7.0 |
| area, 10×     |     0.9 |      1.3 |
| area, 5000×   |     0.1 |      0.1 |
| bars, whole   |     0.0 |      8.4 |
| bars, 10×     |     0.0 |      5.2 |
| bars, 5000×   |    55.4 |     63.8 |
| points, whole |     0.0 |      7.4 |
| points, 10×   |     0.1 |      3.8 |
| points, 5000× |     1.9 |      5.0 |

- A line or an area finds the rows in its window by binary search, so the fit costs the rows the window holds. Bars and points need not be in x order, so the fit reads every row.

## Licence

The code is MIT. The swiftplot name and logo are not covered by that licence.
