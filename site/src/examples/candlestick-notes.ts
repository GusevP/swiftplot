import { siteColors } from '../codegen/index';
import { oil } from './data/oil';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'candlestick-notes',
  title: 'Notes on candlesticks',
  summary:
    'Five years of the price of American crude oil, a candle a month, with its lowest and its highest day marked.',
  tags: ['time'],
  chart: 'candlestickChart',
  data: { file: 'oil.json', rows: oil },
  palette: true,
  props: {
    xAxis: { label: '' },
    yAxis: {
      label: 'Dollars a barrel',
      domain: [-50, 150],
      format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
      valueFormat: { style: 'currency', currency: 'USD' },
    },
    up: siteColors[0]!,
    down: siteColors[2]!,
  },
  switches: [
    {
      prop: 'notes',
      label: 'Notes',
      kind: 'boolean',
      value: true,
      puts: {
        on: [
          {
            x: '2020-04-01',
            y: -36.98,
            text: '-$36.98,\n20 April 2020',
            ring: true,
            leader: true,
            at: 'right',
          },
          {
            x: '2022-03-01',
            y: 123.64,
            text: '$123.64,\n8 March 2022',
            ring: true,
            leader: true,
            at: 'left',
          },
        ],
        off: omit,
      },
    },
  ],
  see: ['line-notes', 'area-notes'],
  notes: [
    "notes needs import 'swiftplot/notes' once in the app; the element's swiftplot/element/all and the CDN files with the charts have it. Without it notes throws and names the import.",
    'x is the date of a candle, as in the rows, and y a price: here the low of April 2020 and the high of March 2022.',
    "at: 'right' and at: 'left' ask for a side with no candles, as notes do not keep clear of them. A \\n in the text starts a new line.",
    'A note never widens an axis, so the y axis has a domain with room for both.',
    'In April 2020 oil had few buyers and little room left to store it. The high of March 2022 came twelve days after Russia invaded Ukraine.',
    'A candle has the first, highest, lowest and last daily price of its month; prices within a day are not in the data. Source: U.S. Energy Information Administration, spot price of West Texas Intermediate at Cushing, Oklahoma (eia.gov/dnav/pet/hist/RWTCD.htm).',
  ],
});
