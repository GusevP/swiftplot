<script setup lang="ts">
import { arcs, legend, toBlob, type ChartRef, type LoupeAt } from 'swiftplot';
import { ref } from 'vue';

import { BarePlot, type BarePlotProps } from '../../src/bare.js';
import {
  AreaChart,
  BarChart,
  CandlestickChart,
  ComboChart,
  HeatmapChart,
  LineChart,
  PieChart,
  Plot,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  TreemapChart,
  above,
  beside,
  type AreaChartProps,
  type BarChartProps,
  type LineChartProps,
  type PieChartProps,
  type PlotProps,
  type Rule,
  type ScatterChartProps,
  type ScaledYAxisProps,
  type TreemapChartProps,
  type Y2AxisProps,
  type YAxisProps,
  type Zone,
} from '../../src/index.js';

type Row = { date: string; api: number; note: string };
const rows: Row[] = [];
const columns = { t: new Float64Array(), v: [] as number[] };
const pairs: [number, number][] = [];
const countAxis: YAxisProps = { domain: [0, 'nice'] };
const rightAxis: Y2AxisProps = { domain: ['data', 100], align: 'zero' };
const logAxis: ScaledYAxisProps = { domain: [1, 1000], scale: 'log' };
const limits: Rule[] = [{ y: 1, dash: true }, { x: 'a' }];
const bands: Zone[] = [{ x: [1, 2] }, { y: [0, 1], hatch: true }];
const view = ref<{ x?: [number, number]; y?: [number, number] }>();
const hidden = ref<string[]>([]);
const tree = { name: 'all', children: [{ name: 'a', value: 1 }] };
const pie = [arcs({ values: [1], colors: ['red'] })];
const tip = { mode: 'nearest', text: (label: string) => label } as const;
const chart = ref<ChartRef | null>(null);
const save = () => (chart.value?.refresh(), toBlob(chart.value));
// @ts-expect-error a plain object is not a ChartRef
const plain = () => toBlob({});
const props: [
  LineChartProps<Row[]>,
  AreaChartProps<Row[]>,
  BarChartProps<Row[]>,
  ScatterChartProps<Row[]>,
  PlotProps,
  PieChartProps<Row[]>,
  TreemapChartProps,
] = [
  { x: 'date' },
  { stack: true },
  { stack: true },
  { r: 'api' },
  {
    marks: pie,
    'onUpdate:view': v => v.x,
    onLayout: l => l.xPx?.(1),
    onHover: h => h?.hit?.px ?? h?.rows?.[0]?.y,
    onClick: (hit, at) => hit?.row ?? at.y2 ?? at.rows?.find(r => r.visible)?.label,
    'onUpdate:pointer': p => p?.x,
  },
  { label: 'note', value: 'api' },
  { data: tree, shade: 0.5 },
];
const hosts = [
  { marks: pie, id: 'detail' } satisfies Parameters<typeof Plot>[0],
  { marks: pie, id: 'detail', tooltip: tip, onLayout: l => l.xPx?.(1) } satisfies Parameters<
    typeof BarePlot
  >[0],
  // @ts-expect-error it has no defaults to turn off
  { marks: pie, defaults: false } satisfies Parameters<typeof BarePlot>[0],
  // @ts-expect-error it has no defaults to turn off
  { marks: pie, defaults: false } satisfies BarePlotProps,
  { data: rows, id: 'detail' } satisfies Parameters<typeof LineChart<Row[]>>[0],
];
</script>

<template>
  <LineChart :data="rows" x="date" y="api" v-model:view="view" v-model:hidden="hidden" class="c" />
  <LineChart ref="chart" :data="rows" x="date" y="api" @click="save" />
  <Plot ref="chart" :marks="pie" @click="plain" />
  <AreaChart :data="rows" x="date" y="api" v-model:view="view" stack />
  <AreaChart :data="rows" x="date" y="api" :hit="false" />
  <BarChart :data="rows" x="date" :y="[{ field: 'api', label: 'API', hit: false }]" hit />
  <ScatterChart :data="rows" :y="{ field: 'api', label: 'API', hit: false }" :hit="true" />
  <ComboChart :data="rows" x="date" :bars="{ field: 'api', label: 'API', hit: false }" />
  <!-- @vue-expect-error hit takes true or false -->
  <LineChart :data="rows" x="date" :y="{ field: 'api', label: 'API', hit: 'no' }" />
  <BarChart :data="rows" x="date" y="api" v-model:view="view" stack />
  <BarChart :data="rows" x="date" y="api" series="note" stack group="note" />
  <BarChart :data="rows" x="date" y="api" series="note" color="note" />
  <BarChart :data="rows" x="date" y="api" series="note" color="note" stack group="note" />
  <BarChart :data="rows" x="date" :y="['api', (d: Row) => d.api * 2]" color="note" />
  <BarChart
    :data="rows"
    x="date"
    y="api"
    :error-bars="{ low: 'api', high: 'api', cap: '50%', color: 'red' }"
  />
  <!-- @vue-expect-error a percent cap is a share of a bar -->
  <LineChart :data="rows" x="date" y="api" :errorBars="{ low: 'api', high: 'api', cap: '50%' }" />
  <ComboChart :data="rows" x="date" bars="api" stack :group="{ api: 'plan' }" />
  <LineChart :data="rows" x="date" y="api" :points="{ r: 4, shape: 'square' }" />
  <AreaChart :data="rows" x="date" y="api" stack points />
  <ComboChart :data="rows" x="date" lines="api" :points="{ shape: 'star' }" />
  <ScatterChart :data="rows" x="date" y="api" shape="star4" :shapes="{ api: 'star4' }" />
  <LineChart :data="rows" x="date" y="api" :crosshair="false" />
  <AreaChart :data="rows" x="date" y="api" crosshair />
  <ComboChart :data="rows" x="date" lines="api" :crosshair="false" />
  <!-- @vue-expect-error bars take no crosshair -->
  <BarChart :data="rows" x="date" y="api" :crosshair="false" />
  <LineChart :data="rows" x="date" y="api" loupe />
  <BarChart
    :data="rows"
    x="date"
    y="api"
    :loupe="{ zoom: 4, size: [240, 200], place: 'top-left', parts: ['line'] }"
  />
  <LineChart :data="rows" x="date" y="api" :loupe="{ caption: (x: number) => String(x) }" />
  <LineChart
    :data="rows"
    x="date"
    y="api"
    :loupe="{ place: at => (at.hit ? { left: at.width - at.w, top: at.margin.top } : null) }"
  />
  <Plot :marks="[]" :loupe="{ place: (at: LoupeAt) => ({ left: at.x, top: at.y }) }" />
  <!-- @vue-expect-error a function gives both edges -->
  <Plot :marks="[]" :loupe="{ place: () => ({ left: 0 }) }" />
  <!-- @vue-expect-error the tooltip's text gives the mode -->
  <LineChart :data="rows" x="date" y="api" :loupe="{ mode: 'nearest' }" />
  <PieChart :data="rows" label="date" value="api" />
  <!-- @vue-expect-error a pie has no axes -->
  <PieChart :data="rows" label="date" value="api" loupe />
  <LineChart :data="rows" x="date" y="api" text />
  <AreaChart :data="rows" x="date" y="api" text="name" />
  <LineChart :data="rows" x="date" y="api" :text="{ show: ['value'], format: { style: 'percent' } }" />
  <!-- @vue-expect-error words of one's own go in rules and zones -->
  <LineChart :data="rows" x="date" y="api" text="Germany" />
  <!-- @vue-expect-error a combo takes no text -->
  <ComboChart :data="rows" x="date" lines="api" text />
  <LineChart :data="rows" x="date" y="api" navigator />
  <Plot :marks="[]" :navigator="{ height: 24 }" />
  <Plot :marks="[]" :notes="[{ x: 1, y: 1, text: 'a', ring: true }]" />
  <!-- @vue-expect-error a category has no place in the marks' space -->
  <Plot :marks="[]" :notes="[{ x: 'a', y: 1, text: 'a' }]" />
  <!-- @vue-expect-error a height is a number -->
  <LineChart :data="rows" x="date" y="api" :navigator="{ height: '24px' }" />
  <!-- @vue-expect-error a pie has no axes -->
  <PieChart :data="rows" label="date" value="api" navigator />
  <LineChart :data="rows" x="date" y="api" :line-width="2" />
  <ComboChart :data="rows" x="date" lines="api" :lineWidth="0" />
  <ComboChart :data="rows" x="date" lines="api" curve="smooth" join />
  <!-- @vue-expect-error not a curve -->
  <ComboChart :data="rows" x="date" lines="api" curve="x" />
  <!-- @vue-expect-error an area draws no outline -->
  <AreaChart :data="rows" x="date" y="api" :line-width="2" />
  <BarChart :data="rows" x="date" y="api" :max-bar-width="40" />
  <ComboChart :data="rows" x="date" bars="api" :maxBarWidth="0" />
  <BarChart :data="rows" x="date" y="api" :radius="0" />
  <ComboChart :data="rows" x="date" bars="api" :radius="6" />
  <!-- @vue-expect-error a line chart has no bars -->
  <LineChart :data="rows" x="date" y="api" :radius="4" />
  <!-- @vue-expect-error a line chart has no bars -->
  <LineChart :data="rows" x="date" y="api" :max-bar-width="40" />
  <BarChart :data="rows" x="date" y="api" hover-color="red" />
  <ComboChart :data="rows" x="date" bars="api" hoverColor="red" />
  <!-- @vue-expect-error a line chart has no bars -->
  <LineChart :data="rows" x="date" y="api" hover-color="red" />
  <!-- @vue-expect-error candles take no cap -->
  <CandlestickChart :data="[]" :max-bar-width="40" />
  <!-- @vue-expect-error bars take no points -->
  <BarChart :data="rows" x="date" y="api" points />
  <SankeyChart :data="[]" text="share" />
  <SankeyChart :data="[]" :order="['Paid', 'Failed']" />
  <!-- @vue-expect-error order is a list of node names -->
  <SankeyChart :data="[]" order="Paid" />
  <SankeyChart :data="[]" :labels="{ other_pay: 'Other' }" />
  <!-- @vue-expect-error labels is an object of names by node id -->
  <SankeyChart :data="[]" :labels="['Other']" />
  <!-- @vue-expect-error a node writes its name, value or share -->
  <SankeyChart :data="[]" text="percent" />
  <ScatterChart :data="rows" x="date" y="api" v-model:view="view" r="api" />
  <LineChart
    :data="rows"
    :x="d => d.date"
    :series="d => d.note"
    zoom
    @click="(hit, at) => at.x"
    @error="e => e"
  />
  <!-- @vue-expect-error not a field of the rows -->
  <LineChart :data="rows" x="nope" />
  <!-- @vue-expect-error a text field is not a y -->
  <LineChart :data="rows" y="note" />
  <!-- @vue-expect-error not a field of the rows -->
  <AreaChart :data="rows" x="nope" />
  <!-- @vue-expect-error a text field is not a y -->
  <BarChart :data="rows" y="note" />
  <!-- @vue-expect-error a text field is not an r -->
  <ScatterChart :data="rows" r="note" />
  <!-- @vue-expect-error one y per scatter chart -->
  <ScatterChart :data="rows" :y="['api']" />
  <LineChart :data="columns" x="t" y="v" />
  <LineChart :data="rows" y="api" :y-axis="countAxis" :y2-axis="rightAxis" />
  <LineChart :data="rows" y="api" y2="api" :rules="[{ y2: 1 }]" :zones="[{ y2: [1, 2] }]" />
  <!-- @vue-expect-error a rule is on one axis -->
  <LineChart :data="rows" y="api" y2="api" :rules="[{ y: 1, y2: 1 }]" />
  <!-- @vue-expect-error a zone is on one axis -->
  <ComboChart :data="rows" x="date" lines="api" y2-lines="api" :zones="[{ x: [1, 2], y2: [1, 2] }]" />
  <BarChart :data="rows" y="api" :y-axis="countAxis" />
  <LineChart :data="rows" y="api" :y-axis="logAxis" />
  <LineChart :data="rows" y="api" :rules="limits" :zones="bands" />
  <LineChart
    :data="rows"
    x="date"
    y="api"
    :x-axis="{ ticks: ['2026-11-01', 0] }"
    :y-axis="{ ticks: [1, 2] }"
  />
  <ComboChart :data="rows" x="date" lines="api" y2-lines="api" :y2-axis="{ scale: 'log', ticks: [1, 10] }" />
  <!-- @vue-expect-error y ticks are numbers -->
  <LineChart :data="rows" y="api" :y-axis="{ ticks: ['1'] }" />
  <!-- @vue-expect-error a heatmap's axes are categories -->
  <HeatmapChart :data="rows" x="date" y="note" value="api" :x-axis="{ ticks: [1] }" />
  <!-- @vue-expect-error not a column -->
  <LineChart :data="columns" x="w" />
  <LineChart :data="[1, null, 3]" tooltip />
  <LineChart
    :data="rows"
    x="date"
    y="api"
    :tooltip="{ mode: 'x', title: { prefix: 'N: ' }, missing: null, reach: 10 }"
  />
  <!-- @vue-expect-error a line chart's tooltip reads by x -->
  <LineChart :data="rows" x="date" y="api" :tooltip="{ mode: 'nearest' }" />
  <PieChart :data="rows" label="note" value="api" :tooltip="{ mode: 'nearest', missing: '' }" />
  <BarChart :data="rows" x="date" y="api" :tooltip="{ mode: 'x', title: { prefix: 'N: ' } }" />
  <BarChart :data="rows" x="date" y="api" :tooltip="{ mode: 'nearest', reach: 5 }" />
  <!-- @vue-expect-error a bar chart's nearest tooltip has no title -->
  <BarChart :data="rows" x="date" y="api" :tooltip="{ mode: 'nearest', title: { prefix: 'N: ' } }" />
  <BarChart :data="rows" x="date" y="api" :tooltip="{ text: (l: string) => l }" />
  <!-- @vue-expect-error a text and a title make no mode of the tooltip -->
  <BarChart :data="rows" x="date" y="api" :tooltip="{ text: (l: string) => l, title: { prefix: 'N: ' } }" />
  <!-- @vue-expect-error a pie's tooltip shows what is nearest -->
  <PieChart :data="rows" label="note" value="api" :tooltip="{ title: { prefix: 'N: ' } }" />
  <!-- @vue-expect-error a number array has no fields to name -->
  <LineChart :data="[1, 2]" y="value" />
  <LineChart :data="pairs" zoom />
  <!-- @vue-expect-error pairs have no fields to name -->
  <LineChart :data="pairs" x="x" />
  <LineChart x="date" y="api" />
  <!-- @vue-expect-error the core's callback is a listener here -->
  <LineChart :data="rows" :on-view-change="() => {}" />
  <PieChart :data="rows" label="note" value="api" :inner="0.6" v-model:hidden="hidden" class="c" text />
  <PieChart :data="rows" :label="d => d.note" :value="d => d.api" @click="(hit, at) => at.x" />
  <PieChart :data="[1, 2]" />
  <PieChart :data="rows" value="api" text="outside" />
  <!-- @vue-expect-error a pie writes its names outside or nothing new -->
  <PieChart :data="rows" value="api" text="inside" />
  <!-- @vue-expect-error not a field of the rows -->
  <PieChart :data="rows" label="nope" value="api" />
  <!-- @vue-expect-error a text field is not a value -->
  <PieChart :data="rows" label="note" value="date" />
  <!-- @vue-expect-error a pie has no x -->
  <PieChart :data="rows" x="note" />
  <!-- @vue-expect-error a pie has no view -->
  <PieChart :data="rows" v-model:view="view" />
  <CandlestickChart :data="rows" open="api" v-model:view="view" zoom />
  <TreemapChart :data="tree" :shade="0.5" class="c" />
  <SunburstChart :data="[{ name: 'a', value: 1 }]" text @error="e => e" />
  <!-- @vue-expect-error rows are not a tree -->
  <TreemapChart :data="rows" />
  <Plot frame="polar" :marks="pie" :use="[legend()]" v-model:view="view" />
  <Plot :marks="pie" @layout="l => l.xPx?.(1)" @hover="v => v?.hit?.row">
    <template #default="{ layout, hover }">
      <b :style="{ left: `${layout.xPx?.(1)}px` }">{{ hover?.hit?.row }}</b>
      <!-- @vue-expect-error xPx is there only with axes -->
      {{ layout.xPx(1) }}
      <!-- @vue-expect-error hover is null off the plot -->
      {{ hover.px }}
    </template>
  </Plot>
  <ScatterChart :data="rows" x="date" y="api" :tooltip="false" v-slot="{ layout, hover }">
    <b v-if="hover?.hit" :style="{ transform: beside(hover.hit.px, hover.hit.py, layout) }" />
    <b v-if="hover" :style="{ transform: above(hover.px, hover.py, layout) }" />
    <!-- @vue-expect-error the chart's size is needed -->
    <b v-if="hover" :style="{ transform: beside(hover.px, hover.py) }" />
  </ScatterChart>
  <BarChart :data="rows" x="date" y="api" @geometry="g => g?.box('api', 0)?.x1.toFixed()" />
  <LineChart :data="rows" x="date" y="api" v-slot="{ layout, hover, geometry }">
    {{ layout.width.toFixed() }} {{ hover?.px }} {{ geometry?.box('api', 0)?.x1.toFixed() }}
    <!-- @vue-expect-error undefined without axes or without the import -->
    {{ geometry.plot }}
    <!-- @vue-expect-error not in the layout -->
    {{ layout.nope }}
  </LineChart>
  <LineChart :data="rows" x="date" y="api">
    <!-- @vue-expect-error not a slot -->
    <template #other />
  </LineChart>
  <!-- @vue-expect-error marks is required -->
  <Plot frame="polar" />
  <!-- @vue-expect-error not an option -->
  <Plot :marks="pie" :dim="'high'" />
  <Plot :marks="pie" :a11y="tip" :table="{ tip, label: 'Rows', x: 'day' }" />
  <Plot :marks="pie" :defaults="false" :animate="{ enter: 'fade' }" :dim="0.5" crosshair />
  <Plot :marks="pie" :animate="false" :dim="false" :tooltip="false" :crosshair="false" :a11y="false" />
  <!-- @vue-expect-error a11y takes a tooltip's text or false -->
  <Plot :marks="pie" :a11y="true" />
  <Plot :marks="pie" :tooltip="tip" />
  <!-- @vue-expect-error tooltip takes a tooltip's text or false -->
  <Plot :marks="pie" :tooltip="true" />
  <BarePlot ref="chart" :marks="pie" :tooltip="tip" v-model:view="view" @hover="v => v?.hit?.row">
    <template #default="{ layout }">{{ layout.width }}</template>
  </BarePlot>
  <!-- @vue-expect-error it has no defaults to turn off -->
  <BarePlot :marks="pie" :defaults="false" />
  <!-- @vue-expect-error it has no tooltip to turn off -->
  <BarePlot :marks="pie" :tooltip="false" />
  <!-- @vue-expect-error marks is required -->
  <BarePlot frame="polar" />
</template>
