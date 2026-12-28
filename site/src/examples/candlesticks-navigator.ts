import { siteColors } from '../codegen/index';
import { yearPrices } from './data/year-prices';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'candlesticks-navigator',
  title: 'Candlesticks with a navigator',
  summary:
    'A year of a made-up share’s daily prices, two months of it shown, over a strip that draws the whole year.',
  tags: ['time', 'zoom'],
  chart: 'candlestickChart',
  data: { file: 'year-prices.json', rows: yearPrices },
  props: {
    xAxis: { label: '' },
    yAxis: { label: 'Price', fit: 'window' },
    up: siteColors[0]!,
    down: siteColors[2]!,
    view: { x: [Date.UTC(2026, 9, 1), Date.UTC(2026, 10, 30)] },
  },
  palette: true,
  switches: [
    { prop: 'navigator', label: 'Navigator', kind: 'boolean', value: true, puts: { on: true, off: omit } },
    { prop: 'zoom', label: 'Zoom', kind: 'boolean', value: true },
  ],
  notes: [
    'The strip draws the candles themselves, thinned where they are too many for its width.',
    "yAxis takes fit: 'window', so the y axis follows the candles in the window; the strip always shows the whole year.",
    'The prices are made up for this page.',
  ],
});
