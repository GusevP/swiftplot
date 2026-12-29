import { electricity } from './data/electricity';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'area-names',
  title: 'Names beside stacked areas',
  summary:
    "Where Germany's electricity came from, 1985 to 2025, with each source and its latest share written beside its layer.",
  tags: ['time', 'stack', 'share'],
  chart: 'areaChart',
  data: { file: 'electricity.json', rows: electricity },
  palette: true,
  props: {
    stack: true,
    yAxis: {
      domain: [0, 100],
      format: { style: 'unit', unit: 'percent', maximumFractionDigits: 0 },
      valueFormat: { style: 'unit', unit: 'percent', maximumFractionDigits: 1 },
    },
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
  ],
  see: ['line-names'],
  notes: [
    "text on a line or an area chart needs import 'swiftplot/text' once in the app; the element's swiftplot/element/all and the CDN files with the charts have it. Without it the chart keeps its legend and logs once what to import.",
    'A name stands at the middle of its layer. Where layers are too thin for that, the names move apart, and a name that moves far has a thin line to its layer.',
    'Click a name to take its layer out of the stack; the name stays in its place, dimmed. Where the names do not all fit, as on a phone, the legend is there instead.',
    "The format of the y axis writes the names' values too, in whole percent; its valueFormat gives the tooltip one decimal more.",
    'The data has no figures for solar and biomass before 1990, so the first five years add up to about 97%.',
    'Source: Ember and the Energy Institute, through Our World in Data (ourworldindata.org/electricity-mix).',
  ],
});
