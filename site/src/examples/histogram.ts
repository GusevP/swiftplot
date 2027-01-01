import { siteColors } from '../codegen/index';
import { loads } from './data/loads';
import { example } from './define';
import { omit } from './tree';

const edges = Array.from({ length: 13 }, (_, i) => 100 + i * 100);

export default example({
  id: 'histogram',
  title: 'Histogram',
  summary: 'Four hundred made-up page load times, counted into bins with round edges.',
  tags: ['rows'],
  chart: 'histogramChart',
  data: { file: 'loads.json', rows: loads },
  props: { xAxis: { label: 'Load time (ms)' }, colors: [siteColors[1]!] },
  switches: [
    {
      id: 'bins',
      label: 'Bins',
      kind: 'choice',
      values: ['automatic', '10', '20', '40', 'every 100 ms'],
      value: 'automatic',
      sets: {
        automatic: [],
        '10': [{ prop: 'bins', value: 10 }],
        '20': [{ prop: 'bins', value: 20 }],
        '40': [{ prop: 'bins', value: 40 }],
        'every 100 ms': [
          { prop: 'bins', value: edges },
          { prop: 'xAxis.ticks', value: edges },
        ],
      },
    },
    {
      prop: 'cumulative',
      label: 'Cumulative',
      kind: 'choice',
      values: ['off', 'count', 'share'],
      value: 'off',
      puts: { off: omit, count: true, share: 'share' },
    },
  ],
  notes: [
    'The only number column is counted, one bar per bin. Left out, bins has the chart pick them: equal widths with edges at round values, as many as the spread of the data asks for.',
    'A number in bins cuts the range from the least value to the greatest into that many equal parts.',
    'Given edges in place of a count, bins uses them as they are, for bins of uneven width.',
    'Every 100 ms gives bins the edges 100 to 1,300 ms and xAxis.ticks the same list, so a tick stands at each edge. A tick list is drawn exactly, none thinned.',
    "cumulative: true makes each bar the count of every page up to its upper edge, and 'share' that count over all the pages, from 0 to 1; the y axis is titled to match, and the tooltip gives the count and the share.",
    'The load times are random, made up for this page.',
  ],
});
