import type { Framework } from '../../scripts/preferences';
import variablesReact from './css-variables/Chart.tsx?raw';
import variablesVue from './css-variables/Chart.vue?raw';
import variablesJs from './css-variables/chart.js?raw';
import defaultsReact from './css-defaults/Chart.tsx?raw';
import defaultsVue from './css-defaults/Chart.vue?raw';
import defaultsJs from './css-defaults/chart.js?raw';
import fontsReact from './text-fonts/Chart.tsx?raw';
import fontsVue from './text-fonts/Chart.vue?raw';
import fontsJs from './text-fonts/chart.js?raw';
import overlayReact from './overlay-tooltip/Chart.tsx?raw';
import overlayVue from './overlay-tooltip/Chart.vue?raw';
import overlayJs from './overlay-tooltip/chart.js?raw';
import drillReact from './bar-drill-down/Chart.tsx?raw';
import newDataReact from './bar-new-data/Chart.tsx?raw';
import newDataVue from './bar-new-data/Chart.vue?raw';
import newDataJs from './bar-new-data/chart.js?raw';
import drillVue from './bar-drill-down/Chart.vue?raw';
import drillJs from './bar-drill-down/chart.js?raw';
import pinReact from './click-pin/Chart.tsx?raw';
import pinVue from './click-pin/Chart.vue?raw';
import pinJs from './click-pin/chart.js?raw';
import ownReact from './hover-own-tooltip/Chart.tsx?raw';
import ownVue from './hover-own-tooltip/Chart.vue?raw';
import ownJs from './hover-own-tooltip/chart.js?raw';
import linkedReact from './linked-crosshairs/Chart.tsx?raw';
import linkedVue from './linked-crosshairs/Chart.vue?raw';
import linkedJs from './linked-crosshairs/chart.js?raw';
import lineBarsReact from './linked-line-bars/Chart.tsx?raw';
import lineBarsVue from './linked-line-bars/Chart.vue?raw';
import lineBarsJs from './linked-line-bars/chart.js?raw';
import hiddenReact from './series-hidden/Chart.tsx?raw';
import hiddenVue from './series-hidden/Chart.vue?raw';
import hiddenJs from './series-hidden/chart.js?raw';
import downloadReact from './download-png/Chart.tsx?raw';
import downloadVue from './download-png/Chart.vue?raw';
import downloadJs from './download-png/chart.js?raw';
import elementReact from './custom-element/Chart.tsx?raw';
import elementVue from './custom-element/Chart.vue?raw';
import elementJs from './custom-element/chart.js?raw';
import dashedReact from './line-dashed/Chart.tsx?raw';
import dashedVue from './line-dashed/Chart.vue?raw';
import dashedJs from './line-dashed/chart.js?raw';
import hitReact from './line-hit/Chart.tsx?raw';
import hitVue from './line-hit/Chart.vue?raw';
import hitJs from './line-hit/chart.js?raw';
import smallReact from './small-line/Chart.tsx?raw';
import smallVue from './small-line/Chart.vue?raw';
import smallJs from './small-line/chart.js?raw';
import loupeReact from './loupe-own-badge/Chart.tsx?raw';
import loupeVue from './loupe-own-badge/Chart.vue?raw';
import loupeJs from './loupe-own-badge/chart.js?raw';
import designReact from './own-design/Chart.tsx?raw';
import designVue from './own-design/Chart.vue?raw';
import designJs from './own-design/chart.js?raw';
import millionReact from './line-million/Chart.tsx?raw';
import millionVue from './line-million/Chart.vue?raw';
import millionJs from './line-million/chart.js?raw';
import geometryReact from './bar-geometry/Chart.tsx?raw';
import geometryVue from './bar-geometry/Chart.vue?raw';
import geometryJs from './bar-geometry/chart.js?raw';
import clearReact from './card-and-loupe/Chart.tsx?raw';
import clearVue from './card-and-loupe/Chart.vue?raw';
import clearJs from './card-and-loupe/chart.js?raw';
import paddingReact from './axis-tick-padding/Chart.tsx?raw';
import paddingVue from './axis-tick-padding/Chart.vue?raw';
import paddingJs from './axis-tick-padding/chart.js?raw';

/** The files of each hand-written example, as the page shows them. */
export const scriptedCode: Readonly<Record<string, Readonly<Record<Framework, string>>>> = {
  'bar-new-data': { js: newDataJs, react: newDataReact, vue: newDataVue },
  'click-pin': { js: pinJs, react: pinReact, vue: pinVue },
  'bar-drill-down': { js: drillJs, react: drillReact, vue: drillVue },
  'linked-crosshairs': { js: linkedJs, react: linkedReact, vue: linkedVue },
  'linked-line-bars': { js: lineBarsJs, react: lineBarsReact, vue: lineBarsVue },
  'series-hidden': { js: hiddenJs, react: hiddenReact, vue: hiddenVue },
  'overlay-tooltip': { js: overlayJs, react: overlayReact, vue: overlayVue },
  'hover-own-tooltip': { js: ownJs, react: ownReact, vue: ownVue },
  'css-variables': { js: variablesJs, react: variablesReact, vue: variablesVue },
  'css-defaults': { js: defaultsJs, react: defaultsReact, vue: defaultsVue },
  'text-fonts': { js: fontsJs, react: fontsReact, vue: fontsVue },
  'download-png': { js: downloadJs, react: downloadReact, vue: downloadVue },
  'custom-element': { js: elementJs, react: elementReact, vue: elementVue },
  'line-dashed': { js: dashedJs, react: dashedReact, vue: dashedVue },
  'line-hit': { js: hitJs, react: hitReact, vue: hitVue },
  'small-line': { js: smallJs, react: smallReact, vue: smallVue },
  'loupe-own-badge': { js: loupeJs, react: loupeReact, vue: loupeVue },
  'card-and-loupe': { js: clearJs, react: clearReact, vue: clearVue },
  'own-design': { js: designJs, react: designReact, vue: designVue },
  'line-million': { js: millionJs, react: millionReact, vue: millionVue },
  'bar-geometry': { js: geometryJs, react: geometryReact, vue: geometryVue },
  'axis-tick-padding': { js: paddingJs, react: paddingReact, vue: paddingVue },
};
