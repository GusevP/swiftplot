import { co2 } from './data/co2';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'line-names',
  title: 'Names at the ends of lines',
  summary:
    'CO2 emissions per person in five countries since 1950, each line named at its right end with its last value, in place of a legend.',
  tags: ['time', 'compare'],
  chart: 'lineChart',
  data: { file: 'co2.json', rows: co2 },
  palette: true,
  props: {
    x: 'year',
    xAxis: { format: { useGrouping: false } },
    yAxis: { label: 'Tonnes per person', domain: [0, 'nice'], format: { maximumFractionDigits: 1 } },
  },
  switches: [
    {
      prop: 'text',
      label: 'At the ends',
      kind: 'choice',
      values: ['name and value', 'name', 'value', 'nothing'],
      value: 'name and value',
      puts: { 'name and value': true, name: 'name', value: 'value', nothing: omit },
    },
    { prop: 'zoom', label: 'Zoom', kind: 'boolean', value: false },
  ],
  see: ['area-names'],
  notes: [
    "text on a line or an area chart needs import 'swiftplot/text' once in the app; the element's swiftplot/element/all and the CDN files with the charts have it. Without it the chart keeps its legend and logs once what to import. Bars write their values with no import.",
    'Point at a name to light its line, and click it to hide the line: the name stays in its place, dimmed, and a second click brings the line back.',
    'All the names fit, or the chart shows its legend instead, as it does here on a phone. No name is left out or shortened.',
    'The value is written in the format of the y axis; text: { format } gives it one of its own. Zoomed in, it is the last value in view.',
    'With names or values at the ends, an axis of numbers ends at the last year of the data, 2025. Without them it runs on to the next round number.',
    'The figures count fossil fuels and industry, not land use. Source: Global Carbon Budget, through Our World in Data (ourworldindata.org/co2-emissions).',
  ],
});
