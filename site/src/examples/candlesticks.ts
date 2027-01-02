import { siteColors } from '../codegen/index';
import { prices } from './data/prices';
import { example } from './define';

export default example({
  id: 'candlesticks',
  title: 'Candlesticks',
  summary: 'A month of daily prices for a made-up share: where each day opened, closed and how far it swung.',
  tags: ['time'],
  chart: 'candlestickChart',
  data: { file: 'prices.json', rows: prices },
  palette: true,
  props: {},
  switches: [
    {
      id: 'down',
      label: 'Colour falls',
      kind: 'boolean',
      value: true,
      sets: {
        on: [],
        off: [
          { prop: 'up', value: siteColors[0]! },
          { prop: 'down', value: siteColors[0]! },
        ],
      },
    },
  ],
  notes: [
    'Each candle has a wick from low to high and a body from open to close.',
    'open, high, low and close are the columns of those names, in any case, and x is the first column of dates. A candle is 0.6 as wide as the smallest gap between two of them.',
    'A candle whose close is below its open takes the down colour, and the others up; left out, they are the second and the first of colors, or orange-red and cyan.',
    'The tooltip names the candle and writes its four prices.',
  ],
});
