import type { Framework } from '../../../scripts/preferences';
import citiesReact from './cities/Chart.tsx?raw';
import citiesVue from './cities/Chart.vue?raw';
import citiesJs from './cities/chart.js?raw';
import heatWaveReact from './heat-wave/Chart.tsx?raw';
import heatWaveVue from './heat-wave/Chart.vue?raw';
import heatWaveJs from './heat-wave/chart.js?raw';
import newestReact from './newest/Chart.tsx?raw';
import newestVue from './newest/Chart.vue?raw';
import newestJs from './newest/chart.js?raw';
import periodsReact from './periods/Chart.tsx?raw';
import periodsVue from './periods/Chart.vue?raw';
import periodsJs from './periods/chart.js?raw';

/** The files of each of the story's hand-written charts, as the page shows them. */
export const code: Readonly<Record<string, Readonly<Record<Framework, string>>>> = {
  'weather-periods': { js: periodsJs, react: periodsReact, vue: periodsVue },
  'weather-heat-wave': { js: heatWaveJs, react: heatWaveReact, vue: heatWaveVue },
  'weather-cities': { js: citiesJs, react: citiesReact, vue: citiesVue },
  'weather-newest': { js: newestJs, react: newestReact, vue: newestVue },
};
