import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  funnelChart,
  heatmapChart,
  histogramChart,
  lineChart,
  pieChart,
  radarChart,
  radialBarChart,
  sankeyChart,
  scatterChart,
  sunburstChart,
  treemapChart,
} from '../charts/index.js';
import { define } from './index.js';
import '../endText.js';
import '../geometry.js';
import '../loupe.js';
import '../navigator.js';
import '../syncing.js';

define({
  line: lineChart,
  area: areaChart,
  bar: barChart,
  scatter: scatterChart,
  pie: pieChart,
  funnel: funnelChart,
  radialBar: radialBarChart,
  radar: radarChart,
  heatmap: heatmapChart,
  histogram: histogramChart,
  boxPlot: boxPlotChart,
  candlestick: candlestickChart,
  combo: comboChart,
  sankey: sankeyChart,
  treemap: treemapChart,
  sunburst: sunburstChart,
});
