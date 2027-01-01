import { prices } from './data/prices';
import { example } from './define';

export default example({
  id: 'candlesticks-zoom',
  title: 'Candlesticks with zoom',
  summary:
    'The made-up share’s month of prices again, with rises and falls in their own colours and a zoom on the days.',
  tags: ['time', 'zoom'],
  chart: 'candlestickChart',
  data: { file: 'prices.json', rows: prices },
  props: {
    yAxis: { label: 'Price', fit: 'window' },
  },
  palette: true,
  switches: [
    {
      prop: 'zoom',
      label: 'Zoom',
      kind: 'boolean',
      value: true,
      puts: { on: { min: 3 * 86_400_000, max: 14 * 86_400_000 }, off: false },
    },
  ],
  notes: [
    'A candle whose close is below its open has the second colour of the palette, and the others the first; up and down set each.',
    "With zoom, hold Ctrl or Cmd and scroll over the plot, or pinch; drag to pan. yAxis takes fit: 'window', so the y axis follows the candles in view.",
    'zoom takes min, the narrowest span it zooms in to, here three days, and max, the widest it zooms back out to, here two weeks, both in milliseconds. Zoom inside two weeks, then zoom out until it stops; Reset still shows the whole month.',
    'The prices are made up for this page.',
  ],
});
