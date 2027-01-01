import {
  arcs,
  legend,
  toBlob,
  type ChartRef,
  type Hit,
  type Hover,
  type Layout,
  type LoupeAt,
  type Mark,
  type Options,
  type TooltipOptions,
  type TooltipSeries,
} from 'swiftplot';
import type {
  BarePlotOptions,
  LineChartProps as CoreLineChartProps,
  PieChartProps as CorePieChartProps,
  PlotOptions,
  TreemapChartProps as CoreTreemapChartProps,
} from 'swiftplot/charts';
import { useRef, type ReactNode } from 'react';
import { expectTypeOf, test } from 'vitest';

import { BarePlot, type BarePlotProps } from '../src/bare.js';
import type { Box, Geometry } from '../src/index.js';
import type { HostProps } from '../src/bind.js';
import {
  AreaChart,
  BarChart,
  BoxPlotChart,
  CandlestickChart,
  ComboChart,
  FunnelChart,
  HeatmapChart,
  HistogramChart,
  LineChart,
  PieChart,
  Plot,
  RadarChart,
  RadialBarChart,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  TreemapChart,
  above,
  beside,
  sync,
  type AreaChartProps,
  type BarChartProps,
  type LineChartProps,
  type PieChartProps,
  type PlotProps,
  type Rule,
  type ScaledY2AxisProps,
  type ScaledYAxisProps,
  type ScatterChartProps,
  type TreemapChartProps,
  type XAxisProps,
  type Y2AxisProps,
  type YAxisProps,
  type Zone,
} from '../src/index.js';

type Row = { date: string; api: number; note: string };

test('types: JSX checks field names against the data as the stage 1 functions do', () => {
  const rows: Row[] = [];
  const columns = { t: new Float64Array(), v: [] as number[] };
  const declared: number[][] = [];
  const elements = [
    <LineChart data={rows} x="date" y="api" />,
    <LineChart data={rows} empty="No data" />,
    // @ts-expect-error empty is text
    <LineChart data={rows} empty={1} />,
    <LineChart data={rows} y={['api']} className="c" style={{ height: 200 }} id="i" onError={() => {}} />,
    <LineChart
      data={rows}
      x={d => {
        expectTypeOf(d).toEqualTypeOf<Row>();
        return d.date;
      }}
      series={d => d.note}
    />,
    // @ts-expect-error not a field of the rows
    <LineChart data={rows} x="nope" y="api" />,
    // @ts-expect-error a text field is not a y
    <LineChart data={rows} x="date" y="note" />,
    <LineChart data={null as Row[] | null} x="date" />,
    <LineChart x="date" y="api" />,
    <LineChart data={columns} x="t" y="v" />,
    // @ts-expect-error not a column
    <LineChart data={columns} x="w" y="v" />,
    // @ts-expect-error an accessor works on rows only
    <LineChart data={columns} x={() => 1} y="v" />,
    <LineChart data={[1, null, 3]} tooltip />,
    <LineChart
      data={rows}
      x="date"
      y="api"
      tooltip={{ title: { prefix: 'N: ' }, value: y => `${y} u`, after: () => [], missing: null, reach: 10 }}
    />,
    // @ts-expect-error a line chart's tooltip reads by x
    <LineChart data={rows} x="date" y="api" tooltip={{ text: () => '' }} />,
    <BarChart
      data={rows}
      x="date"
      y="api"
      tooltip={{ mode: 'nearest', text: label => ({ rows: [{ label, value: '1' }] }) }}
    />,
    <BarChart data={rows} x="date" y="api" tooltip={{ title: { prefix: 'N: ' }, after: () => [] }} />,
    // @ts-expect-error a bar chart's nearest tooltip has no title
    <BarChart data={rows} x="date" y="api" tooltip={{ mode: 'nearest', title: { prefix: 'N: ' } }} />,
    <BarChart data={rows} x="date" y="api" tooltip={{ text: label => label }} />,
    // @ts-expect-error a text and a title make no mode of the tooltip
    <BarChart data={rows} x="date" y="api" tooltip={{ text: label => label, title: { prefix: 'N: ' } }} />,
    <BarChart
      data={rows}
      x="date"
      y="api"
      errorBars={{ low: 'api', high: 'api', cap: '50%', width: 2, color: 'rgba(0,0,0,0.6)' }}
    />,
    <BarChart data={rows} x="date" y="api" errorBars={{ low: 'api', high: 'api', cap: 4 }} />,
    <LineChart data={rows} x="date" y="api" errorBars={{ low: 'api', high: 'api', cap: 0, color: 'red' }} />,
    // @ts-expect-error a cap is a number of pixels or a percent
    <BarChart data={rows} x="date" y="api" errorBars={{ low: 'api', high: 'api', cap: '50' }} />,
    // @ts-expect-error a percent cap is a share of a bar
    <LineChart data={rows} x="date" y="api" errorBars={{ low: 'api', high: 'api', cap: '50%' }} />,
    // @ts-expect-error a percent cap is a share of a bar
    <ScatterChart data={rows} x="api" y="api" errorBars={{ low: 'api', high: 'api', cap: '50%' }} />,
    // @ts-expect-error a number array has no fields to name
    <LineChart data={new Float32Array()} y="value" />,
    <LineChart data={[] as [number, number][]} zoom />,
    // @ts-expect-error pairs have no fields to name
    <LineChart data={[] as [number, number][]} x="x" y="y" />,
    // @ts-expect-error pairs have no fields to name, even when not inferred as tuples
    <LineChart data={declared} y="length" />,
    // @ts-expect-error a line chart does not stack
    <LineChart data={rows} stack />,
    <LineChart data={rows} x="date" y="api" cumulative />,
    // @ts-expect-error a share is for the histogram only
    <LineChart data={rows} cumulative="share" />,
    <BarChart data={rows} x="date" y="api" stack cumulative />,
    // @ts-expect-error a scatter chart has no running total
    <ScatterChart data={rows} cumulative />,
    <HistogramChart data={[1, 2]} cumulative="share" />,
    <ComboChart data={rows} x="date" lines="api" cumulative />,
    <AreaChart data={rows} x="date" y={['api']} stack />,
    // @ts-expect-error not a field of the rows
    <AreaChart data={rows} x="nope" />,
    <BarChart data={rows} x="date" y="api" stack />,
    // @ts-expect-error a text field is not a y
    <BarChart data={rows} y="note" />,
    <ScatterChart data={rows} x="date" y="api" r="api" />,
    <ScatterChart data={[] as number[]} r={3} />,
    // @ts-expect-error one y per scatter chart
    <ScatterChart data={rows} y={['api', 'api']} />,
    // @ts-expect-error a text field is not an r
    <ScatterChart data={rows} r="note" />,
    // @ts-expect-error a number array has no field for r
    <ScatterChart data={[] as number[]} r="value" />,
    <LineChart data={rows} y={[{ field: 'api', label: 'API' }, 'api']} />,
    <LineChart data={columns} y={{ field: 'v', label: 'Visits' }} />,
    // @ts-expect-error a text field is not a y, labelled or not
    <LineChart data={rows} y={{ field: 'note', label: 'Note' }} />,
    <ComboChart data={rows} x="date" lines={{ field: 'api', label: 'API' }} />,
    <ScatterChart data={rows} y={{ field: 'note', label: 'Note' }} />,
    // @ts-expect-error r takes a field, not a labelled one
    <ScatterChart data={rows} r={{ field: 'api', label: 'API' }} />,
    <LineChart
      data={rows}
      dash={[4, 2]}
      dashes={{ api: [0, 6] }}
      dashFrom="2026-01-01"
      colors={{ api: '#f00' }}
    />,
    <ComboChart data={rows} x="date" lines="api" dashes={[[4, 2]]} dashFrom={3} colors={{ api: '#f00' }} />,
    // @ts-expect-error an area draws no line to dash
    <AreaChart data={rows} dash={[4, 2]} />,
    // @ts-expect-error an area draws no line to dash
    <AreaChart data={rows} dashes={[[4, 2]]} />,
    <LineChart data={rows} hit />,
    <ComboChart data={rows} x="date" lines="api" hit={false} />,
    <AreaChart data={rows} hit={false} />,
    <BarChart data={rows} x="date" y={[{ field: 'api', label: 'API', hit: false }]} hit />,
    <ScatterChart data={rows} y={{ field: 'api', label: 'API', hit: false }} />,
    <ComboChart data={rows} x="date" bars={{ field: 'api', label: 'API', hit: false }} />,
    // @ts-expect-error hit takes true or false
    <BarChart data={rows} x="date" y={{ field: 'api', label: 'API', hit: 'no' }} />,
    // @ts-expect-error a radar's shapes answer by their own rule
    <RadarChart data={rows} y={{ field: 'api', label: 'API', hit: false }} />,
    <LineChart data={rows} points={{ r: 4, shape: 'square' }} />,
    <AreaChart data={rows} stack points />,
    <ComboChart data={rows} x="date" lines="api" points={{ shape: 'star' }} />,
    // @ts-expect-error bars take no points
    <BarChart data={rows} x="date" y="api" points />,
    // @ts-expect-error a scatter is its dots
    <ScatterChart data={rows} points />,
    // @ts-expect-error points take a glyph of a dot
    <LineChart data={rows} points={{ shape: 'tick' }} />,
    <LineChart data={rows} crosshair={false} />,
    <AreaChart data={rows} crosshair />,
    <ComboChart data={rows} x="date" lines="api" crosshair={false} />,
    // @ts-expect-error bars take no crosshair
    <BarChart data={rows} x="date" y="api" crosshair={false} />,
    <LineChart data={rows} lineWidth={2} />,
    <ComboChart data={rows} x="date" lines="api" lineWidth={0} />,
    <ComboChart data={rows} x="date" lines="api" curve="smooth" join />,
    // @ts-expect-error not a curve
    <ComboChart data={rows} x="date" lines="api" curve="x" />,
    // @ts-expect-error an area draws no outline
    <AreaChart data={rows} lineWidth={2} />,
    // @ts-expect-error bars have no line
    <BarChart data={rows} x="date" y="api" lineWidth={2} />,
    // @ts-expect-error a scatter has no line
    <ScatterChart data={rows} lineWidth={2} />,
    <BarChart data={rows} x="date" y="api" maxBarWidth={40} />,
    <ComboChart data={rows} x="date" bars="api" maxBarWidth={0} />,
    <BarChart data={rows} x="date" y="api" radius={0} />,
    <ComboChart data={rows} x="date" bars="api" radius={6} />,
    // @ts-expect-error a line chart has no bars
    <LineChart data={rows} radius={4} />,
    // @ts-expect-error a bin stays square
    <HistogramChart data={[1, 2]} radius={4} />,
    <BarChart data={rows} x="date" y="api" hoverColor="red" />,
    <ComboChart data={rows} x="date" bars="api" hoverColor="red" />,
    // @ts-expect-error a line chart has no bars
    <LineChart data={rows} hoverColor="red" />,
    // @ts-expect-error a bin is an interval, not a bar to cap
    <HistogramChart data={[1, 2]} maxBarWidth={40} />,
    // @ts-expect-error candles take no cap
    <CandlestickChart data={[]} maxBarWidth={40} />,
    // @ts-expect-error boxes take no cap
    <BoxPlotChart data={[1, 2]} maxBarWidth={40} />,
    // @ts-expect-error a line chart has no bars
    <LineChart data={rows} maxBarWidth={40} />,
    <LineChart data={rows} xAxis={{ ticks: ['2026-11-01', new Date(), 0] }} yAxis={{ ticks: [1, 2] }} />,
    <ComboChart data={rows} x="date" lines="api" y2Lines="api" y2Axis={{ scale: 'log', ticks: [1, 10] }} />,
    <HistogramChart data={[1, 2]} xAxis={{ ticks: [1, 2] }} yAxis={{ ticks: [1] }} />,
    <BoxPlotChart data={[1, 2]} yAxis={{ ticks: [1] }} />,
    // @ts-expect-error y ticks are numbers
    <LineChart data={rows} yAxis={{ ticks: ['1'] }} />,
    // @ts-expect-error a heatmap's axes are categories
    <HeatmapChart data={rows} x="date" y="note" value="api" xAxis={{ ticks: [1] }} />,
    // @ts-expect-error a box plot's x is categories
    <BoxPlotChart data={[1, 2]} xAxis={{ ticks: [1] }} />,
    <LineChart data={rows} sparkline={{ last: true }} />,
    <AreaChart data={rows} sparkline />,
    // @ts-expect-error bars take no sparkline
    <BarChart data={rows} x="date" y="api" sparkline />,
    <LineChart data={rows} x="date" y="api" compare={{ days: 30, label: 'Last month' }} />,
    // @ts-expect-error areas take no compare
    <AreaChart data={rows} x="date" y="api" compare={{ days: 30 }} />,
    <BarChart data={rows} x="date" y="api" stack group={{ api: 'plan' }} />,
    <BarChart data={rows} x="date" y="api" series="note" stack group="note" />,
    // @ts-expect-error group names a field of the rows
    <BarChart data={rows} x="date" y="api" series="note" stack group="nope" />,
    <ComboChart data={rows} x="date" bars="api" stack group={{ api: 'plan' }} />,
    // @ts-expect-error a combo groups by series id only
    <ComboChart data={rows} x="date" bars="api" stack group="note" />,
    // @ts-expect-error an area has no groups
    <AreaChart data={rows} stack group={{ api: 'plan' }} />,
    <ScatterChart data={rows} shape="star" shapes={{ api: 'square' }} />,
    <ScatterChart data={rows} shape="star4" shapes={{ api: 'star4' }} />,
    <LineChart data={rows} points={{ shape: 'star4' }} />,
    // @ts-expect-error a star is named by star or star4
    <ScatterChart data={rows} shape="star5" />,
    <ScatterChart data={rows} shapes={['triangle', 'circle']} />,
    // @ts-expect-error a tick is chart-wide, not a glyph of one series
    <ScatterChart data={rows} shapes={['tick']} />,
    <ScatterChart data={rows} shape="tick" tickWidth={3} />,
    // @ts-expect-error only a scatter draws ticks
    <LineChart data={rows} tickWidth={3} />,
    // @ts-expect-error only a scatter draws ticks
    <BarChart data={rows} tickWidth={3} />,
    <ScatterChart data={rows} y="note" yAxis={{ label: 'Note', reverse: true }} />,
    <BarChart data={rows} x="note" y="api" horizontal yAxis={{ reverse: true }} />,
    <HeatmapChart data={rows} x="date" y="note" value="api" yAxis={{ label: 'Note', reverse: false }} />,
    // @ts-expect-error a line's y is numbers, which run up
    <LineChart data={rows} yAxis={{ reverse: true }} />,
    // @ts-expect-error an area's y is numbers, which run up
    <AreaChart data={rows} yAxis={{ reverse: true }} />,
    // @ts-expect-error a histogram's y is counts
    <HistogramChart data={[1, 2]} yAxis={{ reverse: true }} />,
    // @ts-expect-error a box plot's y is numbers
    <BoxPlotChart data={[1, 2]} yAxis={{ reverse: true }} />,
    // @ts-expect-error a candle's y is prices
    <CandlestickChart data={[]} yAxis={{ reverse: true }} />,
    // @ts-expect-error a combo's y is numbers
    <ComboChart data={rows} x="date" lines="api" yAxis={{ reverse: true }} />,
    // @ts-expect-error y2 is numbers
    <ScatterChart data={rows} y2="api" y2Axis={{ reverse: true }} />,
    // @ts-expect-error y2 is numbers
    <BarChart data={rows} y2="api" y2Axis={{ reverse: true }} />,
    // @ts-expect-error y2 is numbers
    <LineChart data={rows} y2="api" y2Axis={{ reverse: true }} />,
    // @ts-expect-error y2 is numbers
    <ComboChart data={rows} x="date" lines="api" y2Lines="api" y2Axis={{ reverse: true }} />,
    <LineChart data={rows} y2="api" rules={[{ y2: 1 }]} zones={[{ y2: [1, 2] }]} />,
    // @ts-expect-error a rule is on one axis
    <LineChart data={rows} y2="api" rules={[{ y: 1, y2: 1 }]} />,
    // @ts-expect-error a zone is on one axis
    <ComboChart data={rows} x="date" lines="api" y2Lines="api" zones={[{ x: [1, 2], y2: [1, 2] }]} />,
    <SankeyChart data={[]} colors={{ Paid: '#f00' }} />,
    <SankeyChart data={[]} text="share" />,
    <SankeyChart data={[]} order={['Paid', 'Failed']} />,
    // @ts-expect-error order is a list of node names
    <SankeyChart data={[]} order="Paid" />,
    <SankeyChart data={[]} labels={{ other_pay: 'Other' }} />,
    // @ts-expect-error labels is an object of names by node id
    <SankeyChart data={[]} labels={{ other_pay: 1 }} />,
    <SankeyChart data={[]} text={node => `${node.value} · ${node.share ?? 0}`} />,
    // @ts-expect-error a node writes its name, value or share
    <SankeyChart data={[]} text="percent" />,
    // @ts-expect-error a histogram has one colour
    <HistogramChart data={[1, 2]} colors={{ a: '#f00' }} />,
    // @ts-expect-error a chart of a single mark takes no focused
    <HeatmapChart data={rows} x="date" y="note" value="api" focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <HistogramChart data={[1, 2]} focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <BoxPlotChart data={[1, 2]} focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <CandlestickChart data={rows} x="date" open="api" high="api" low="api" close="api" focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <PieChart data={rows} value="api" focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <FunnelChart data={rows} value="api" focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <RadialBarChart data={rows} value="api" focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <SankeyChart data={[]} focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <TreemapChart data={[{ name: 'a', value: 1 }]} focused="a" />,
    // @ts-expect-error a chart of a single mark takes no focused
    <SunburstChart data={[{ name: 'a', value: 1 }]} focused="a" />,
    // @ts-expect-error a chart with no x axis takes no sync
    <PieChart data={rows} value="api" sync="a" />,
    // @ts-expect-error a chart with no x axis takes no sync
    <SankeyChart data={[]} sync="a" />,
    // @ts-expect-error a chart with no x axis takes no sync
    <RadarChart data={rows} x="note" y="api" sync="a" />,
    // @ts-expect-error a chart with no x axis takes no sync
    <TreemapChart data={[{ name: 'a', value: 1 }]} sync="a" />,
    <HeatmapChart data={rows} x="date" y="note" value="api" sync={{ key: sync(), view: true }} />,
    <BarChart data={rows} x="date" y="api" color="note" />,
    <BarChart
      data={rows}
      x="date"
      y="api"
      color={(d, i) => {
        expectTypeOf(d).toEqualTypeOf<Row>();
        return i ? d.note : undefined;
      }}
    />,
    <BarChart data={{ c: ['a'], v: [1], ink: ['#f00'] }} x="c" y="v" color="ink" />,
    <BarChart data={rows} x="date" y="api" series="note" color="note" />,
    <BarChart data={rows} x="date" y="api" series="note" color="note" stack group="note" />,
    <BarChart data={rows} x="date" y={['api', d => d.api * 2]} color="note" />,
    // @ts-expect-error a colour is text, not numbers
    <BarChart data={rows} x="date" y="api" color="api" />,
    // @ts-expect-error a number array has no field of colours
    <BarChart data={[1, 2]} color="value" />,
    // @ts-expect-error a colour per bar is the bar chart's
    <LineChart data={rows} color="note" />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: PieChart checks its field names against the data; TreemapChart takes a nested tree', () => {
  const rows: Row[] = [];
  const elements = [
    <PieChart data={rows} label="note" value="api" inner={0.6} className="c" />,
    <PieChart data={rows} label={d => d.note} value={d => d.api} />,
    <PieChart data={[1, 2]} />,
    <PieChart data={rows} value="api" inner={0.6} center="All" />,
    <PieChart data={rows} value="api" text="outside" />,
    // @ts-expect-error a pie writes its names outside or nothing new
    <PieChart data={rows} value="api" text="inside" />,
    <PieChart data={rows} value="api" inner={0.6} center={total => `${total} in all`} />,
    <PieChart
      data={rows}
      value="api"
      inner={0.6}
      center={{ value: '7', caption: 'in all', color: '#f00', font: 'serif' }}
    />,
    <PieChart data={rows} value="api" inner={0.6} center={{ caption: 'in all' }} color="note" />,
    <PieChart data={rows} value="api" center={total => ({ caption: `of ${total}` })} />,
    // @ts-expect-error a centre has a value or a caption
    <PieChart data={rows} value="api" center={{}} />,
    // @ts-expect-error a centre has a value or a caption
    <PieChart data={rows} value="api" center={{ color: '#f00' }} />,
    // @ts-expect-error a centre has a value or a caption, from a function too
    <PieChart data={rows} value="api" center={() => ({ color: '#f00' })} />,
    <PieChart data={rows} value="api" color={(d, i) => (i ? d.note : null)} />,
    // @ts-expect-error a field of numbers holds no colours
    <PieChart data={rows} value="api" color="api" />,
    // @ts-expect-error numbers have no field to name
    <PieChart data={[1, 2]} color="value" />,
    <PieChart data={rows} value="api" colors={['none', '#f00']} stroke="#333" strokeWidth={2} />,
    // @ts-expect-error the outline is a CSS colour
    <PieChart data={rows} value="api" stroke={1} />,
    // @ts-expect-error the centre is text
    <PieChart data={rows} value="api" center={1} />,
    // @ts-expect-error not a field of the rows
    <PieChart data={rows} label="nope" value="api" />,
    // @ts-expect-error a text field is not a value
    <PieChart data={rows} label="note" value="date" />,
    // @ts-expect-error a pie has no x
    <PieChart data={rows} x="note" />,
    <TreemapChart data={{ name: 'all', children: [{ name: 'a', value: 1 }] }} shade={0.5} className="c" />,
    <TreemapChart data={[{ name: 'a', value: 1 }]} />,
    // @ts-expect-error rows are not a tree
    <TreemapChart data={rows} />,
    // @ts-expect-error a child needs a name
    <TreemapChart data={{ name: 'all', children: [{ value: 1 }] }} />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<PieChartProps<Row[]>>().toEqualTypeOf<CorePieChartProps<Row[]> & HostProps>();
  expectTypeOf<TreemapChartProps>().toEqualTypeOf<CoreTreemapChartProps & HostProps>();
});

test('types: Plot takes the core options, tooltip, a11y and table plus the host props and needs marks; the props types are exported', () => {
  const elements = [
    <Plot
      frame="polar"
      marks={[arcs({ values: [1], colors: ['red'] })]}
      use={[legend()]}
      className="c"
      onError={() => {}}
    />,
    <Plot marks={[]} theme="auto" />,
    <Plot marks={[]} font={{ weight: 'bold', tick: { size: 10 } }} />,
    <Plot
      marks={[]}
      notes={[
        { x: 1, y: 1, text: 'a', ring: true },
        { x: 1, y2: 1, text: 'b' },
      ]}
    />,
    // @ts-expect-error a category has no place in the marks' space
    <Plot marks={[]} notes={[{ x: 'a', y: 1, text: 'a' }]} />,
    // @ts-expect-error not a role
    <Plot marks={[]} font={{ title: { size: 10 } }} />,
    // @ts-expect-error not a theme
    <Plot marks={[]} theme="dim" />,
    // @ts-expect-error marks is required
    <Plot frame="polar" />,
    // @ts-expect-error not an option
    <Plot marks={[]} nope />,
    <Plot
      marks={[]}
      a11y={{ mode: 'x', title: String, value: String }}
      table={{ tip: { mode: 'nearest', text: label => label }, label: 'Rows', x: 'day' }}
    />,
    <Plot marks={[]} table={{ mode: 'nearest', text: label => label }} />,
    <Plot marks={[]} tooltip={{ mode: 'x', title: String, value: String, snap: x => x }} />,
    <Plot marks={[]} defaults={false} animate={{ enter: 'fade' }} dim={0.5} crosshair />,
    <Plot marks={[]} animate={false} dim={false} tooltip={false} crosshair={false} a11y={false} />,
    // @ts-expect-error tooltip takes a tooltip's text or false
    <Plot marks={[]} tooltip />,
    // @ts-expect-error a11y takes a tooltip's text or false
    <Plot marks={[]} a11y />,
    // @ts-expect-error table takes a tooltip's text, not a boolean
    <Plot marks={[]} table />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<PlotProps>().toEqualTypeOf<PlotOptions & HostProps>();
  expectTypeOf<
    Omit<
      PlotOptions,
      | 'defaults'
      | 'animate'
      | 'crosshair'
      | 'loupe'
      | 'navigator'
      | 'dim'
      | 'theme'
      | 'tooltip'
      | 'a11y'
      | 'table'
      | 'onLayout'
      | 'onGeometry'
      | 'onClick'
      | 'onHover'
      | 'onPointerChange'
      | 'reach'
      | 'focused'
      | 'sync'
      | 'font'
      | 'notes'
    >
  >().toEqualTypeOf<Omit<Options, 'theme' | 'dim' | 'focused'>>();
  expectTypeOf<PlotProps['focused']>().toEqualTypeOf<
    string | readonly string[] | { ids: readonly string[]; pin?: boolean } | null | undefined
  >();
  expectTypeOf<PlotProps['onLayout']>().toEqualTypeOf<((layout: Layout) => void) | undefined>();
  expectTypeOf<PlotProps['onGeometry']>().toEqualTypeOf<
    ((geometry: Geometry | undefined) => void) | undefined
  >();
  expectTypeOf<PlotProps['onHover']>().toEqualTypeOf<((hover: Hover | null) => void) | undefined>();
  expectTypeOf<PlotProps['onPointerChange']>().toEqualTypeOf<
    ((pointer: { x: number; y: number; y2?: number } | null) => void) | undefined
  >();
  expectTypeOf<Parameters<NonNullable<PlotProps['onClick']>>>().toEqualTypeOf<
    [
      hit: (Hit & { mark: Mark }) | null,
      at: { x: number; y: number; y2?: number; rows?: TooltipSeries[] | null },
    ]
  >();
  expectTypeOf<NonNullable<Parameters<NonNullable<PlotProps['onHover']>>[0]>['rows']>().toEqualTypeOf<
    TooltipSeries[] | null | undefined
  >();
  expectTypeOf<PlotOptions['a11y']>().toEqualTypeOf<TooltipOptions | false | undefined>();
  expectTypeOf<PlotProps['tooltip']>().toEqualTypeOf<TooltipOptions | false | undefined>();
  expectTypeOf<LineChartProps<Row[]>>().toEqualTypeOf<CoreLineChartProps<Row[]> & HostProps>();
  expectTypeOf<AreaChartProps<Row[]>['stack']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<BarChartProps<Row[]>['stack']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<AreaChartProps<Row[]>['cumulative']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<NonNullable<ScatterChartProps<Row[]>['y']>>().not.toBeArray();
});

test('types: BarePlot takes the core options, tooltip, a11y and table plus the host props, and no defaults', () => {
  const tip = { mode: 'nearest', text: (label: string) => label } as const;
  const ref = { current: null as ChartRef | null };
  const elements = [
    <BarePlot
      frame="polar"
      marks={[arcs({ values: [1], colors: ['red'] })]}
      use={[legend()]}
      theme="auto"
      tooltip={tip}
      a11y={tip}
      table={{ tip, label: 'Rows' }}
      className="c"
      onError={() => {}}
      ref={ref}
    >
      {(layout, hover) => (hover ? layout.width : null)}
    </BarePlot>,
    // @ts-expect-error it has none to turn off
    <BarePlot marks={[]} defaults={false} />,
    // @ts-expect-error it has no tooltip to turn off
    <BarePlot marks={[]} tooltip={false} />,
    // @ts-expect-error marks is required
    <BarePlot frame="polar" />,
    // @ts-expect-error it takes fonts() in use
    <BarePlot marks={[]} font={{ weight: 700 }} />,
    // @ts-expect-error it takes notes() in use
    <BarePlot marks={[]} notes={[]} />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<BarePlotProps>().toEqualTypeOf<BarePlotOptions & HostProps>();
});

test('types: children is a function of the layout, the hover and the geometry on Plot and on an easy chart', () => {
  const elements = [
    <Plot marks={[]}>
      {(layout, hover, geometry) => {
        expectTypeOf(geometry).toEqualTypeOf<Geometry | undefined>();
        expectTypeOf(geometry?.box('a', 0)).toEqualTypeOf<Box | undefined>();
        expectTypeOf(layout).toEqualTypeOf<Layout>();
        expectTypeOf(hover).toEqualTypeOf<Hover | null>();
        expectTypeOf(hover?.hit?.source).toEqualTypeOf<number | undefined>();
        expectTypeOf(layout.xPx).toEqualTypeOf<((x: number) => number) | undefined>();
        expectTypeOf(layout.cx).toEqualTypeOf<number | undefined>();
        return <b style={{ left: layout.xPx?.(1) }}>{hover?.hit?.row}</b>;
      }}
    </Plot>,
    <LineChart data={[1, 2]}>{layout => layout.width}</LineChart>,
    <ScatterChart data={[1, 2]} tooltip={false}>
      {(layout, hover) =>
        hover?.hit && <b style={{ transform: beside(hover.hit.px, hover.hit.py, layout) }}>{hover.hit.row}</b>
      }
    </ScatterChart>,
    <Plot marks={[]}>
      {(layout, hover) => hover && <b style={{ transform: above(hover.px, hover.py, layout) }} />}
    </Plot>,
    // @ts-expect-error the chart's size is needed
    <Plot marks={[]}>{(_, hover) => hover && <b style={{ transform: beside(hover.px, hover.py) }} />}</Plot>,
    <BarChart data={[1, 2]} onGeometry={g => g?.items().map(item => item.box.x1)} />,
    // @ts-expect-error the wrapper's own is in no public type
    <BarChart data={[1, 2]} onOverlayGeometry={() => {}} />,
    // @ts-expect-error xPx is there only with axes
    <Plot marks={[]}>{layout => layout.xPx(1)}</Plot>,
    <LineChart data={[1, 2]}>
      {/* @ts-expect-error not an element */}
      <b />
    </LineChart>,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<HostProps['children']>().toEqualTypeOf<
    ((layout: Layout, hover: Hover | null, geometry: Geometry | undefined) => ReactNode) | undefined
  >();
});

test('types: an axis constant typed with the exported axis types keeps its open domain end', () => {
  const y: YAxisProps = { domain: [0, 'nice'] };
  const y2: Y2AxisProps = { domain: ['data', 100], align: 'zero' };
  const x: XAxisProps = { domain: [0, 'nice'] };
  const logY: ScaledYAxisProps = { domain: [1, 1000], scale: 'log' };
  const logY2: ScaledY2AxisProps = { scale: 'log' };
  const elements = [
    <LineChart data={[] as Row[]} y="api" xAxis={x} yAxis={y} y2Axis={y2} />,
    <BarChart data={[] as Row[]} y="api" yAxis={y} y2Axis={y2} />,
    <LineChart data={[] as Row[]} y="api" yAxis={logY} y2Axis={logY2} />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: rules and zones typed with the exported Rule and Zone reach a chart', () => {
  const rules: Rule[] = [{ y: 1, dash: true }, { x: 'a' }];
  const zones: Zone[] = [{ x: [1, 2] }, { y: [0, 1], hatch: true }];
  // @ts-expect-error a rule stands on one axis
  const both: Rule = { x: 1, y: 1 };
  // @ts-expect-error a zone's x is a pair
  const lone: Zone = { x: 1 };
  const elements = [
    <LineChart data={[] as Row[]} y="api" rules={rules} zones={zones} />,
    <BarChart data={[] as Row[]} y="api" rules={rules} zones={zones} />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf([both, lone]).toBeArray();
});

test('types: an axis label is a string or false', () => {
  const elements = [
    <LineChart
      data={[] as Row[]}
      y="api"
      xAxis={{ label: false }}
      yAxis={{ label: 'up' }}
      y2Axis={{ label: false }}
    />,
    <Plot marks={[]} x={{ domain: 'nice', label: 'across', title: false }} />,
    // @ts-expect-error -- true is no label
    <LineChart data={[] as Row[]} y="api" yAxis={{ label: true }} />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: the charts with axes take false for xAxis and yAxis and a grid; the others and y2Axis take neither', () => {
  const off = { xAxis: false, yAxis: false, grid: false } as const;
  const elements = [
    <LineChart data={[] as Row[]} y="api" {...off} />,
    <AreaChart data={[] as Row[]} y="api" {...off} />,
    <BarChart data={[] as Row[]} y="api" {...off} />,
    <ScatterChart data={[] as Row[]} y="api" {...off} />,
    <ComboChart data={[] as Row[]} lines="api" {...off} />,
    <HistogramChart data={[1, 2]} {...off} />,
    <BoxPlotChart data={[1, 2]} {...off} />,
    <CandlestickChart data={[] as Row[]} {...off} />,
    <HeatmapChart data={[] as Row[]} {...off} />,
    <Plot marks={[]} grid={false} y={{ domain: 'nice', label: '', hidden: true }} />,
    // @ts-expect-error -- a pie has no axes
    <PieChart data={[] as Row[]} grid={false} />,
    <LineChart data={[] as Row[]} y="api" grid="x" />,
    <HeatmapChart data={[] as Row[]} grid="both" />,
    <BoxPlotChart data={[1, 2]} grid="y" />,
    <Plot marks={[]} grid="x" />,
    // @ts-expect-error -- grid takes 'x', 'y' or 'both' as a string
    <LineChart data={[] as Row[]} y="api" grid="z" />,
    // @ts-expect-error -- grid takes 'x', 'y' or 'both' as a string
    <Plot marks={[]} grid="xy" />,
    // @ts-expect-error -- the second axis is not hidden this way
    <LineChart data={[] as Row[]} y="api" y2Axis={false} />,
    // @ts-expect-error -- true is not an axis
    <LineChart data={[] as Row[]} y="api" yAxis={true} />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: every chart component takes a useRef<ChartRef>, whose current toBlob takes; a plain object is no ChartRef', () => {
  // Never called: a hook runs only in a render, and toBlob would reject.
  const App = () => {
    const ref = useRef<ChartRef>(null);
    expectTypeOf(ref.current).toEqualTypeOf<ChartRef | null>();
    expectTypeOf<ChartRef['refresh']>().toEqualTypeOf<() => void>();
    ref.current?.refresh();
    void toBlob(ref.current);
    // @ts-expect-error a plain object is not a ChartRef
    void toBlob({});
    return [
      <LineChart data={[1]} ref={ref} />,
      <AreaChart data={[1]} ref={ref} />,
      <BarChart data={[1]} ref={ref} />,
      <ScatterChart data={[1]} ref={ref} />,
      <PieChart data={[1]} ref={ref} />,
      <FunnelChart data={[1]} ref={ref} />,
      <RadialBarChart data={[1]} ref={ref} />,
      <RadarChart data={[]} ref={ref} />,
      <HeatmapChart data={[]} ref={ref} />,
      <HistogramChart data={[1]} ref={ref} />,
      <BoxPlotChart data={[]} ref={ref} />,
      <CandlestickChart data={[]} ref={ref} />,
      <ComboChart data={[]} ref={ref} />,
      <SankeyChart data={[]} ref={ref} />,
      <TreemapChart data={[]} ref={ref} />,
      <SunburstChart data={[]} ref={ref} />,
      <Plot marks={[]} ref={ref} />,
    ];
  };
  expectTypeOf(App).returns.toBeArray();
});

test('types: BarChart takes horizontal; a combo and a line take none', () => {
  const elements = [
    <BarChart data={[] as Row[]} y="api" horizontal />,
    // @ts-expect-error -- a combo's bars stand upright
    <ComboChart data={[] as Row[]} bars="api" horizontal />,
    // @ts-expect-error -- a line has no bars
    <LineChart data={[] as Row[]} y="api" horizontal />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<BarChartProps<Row[]>['horizontal']>().toEqualTypeOf<boolean | undefined>();
});

test('types: the charts with axes take loupe, true or its options without mode or with functions; the others take none', () => {
  const elements = [
    <LineChart data={[] as Row[]} y="api" loupe />,
    <BarChart
      data={[] as Row[]}
      y="api"
      loupe={{ zoom: 4, size: [240, 200], place: 'top-left', parts: ['line'] }}
    />,
    <HeatmapChart data={[]} loupe={false} />,
    <LineChart data={[] as Row[]} y="api" loupe={{ caption: x => String(x), badge: p => p.label ?? null }} />,
    <Plot marks={[]} loupe={{ place: 'bottom-right' }} />,
    <LineChart
      data={[] as Row[]}
      y="api"
      loupe={{ place: ({ hit, w, width, margin }) => (hit ? { left: width - w, top: margin.top } : null) }}
    />,
    <Plot marks={[]} loupe={{ place: (at: LoupeAt) => ({ left: at.x, top: at.y }) }} />,
    // @ts-expect-error -- a function gives both edges
    <Plot marks={[]} loupe={{ place: () => ({ left: 0 }) }} />,
    // @ts-expect-error -- the tooltip's text gives the mode
    <LineChart data={[] as Row[]} y="api" loupe={{ mode: 'nearest' }} />,
    <PieChart data={[] as Row[]} label="date" value="api" />,
    // @ts-expect-error -- a pie has no axes
    <PieChart data={[] as Row[]} label="date" value="api" loupe />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: the charts that zoom along x take navigator, true or its height; the others take none', () => {
  const elements = [
    <LineChart data={[] as Row[]} y="api" navigator />,
    <BarChart data={[] as Row[]} y="api" navigator={{ height: 24 }} />,
    <Plot marks={[]} navigator={false} />,
    // @ts-expect-error -- a height is a number
    <LineChart data={[] as Row[]} y="api" navigator={{ height: '24px' }} />,
    // @ts-expect-error -- a heatmap does not zoom
    <HeatmapChart data={[]} navigator />,
    // @ts-expect-error -- a pie has no axes
    <PieChart data={[] as Row[]} label="date" value="api" navigator />,
  ];
  expectTypeOf(elements).toBeArray();
});

test('types: LineChart and AreaChart take text, true, a part, a list of them or { show, format }, and areas the names alone inside; a scatter takes none', () => {
  const elements = [
    <LineChart data={[] as Row[]} y="api" text />,
    <AreaChart data={[] as Row[]} y="api" text="name" />,
    <LineChart data={[] as Row[]} y="api" text={['name', 'value']} />,
    <AreaChart data={[] as Row[]} y="api" text={{ show: 'value', format: v => v.toFixed(1) }} />,
    <LineChart data={[] as Row[]} y="api" text={{ show: false, format: { style: 'percent' } }} />,
    <AreaChart data={[] as Row[]} y="api" stack text={{ at: 'inside' }} />,
    <AreaChart data={[] as Row[]} y="api" stack text={{ show: ['name'], at: 'inside' }} />,
    // @ts-expect-error -- a line has no inside
    <LineChart data={[] as Row[]} y="api" text={{ at: 'inside' }} />,
    // @ts-expect-error -- inside a layer the name stands alone
    <AreaChart data={[] as Row[]} y="api" stack text={{ show: 'value', at: 'inside' }} />,
    // @ts-expect-error -- words of one's own go in rules and zones
    <LineChart data={[] as Row[]} y="api" text="Germany" />,
    // @ts-expect-error -- the names have one place
    <LineChart data={[] as Row[]} y="api" text={{ at: 'end' }} />,
    // @ts-expect-error -- a function goes under format
    <AreaChart data={[] as Row[]} y="api" text={(v: number) => String(v)} />,
    // @ts-expect-error -- a scatter takes no text
    <ScatterChart data={[] as Row[]} x="date" y="api" text />,
  ];
  expectTypeOf(elements).toBeArray();
  type Part = 'name' | 'value';
  type Text =
    | boolean
    | Part
    | readonly Part[]
    | {
        show?: false | Part | readonly Part[];
        at?: never;
        format?: ((value: number) => string) | Intl.NumberFormatOptions;
      }
    | undefined;
  type Inside = { show?: false | 'name' | readonly ['name']; at: 'inside'; format?: never };
  expectTypeOf<LineChartProps<Row[]>['text']>().toEqualTypeOf<Text>();
  expectTypeOf<AreaChartProps<Row[]>['text']>().toEqualTypeOf<Text | Inside>();
});

test('types: BarChart takes text, true, a function of the value and the source or { format, at, rotate, overlap }; a combo takes none', () => {
  const elements = [
    <BarChart data={[] as Row[]} y="api" text />,
    <BarChart data={[] as Row[]} y="api" text={(value, source) => `${value} ${source ?? 'all'}`} />,
    <BarChart data={[] as Row[]} y="api" text={{ format: { style: 'percent' }, at: 'cap', rotate: -45 }} />,
    // @ts-expect-error -- number-format options go under format
    <BarChart data={[] as Row[]} y="api" text={{ style: 'percent' }} />,
    // @ts-expect-error -- text has no such key
    <BarChart data={[] as Row[]} y="api" text={{ colour: 'red' }} />,
    // @ts-expect-error -- a combo's bars take no text
    <ComboChart data={[] as Row[]} bars="api" text />,
  ];
  expectTypeOf(elements).toBeArray();
  expectTypeOf<BarChartProps<Row[]>['text']>().toEqualTypeOf<
    | boolean
    | ((value: number, source: number | undefined) => string)
    | {
        format?: ((value: number) => string) | Intl.NumberFormatOptions;
        at?: 'end' | 'cap';
        rotate?: number;
        overlap?: 'drop';
      }
    | undefined
  >();
});
