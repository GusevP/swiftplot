import areaStacked from './area-stacked';
import areaCurves from './area-curves';
import areaLongData from './area-long-data';
import areaNames from './area-names';
import areaNotes from './area-notes';
import barEmpty from './bar-empty';
import barErrorBars from './bar-error-bars';
import barFromRows from './bar-from-rows';
import barHorizontal from './bar-horizontal';
import barLabels from './bar-labels';
import barNegative from './bar-negative';
import barRotated from './bar-rotated';
import barTimeTarget from './bar-time-target';
import barTurnedLabels from './bar-turned-labels';
import candlestickNotes from './candlestick-notes';
import candlesticksNavigator from './candlesticks-navigator';
import candlesticksZoom from './candlesticks-zoom';
import comboLinesAnswer from './combo-lines-answer';
import comboStacked from './combo-stacked';
import heatmapColours from './heatmap-colours';
import lineBand from './line-band';
import lineLabels from './line-labels';
import keyboardTable from './keyboard-table';
import barLocale from './bar-locale';
import barColours from './bar-colours';
import barCounts from './bar-counts';
import pieCenter from './pie-center';
import pieSweep from './pie-sweep';
import scatterGroups from './scatter-groups';
import scatterRows from './scatter-rows';
import scatterShapes from './scatter-shapes';
import axisTicks from './axis-ticks';
import barGrouped from './bar-grouped';
import barGroupedStacked from './bar-grouped-stacked';
import boxPlot from './box-plot';
import bubbles from './bubbles';
import candlesticks from './candlesticks';
import { registry, type Example, type ScriptedExample } from './define';
import { scripted } from './scripted/index';
import errorBars from './error-bars';
import forestPlot from './forest-plot';
import funnel from './funnel';
import guideAnnotated from './guide-annotated';
import guideFields from './guide-fields';
import guideLog from './guide-log';
import guidePlot from './guide-plot';
import guideTicks from './guide-ticks';
import guideTwoAxes from './guide-two-axes';
import heatmap from './heatmap';
import legendRows from './legend-rows';
import lineGaps from './line-gaps';
import lineRows from './line-rows';
import histogram from './histogram';
import landingFeatures from './landing-features';
import lineAnnotated from './line-annotated';
import lineBrush from './line-brush';
import lineNames from './line-names';
import lineNotes from './line-notes';
import lineNavigator from './line-navigator';
import lineCompare from './line-compare';
import lineFromRows from './line-from-rows';
import lineLive from './line-live';
import lineLog from './line-log';
import lineLoupe from './line-loupe';
import lineLongData from './line-long-data';
import lineZoom from './line-zoom';
import migrateArea from './migrate-area';
import migrateLine from './migrate-line';
import migrateStackedBar from './migrate-stacked-bar';
import pieDonut from './pie-donut';
import plotLastDot from './plot-last-dot';
import pieBinary from './pie-binary';
import pieOutsideLabels from './pie-outside-labels';
import radar from './radar';
import radialBars from './radial-bars';
import runningTotal from './running-total';
import sankey from './sankey';
import sankeyFunnel from './sankey-funnel';
import scatterLarge from './scatter-large';
import sparkline from './sparkline';
import stripPlot from './strip-plot';
import sunburst from './sunburst';
import timeZone from './time-zone';
import treemap from './treemap';
import twoYAxes from './two-y-axes';
import zoneHatched from './zone-hatched';

export const examples = registry([
  lineFromRows,
  lineZoom,
  lineLongData,
  lineAnnotated,
  lineLog,
  lineGaps,
  zoneHatched,
  lineRows,
  axisTicks,
  legendRows,
  lineLabels,
  lineNames,
  lineNotes,
  keyboardTable,
  lineBrush,
  lineNavigator,
  lineLive,
  runningTotal,
  lineCompare,
  lineLoupe,
  sparkline,
  plotLastDot,
  timeZone,
  twoYAxes,
  areaStacked,
  areaLongData,
  areaCurves,
  areaNames,
  areaNotes,
  lineBand,
  barFromRows,
  barGrouped,
  barGroupedStacked,
  barTimeTarget,
  barNegative,
  barEmpty,
  barLocale,
  barErrorBars,
  barTurnedLabels,
  barLabels,
  barColours,
  barCounts,
  barHorizontal,
  barRotated,
  comboStacked,
  comboLinesAnswer,
  scatterLarge,
  bubbles,
  scatterGroups,
  scatterRows,
  scatterShapes,
  pieDonut,
  pieSweep,
  pieCenter,
  pieOutsideLabels,
  pieBinary,
  radar,
  radialBars,
  funnel,
  sankey,
  sankeyFunnel,
  treemap,
  sunburst,
  histogram,
  boxPlot,
  stripPlot,
  errorBars,
  forestPlot,
  heatmap,
  heatmapColours,
  candlesticks,
  candlesticksZoom,
  candlesticksNavigator,
  candlestickNotes,
]);

export { scripted };
/** Every example the site lists, in the order it lists them. */
export const listed: readonly (Example | ScriptedExample)[] = [...examples.values(), ...scripted];

export const unlisted = [
  landingFeatures,
  guideFields,
  guidePlot,
  guideTwoAxes,
  guideAnnotated,
  guideLog,
  guideTicks,
  migrateLine,
  migrateStackedBar,
  migrateArea,
];

export const findExample = (id: string) => examples.get(id) ?? unlisted.find(e => e.id === id);
