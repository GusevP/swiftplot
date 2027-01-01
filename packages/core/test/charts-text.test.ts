import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { type Build } from '../src/charts/controller.js';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type BarChartProps,
  type LineChartProps,
  type PlotOptions,
  type ScaledY2AxisProps,
  type ScaledYAxisProps,
  type ScatterChartProps,
  type XAxisProps,
  type Y2AxisProps,
  type YAxisProps,
} from '../src/charts/index.js';
import {
  sankeyBuild,
  sankeyChart,
  sunburstBuild,
  sunburstChart,
  treemapBuild,
  treemapChart,
} from '../src/charts/flow.js';
import {
  funnelBuild,
  funnelChart,
  pieBuild,
  pieChart,
  radialBarBuild,
  radialBarChart,
} from '../src/charts/parts.js';
import { build as candlestickBuild, candlestickChart } from '../src/charts/candlestick.js';
import { exactText } from '../src/charts/defaults.js';
import { boxPlotChart, buildBoxPlot, buildHistogram, histogramChart } from '../src/charts/distribution.js';
import { build as heatmapBuild, heatmapChart } from '../src/charts/heatmap.js';
import { build as comboBuild, comboChart } from '../src/charts/combo.js';
import { build as radarBuild, radarChart } from '../src/charts/radar.js';
import { xy } from './helpers.js';
import { defaultTip } from '../src/charts/defaultTip.js';
import { calendar } from '../src/zone.js';
import { GAP } from '../src/place.js';
import { channels } from '../src/scales/color.js';
import { loupe } from '../src/features/loupe.js';
import '../src/loupe.js';
import '../src/syncing.js';
import { formatter } from '../src/charts/defaults.js';
import { bin } from '../src/transforms.js';
import { timeTitle } from '../src/timeTitle.js';
import { source, type Data, type Source } from '../src/charts/source.js';
import {
  a11y,
  bar,
  crosshair,
  dots,
  hover as hoverOf,
  legend,
  line,
  monotoneX,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout,
  plot,
  sync,
  table as tableOf,
  time,
  toBlob,
  tooltip,
} from '../src/index.js';
import type { BandAxis } from '../src/scales/band.js';
import type { TooltipSeries } from '../src/features/tooltip.js';
import { lying as lies, type BarOptions } from '../src/marks/bar.js';
import { totalsUnder } from '../src/marks/tree.js';
import type { Axis, Col, Feature, Hover, Internals, Layout, Mark, Options, Span } from '../src/types.js';
import { palette, paletteDark } from '../src/paint.js';
import { dark, light, type Theme } from '../src/theme.js';
import {
  click,
  decode,
  entriesOf,
  host,
  hover,
  DARK_SHADOW,
  LIGHT_SHADOW,
  loupeBox,
  shadowAlphas,
  middleOf,
  nextFrame,
  swatchOf,
  tipOf,
  tipBoxOf,
  tipBoxesOf,
  tipRowsOf,
  twoFrames,
  uiHost,
} from './helpers.js';
import { textWidth } from '../src/text.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import schema from '../schema.json';
import * as swiftplot from '../src/index.js';
import {
  A11Y_BOX,
  BARE,
  BIG,
  BLUE,
  BOX,
  DAY,
  DAY_MS,
  DOORS,
  ENDS,
  HOVER_KINDS,
  LOCALE_KINDS,
  type Loose,
  PARTS,
  RED,
  ROWS,
  SIZE,
  TEXT_BOX,
  THOUSANDS,
  USD,
  XS,
  ZERO,
  asStyled,
  barTexts,
  boom,
  builds,
  built,
  candles,
  crossesOf,
  days,
  disk,
  dotted,
  drawn,
  easy,
  errorBars,
  explicit,
  framed,
  grabbed,
  hideFirst,
  internalsOf,
  lastHit,
  linesShown,
  linkedScatterOf,
  linksOf,
  marker,
  nb,
  optionsOf,
  pair,
  plotText,
  pointed,
  press,
  ramp,
  ratings,
  rgb,
  scattered,
  sheeted,
  shows,
  switched,
  textsOf,
  tipFrom,
  tipRows,
  tipText,
  under,
  visits,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const EMPTY_KINDS = [
  ['lineChart', lineChart, { data: ramp(3) }],
  ['areaChart', areaChart, { data: ramp(3) }],
  ['barChart', barChart, { data: ramp(3) }],
  ['scatterChart', scatterChart, { data: ramp(3) }],
  ['comboChart', comboChart, { data: ramp(3), bars: 'a' }],
  ['pieChart', pieChart, { data: visits(), value: 'visits' }],
  ['funnelChart', funnelChart, { data: visits(), value: 'visits' }],
  ['radialBarChart', radialBarChart, { data: visits(), value: 'visits' }],
  ['radarChart', radarChart, { data: ratings(), x: 'feature', y: ['a', 'b'] }],
  ['heatmapChart', heatmapChart, { data: [{ d: 'a', h: 'b', v: 1 }], x: 'd', y: 'h', value: 'v' }],
  ['histogramChart', histogramChart, { data: [1, 2, 3] }],
  ['boxPlotChart', boxPlotChart, { data: [1, 2, 3] }],
  [
    'candlestickChart',
    candlestickChart,
    { data: [{ t: 0, o: 1, h: 2, l: 0, c: 1 }], x: 't', open: 'o', high: 'h', low: 'l', close: 'c' },
  ],
  ['sankeyChart', sankeyChart, { data: [{ source: 'a', target: 'b', value: 1 }] }],
  ['treemapChart', treemapChart, { data: disk() }],
  ['sunburstChart', sunburstChart, { data: disk() }],
] as const;
const emptyText = (el: HTMLElement, text = 'No data') =>
  [...el.querySelectorAll('div')].find(d => d.textContent === text && !d.children.length);

test.each(EMPTY_KINDS)(
  '%s writes empty in the middle of the frame while it has no data',
  (_, chart, given) => {
    for (const data of [undefined, null, []]) {
      const el = host();
      const c = (chart as unknown as Loose)(el, { ...BOX, empty: 'No data', data });
      const text = emptyText(el)!;
      expect(text.style.visibility).toBe('');
      const [box, frame] = [text.getBoundingClientRect(), el.getBoundingClientRect()];
      expect(box.left + box.width / 2 - frame.left).toBeCloseTo(50, 0);
      expect(box.top + box.height / 2 - frame.top).toBeCloseTo(50, 0);
      c.update(given);
      expect(emptyText(el)).toBeUndefined();
      c.update({ data });
      expect(emptyText(el)).toBeDefined();
      c.update({ empty: undefined });
      expect(emptyText(el)).toBeUndefined();
    }
    const spec = (chart as unknown as { spec: (p: object) => Options }).spec;
    expect(spec({ ...given, empty: 'No data' }).marks.some(m => m.type === 'empty')).toBe(false);
    expect(spec({ data: null }).marks.some(m => m.type === 'empty')).toBe(false);
  },
);
// The chart's text, then the tooltip's: recorded before locale existed, without the axis titles 0.9 dropped, and in ru-RU.
const LOCALE_TEXT: Record<string, [none: string[], ru: string[]]> = {
  lineChart: [
    ['1200160020001200160020002400ab', '1000.25 / a: 1,234.5 / b: 2,345.75'],
    ['1_2001_6002_0001_2001_6002_0002_400ab', '1_000,25 / a: 1_234,5 / b: 2_345,75'],
  ],
  areaChart: [
    ['12001600200005001000150020002500ab', '1000.25 / a: 1,234.5 / b: 2,345.75'],
    ['1_2001_6002_00005001_0001_5002_0002_500ab', '1_000,25 / a: 1_234,5 / b: 2_345,75'],
  ],
  barChart: [
    ['1000.252000.505001000150020002500ab', '1000.25 / a: 1,234.5 / b: 2,345.75'],
    ['1000.252000.505001_0001_5002_0002_500ab', '1000.25 / a: 1_234,5 / b: 2_345,75'],
  ],
  scatterChart: [
    ['10001400180022001200140016001800200022002400', 'a: 2000.5, 2,345.75'],
    ['1_0001_4001_8002_2001_2001_4001_6001_8002_0002_2002_400', 'a: 2_000,5, 2_345,75'],
  ],
  comboChart: [
    ['60012001800240005001000150020002500', '1000.25 / a: 1,234.5'],
    ['6001_2001_8002_40005001_0001_5002_0002_500', '1_000,25 / a: 1_234,5'],
  ],
  pieChart: [
    ['ab66%34%', 'b: 2,345.75'],
    ['ab66_%34_%', 'b: 2_345,75'],
  ],
  funnelChart: [
    ['aba 100%b 190%', 'a: 1,234.5'],
    ['aba 100_%b 190_%', 'a: 1_234,5'],
  ],
  radialBarChart: [
    ['abab', 'a: 1,234.5'],
    ['abab', 'a: 1_234,5'],
  ],
  radarChart: [
    ['abc25001000', 'a · y: 1,234.5'],
    ['abc2_5001_000', 'a · y: 1_234,5'],
  ],
  heatmapChart: [
    ['abbv 1234.51234.8', 'a · b · v: 1,234.5'],
    ['abbv 1_234,51_234,8', 'a · b · v: 1_234,5'],
  ],
  histogramChart: [
    ['1000.21000.51000.81001.301', '1000.25 – 1000.58 · count: 1'],
    ['1_000,21_000,61_001,301', '1_000,25 – 1_000,58 · count: 1'],
  ],
  boxPlotChart: [
    ['1000140018002400', 'value: min 1,000.25, q1 1,117.38, median 1,234.5, q3 1,790.13, max 2,345.75'],
    ['1_0001_4001_8002_400', 'value: min 1_000,25, q1 1_117,38, median 1_234,5, q3 1_790,13, max 2_345,75'],
  ],
  candlestickChart: [
    ['10001000.510011000140018002400', '1000.5 · open 1,234.5, high 2,345.75, low 1,000.25, close 1,500.5'],
    [
      '1_0001_000,51_0011_0001_4001_8002_400',
      '1_000,5 · open 1_234,5, high 2_345,75, low 1_000,25, close 1_500,5',
    ],
  ],
  sankeyChart: [
    ['ab', 'a: 1,234.5'],
    ['ab', 'a: 1_234,5'],
  ],
  treemapChart: [
    ['ba', 'root · b: 2,345.75'],
    ['ba', 'root · b: 2_345,75'],
  ],
  sunburstChart: [
    ['rootba', 'root · b: 2,345.75'],
    ['rootba', 'root · b: 2_345,75'],
  ],
  mount: [
    ['10001400180022001200140016001800200022002400', ''],
    ['1_0001_4001_8002_2001_2001_4001_6001_8002_0002_2002_400', ''],
  ],
};

test.each(LOCALE_KINDS)(
  '%s with no locale writes every number as before it had one',
  (name, chart, props) => {
    const el = host();
    (chart as unknown as Loose)(el, { width: 300, height: 200, animate: false, ...props });
    expect(textsOf(el)).toEqual(LOCALE_TEXT[name]![0]);
  },
);

test.each(LOCALE_KINDS)(
  "%s with a locale writes ticks, values, shares and edges in that locale's separators",
  (name, chart, props) => {
    const el = host();
    (chart as unknown as Loose)(el, { width: 300, height: 200, animate: false, locale: 'ru-RU', ...props });
    expect(textsOf(el)).toEqual(LOCALE_TEXT[name]![1]!.map(nb));
  },
);

test.each(LOCALE_KINDS)(
  '%s writes all its text in the family of its element, at the size --swiftplot-font-size gives',
  (_, chart, props) => {
    const el = host();
    el.style.cssText = 'font-family: monospace; font-size: 20px; --swiftplot-font-size: 14px';
    (chart as unknown as Loose)(el, { width: 300, height: 200, animate: false, ...props });
    const own = [...el.querySelectorAll<HTMLElement>('*')].filter(e =>
      [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()),
    );
    expect(own).not.toEqual([]);
    for (const e of own)
      expect([e.textContent, getComputedStyle(e).fontFamily]).toEqual([e.textContent, 'monospace']);
    expect(getComputedStyle(el.firstElementChild!).fontSize).toBe('14px');
  },
);
const BOXED = '--swiftplot-text: #102030; --swiftplot-surface: #fedcba; --swiftplot-border: #abcdef';
const BOXED_THEME = { text: '#102030', surface: '#fedcba', border: '#abcdef' };
/** A property on the page's root until the test ends. */
const rooted = (name: string, value: string) => {
  document.documentElement.style.setProperty(name, value);
  onTestFinished(() => {
    document.documentElement.style.removeProperty(name);
  });
};

test.each(LOCALE_KINDS)(
  '%s takes --swiftplot-text, -surface and -border from an ancestor into its theme and its export',
  async (_, chart, props) => {
    const c = (chart as unknown as Loose)(under(BOXED), {
      width: 300,
      height: 200,
      animate: false,
      ...props,
    });
    expect(internalsOf(c).theme()).toEqual({ ...light, ...BOXED_THEME });
    expect((await decode(await toBlob(c, { scale: 1 }))).at(1, 1)).toEqual([...rgb('#fedcba'), 255]);
  },
);

test.each(LOCALE_KINDS)(
  '%s with no variable set has the light or the dark theme itself',
  (_, chart, props) => {
    for (const theme of [light, dark]) {
      const c = (chart as unknown as Loose)(host(), {
        width: 300,
        height: 200,
        animate: false,
        ...props,
        theme: theme === dark ? 'dark' : 'light',
      });
      expect(internalsOf(c).theme()).toBe(theme);
      c.destroy();
    }
  },
);

const hex6 = (c: string) => c.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
/** What each theme token colours in a chart: its own text by name, whether its grid is painted, and its tooltip's box. */
const tokensIn = (el: HTMLElement, theme: Theme) => {
  const names = new Map<string, string>([
    [asStyled(theme.muted), 'muted'],
    [asStyled(theme.text), 'text'],
  ]);
  const texts = [...el.firstElementChild!.querySelectorAll<HTMLElement>('*')]
    .filter(e => [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()))
    .filter(e => e.checkVisibility())
    .map(e => getComputedStyle(e).color);
  const seen = [...new Set(texts.map(c => names.get(c) ?? c))].sort();
  let box: HTMLElement | undefined;
  for (let y = 5; y < 200 && !box; y += 5)
    for (let x = 5; x < 300 && !box; x += 5) {
      hover(el, x, y);
      if (tipBoxOf(el) && tipOf(el)()) box = tipBoxOf(el);
    }
  return {
    text: seen,
    grid: shows(el, hex6(theme.grid)),
    box: box && [
      box.style.borderColor === asStyled(theme.border),
      box.style.backgroundColor === asStyled(theme.surface),
    ],
  };
};
const WHITE_INK = 'rgb(255, 255, 255)';
// Each kind's text by token or colour, and whether it paints a grid; the same on both themes.
const THEMED: Record<string, [text: string[], grid: boolean]> = {
  lineChart: [['text'], true],
  areaChart: [['text'], true],
  barChart: [['text'], true],
  scatterChart: [['text'], true],
  comboChart: [['text'], true],
  pieChart: [[WHITE_INK, 'text'], false],
  funnelChart: [[WHITE_INK, 'text'], false],
  radialBarChart: [['text'], false],
  radarChart: [['muted', 'text'], true],
  heatmapChart: [['text'], true],
  histogramChart: [['text'], true],
  boxPlotChart: [['text'], true],
  candlestickChart: [['text'], true],
  sankeyChart: [['text'], false],
  treemapChart: [[WHITE_INK], false],
  sunburstChart: [[WHITE_INK], false],
};

test.each(LOCALE_KINDS.filter(([name]) => name.endsWith('Chart')))(
  "%s writes its text, paints its grid and draws its tooltip's box in the light and the dark theme's tokens",
  (name, chart, props) => {
    const got = [light, dark].map(theme => {
      const el = host();
      (chart as unknown as Loose)(el, {
        width: 300,
        height: 200,
        animate: false,
        ...props,
        theme: theme === dark ? 'dark' : 'light',
      });
      return tokensIn(el, theme);
    });
    const [text, grid] = THEMED[name]!;
    expect(got).toEqual([light, dark].map(() => ({ text, grid, box: [true, true] })));
  },
);

test('--swiftplot-muted and -grid colour the tick marks and the grid lines; unset, neither colour is drawn', () => {
  const css = '--swiftplot-muted: #ff00ff; --swiftplot-grid: #00ff00';
  for (const [el, set] of [
    [under(css), true],
    [host(), false],
  ] as const) {
    lineChart(el, {
      width: 300,
      height: 200,
      animate: false,
      data: pair(),
      y: ['a', 'b'],
      colors: [RED, BLUE],
    });
    expect([shows(el, '#ff00ff'), shows(el, '#00ff00')]).toEqual([set, set]);
  }
});

test("pieChart's centre caption takes --swiftplot-muted or the theme's muted, and its value its own colour and font", () => {
  const centre = (el: HTMLElement, theme?: { muted: string }) => {
    pieChart(el, {
      ...BOX,
      width: 300,
      height: 300,
      data: visits(),
      value: 'visits',
      inner: 0.6,
      text: false,
      theme: theme && { text: '#444', grid: '#eee', surface: '#fff', border: '#ccc', ...theme },
      center: { value: '7', caption: 'users', color: RED, font: 'serif' },
    });
    return [...el.querySelectorAll<HTMLElement>('div')]
      .filter(d => d.textContent === '7' || d.textContent === 'users')
      .filter(d => !d.children.length)
      .map(d => [d.textContent, d.style.color, d.style.fontFamily]);
  };
  expect(centre(under('--swiftplot-muted: #ff00ff'))).toEqual([
    ['7', 'rgb(255, 0, 0)', 'serif'],
    ['users', 'rgb(255, 0, 255)', ''],
  ]);
  expect(centre(under('--swiftplot-muted: #ff00ff'), { muted: '#00ff00' })[1]).toEqual([
    'users',
    'rgb(0, 255, 0)',
    '',
  ]);
});

test("pieChart's centre takes a font of its own for both lines, its size the value's, checked at build and in update()", () => {
  const el = host();
  const props = {
    ...BOX,
    width: 300,
    height: 300,
    data: visits(),
    value: 'visits',
    inner: 0.6,
    text: false,
  } as const;
  const c = pieChart(el, {
    ...props,
    center: { value: '7', caption: 'users', font: { weight: 'bold', size: 30, style: 'italic' } },
  });
  const centre = () =>
    [...el.querySelectorAll<HTMLElement>('div')]
      .filter(d => !d.children.length && (d.textContent === '7' || d.textContent === 'users'))
      .map(d => {
        const s = getComputedStyle(d);
        return [d.textContent, s.fontWeight, s.fontSize, s.fontStyle];
      });
  expect(centre()).toEqual([
    ['7', '700', '30px', 'italic'],
    ['users', '700', '20px', 'italic'],
  ]);
  c.update({ center: { value: '7', caption: 'users', font: { weight: 300 } } });
  expect(centre()).toEqual([
    ['7', '300', '18px', 'normal'],
    ['users', '300', '12px', 'normal'],
  ]);
  expect(() => c.update({ center: { value: '7', font: { size: 0 } } })).toThrow(
    'arcs: center.font.size takes a positive number of px',
  );
  expect(() =>
    pieChart(host(), { ...props, center: { value: '7', font: { style: 'oblique' as never } } }),
  ).toThrow("arcs: center.font.style takes 'normal' or 'italic'");
  const wrong = { value: '7', font: { size: 0 } };
  expect(() => pieChart(host(), { data: [], center: wrong })).toThrow(
    'arcs: center.font.size takes a positive number of px',
  );
  const empty = pieChart(host(), { data: [], center: { value: '7' } });
  expect(() => empty.update({ center: wrong })).toThrow(
    'arcs: center.font.size takes a positive number of px',
  );
});

test("the tooltip's box takes --swiftplot-text, -surface and -border", () => {
  const el = under(BOXED);
  lineChart(el, { width: 300, height: 200, animate: false, data: pair(), y: ['a', 'b'] });
  hover(el, 150, 100);
  const s = getComputedStyle(tipBoxOf(el)!);
  expect([s.color, s.backgroundColor, s.borderTopColor]).toEqual([
    'rgb(16, 32, 48)',
    'rgb(254, 220, 186)',
    'rgb(171, 205, 239)',
  ]);
});

test.each([
  ['the light theme', '', {}, LIGHT_SHADOW],
  ['the dark theme', '', { theme: 'dark' }, DARK_SHADOW],
  [
    'a dark --swiftplot-surface as rgb() on the light theme',
    '--swiftplot-surface: rgb(20 20 30)',
    {},
    DARK_SHADOW,
  ],
  [
    'a light --swiftplot-surface on the dark theme',
    '--swiftplot-surface: #f8f8f8',
    { theme: 'dark' },
    LIGHT_SHADOW,
  ],
  [
    'a transparent --swiftplot-surface on the dark theme',
    '--swiftplot-surface: transparent',
    { theme: 'dark' },
    LIGHT_SHADOW,
  ],
  ['a Theme object with a dark surface', '', { theme: { ...light, surface: '#202024' } }, DARK_SHADOW],
  ['a copy of the dark theme', '', { theme: { ...dark } }, DARK_SHADOW],
] as [string, string, { theme?: 'dark' | Theme }, string[]][])(
  "on %s the tooltip's and the loupe's boxes have 8 px corners, a hairline in the theme's border and the surface's shadow",
  (_, css, props, want) => {
    const el = under(css);
    const c = lineChart(el, {
      width: 300,
      height: 200,
      animate: false,
      data: pair(),
      y: ['a', 'b'],
      loupe: true,
      ...props,
    });
    hover(el, 150, 100);
    const border = `rgb(${channels(internalsOf(c).theme().border).join(', ')})`;
    const [tip, lens] = [tipBoxOf(el)!, loupeBox(el)!].map(e => {
      const s = getComputedStyle(e);
      return [
        s.borderTopLeftRadius,
        s.borderBottomRightRadius,
        s.borderTopWidth,
        s.borderTopColor,
        s.padding,
        shadowAlphas(e),
      ];
    });
    expect(tip).toEqual(['8px', '8px', '1px', border, '8px 11px', want]);
    expect(lens).toEqual(['8px', '8px', '1px', border, '0px', want]);
  },
);

test("the tooltip's and the loupe's shadow read a translucent surface over white", () => {
  for (const [surface, want] of [
    ['rgba(0, 0, 0, 0.2)', LIGHT_SHADOW],
    ['rgba(0, 0, 0, 0.8)', DARK_SHADOW],
    ['rgba(0, 0, 0, 0)', LIGHT_SHADOW],
    ['rgba(255, 255, 255, 0.5)', LIGHT_SHADOW],
  ] as const) {
    const el = under('');
    lineChart(el, {
      width: 300,
      height: 200,
      animate: false,
      data: pair(),
      y: ['a', 'b'],
      loupe: true,
      theme: { ...light, surface },
    });
    hover(el, 150, 100);
    expect([tipBoxOf(el)!, loupeBox(el)!].map(shadowAlphas), surface).toEqual([want, want]);
  }
});

test("the tooltip's and the loupe's shadow follow the surface through update({ theme }) and a refresh() that reads a new --swiftplot-surface", () => {
  const el = under('');
  const c = lineChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: pair(),
    y: ['a', 'b'],
    loupe: true,
  });
  const shadows = () => (hover(el, 150, 100), [tipBoxOf(el)!, loupeBox(el)!].map(shadowAlphas));
  expect(shadows()).toEqual([LIGHT_SHADOW, LIGHT_SHADOW]);
  c.update({ theme: 'dark' });
  expect(shadows()).toEqual([DARK_SHADOW, DARK_SHADOW]);
  c.update({ theme: undefined });
  expect(shadows()).toEqual([LIGHT_SHADOW, LIGHT_SHADOW]);
  el.parentElement!.style.setProperty('--swiftplot-surface', '#111');
  c.refresh();
  expect(shadows()).toEqual([DARK_SHADOW, DARK_SHADOW]);
  el.parentElement!.style.removeProperty('--swiftplot-surface');
  c.refresh();
  expect(shadows()).toEqual([LIGHT_SHADOW, LIGHT_SHADOW]);
});

test.each([120, 300])(
  "a %i px wide line chart's tooltip box fits inside it at each row, and keeps off the row it reads where there is room",
  width => {
    const el = host();
    const c = lineChart(el, { width, height: 120, animate: false, data: pair(), y: ['a', 'b'] });
    const chart = internalsOf(c);
    const frame = el.firstElementChild!.getBoundingClientRect();
    for (let row = 0; row <= 10; row++) {
      const x = chart.xPx(row);
      hover(el, x, 60);
      const box = tipBoxOf(el)!.getBoundingClientRect();
      expect([box.left, box.top]).toEqual([Math.max(box.left, frame.left), Math.max(box.top, frame.top)]);
      expect([box.right, box.bottom]).toEqual([
        Math.min(box.right, frame.right),
        Math.min(box.bottom, frame.bottom),
      ]);
      const room = Math.max(x, width - x) >= box.width + GAP;
      if (room) expect(box.left - frame.left > x || box.right - frame.left < x).toBe(true);
    }
  },
);

test.each([{}, { loupe: true }])(
  'with %o, a box shown 18 px from a row 100 px from the next keeps off the row it reads, on either side',
  props => {
    const el = host();
    const c = lineChart(el, {
      width: 600,
      height: 120,
      animate: false,
      data: pair(6),
      y: ['a', 'b'],
      ...props,
    });
    const chart = internalsOf(c);
    const left = el.firstElementChild!.getBoundingClientRect().left;
    for (const row of [1, 2])
      for (const off of [-18, 18]) {
        const x = chart.xPx(row);
        hover(el, x + off, 60);
        const box = tipBoxOf(el)!.getBoundingClientRect();
        expect(box.left - left).toBeGreaterThan(x);
      }
  },
);

test('--swiftplot-color-2 alone colours the second series on the canvas, in the legend and in the tooltip', () => {
  const el = under('--swiftplot-color-2: #ff00ff');
  lineChart(el, { width: 300, height: 200, animate: false, data: pair(), y: ['a', 'b'] });
  const want = [`rgb(${rgb(palette[0]!).join(', ')})`, 'rgb(255, 0, 255)'];
  expect([shows(el, palette[0]!), shows(el, '#ff00ff')]).toEqual([true, true]);
  expect(entriesOf(el).map(e => getComputedStyle(e.firstElementChild!).backgroundColor)).toEqual(want);
  hover(el, 150, 100);
  expect(
    tipRowsOf(el)
      .slice(1)
      .map(r => getComputedStyle(swatchOf(r)!).backgroundColor),
  ).toEqual(want);
});

test("a pie's slices take the palette's variables; a heatmap's colour scale and a chart given colors do not", () => {
  const css = '--swiftplot-color-1: #ff00ff; --swiftplot-color-2: #00ffff';
  const pie = under(css);
  (pieChart as unknown as Loose)(pie, { width: 300, height: 200, animate: false, ...PARTS });
  expect([shows(pie, '#ff00ff'), shows(pie, '#00ffff'), shows(pie, palette[0]!)]).toEqual([
    true,
    true,
    false,
  ]);
  const heat = under(css);
  heatmapChart(heat, {
    width: 300,
    height: 200,
    animate: false,
    data: [
      { d: 'a', h: 'b', v: 1 },
      { d: 'b', h: 'b', v: 2 },
    ],
    x: 'd',
    y: 'h',
    value: 'v',
  });
  expect([shows(heat, '#ff00ff'), shows(heat, '#00ffff')]).toEqual([false, false]);
  const given = under(css);
  lineChart(given, {
    width: 300,
    height: 200,
    animate: false,
    data: pair(),
    y: ['a', 'b'],
    colors: [RED, BLUE],
  });
  expect([shows(given, '#ff00ff'), shows(given, '#00ffff'), shows(given, RED)]).toEqual([false, false, true]);
});

test('mounting reads the computed style of the element once, and a re-read by the watcher with nothing changed builds and paints nothing', async () => {
  const el = under('--swiftplot-text: #102030; --swiftplot-color-1: #ff00ff');
  const spy = vi.spyOn(window, 'getComputedStyle');
  const { c } = easy({ data: pair(), y: ['a', 'b'] }, el);
  expect(spy.mock.calls.map(([e]) => e)).toEqual([el]);
  // The watcher on <html> wakes every chart other tests left mounted, so only this chart's reads count.
  const onEl = () => spy.mock.calls.filter(([e]) => el.contains(e)).length;
  expect(built[0]!.color).toBe('#ff00ff');
  const whys: string[] = [];
  grabbed.onPaint((draw, why) => (whys.push(why), draw()));
  const was = builds;
  marker('data-unrelated', '1');
  await twoFrames();
  expect(onEl()).toBe(2);
  expect(builds).toBe(was);
  expect(whys).toEqual([]);
  c.destroy();
});
const FRUIT = ['apple crumble', 'pears', 'quince jelly'];
const widestOf = (family: string) => {
  const pen = document.createElement('canvas').getContext('2d')!;
  pen.font = `12px ${family}`;
  return Math.max(...FRUIT.map(s => pen.measureText(s).width));
};
/** Lying bars with the fruit down the left, so the left margin is the widest fruit in the chart's font. */
const fruitBars = (el: HTMLElement, props: object = {}) => {
  const onLayout = vi.fn();
  const c = barChart(el, {
    width: 300,
    height: 200,
    animate: false,
    horizontal: true,
    data: FRUIT.map((f, i) => ({ f, v: i + 1, w: 3 - i })),
    x: 'f',
    y: ['v', 'w'],
    onLayout,
    ...props,
  });
  return { c, left: () => (onLayout.mock.lastCall![0] as Layout).margin.left };
};
const fruitText = (el: HTMLElement) => [...el.querySelectorAll('div')].find(d => d.textContent === 'pears')!;

test('a class toggled on an ancestor changes the text family at once, and the colours, scheme, canvas and layout on refresh()', ({
  skip,
}) => {
  if (Math.abs(widestOf('monospace') - widestOf('system-ui, sans-serif')) < 2)
    return skip('monospace measures as system-ui here');
  sheeted(
    '.re-base { font-family: system-ui, sans-serif; color-scheme: light } .re-base.re-on { --swiftplot-text: #102030; color-scheme: dark; font-family: monospace }',
  );
  const el = under('');
  el.parentElement!.className = 're-base';
  const { c, left } = fruitBars(el);
  const before = {
    left: left(),
    picture: drawn(el),
    theme: internalsOf(c).theme(),
    color: getComputedStyle(fruitText(el)).color,
  };
  expect(before.theme).toBe(light);
  expect(shows(el, palette[1]!)).toBe(true);
  el.parentElement!.classList.add('re-on');
  expect(getComputedStyle(fruitText(el)).fontFamily).toBe('monospace');
  expect(getComputedStyle(fruitText(el)).color).toBe(before.color);
  expect([left(), drawn(el), internalsOf(c).theme()]).toEqual([before.left, before.picture, light]);
  c.refresh();
  expect(internalsOf(c).theme()).toEqual({ ...dark, text: '#102030' });
  expect(getComputedStyle(fruitText(el)).color).toBe('rgb(16, 32, 48)');
  expect([shows(el, paletteDark[1]!), shows(el, palette[1]!)]).toEqual([true, false]);
  expect(left() - before.left).toBe(
    Math.ceil(widestOf('monospace')) - Math.ceil(widestOf('system-ui, sans-serif')),
  );
  c.destroy();
});

test('a wider family set on an ancestor thins the category labels only on refresh()', ({ skip }) => {
  const names = Array.from({ length: 30 }, (_, i) => `name ${String.fromCharCode(97 + (i % 26))}${i}`);
  const shown = (el: HTMLElement) =>
    [...el.querySelectorAll('div')].filter(d => names.includes(d.textContent!)).length;
  const bars = (el: HTMLElement, width: number) =>
    barChart(el, {
      width,
      height: 200,
      animate: false,
      data: names.map((n, i) => ({ n, v: i + 1 })),
      x: 'n',
      y: 'v',
    });
  const thinnedIn = (family: string, width: number) => {
    const el = under(`font-family: ${family}`);
    const c = bars(el, width);
    const n = shown(el);
    c.destroy();
    el.parentElement!.remove();
    return n;
  };
  let width = 200;
  while (width <= 1000 && thinnedIn('monospace', width) === thinnedIn('system-ui, sans-serif', width))
    width += 10;
  if (width > 1000) return skip('monospace thins these names as system-ui does here');
  const families = ['monospace', 'system-ui, sans-serif'].toSorted(
    (a, b) => thinnedIn(b, width) - thinnedIn(a, width),
  );
  const [from, to] = [families[0]!, families[1]!];
  const [before, after] = [thinnedIn(from, width), thinnedIn(to, width)];
  expect(after).toBeLessThan(before);
  const el = under(`font-family: ${from}`);
  const c = bars(el, width);
  expect(shown(el)).toBe(before);
  el.parentElement!.style.fontFamily = to;
  expect(shown(el)).toBe(before);
  c.refresh();
  expect(shown(el)).toBe(after);
  c.destroy();
});

test('refresh() takes each late change alone: the family, the size token, a palette variable and a var() colour', ({
  skip,
}) => {
  if (Math.abs(widestOf('monospace') - widestOf('system-ui, sans-serif')) < 2)
    return skip('monospace measures as system-ui here');
  const grown = widestOf('monospace') - widestOf('system-ui, sans-serif');
  const cases: [
    prop: string,
    value: string,
    props: object,
    changed: (el: HTMLElement, moved: number) => boolean,
  ][] = [
    ['font-family', 'monospace', {}, (_, moved) => Math.abs(moved - grown) <= 1],
    ['--swiftplot-font-size', '14px', {}, el => getComputedStyle(el.firstElementChild!).fontSize === '14px'],
    ['--swiftplot-color-1', '#ff00ff', {}, el => shows(el, '#ff00ff')],
    ['--brand', '#ff00ff', { colors: ['var(--brand)'] }, el => shows(el, '#ff00ff')],
  ];
  for (const [prop, value, props, changed] of cases) {
    const el = under('font-family: system-ui, sans-serif; --brand: #00ff00');
    const { c, left } = fruitBars(el, props);
    const was = [left(), drawn(el)];
    el.parentElement!.style.setProperty(prop, value);
    expect([prop, left(), drawn(el)]).toEqual([prop, ...was]);
    c.refresh();
    expect([
      prop,
      changed(el, left() - (was[0] as number)),
      drawn(el) !== was[1] || left() !== was[0],
    ]).toEqual([prop, true, true]);
    c.destroy();
  }
});

test('refresh() with nothing changed reads the computed style of the element once and builds and paints nothing', () => {
  const el = under('--swiftplot-text: #102030; --swiftplot-color-1: #ff00ff');
  const { c } = easy({ data: pair(), y: ['a', 'b'] }, el);
  const spy = vi.spyOn(window, 'getComputedStyle');
  const whys: string[] = [];
  grabbed.onPaint((draw, why) => (whys.push(why), draw()));
  const was = builds;
  c.refresh();
  expect(spy.mock.calls.map(([e]) => e)).toEqual([el]);
  expect(builds).toBe(was);
  expect(whys).toEqual([]);
  c.destroy();
  c.refresh();
  expect(spy).toHaveBeenCalledTimes(1);
});

test('refresh() with unchanged var() colours reads the element once and one probe per distinct expression, and paints nothing', () => {
  const el = under('--brand: #ff00ff; --mark: #00ff00');
  const data = pair().map(r => ({ ...r, c: r.a / 2 }));
  const { c } = easy(
    { data, y: ['a', 'b', 'c'], colors: ['var(--brand)', 'var(--mark)', 'var(--brand)'] },
    el,
  );
  const spy = vi.spyOn(window, 'getComputedStyle');
  const whys: string[] = [];
  grabbed.onPaint((draw, why) => (whys.push(why), draw()));
  const was = builds;
  c.refresh();
  const read = spy.mock.calls.map(([e]) => e);
  expect(read[0]).toBe(el);
  expect(read).toHaveLength(1 + 2);
  expect(read.slice(1).every(e => e !== el && !e.isConnected)).toBe(true);
  expect(builds).toBe(was);
  expect(whys).toEqual([]);
  c.destroy();
});

test.each(LOCALE_KINDS)(
  '%s refreshes its theme from a variable set on an ancestor after mount',
  (_, chart, props) => {
    const el = under('');
    const c = (chart as unknown as Loose)(el, { width: 300, height: 200, animate: false, ...props });
    el.parentElement!.style.setProperty('--swiftplot-surface', '#fedcba');
    expect(internalsOf(c).theme()).toBe(light);
    c.refresh();
    expect(internalsOf(c).theme()).toEqual({ ...light, surface: '#fedcba' });
    c.destroy();
    expect(() => c.refresh()).not.toThrow();
  },
);

test('a theme change whose update throws once is taken by the next refresh()', () => {
  const el = under('');
  let fail = false;
  const format = (v: number) => {
    if (fail) {
      fail = false;
      throw new Error('format failed');
    }
    return String(v);
  };
  const c = lineChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: pair(),
    y: 'a',
    yAxis: { format },
  });
  el.parentElement!.style.setProperty('--swiftplot-surface', '#fedcba');
  fail = true;
  expect(() => c.refresh()).toThrow('format failed');
  expect(internalsOf(c).theme()).toBe(light);
  c.refresh();
  expect(internalsOf(c).theme()).toEqual({ ...light, surface: '#fedcba' });
  c.destroy();
});

test('an onHover that throws in a refresh() keeps its new theme and palette, and the next refresh() can go back', () => {
  const { el, c, onHover } = scattered();
  el.style.setProperty('--swiftplot-surface', '#fedcba');
  el.style.setProperty('--swiftplot-color-1', '#ff00ff');
  onHover.mockImplementationOnce(boom);
  expect(() => c.refresh()).toThrow('boom');
  expect(internalsOf(c).theme()).toEqual({ ...light, surface: '#fedcba' });
  expect(shows(el, '#ff00ff')).toBe(true);
  el.style.removeProperty('--swiftplot-surface');
  el.style.removeProperty('--swiftplot-color-1');
  c.refresh();
  expect(internalsOf(c).theme()).toBe(light);
  expect(shows(el, '#ff00ff')).toBe(false);
  expect(onHover.mock.lastCall![0]!.hit!.color).not.toBe('#ff00ff');
});

test("a theme object and a colors array are used as given whatever the variables say; 'dark' and 'auto' resolving dark start from the dark theme", () => {
  const css = `${BOXED}; --swiftplot-color-2: #ff00ff`;
  const own = { ...light, text: '#010101' };
  easy({ data: pair(), y: ['a', 'b'], theme: own }, under(css));
  expect(grabbed.theme()).toBe(own);
  expect(built.slice(0, 2).map(m => m.color)).toEqual([palette[0], '#ff00ff']);
  easy({ data: pair(), y: ['a', 'b'], colors: [RED, BLUE] }, under(css));
  expect(built.slice(0, 2).map(m => m.color)).toEqual([RED, BLUE]);
  for (const [el, theme] of [
    [under(css), 'dark'],
    [under(`color-scheme: dark; ${css}`), 'auto'],
  ] as const) {
    easy({ data: pair(), y: ['a', 'b'], theme }, el);
    expect(grabbed.theme()).toEqual({ ...dark, ...BOXED_THEME });
    expect(built.slice(0, 2).map(m => m.color)).toEqual([paletteDark[0], '#ff00ff']);
  }
});

test('a variable holding light-dark(), oklch() or another variable is drawn as that colour', () => {
  const draw = (css: string, colors?: string[]) => {
    const el = under(css);
    lineChart(el, { width: 300, height: 200, animate: false, data: pair(), y: 'a', colors, legend: false });
    return el;
  };
  const dual = '--swiftplot-color-1: light-dark(#ff0000, #0000ff)';
  expect(shows(draw(`color-scheme: light; ${dual}`), '#ff0000')).toBe(true);
  expect(shows(draw(`color-scheme: dark; ${dual}`), '#0000ff')).toBe(true);
  expect(shows(draw('--brand: #ff00ff; --swiftplot-color-1: var(--brand)'), '#ff00ff')).toBe(true);
  expect(drawn(draw('--swiftplot-color-1: oklch(0.6 0.2 30)'))).toBe(drawn(draw('', ['oklch(0.6 0.2 30)'])));
});

test('light-dark() in a variable follows a switch of the scheme on <html>', async () => {
  rooted('color-scheme', 'light');
  rooted('--swiftplot-color-1', 'light-dark(#ff0000, #0000ff)');
  const el = host();
  lineChart(el, { width: 300, height: 200, animate: false, data: pair(), y: 'a', legend: false });
  expect(shows(el, '#ff0000')).toBe(true);
  rooted('color-scheme', 'dark');
  await twoFrames();
  expect([shows(el, '#ff0000'), shows(el, '#0000ff')]).toEqual([false, true]);
});

test('a variable set on <html> after the chart is made is followed by the watch on the root', async () => {
  const el = host();
  const c = lineChart(el, { width: 300, height: 200, animate: false, data: pair(), y: ['a', 'b'] });
  expect(shows(el, '#ff00ff')).toBe(false);
  rooted('--swiftplot-text', '#102030');
  rooted('--swiftplot-color-1', '#ff00ff');
  await twoFrames();
  expect(internalsOf(c).theme()).toEqual({ ...light, text: '#102030' });
  expect(shows(el, '#ff00ff')).toBe(true);
  expect(getComputedStyle(entriesOf(el)[0]!).color).toBe('rgb(16, 32, 48)');
  c.destroy();
});

test('a variable equal to the slot it sets leaves the built-in theme itself, and so does its removal', async () => {
  rooted('--swiftplot-text', light.text);
  const c = lineChart(host(), { width: 300, height: 200, animate: false, data: pair(), y: 'a' });
  expect(internalsOf(c).theme()).toBe(light);
  document.documentElement.style.removeProperty('--swiftplot-text');
  await twoFrames();
  expect(internalsOf(c).theme()).toBe(light);
  c.destroy();
});

test('a switch that changes only the palette also reads again the variables of a theme given as an object', async () => {
  switched();
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = ':root.dark { --swiftplot-color-1: #ff0000 }';
  onTestFinished(() => style.remove());
  const el = host();
  lineChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: pair(),
    y: 'a',
    legend: false,
    theme: { ...light, grid: 'var(--s)' },
  });
  expect([shows(el, '#00ff00'), shows(el, '#ff0000')]).toEqual([true, false]);
  marker('dark');
  await twoFrames();
  expect([shows(el, '#00ff00'), shows(el, '#0000ff'), shows(el, '#ff0000')]).toEqual([false, true, true]);
});

test('.spec() and plot() ignore the variables', () => {
  rooted('--swiftplot-text', '#102030');
  rooted('--swiftplot-color-1', '#ff00ff');
  const spec = lineChart.spec({ data: pair(), y: 'a' });
  expect(spec.theme).toBeUndefined();
  expect(spec.marks[0]!.color).toBe(palette[0]);
  expect(lineChart.spec({ data: pair(), y: 'a', theme: 'dark' }).theme).toBe(dark);
  const chart = plot(host(), {
    width: 100,
    height: 100,
    marks: [line({ x: [0, 1], y: [0, 1], color: RED })],
  });
  expect(internalsOf({ chart }).theme()).toBe(light);
});

test('update({ locale }) writes the numbers again without new data, and as before once it goes', () => {
  for (const [name, chart, props] of LOCALE_KINDS.filter(([n]) => n === 'lineChart' || n === 'pieChart')) {
    const el = host();
    const c = (chart as unknown as Loose)(el, { width: 300, height: 200, animate: false, ...props });
    c.update({ locale: 'ru-RU' });
    expect(textsOf(el)).toEqual(LOCALE_TEXT[name]![1]!.map(nb));
    c.update({ locale: undefined });
    expect(textsOf(el)).toEqual(LOCALE_TEXT[name]![0]);
  }
});

test('a format the app passes wins over the locale, and the locale writes the dates', () => {
  const format = (v: number) => `${v} u`;
  const data = days(3, i => ({ a: BIG + i }));
  const [plain, ru, own] = [host(), host(), host()];
  for (const [el, locale] of [
    [plain, undefined],
    [ru, 'ru-RU'],
  ] as const)
    lineChart(el, { width: 300, height: 200, animate: false, data, locale, yAxis: { format } });
  const [text, tip] = textsOf(ru);
  expect(text).toContain('1234.4 u');
  expect(tip).toMatch(/a: 1234\.5\d* u/);
  const [plainText, plainTip] = textsOf(plain);
  expect(plainText).toContain('Jan');
  expect(text).not.toContain('Jan');
  expect(tip!.split(' / ')[0]).toBe(ruDate(Date.parse(plainTip!.split(' / ')[0]!)));
  const day = (t: number) => `d${new Date(t).getUTCDate()}`;
  lineChart(own, { width: 300, height: 200, animate: false, data, locale: 'ru-RU', xAxis: { format: day } });
  expect(textsOf(own)[0]).toContain('d2');
  expect(textsOf(own)[0]).not.toContain(ruDay(Date.UTC(2024, 0, 2)));
});

const NOV = [
  { date: '2026-11-02', v: 1 },
  { date: '2026-11-03', v: 3 },
  { date: '2026-11-04', v: 2 },
];
const NOV_DAYS = NOV.map(r => Date.parse(r.date));
const inRu =
  (fields: Intl.DateTimeFormatOptions, utc = true) =>
  (t: number) =>
    new Intl.DateTimeFormat('ru-RU', { ...fields, ...(utc && { timeZone: 'UTC' }) }).format(t);
const DATE = { year: 'numeric', month: 'short', day: 'numeric' } as const;
const ruDay = inRu({ day: 'numeric', month: 'short' });
const ruDate = inRu(DATE);

test('lineChart with only a locale writes its date ticks, tooltip title, live region and table in it, in UTC and local time', async () => {
  const local = NOV.map(r => new Date(`${r.date}T00:00`).getTime());
  for (const [utc, at, write] of [
    [true, NOV_DAYS, ruDate],
    [false, local, inRu(DATE, false)],
  ] as const) {
    const el = host();
    lineChart(el, { ...A11Y_BOX, data: NOV, locale: 'ru-RU', table: true, xAxis: { utc } });
    const [text, tip] = textsOf(el);
    expect(text).toContain(inRu({ day: 'numeric', month: 'short' }, utc)(at[0]!));
    expect(text).not.toContain('Nov');
    const titles = at.map(write);
    expect(titles).toContain(tip!.split(' / ')[0]);
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(titles).toContain(said(el)[0]);
    viewData(el).click();
    expect(dataOf(el)!.body.map(r => r[0])).toEqual(titles);
  }
});

test.each([
  ['areaChart', areaChart, { data: NOV }],
  ['comboChart', comboChart, { data: NOV, bars: 'v' }],
  ['scatterChart', scatterChart, { data: NOV, x: 'date', y: 'v' }],
  [
    'candlestickChart',
    candlestickChart,
    { data: NOV.map(r => ({ day: r.date, open: 1, high: 3, low: 0, close: r.v })) },
  ],
] as const)('%s writes its date ticks and tooltip title in the locale', (_, chart, props) => {
  const el = host();
  (chart as unknown as Loose)(el, { ...A11Y_BOX, locale: 'ru-RU', ...props });
  const [text, tip] = textsOf(el);
  expect(text).toContain(ruDay(NOV_DAYS[0]!));
  expect(text).not.toContain('Nov');
  expect(NOV_DAYS.some(t => tip!.includes(ruDate(t)))).toBe(true);
  expect(tip).not.toContain('2026-11');
});

test.each([
  ['barChart', barChart, { data: NOV }],
  ['heatmapChart', heatmapChart, { data: NOV.map(r => ({ ...r, h: 'a' })), x: 'date', y: 'h', value: 'v' }],
  ['pieChart', pieChart, { data: NOV, label: 'date', value: 'v' }],
  ['radarChart', radarChart, { data: NOV, x: 'date', y: 'v' }],
  ['boxPlotChart', boxPlotChart, { data: [...NOV, ...NOV], x: 'date', y: 'v' }],
  [
    'sankeyChart',
    sankeyChart,
    { data: NOV.map(r => ({ from: r.date, to: 'b', v: r.v })), source: 'from', target: 'to', value: 'v' },
  ],
] as const)('%s names its date categories in the locale, and as before without one', (_, chart, props) => {
  const [plain, ru] = [host(), host()];
  for (const [el, locale] of [
    [plain, undefined],
    [ru, 'ru-RU'],
  ] as const)
    (chart as unknown as Loose)(el, { ...A11Y_BOX, locale, ...props });
  const [plainText] = textsOf(plain);
  const [text, tip] = textsOf(ru);
  expect(plainText).toContain('2026-11-0');
  expect(text).not.toContain('2026-11-0');
  expect(NOV_DAYS.some(t => `${text}${tip}`.includes(ruDate(t)))).toBe(true);
});

test('a mounted barChart on date rows names its categories again when the locale changes or goes', () => {
  const el = host();
  const c = barChart(el, { ...A11Y_BOX, data: NOV });
  const [before, tip] = textsOf(el);
  const titles = (write: (t: number) => string) => NOV_DAYS.map(write);
  const shown = () => textsOf(el).join(' / ');
  c.update({ locale: 'ru-RU' });
  expect(titles(ruDate).some(t => shown().includes(t))).toBe(true);
  c.update({ locale: ['de-DE'] });
  const de = (t: number) => new Intl.DateTimeFormat('de-DE', { ...DATE, timeZone: 'UTC' }).format(t);
  expect(titles(de).some(t => shown().includes(t))).toBe(true);
  expect(titles(ruDate).some(t => shown().includes(t))).toBe(false);
  c.update({ locale: undefined });
  expect(textsOf(el)).toEqual([before, tip]);
});

test('dates a locale would write alike stay apart, by milliseconds and across a clock change', () => {
  const titles = (ts: number[], utc: boolean) => ts.map(timeTitle([ts], utc, true, 'ru-RU'));
  const ms = [Date.UTC(2026, 10, 2, 10, 0, 0, 1), Date.UTC(2026, 10, 2, 10, 0, 0, 2)];
  const clock = { ...DATE, hour: '2-digit', minute: '2-digit' } as const;
  expect(titles(ms, true)).toEqual(ms.map(inRu({ ...clock, second: '2-digit', fractionalSecondDigits: 3 })));
  expect(new Set(titles(ms, true)).size).toBe(2);
  // America/New_York (vitest.config.ts) repeats 01:30 on 2026-11-01.
  const fold = [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)];
  expect(titles(fold, false)).toEqual(fold.map(inRu({ ...clock, timeZoneName: 'shortOffset' }, false)));
  expect(new Set(titles(fold, false)).size).toBe(2);
  const bars = barChart.spec({ data: ms.map((t, i) => ({ at: new Date(t), v: i + 1 })), locale: 'ru-RU' });
  expect(bars.x).toMatchObject({ categories: titles(ms, true) });
  expect(timeTitle([[NaN, 9e15]], true, true, 'ru-RU')(9e15)).toBe('');
  expect(timeTitle([[NaN]], true, true, 'ru-RU')(NaN)).toBe('');
  for (const utc of [true, false]) {
    const years = [-1, 0, 1, 2].map(y => calendar(utc).instant([y, 0, 1]));
    const named = titles(years, utc);
    expect(new Set(named).size).toBe(4);
    expect(named.slice(2)).toEqual(years.slice(2).map(inRu(DATE, utc)));
    expect(named.slice(0, 2)).toEqual(years.slice(0, 2).map(inRu({ ...DATE, era: 'short' }, utc)));
  }
});

const TOKYO = { timeZone: 'Asia/Tokyo' } as const;
const tokyoDay = (d: number) => calendar('Asia/Tokyo').instant([2026, 10, d]);
// Tokyo's midnights of 2026-11-02, -03 and -04, without an offset, with one, and in UTC.
const TOKYO_ROWS = [
  { date: '2026-11-02', v: 1 },
  { date: '2026-11-03T00:00+09:00', v: 3 },
  { date: '2026-11-03T15:00Z', v: 2 },
];
const TOKYO_TITLES = ['2026-11-02', '2026-11-03', '2026-11-04'];
const TOKYO_WORDS = ['Nov 2, 2026', 'Nov 3, 2026', 'Nov 4, 2026'];

test('lineChart with xAxis.timeZone reads dates without an offset in it and writes ticks, title, live region and table in it', async () => {
  expect(Array.from(optionsOf(lineChart.spec({ data: TOKYO_ROWS, xAxis: TOKYO }).marks[0]!).x)).toEqual(
    [2, 3, 4].map(tokyoDay),
  );
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const yAxis = { integer: false };
  lineChart(el, { ...A11Y_BOX, data: TOKYO_ROWS, table: true, xAxis: TOKYO, yAxis, onLayout });
  const { ticks } = onLayout.mock.lastCall![0].x!;
  expect(ticks.map(t => t.label)).toContain('Nov 3');
  expect(ticks.every(t => calendar('Asia/Tokyo').fields(t.value)[3] === 0)).toBe(true);
  const [, tip] = textsOf(el);
  expect(TOKYO_WORDS).toContain(tip!.split(' / ')[0]);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(TOKYO_WORDS.some(t => said(el)[0]!.startsWith(t))).toBe(true);
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r[0])).toEqual(TOKYO_TITLES);
});

test.each([
  ['areaChart', areaChart, { data: TOKYO_ROWS }, TOKYO_WORDS],
  ['comboChart', comboChart, { data: TOKYO_ROWS, bars: 'v' }, TOKYO_WORDS],
  ['scatterChart', scatterChart, { data: TOKYO_ROWS, x: 'date', y: 'v' }, TOKYO_TITLES],
  [
    'candlestickChart',
    candlestickChart,
    { data: TOKYO_ROWS.map(r => ({ day: r.date, open: 1, high: 3, low: 0, close: r.v })) },
    TOKYO_TITLES,
  ],
] as const)(
  '%s with xAxis.timeZone writes its ticks and tooltip title in the zone',
  (_, chart, props, titles) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    (chart as unknown as Loose)(el, {
      ...A11Y_BOX,
      ...props,
      xAxis: TOKYO,
      yAxis: { integer: false },
      onLayout,
    });
    const { domain, ticks } = onLayout.mock.lastCall![0].x!;
    expect(domain[0]).toBeLessThanOrEqual(tokyoDay(2));
    expect(ticks.every(t => calendar('Asia/Tokyo').fields(t.value)[3] === 0)).toBe(true);
    const [, tip] = textsOf(el);
    expect(titles.some(t => tip!.includes(t))).toBe(true);
    expect(tip).not.toMatch(/\d\d:\d\d/);
  },
);

test('barChart names date categories in xAxis.timeZone, and in UTC without it whatever utc says', () => {
  const evening = [
    { date: '2026-11-02T20:00Z', v: 1 },
    { date: '2026-11-03T20:00Z', v: 2 },
  ];
  const categories = (xAxis?: object) => (barChart.spec({ data: evening, xAxis }).x as BandAxis).categories;
  expect(categories(TOKYO)).toEqual(['2026-11-03 05:00', '2026-11-04 05:00']);
  expect(categories()).toEqual(['2026-11-02 20:00', '2026-11-03 20:00']);
  expect(categories({ utc: false })).toEqual(categories());
  expect((barChart.spec({ data: TOKYO_ROWS, xAxis: TOKYO }).x as BandAxis).categories).toEqual(TOKYO_TITLES);
});

// America/New_York (vitest.config.ts) leaves summer time on 2026-11-01, between the second and the third of these.
const FALL = [30, 31, 32, 33].map(d => Date.UTC(2026, 9, d, 14, 4));
const FALL_DATES = ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'];
const FALL_WORDS = ['Oct 30, 2026', 'Oct 31, 2026', 'Nov 1, 2026', 'Nov 2, 2026'];
const FALL_ROWS = FALL.map((t, i) => ({ date: new Date(t), v: i + 1 }));
const NY = 'America/New_York';

test('the easy line, area, combo and scatter charts title two rows of one minute apart, by their seconds', () => {
  const rows = (step: number) =>
    [0, 1, 2, 3].map(i => ({ t: new Date(Date.UTC(2026, 10, 22, 12, 0, i * step)), v: i + 1 }));
  const words = [/Nov 22, 2026, 12:0[01]:\d\d\sPM/, /Nov 22, 2026, 12:0[0-3]\sPM/];
  for (const [chart, field, [seconds, minutes]] of [
    [lineChart, { y: 'v' }, words],
    [areaChart, { y: 'v' }, words],
    [comboChart, { lines: 'v' }, words],
    [scatterChart, { y: 'v' }, [/2026-11-22 12:0[01]:\d\d\b/, /2026-11-22 12:0[0-3](?!:)/]],
  ] as const) {
    const titles = (step: number) => {
      const el = host();
      const made = chart(el, { ...BARE, data: rows(step), x: 't', ...field, utc: true } as never);
      onTestFinished(() => made.destroy());
      const read = new Set<string>();
      for (let x = 10; x < BARE.width; x += 10) {
        hover(el, x, 50);
        const text = tipText(el);
        if (text) read.add(text);
      }
      return [...read];
    };
    const [apart, alike] = [titles(20), titles(60)];
    expect(apart.length).toBeGreaterThan(0);
    for (const text of apart) expect(text).toMatch(seconds);
    expect(alike.length).toBeGreaterThan(0);
    for (const text of alike) expect(text).toMatch(minutes);
  }
});

test('a time title drops the time of day for rows a day apart, by the clock or by the wall clock, and keeps it otherwise', () => {
  const titles = (ts: number[], zone: boolean | string, ...rest: [boolean?, string?, XAxisProps['unit']?]) =>
    ts.map(timeTitle([ts], zone, ...rest));
  for (const zone of [true, false, NY]) {
    expect(titles(FALL, zone)).toEqual(FALL_DATES);
    expect(titles(FALL, zone, false, 'en-US')).toEqual(FALL_WORDS);
    expect(timeTitle([FALL, FALL], zone)(FALL[0]!)).toBe('2026-10-30');
    expect(titles([FALL[0]!, FALL[1]!, FALL[2]! + 6e4], zone)[2]).toMatch(/^2026-11-01 \d\d:05$/);
    expect(titles([FALL[0]!, FALL[0]! + 36e5], zone)[1]).toMatch(/^2026-10-30 \d\d:04$/);
  }
  const nine = [31, 32, 33].map(d => calendar(NY).instant([2026, 9, d, 9]));
  for (const zone of [false, NY]) expect(titles(nine, zone)).toEqual(FALL_DATES.slice(1));
  expect(titles(nine, true)).toEqual(['2026-10-31 13:00', '2026-11-01 14:00', '2026-11-02 14:00']);
  const fold = [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)];
  const late = [Date.UTC(2026, 10, 1, 4, 30), Date.UTC(2026, 10, 2, 4, 30)];
  for (const zone of [false, NY]) {
    expect(titles(fold, zone)).toEqual(['2026-11-01 01:30', '2026-11-01 01:30']);
    expect(titles(fold, zone, false, 'en-US')).toEqual(['Nov 1, 2026, 01:30 AM', 'Nov 1, 2026, 01:30 AM']);
    expect(titles(late, zone)).toEqual(['2026-11-01 00:30', '2026-11-01 23:30']);
  }
  expect(titles(late, true)).toEqual(['2026-11-01', '2026-11-02']);
  const before = [Date.UTC(1960, 0, 1, 14, 4), Date.UTC(1960, 0, 2, 14, 4)];
  expect(titles(before, true)).toEqual(['1960-01-01', '1960-01-02']);
  expect(timeTitle([[]], true)).toBeTypeOf('function');
  expect(titles(NOV_DAYS, true)).toEqual(NOV.map(r => r.date));
});

test('xAxis.unit of a day or coarser writes dates alone whatever the rows, and an hour or finer keeps the time on daily rows', () => {
  const hourly = [0, 1, 2].map(h => Date.UTC(2026, 10, 2, h));
  for (const unit of ['day', 'month', 'year'] as const) {
    expect(hourly.map(timeTitle([hourly], true, false, undefined, unit))).toEqual(
      Array(3).fill('2026-11-02'),
    );
    expect(hourly.map(timeTitle([hourly], true, true, 'en-US', unit))).toEqual(Array(3).fill('Nov 2, 2026'));
  }
  for (const unit of ['hour', 'minute', 'second'] as const)
    expect(FALL.map(timeTitle([FALL], true, false, undefined, unit))).toEqual(
      FALL_DATES.map(d => `${d} 14:04`),
    );
  expect(NOV_DAYS.map(timeTitle([NOV_DAYS], true, false, undefined, 'hour'))).toEqual(
    NOV.map(r => `${r.date} 00:00`),
  );
  // Two offsets on one date would mark the times apart; written as dates, they are alike.
  const fold = [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)];
  for (const zone of [false, NY]) {
    expect(fold.map(timeTitle([fold], zone, true, undefined, 'day'))).toEqual(['2026-11-01', '2026-11-01']);
    expect(fold.map(timeTitle([fold], zone, true, 'en-US', 'day'))).toEqual(['Nov 1, 2026', 'Nov 1, 2026']);
  }
});

test('lineChart writes daily rows stamped at one time as dates in its tooltip title, live region and table, with and without a locale', async () => {
  for (const [xAxis, locale, want, listed] of [
    [{}, undefined, FALL_WORDS, FALL_DATES],
    [{ utc: false }, undefined, FALL_WORDS, FALL_DATES],
    [{ timeZone: NY }, undefined, FALL_WORDS, FALL_DATES],
    [{}, 'en-US', FALL_WORDS, FALL_WORDS],
    [{ timeZone: NY }, 'en-US', FALL_WORDS, FALL_WORDS],
  ] as const) {
    const el = host();
    lineChart(el, { ...A11Y_BOX, data: FALL_ROWS, x: 'date', y: 'v', xAxis, locale, table: true });
    const [, tip] = textsOf(el);
    expect(want).toContain(tip!.split(' / ')[0]);
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(want).toContain(said(el)[0]);
    viewData(el).click();
    expect(dataOf(el)!.body.map(r => r[0])).toEqual(listed);
  }
});

const readDates = (c: { chart: object }, el: HTMLElement, t: number) => {
  hover(el, internalsOf(c).xPx(t), 50);
  const tip = tipRows(el)?.[0];
  viewData(el).click();
  const cells = dataOf(el)!.body.map(r => r[0]);
  viewData(el).click();
  return [tip, cells] as const;
};

test('a line, area or combo tooltip with no locale writes its date title in words, its table as before', () => {
  const apart = (step: number) => [0, 1, 2].map(i => Date.UTC(2026, 10, 6, 14) + i * step);
  for (const [ts, tip, cells] of [
    [apart(864e5), /^Nov 7, 2026$/, ['2026-11-06', '2026-11-07', '2026-11-08']],
    [apart(36e5), /^Nov 6, 2026, 03:00\sPM$/, ['2026-11-06 14:00', '2026-11-06 15:00', '2026-11-06 16:00']],
    [
      apart(1e3),
      /^Nov 6, 2026, 02:00:01\sPM$/,
      ['2026-11-06 14:00:00', '2026-11-06 14:00:01', '2026-11-06 14:00:02'],
    ],
    [
      [10, 11, 12].map(m => Date.UTC(2026, m, 1)),
      /^Dec 1, 2026$/,
      ['2026-11-01', '2026-12-01', '2027-01-01'],
    ],
  ] as const)
    for (const [chart, field] of [
      [lineChart, { y: 'v' }],
      [areaChart, { y: 'v' }],
      [comboChart, { lines: 'v' }],
    ] as const) {
      const el = host();
      const data = ts.map((t, i) => ({ date: new Date(t), v: i + 1 }));
      const c = (chart as unknown as Loose)(el, {
        ...A11Y_BOX,
        data,
        x: 'date',
        ...field,

        table: true,
      });
      onTestFinished(() => c.destroy());
      const [title, listed] = readDates(c, el, ts[1]!);
      expect(title).toMatch(tip);
      expect(listed).toEqual(cells);
    }
});

test('the testing guide: a key puts the date in words in the live region, and the table keeps YYYY-MM-DD', () => {
  const el = host();
  const chart = lineChart(el, {
    data: [
      { date: '2026-11-01', api: 120, web: 80 },
      { date: '2026-11-02', api: 132, web: 95 },
    ],
    width: 400,
    height: 200,
    table: true,
  });
  onTestFinished(() => chart.destroy());
  const group = el.querySelector('[role=group]')!;
  group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  const said = [...el.querySelector('[aria-live]')!.children].map(e => e.textContent);
  expect(said).toEqual(['Nov 1, 2026', 'api: 120', 'web: 80']);
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  const cells = [...el.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent));
  expect(cells).toEqual([
    ['2026-11-01', '120', '80'],
    ['2026-11-02', '132', '95'],
  ]);
});

test("a line chart's date titles follow update() of locale and xAxis.unit, the table keeping its text", () => {
  const ts = [6, 7, 8].map(d => Date.UTC(2026, 10, d, 14));
  const el = host();
  const c = lineChart(el, {
    ...A11Y_BOX,
    data: ts.map((t, i) => ({ date: new Date(t), v: i + 1 })),
    x: 'date',
    y: 'v',

    table: true,
  });
  onTestFinished(() => c.destroy());
  viewData(el).click();
  const read = () => {
    hover(el, internalsOf(c).xPx(ts[1]!), 50);
    return [tipRows(el)?.[0], dataOf(el)!.body.map(r => r[0])] as const;
  };
  const iso = ['2026-11-06', '2026-11-07', '2026-11-08'];
  expect(read()).toEqual(['Nov 7, 2026', iso]);
  c.update({ locale: 'de-DE' });
  expect(read()).toEqual(['7. Nov. 2026', ['6. Nov. 2026', '7. Nov. 2026', '8. Nov. 2026']]);
  c.update({ locale: undefined });
  expect(read()).toEqual(['Nov 7, 2026', iso]);
  c.update({ xAxis: { unit: 'hour' } });
  const [title, listed] = read();
  expect(title).toMatch(/^Nov 7, 2026, 02:00\sPM$/);
  expect(listed).toEqual(iso.map(d => `${d} 14:00`));
});

test("an app's tooltip title reaches the table as on 0.18: a function as it is, a prefix before the table's own date", () => {
  const ts = [6, 7, 8].map(d => Date.UTC(2026, 10, d));
  const data = ts.map((t, i) => ({ date: new Date(t), v: i + 1 }));
  const drawn = (tooltip: object) => {
    const el = host();
    const c = lineChart(el, { ...A11Y_BOX, data, x: 'date', y: 'v', table: true, tooltip });
    onTestFinished(() => c.destroy());
    return readDates(c, el, ts[1]!);
  };
  expect(drawn({ title: (x: number) => `at ${x}` })).toEqual([`at ${ts[1]}`, ts.map(t => `at ${t}`)]);
  expect(drawn({ title: { prefix: 'Day ' } })).toEqual([
    'Day Nov 7, 2026',
    ['Day 2026-11-06', 'Day 2026-11-07', 'Day 2026-11-08'],
  ]);
});

test('a line chart with no locale makes its date title formatter on the first hover, not on the first draw', () => {
  const made = vi.spyOn(Intl, 'DateTimeFormat');
  onTestFinished(() => made.mockRestore());
  const zone = 'Pacific/Chatham';
  const titled = () =>
    made.mock.calls.filter(
      ([locale, o]) => locale === 'en-US' && o?.timeZone === zone && o.month === 'short',
    );
  const ts = [6, 7, 8].map(d => Date.UTC(2026, 10, d));
  const el = host();
  const c = lineChart(el, {
    ...A11Y_BOX,
    data: ts.map((t, i) => ({ date: new Date(t), v: i + 1 })),
    x: 'date',
    y: 'v',
    xAxis: { timeZone: zone },
  });
  onTestFinished(() => c.destroy());
  expect(titled()).toEqual([]);
  hover(el, internalsOf(c).xPx(ts[1]!), 50);
  expect(titled()).toHaveLength(1);
});

test('lineChart with two series on the same daily times writes dates, and its titles follow xAxis.unit on update()', () => {
  const el = host();
  const data = FALL_ROWS.flatMap(r => [
    { ...r, s: 'a' },
    { ...r, s: 'b' },
  ]);
  const c = lineChart(el, { ...A11Y_BOX, data, x: 'date', y: 'v', series: 's', table: true });
  const table = () => {
    viewData(el).click();
    const cells = dataOf(el)!.body.map(r => r[0]);
    viewData(el).click();
    return cells;
  };
  expect(table()).toEqual(FALL_DATES);
  c.update({ xAxis: { unit: 'hour' } });
  expect(table()).toEqual(FALL_DATES.map(d => `${d} 14:04`));
  c.update({ data: data.map(r => ({ ...r, date: new Date(+r.date + (r.v === 4 ? 6e4 : 0)) })), xAxis: {} });
  expect(table().at(-1)).toBe('2026-11-02 14:05');
  c.update({ xAxis: { unit: 'day' } });
  expect(table().at(-1)).toBe('2026-11-02');
});

test.each([
  ['areaChart', areaChart, { data: FALL_ROWS }, FALL_WORDS],
  ['comboChart', comboChart, { data: FALL_ROWS, bars: 'v' }, FALL_WORDS],
  ['scatterChart', scatterChart, { data: FALL_ROWS, x: 'date', y: 'v' }, FALL_DATES],
  [
    'candlestickChart',
    candlestickChart,
    { data: FALL_ROWS.map(r => ({ day: r.date, open: 1, high: 3, low: 0, close: r.v })) },
    FALL_DATES,
  ],
] as const)(
  '%s writes daily rows as dates in its tooltip title, and with the time under xAxis.unit hour',
  (_, chart, props, titles) => {
    for (const [xAxis, timed] of [
      [{ timeZone: NY }, false],
      [{ utc: false, unit: 'hour' }, true],
    ] as const) {
      const el = host();
      (chart as unknown as Loose)(el, { ...A11Y_BOX, ...props, xAxis });
      const [, tip] = textsOf(el);
      expect(titles.some(t => tip!.includes(t))).toBe(true);
      expect(/\d\d:\d\d/.test(tip!)).toBe(timed);
    }
  },
);

test("a candlestick's open table goes from dates to times as xAxis.unit goes from day to hour, and keeps seconds apart", () => {
  const candle = (t: number) => ({ day: new Date(t), open: 1, high: 3, low: 0, close: 2 });
  const el = host();
  const c = candlestickChart(el, {
    ...A11Y_BOX,
    data: FALL.map(candle),
    xAxis: { unit: 'day' },
    table: true,
  });
  viewData(el).click();
  const shown = () => dataOf(el)!.body.map(r => r[0]);
  expect(shown()).toEqual(FALL_DATES);
  c.update({ xAxis: { unit: 'hour' } });
  expect(shown()).toEqual(FALL_DATES.map(d => `${d} 14:04`));
  c.update({ data: [0, 1e3, 2e3].map(s => candle(FALL[0]! + s)), xAxis: {} });
  expect(shown()).toEqual(['2026-10-30 14:04:00', '2026-10-30 14:04:01', '2026-10-30 14:04:02']);
});

test("daily dates keep their time in a bar's category names and a sankey's node names, so colours by name match", () => {
  const names = FALL_DATES.map(d => `${d} 14:04`);
  expect((barChart.spec({ data: FALL_ROWS, x: 'date', y: 'v' }).x as BandAxis).categories).toEqual(names);
  const spec = sankeyChart.spec({
    data: FALL_ROWS.map(r => ({ from: r.date, to: 'b', v: r.v })),
    source: 'from',
    target: 'to',
    value: 'v',
    colors: { [names[0]!]: RED },
  });
  expect(linksOf(spec).links.nodes).toEqual([names[0], 'b', ...names.slice(1)]);
  expect(linksOf(spec).colors[0]).toBe(RED);
});

test('xAxis.timeZone reads dashFrom, rules and zones given as strings, and error bars along y follow the dated x', () => {
  const spec = lineChart.spec({
    data: TOKYO_ROWS.map(r => ({ ...r, lo: 0, hi: 4 })),
    x: 'date',
    y: 'v',
    xAxis: TOKYO,
    errorBars: { low: 'lo', high: 'hi' },
    dashFrom: '2026-11-03',
    rules: [{ x: '2026-11-03' }, { x: '2026-11-03T00:00Z' }],
    zones: [{ x: ['2026-11-02', '2026-11-04'] }],
  });
  const of = (type: string) =>
    spec.marks.filter(m => m.type === type).map(m => m.options as Record<string, unknown>);
  expect(of('line')[0]!.dashFrom).toBe(tokyoDay(3));
  expect(of('rule').map(o => o.x)).toEqual([tokyoDay(3), Date.UTC(2026, 10, 3)]);
  expect(of('zone').map(o => [o.x1, o.x2])).toEqual([[tokyoDay(2), tokyoDay(4)]]);
  expect(Array.from(of('errorBars')[0]!.x as Col)).toEqual([2, 3, 4].map(tokyoDay));
});

test('an update of xAxis.timeZone reads the rows again and rewrites the ticks and titles', () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { ...A11Y_BOX, data: TOKYO_ROWS, onLayout });
  const shown = () => {
    const { domain, ticks } = onLayout.mock.lastCall![0].x!;
    return { domain: [...domain], labels: ticks.map(t => t.label), tip: textsOf(el)[1]!.split(' / ')[0] };
  };
  const utc = shown();
  expect(utc.domain).toEqual([Date.UTC(2026, 10, 2), Date.UTC(2026, 10, 3, 15)]);
  c.update({ xAxis: TOKYO });
  const tokyo = shown();
  expect(tokyo.domain).toEqual([tokyoDay(2), tokyoDay(4)]);
  expect(TOKYO_WORDS).toContain(tokyo.tip);
  expect(tokyo.labels).not.toEqual(utc.labels);
  c.update({ xAxis: {} });
  expect(shown()).toEqual(utc);
  expect(() => c.update({ xAxis: { utc: true, timeZone: 'Asia/Tokyo' } })).toThrow(
    'lineChart: xAxis.utc and timeZone do not go together',
  );
  expect(() => c.update({ xAxis: { timeZone: 'Asia/Tokio' } })).toThrow(
    'lineChart: xAxis.timeZone "Asia/Tokio" is not a time zone',
  );
  expect(shown()).toEqual(utc);
});

test('mount({ locale }) writes a time axis in the locale', () => {
  const el = host();
  const domain: [number, number] = [Date.UTC(2026, 10, 1), Date.UTC(2026, 10, 8)];
  mount(el, {
    ...A11Y_BOX,
    locale: 'ru-RU',
    x: time({ label: '', domain }),
    y: { domain: [0, 1], label: '' },
    marks: [line({ x: domain, y: [0, 1], color: RED })],
  });
  const [text] = textsOf(el);
  expect(text).not.toContain('Nov');
  expect(text).toContain(ruDay(Date.UTC(2026, 10, 2)));
});

const RUB = { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 } as const;
const PRICED = [
  { n: 1, v: 1000 },
  { n: 2, v: 2500 },
  { n: 3, v: 4000 },
];

test('yAxis.format as Intl options writes the ticks, the tooltip, the live region and the table in the locale', async () => {
  const ru = new Intl.NumberFormat('ru-RU', RUB);
  const rub = (v: number) => ru.format(v);
  const priced = (n: string) => `v: ${rub(PRICED.find(r => String(r.n) === n)!.v)}`;
  const el = host();
  const chart = lineChart(el, {
    ...A11Y_BOX,
    data: PRICED,
    x: 'n',
    y: 'v',
    locale: 'ru-RU',
    table: true,
    yAxis: { format: RUB },
  });
  const [text] = textsOf(el);
  expect(text).toContain(rub(2000));
  hover(el, internalsOf(chart).xPx(2), 100);
  expect(tipRows(el)).toEqual(['2', priced('2')]);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  const [at, read] = said(el);
  expect(read).toBe(priced(at!));
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(PRICED.map(r => rub(r.v)));
});

const SHARES = [
  { n: 1, v: 0.873 },
  { n: 2, v: 0.2 },
  { n: 3, v: 0.5 },
];

test('valueFormat writes the tooltip, the live region and the table, and the ticks keep format', async () => {
  const el = host();
  const chart = lineChart(el, {
    ...A11Y_BOX,
    data: SHARES,
    x: 'n',
    y: 'v',
    table: true,
    yAxis: { domain: [0, 1], format: { maximumFractionDigits: 1 }, valueFormat: v => v.toFixed(3) },
  });
  const [ticks] = textsOf(el);
  expect(ticks).toContain('0.2');
  expect(ticks).not.toContain('0.200');
  hover(el, internalsOf(chart).xPx(1), 100);
  expect(tipRows(el)).toEqual(['1', 'v: 0.873']);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  const [at, read] = said(el);
  expect(read).toBe(`v: ${SHARES.find(r => String(r.n) === at)!.v.toFixed(3)}`);
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['0.873', '0.200', '0.500']);
});

test('valueFormat with tooltip: false writes the live region and the table, and update() changes it without new marks', async () => {
  const el = host();
  const props = { ...A11Y_BOX, data: SHARES, x: 'n', y: 'v', table: true, tooltip: false } as const;
  const c = lineChart(el, { ...props, yAxis: { valueFormat: v => `${v} u` } });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)[1]).toMatch(/^v: [\d.]+ u$/);
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['0.873 u', '0.2 u', '0.5 u']);
  const { chart } = c;
  const spy = vi.spyOn(chart, 'update');
  c.update({ ...props, yAxis: { valueFormat: { style: 'percent' } } });
  expect(c.chart).toBe(chart);
  expect(spy).not.toHaveBeenCalled();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['87%', '20%', '50%']);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)[1]).toMatch(/^v: \d+%$/);
  c.update({ yAxis: {} });
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['0.87', '0.2', '0.5']);
});

test('valueFormat on y and y2: each axis writes its own, falls back to format, and a gap stays a dash', () => {
  const el = host();
  const de = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1 });
  const c = lineChart(el, {
    ...BOX,
    legend: false,
    locale: 'de-DE',
    data: [
      { n: 1, a: 1, b: 10 },
      { n: 2, a: 2.5, b: null },
      { n: 3, a: 3, b: 30 },
    ],
    x: 'n',
    y: 'a',
    y2: 'b',
    yAxis: { format: v => `${v} t`, valueFormat: { minimumFractionDigits: 1 } },
    y2Axis: { format: v => `${v} mm`, valueFormat: { minimumFractionDigits: 2 } },
  });
  hover(el, internalsOf(c).xPx(1), 50);
  expect(tipRows(el)).toEqual(['1', `a: ${de.format(1)}`, 'b: 10,00']);
  hover(el, internalsOf(c).xPx(2), 50);
  expect(tipRows(el)).toEqual(['2', `a: ${de.format(2.5)}`, 'b: –']);
  c.update({ y2Axis: { format: v => `${v} mm` } });
  hover(el, internalsOf(c).xPx(3), 50);
  expect(tipRows(el)).toEqual(['3', `a: ${de.format(3)}`, 'b: 30 mm']);
});

test('xAxis.valueFormat writes a line title, a scatter x, lying bars and their ends; xAxis.format still leaves the title', () => {
  const line = (xAxis: object) => {
    const el = host();
    const chart = lineChart(el, { ...BOX, data: SHARES, x: 'n', y: 'v', xAxis });
    hover(el, internalsOf(chart).xPx(2), 50);
    return tipRows(el);
  };
  expect(line({ format: (v: number) => `#${v}` })).toEqual(['2', 'v: 0.2']);
  expect(line({ format: (v: number) => `#${v}`, valueFormat: (v: number) => `n=${v}` })).toEqual([
    'n=2',
    'v: 0.2',
  ]);
  const dots = host();
  const scatter = scatterChart(dots, {
    ...BOX,
    data: [{ a: 2, b: 5 }],
    x: 'a',
    y: 'b',
    xAxis: { domain: [0, 4], format: v => `#${v}`, valueFormat: v => `${v} s` },
    yAxis: { domain: [0, 10] },
  });
  hover(dots, internalsOf(scatter).xPx(2), internalsOf(scatter).yPx(5));
  expect(tipRows(dots)).toEqual(['b: 2 s, 5']);
  const lying = host();
  barChart(lying, {
    data: [{ c: 'a', v: 5, lo: 2, hi: 8.5 }],
    x: 'c',
    y: 'v',
    horizontal: true,
    errorBars: ENDS,
    ...BOX,
    xAxis: { domain: [0, 10], format: USD, valueFormat: v => `${v}!` },
  });
  hover(lying, 25, 50);
  expect(tipRows(lying)).toEqual(['a · v: 5! (2! – 8.5!)']);
});

test('valueFormat leaves bar value labels to format, and writes upright error bar ends', () => {
  const el = host();
  barChart(el, {
    ...TEXT_BOX,
    data: [{ c: 'a', v: 5, lo: 2, hi: 8 }],
    x: 'c',
    y: 'v',
    text: true,
    errorBars: ENDS,
    yAxis: { domain: [0, 10], format: v => `${v} t`, valueFormat: v => `${v} u` },
  });
  expect(barTexts(el).map(l => l.text)).toEqual(['5 t']);
  const [, tip] = textsOf(el);
  expect(tip).toBe('a / v: 5 u (2 u – 8 u)');
});

test('valueFormat writes the tooltips of a histogram, a box plot and a candlestick', () => {
  const tipOfChart = (make: (el: HTMLElement) => unknown) => {
    const el = host();
    make(el);
    return textsOf(el)[1];
  };
  expect(
    tipOfChart(el =>
      histogramChart(el, {
        width: 300,
        height: 200,
        margin: ZERO,
        animate: false,
        data: [0.1, 0.2, 0.6],
        bins: [0, 0.5, 1],
        xAxis: { format: { style: 'percent' }, valueFormat: { style: 'percent', minimumFractionDigits: 1 } },
        yAxis: { valueFormat: v => `${v} rows` },
      }),
    ),
  ).toBe('0.0% – 50.0% · count: 2 rows');
  expect(
    tipOfChart(el =>
      boxPlotChart(el, {
        ...BOX,
        data: [1, 2, 3].map(v => ({ t: 'a', v })),
        x: 't',
        y: 'v',
        yAxis: { format: v => `${v} t`, valueFormat: v => `${v} u` },
      }),
    ),
  ).toContain('2 u');
  const candle = tipOfChart(el =>
    candlestickChart(el, {
      ...BOX,
      data: [{ day: '2026-11-01', open: 1, high: 2, low: 0, close: 1.5 }],
      yAxis: { format: v => `${v} t`, valueFormat: v => `${v} u` },
    }),
  );
  expect(candle).toContain('1.5 u');
  expect(candle).not.toContain(' t');
});

test("xAxis.valueFormat writes a candlestick's x of numbers or dates in the tooltip and table, and update() takes it back", () => {
  const el = host();
  const rows = [1, 2].map(n => ({ n, open: 1, high: 3, low: 0, close: 2 }));
  const c = (candlestickChart as unknown as Loose)(el, {
    ...A11Y_BOX,
    data: rows,
    x: 'n',
    table: true,
    xAxis: { valueFormat: (v: number) => `#${v}` },
  });
  expect(textsOf(el)[1]).toMatch(/^#[12] · open 1/);
  viewData(el).click();
  const shown = () => dataOf(el)!.body.map(r => r[0]);
  expect(shown()).toEqual(['#1', '#2']);
  c.update({ xAxis: {} });
  expect(shown()).toEqual(['1', '2']);
  c.update({
    data: rows.map(r => ({ ...r, n: new Date(FALL[0]! + r.n * DAY_MS) })),
    xAxis: { valueFormat: (v: number) => `t${v - FALL[0]!}` },
  });
  expect(shown()).toEqual([`t${DAY_MS}`, `t${2 * DAY_MS}`]);
  c.update({ data: rows.map(r => ({ ...r, n: `c${r.n}` })) });
  expect(shown()).toEqual(['c1', 'c2']);
});

test("yAxis.valueFormat writes a histogram's cumulative share, which stays a percent without it, and leaves a running count's share a percent", () => {
  const shares = (cumulative: 'share' | true, yAxis?: object) => {
    const el = host();
    histogramChart(el, {
      ...A11Y_BOX,
      data: [0.1, 0.2, 0.6],
      bins: [0, 0.5, 1],
      cumulative,
      table: true,
      yAxis,
    });
    const tip = textsOf(el)[1];
    viewData(el).click();
    return [tip, ...dataOf(el)!.body.map(r => r.slice(1).join(' '))];
  };
  const fraction = (v: number) => v.toFixed(3);
  const custom = shares('share', { valueFormat: fraction });
  expect(custom.slice(1)).toEqual(['2 0.667', '3 1.000']);
  expect(custom[0]).toEqual(expect.stringMatching(/: \d, (0\.667|1\.000)$/));
  expect(shares('share').slice(1)).toEqual(['2 66.67%', '3 100%']);
  expect(shares('share', { format: fraction }).slice(1)).toEqual(['2 66.67%', '3 100%']);
  expect(shares(true, { valueFormat: (v: number) => `${v} rows` }).slice(1)).toEqual([
    '2 rows 66.67%',
    '3 rows 100%',
  ]);
});

test('valueFormat as options throws on dates and categories at build and at update; a function there is ignored', () => {
  const options = { valueFormat: { style: 'percent' } } as const;
  const dated = days(2, i => ({ v: i }));
  expect(() => lineChart.spec({ data: dated, xAxis: options })).toThrow(
    'lineChart: xAxis.valueFormat as options does not apply to dates',
  );
  expect(() => barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', xAxis: options })).toThrow(
    'barChart: xAxis.valueFormat as options does not apply to categories',
  );
  expect(() =>
    barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', horizontal: true, yAxis: options }),
  ).toThrow('barChart: yAxis.valueFormat as options does not apply to categories');
  expect(() =>
    lineChart.spec({ data: SHARES, x: 'n', y: 'v', yAxis: { valueFormat: { style: 'money' } as never } }),
  ).toThrow('lineChart: yAxis.valueFormat takes options Intl.NumberFormat accepts');
  const el = host();
  const c = barChart(el, {
    ...BOX,
    data: [{ c: 'a', v: 1 }],
    x: 'c',
    y: 'v',
    xAxis: { valueFormat: v => `#${v}` },
  });
  expect(textsOf(el)[1]).toBe('a / v: 1');
  const line = host();
  const l = (lineChart as unknown as Loose)(line, { ...BOX, data: SHARES, x: 'n', y: 'v', xAxis: options });
  expect(() => l.update({ data: dated, x: 'date' })).toThrow(
    'lineChart: xAxis.valueFormat as options does not apply to dates',
  );
  expect(() => c.update({ xAxis: options })).toThrow(
    'barChart: xAxis.valueFormat as options does not apply to categories',
  );
});

test('tooltip options on lineChart replace the text they give and keep the rest, and { prefix } goes before the title', () => {
  const tipAt = (tooltip: object, x = 1000) => {
    const el = host();
    const c = lineChart(el, { ...BOX, legend: false, data: THOUSANDS, x: 'n', y: ['a', 'b'], tooltip });
    hover(el, internalsOf(c).xPx(x), 50);
    return tipRows(el);
  };
  expect(tipAt({})).toEqual(['1000', 'a: 1', 'b: 4']);
  expect(tipAt({ mode: 'x', title: { prefix: 'N: ' } })).toEqual(['N: 1000', 'a: 1', 'b: 4']);
  expect(tipAt({ title: { prefix: '' } })).toEqual(['1000', 'a: 1', 'b: 4']);
  expect(tipAt({ title: (x: number, category?: string) => `x=${x} ${category}` })).toEqual([
    'x=1000 undefined',
    'a: 1',
    'b: 4',
  ]);
  expect(
    tipAt({ value: (y: number, axis: string, label: string) => (label === 'b' ? null : `${y} ${axis}`) }),
  ).toEqual(['1000', 'a: 1 y']);
  expect(tipAt({}, 2000)).toEqual(['2000', 'a: 2', 'b: –']);
  expect(tipAt({ missing: 'none' }, 2000)).toEqual(['2000', 'a: 2', 'b: none']);
  expect(tipAt({ missing: '' }, 2000)).toEqual(['2000', 'a: 2', 'b: ']);
  expect(tipAt({ missing: null }, 2000)).toEqual(['2000', 'a: 2']);
  const sum = (_: number, series: TooltipSeries[]) => [
    { label: 'sum', value: String(series.reduce((s, r) => s + (r.y ?? 0), 0)) },
  ];
  expect(tipAt({ after: sum }, 2000)).toEqual(['2000', 'a: 2', 'b: –', 'sum: 2']);
  expect(tipAt({ after: () => 'not a list' })).toEqual(['1000', 'a: 1', 'b: 4']);
  expect(tipAt({ snap: () => 3000 })).toEqual(['3000', 'a: 3', 'b: 6']);
  expect(tipAt({ snap: () => 3000, reach: 0 })).toEqual([]);
});

test('a snap that rounds x reads the nearest row between rows: its own values, a gap as missing and a total of those values alone', () => {
  const el = host();
  const data = [
    { d: 1, a: 2, b: 4 },
    { d: 2, a: 4, b: null },
    { d: 3, a: 6, b: 8 },
  ];
  const total = (_: number, series: TooltipSeries[]) => [
    { label: 'Total', value: String(series.reduce((s, r) => s + (r.y ?? 0), 0)) },
  ];
  const tooltip = { title: { prefix: 'Day ' }, snap: Math.round, missing: 'offline', after: total };
  const c = lineChart(el, { ...BOX, legend: false, data, x: 'd', y: ['a', 'b'], tooltip });
  const at = (x: number) => (hover(el, internalsOf(c).xPx(x), 50), tipRows(el));
  expect(at(1.4)).toEqual(['Day 1', 'a: 2', 'b: 4', 'Total: 6']);
  expect(at(1.6)).toEqual(['Day 2', 'a: 4', 'b: offline', 'Total: 4']);
  expect(at(2.5)).toEqual(['Day 3', 'a: 6', 'b: 8', 'Total: 14']);
});

test("a title given to a combo's text x gets the column and its category; a cumulative line's own rows still read under it", () => {
  const valueFormat = vi.fn((v: number) => `#${v}`);
  const el = host();
  const c = comboChart(el, {
    ...BOX,
    data: [
      { t: 'p', v: 1 },
      { t: 'q', v: 2 },
    ],
    x: 't',
    bars: 'v',
    tooltip: { title: (x, category) => `${x} ${category}` },
  });
  hover(el, internalsOf(c).xPx(1) + 1, 50);
  expect(tipRows(el)).toEqual(['1 q', 'v: 2']);
  const long = host();
  lineChart(long, {
    data: [
      { x: 1, s: 'a', v: 1 },
      { x: 3, s: 'a', v: 1 },
      { x: 1, s: 'b', v: 1 },
      { x: 2, s: 'b', v: 2 },
      { x: 3, s: 'b', v: 3 },
    ],
    x: 'x',
    y: 'v',
    series: 's',
    cumulative: true,
    ...BOX,
    xAxis: { valueFormat },
    tooltip: { title: x => `at ${x}` },
  });
  valueFormat.mockClear();
  hover(long, 55, 50);
  expect(tipRows(long)).toEqual(['at 2', 'a: 1.5', 'b: 3 (+2)']);
  expect(valueFormat).not.toHaveBeenCalled();
});

test('tooltip options given as a class instance are called on it, at build and after update(), and a continuous title gets x alone', () => {
  class Unit {
    constructor(
      readonly unit: string,
      readonly at: number,
    ) {}
    title(...args: unknown[]) {
      return `${String(args[0])}${this.unit} ${args.length}`;
    }
    value(y: number) {
      return `${y}${this.unit}`;
    }
    snap() {
      return this.at;
    }
    after() {
      return [{ label: 'unit', value: this.unit }];
    }
  }
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    legend: false,
    data: THOUSANDS,
    x: 'n',
    y: 'a',
    tooltip: new Unit('u', 3000),
  });
  hover(el, internalsOf(c).xPx(1000), 50);
  expect(tipRows(el)).toEqual(['3000u 1', 'a: 3u', 'unit: u']);
  c.update({ tooltip: new Unit('m', 2000) });
  hover(el, internalsOf(c).xPx(1000), 50);
  expect(tipRows(el)).toEqual(['2000m 1', 'a: 2m', 'unit: m']);
  class Text {
    readonly mark = '!';
    text(label: string) {
      return label + this.mark;
    }
  }
  const dots = linkedScatterOf(sync(), { tooltip: new Text() });
  hover(dots, 30, 60);
  expect(tipRows(dots)).toEqual(['y!']);
});

test('each kind takes the tooltip modes of its text and throws on the others, at build and at update()', () => {
  const rows = [{ t: 'p', v: 1 }];
  const byX = [
    [lineChart, { x: 't', y: 'v' }],
    [areaChart, { x: 't', y: 'v' }],
    [comboChart, { x: 't', lines: 'v' }],
  ] as const;
  for (const [chart, props] of byX) {
    const spec = (tooltip: object) => () =>
      (chart.spec as (p: object) => unknown)({ data: rows, ...props, tooltip });
    for (const taken of [
      {},
      { mode: 'x' },
      { title: { prefix: 'N: ' }, value: String, snap: Number, after: () => [] },
    ])
      expect(spec(taken)).not.toThrow();
    expect(spec({ mode: 'nearest' })).toThrow(
      /Chart: tooltip: mode 'nearest' does not apply, as the tooltip reads by x$/,
    );
    expect(spec({ text: String })).toThrow(/Chart: tooltip: text does not apply, as the tooltip reads by x$/);
    expect(spec({ mode: 'x', text: String })).toThrow(
      'tooltip: text does not apply, as the tooltip reads by x',
    );
  }
  const bars = (tooltip: object) => () => barChart.spec({ data: rows, x: 't', y: 'v', tooltip } as never);
  for (const taken of [
    {},
    { mode: 'x' },
    { title: { prefix: 'N: ' }, value: String, snap: Number, after: () => [], missing: null },
    { mode: 'nearest' },
    { text: String },
    { mode: 'nearest', text: String, reach: 5, missing: null },
  ])
    expect(bars(taken)).not.toThrow();
  expect(bars({ mode: 'x', text: String })).toThrow(
    'barChart: tooltip: text does not apply, as the tooltip reads by x',
  );
  for (const k of ['title', 'value', 'snap', 'after']) {
    expect(bars({ mode: 'nearest', [k]: String })).toThrow(
      `barChart: tooltip: ${k} does not apply, as the tooltip shows what is nearest`,
    );
    expect(bars({ text: String, [k]: String })).toThrow(
      `barChart: tooltip: ${k} does not apply, as the tooltip shows what is nearest`,
    );
  }
  const nearest = [
    [scatterChart, { x: 'v', y: 'v' }],
    [pieChart, { label: 't', value: 'v' }],
    [histogramChart, { x: 'v' }],
  ] as const;
  for (const [chart, props] of nearest) {
    const spec = (tooltip: object) => () =>
      (chart.spec as (p: object) => unknown)({ data: rows, ...props, tooltip });
    for (const taken of [
      {},
      { mode: 'nearest' },
      { text: String },
      { mode: 'nearest', text: String, reach: 5, missing: null },
    ])
      expect(spec(taken)).not.toThrow();
    expect(spec({ mode: 'x' })).toThrow(
      "tooltip: mode 'x' does not apply, as the tooltip shows what is nearest",
    );
    for (const k of ['title', 'value', 'snap', 'after'])
      expect(spec({ mode: 'nearest', [k]: String })).toThrow(
        `tooltip: ${k} does not apply, as the tooltip shows what is nearest`,
      );
    expect(spec({ title: { prefix: 'N: ' } })).toThrow(
      'tooltip: title does not apply, as the tooltip shows what is nearest',
    );
  }
  const el = host();
  const c = lineChart(el, { ...BOX, data: THOUSANDS, x: 'n', y: 'a' });
  const { chart } = c;
  expect(() => c.update({ tooltip: { mode: 'nearest' } as never })).toThrow(
    "lineChart: tooltip: mode 'nearest' does not apply, as the tooltip reads by x",
  );
  expect(() => c.update({ tooltip: { reach: -1 } })).toThrow('lineChart: tooltip: reach takes 0 or more');
  expect(c.chart).toBe(chart);
  hover(el, internalsOf(c).xPx(1000), 50);
  expect(tipRows(el)).toEqual(['1000', 'a: 1']);
});

test('a wrong tooltip option throws with the chart and the option named', () => {
  const spec = (tooltip: unknown) => () =>
    lineChart.spec({ data: THOUSANDS, x: 'n', y: 'a', tooltip: tooltip as never });
  expect(spec(null)).not.toThrow();
  for (const wrong of ['x', 1, [], () => ''])
    expect(spec(wrong)).toThrow('lineChart: tooltip takes true, false or an object');
  expect(spec({ mode: 'y' })).toThrow("lineChart: tooltip: mode takes 'x' or 'nearest'");
  for (const title of ['N', { prefix: 1 }, {}])
    expect(spec({ title })).toThrow('lineChart: tooltip: title takes a function or { prefix }');
  for (const k of ['value', 'snap'])
    expect(spec({ [k]: 'v' })).toThrow(`lineChart: tooltip: ${k} takes a function`);
  expect(() => pieChart.spec({ data: [1], tooltip: { text: 'v' as never } })).toThrow(
    'pieChart: tooltip: text takes a function',
  );
  for (const reach of [-1, Number.NaN, '5'])
    expect(spec({ reach })).toThrow('lineChart: tooltip: reach takes 0 or more');
  expect(spec({ reach: 0 })).not.toThrow();
  expect(spec({ reach: Infinity })).not.toThrow();
  expect(spec({ missing: 0 })).toThrow('lineChart: tooltip: missing takes a string or null');
  expect(spec({ after: [] })).toThrow('lineChart: tooltip: after takes a function');
});

test('tooltip: {} reads as true, and update() lays options on and takes them off, the box at rest following, with no new marks', () => {
  const el = host();
  const c = lineChart(el, { ...BOX, data: THOUSANDS, x: 'n', y: 'a', tooltip: {} });
  hover(el, internalsOf(c).xPx(1000), 50);
  expect(tipRows(el)).toEqual(['1000', 'a: 1']);
  const { chart } = c;
  const spy = vi.spyOn(chart, 'update');
  c.update({ tooltip: { title: { prefix: 'N: ' }, value: y => `${y} u` } });
  expect(tipRows(el)).toEqual(['N: 1000', 'a: 1 u']);
  c.update({ tooltip: true });
  expect(tipRows(el)).toEqual(['1000', 'a: 1']);
  c.update({ tooltip: { missing: null, snap: () => 2000 } });
  expect(tipRows(el)).toEqual(['2000', 'a: 2']);
  c.update({ tooltip: undefined });
  expect(tipRows(el)).toEqual(['1000', 'a: 1']);
  expect(c.chart).toBe(chart);
  expect(spy).not.toHaveBeenCalled();
});

test('an update() of a tooltip function alone re-reads the box at rest, the live region and the open table, and keeps the chart', async () => {
  const el = host();
  const props = { ...A11Y_BOX, data: SHARES, x: 'n', y: 'v', table: true } as const;
  const c = lineChart(el, { ...props, tooltip: { value: v => `${v}!` } });
  hover(el, internalsOf(c).xPx(1), 100);
  expect(tipRows(el)).toEqual(['1', 'v: 0.873!']);
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['0.873!', '0.2!', '0.5!']);
  const { chart } = c;
  const spy = vi.spyOn(chart, 'update');
  c.update({ tooltip: { value: v => `${v}?` } });
  expect(c.chart).toBe(chart);
  expect(spy).not.toHaveBeenCalled();
  expect(tipRows(el)).toEqual(['1', 'v: 0.873?']);
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['0.873?', '0.2?', '0.5?']);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)[1]).toMatch(/^v: [\d.]+\?$/);
});

test('format as Intl options: percent, compact and currency, in en-US without a locale, on every axis that takes numbers', () => {
  const y = (format: Intl.NumberFormatOptions, locale?: string) =>
    lineChart.spec({ data: PRICED, x: 'n', y: 'v', locale, yAxis: { format } }).y!.format!;
  const percent = y({ style: 'percent' });
  expect([0, 0.075, -0.5, 1.25].map(percent)).toEqual(['0%', '8%', '-50%', '125%']);
  expect(y({ notation: 'compact' })(1_234_567)).toBe('1.2M');
  expect(y({ style: 'currency', currency: 'EUR' })(1234.5)).toBe('€1,234.50');
  expect(y({ style: 'currency', currency: 'EUR' }, 'de-DE')(-1234.5)).toBe(
    new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(-1234.5),
  );
  expect(y({})(1234.5678)).toBe('1,234.568');
  const options = { format: { style: 'percent' } } as const;
  const half = (a: Axis | undefined) => a!.format!(0.5);
  expect(half(scatterChart.spec({ data: [{ a: 0.5, b: 1 }], x: 'a', y: 'b', xAxis: options }).x)).toBe('50%');
  expect(half(lineChart.spec({ data: PRICED, x: 'n', y: 'v', yAxis: { ...options, scale: 'log' } }).y)).toBe(
    '50%',
  );
  const twin = lineChart.spec({ data: [{ n: 1, v: 2, w: 3 }], x: 'n', y: 'v', y2: 'w', y2Axis: options });
  expect([half(twin.y2), twin.y!.format]).toEqual(['50%', undefined]);
  const lying = barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', horizontal: true, xAxis: options });
  expect(half(lying.x)).toBe('50%');
  for (const spec of [
    histogramChart.spec({ data: [1, 2], yAxis: options }),
    boxPlotChart.spec({
      data: [
        { t: 'a', v: 1 },
        { t: 'a', v: 2 },
      ],
      x: 't',
      y: 'v',
      yAxis: options,
    }),
    candlestickChart.spec({
      data: [{ day: '2026-11-01', open: 1, high: 2, low: 0, close: 1 }],
      yAxis: options,
    }),
  ])
    expect(half(spec.y)).toBe('50%');
});

test("a histogram's bin edges and counts in the tooltip take format options", () => {
  const el = host();
  histogramChart(el, {
    width: 300,
    height: 200,
    margin: ZERO,
    animate: false,
    data: [0.1, 0.2, 0.6],
    bins: [0, 0.5, 1],
    xAxis: { format: { style: 'percent' } },
    yAxis: { format: { minimumFractionDigits: 1 } },
  });
  hover(el, 75, 195);
  expect(tipRows(el)![0]).toBe('0% – 50% · count: 2.0');
});

test('barChart text takes Intl options, in the locale, else in en-US', () => {
  const data = [
    { c: 'a', p: 1234.5 },
    { c: 'b', p: -3 },
  ];
  const usd = { style: 'currency', currency: 'USD' } as const;
  const texts = (props: object) => {
    const el = host();
    barChart(el, { ...TEXT_BOX, data, x: 'c', y: 'p', text: { format: usd }, ...props });
    return barTexts(el).map(l => l.text);
  };
  expect(texts({})).toEqual(['$1,234.50', '-$3.00']);
  const inDe = new Intl.NumberFormat('de-DE', usd);
  const de = (v: number) => inDe.format(v);
  expect(texts({ locale: 'de-DE' })).toEqual([de(1234.5), de(-3)]);
  expect(texts({ yAxis: { format: (v: number) => `${v}%` } })).toEqual(['$1,234.50', '-$3.00']);
  expect(() => barChart.spec({ data, x: 'c', y: 'p', text: { format: { style: 'currency' } } })).toThrow(
    'barChart: text.format takes options Intl.NumberFormat accepts',
  );
});

test('barChart text throws at build with rows and without, and on update, for a number-format key, another key and each wrong value, the chart left as it was', () => {
  const { spec } = barChart as unknown as { spec: (p: object) => unknown };
  const props = { ...TEXT_BOX, data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', text: true };
  for (const [text, message] of [
    [{ maximumFractionDigits: 1 }, 'text takes number-format options under format'],
    [{ style: 'percent', at: 'cap' }, 'text takes number-format options under format'],
    [Object.create({ notation: 'compact' }), 'text takes number-format options under format'],
    [
      Object.defineProperty({}, 'style', { value: 'percent' }),
      'text takes number-format options under format',
    ],
    [
      Object.create(Object.defineProperty({}, 'notation', { value: 'compact' })),
      'text takes number-format options under format',
    ],
    [
      Object.defineProperty({}, 'currency', {
        enumerable: true,
        get: () => {
          throw new Error('read');
        },
      }),
      'text takes number-format options under format',
    ],
    [{ colour: 1 }, 'text.colour is not an option'],
    [{ format: 'percent' }, 'text.format takes a function or number-format options'],
    [{ format: 2 }, 'text.format takes a function or number-format options'],
    [{ at: 'top' }, "text.at takes 'end' or 'cap'"],
    ...[91, -90.5, NaN, Infinity, '45'].map(rotate => [{ rotate }, 'text.rotate takes -90 to 90'] as const),
    [{ overlap: 'hide' }, "text.overlap takes 'drop'"],
    [{ overlap: false }, "text.overlap takes 'drop'"],
    ...['bad', 1, -1, [], [{ format: { style: 'percent' } }], Symbol('s')].map(
      text => [text, 'text takes true, false, a function or { format, at, rotate, overlap }'] as const,
    ),
  ] as const) {
    const wrong = new RegExp(`^barChart: ${message.replace(/[.(){}]/g, '\\$&')}$`);
    expect(() => spec({ ...props, text }), message).toThrow(wrong);
    expect(() => spec({ text }), message).toThrow(wrong);
    for (const data of [props.data, []]) {
      const el = host();
      const c = (barChart as unknown as Loose)(el, { ...props, data });
      const [before, chart] = [el.innerHTML, c.chart];
      expect(() => c.update({ text }), message).toThrow(wrong);
      expect([el.innerHTML, c.chart]).toEqual([before, chart]);
    }
  }
  for (const text of [{}, { at: 'end' }, { at: 'cap' }, { rotate: -90 }, { rotate: 90 }, { overlap: 'drop' }])
    expect(() => spec({ ...props, text })).not.toThrow();
});

test('barChart text that is falsy draws no labels at build and on update, as 0.17 did', () => {
  for (const text of ['', 0, -0, NaN, 0n, false, null, undefined]) {
    const el = host();
    const c = (barChart as unknown as Loose)(el, {
      ...TEXT_BOX,
      data: [{ c: 'a', v: 3 }],
      x: 'c',
      y: 'v',
      text,
    });
    expect(barTexts(el), String(text)).toEqual([]);
    c.update({ text: true });
    expect(barTexts(el).map(l => l.text)).toEqual(['3']);
    c.update({ text });
    expect(barTexts(el), String(text)).toEqual([]);
  }
});

test('barChart text: an object writes as true does, its format a function of the value alone or number-format options', () => {
  const data = [
    { c: 'a', p: 1234.5 },
    { c: 'b', p: 0.25 },
  ];
  const texts = (text: object) => {
    const el = host();
    barChart(el, {
      ...TEXT_BOX,
      data,
      x: 'c',
      y: 'p',
      yAxis: { format: (v: number) => `y${v}` },
      text,
    } as never);
    return barTexts(el).map(l => l.text);
  };
  expect(texts({})).toEqual(['y1234.5', 'y0.25']);
  const seen: unknown[][] = [];
  expect(texts({ format: (...a: unknown[]) => (seen.push(a), `f${String(a[0])}`) })).toEqual([
    'f1234.5',
    'f0.25',
  ]);
  expect(seen).toEqual([[1234.5], [0.25]]);
  expect(texts({ format: { maximumFractionDigits: 0 } })).toEqual(['1,235', '0']);
});

/** A bar chart whose plot fills it, with its labels each 'level' or the turn it is written at. */
const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };
const stepIn = (el: HTMLElement) => labelsIn(el).map(d => d.style.transform || 'level');
const crowdBars = (props: object) => {
  const el = uiHost();
  const c = (barChart as unknown as Loose)(el, {
    ...TEXT_BOX,
    margin: NO_MARGIN,
    x: 'c',
    y: 'v',
    text: true,
    ...props,
  });
  return { el, c, step: () => stepIn(el) };
};
const fourOf = (v: number | number[]) =>
  ['a', 'b', 'c', 'd'].map((c, i) => ({ c, v: Array.isArray(v) ? v[i]! : v }));
const each = (n: number, form: string) => Array.from({ length: n }, () => form);

test('barChart labels have no memory: resized down and up through level, turned and none, each as a chart mounted at that size', () => {
  // "1,234" and the end "2,000" are 35 px: level on a 50 px step, turned on 25, none on 10.
  const props = { data: fourOf(1234), yAxis: { domain: [0, 2000] } };
  const fresh = (width: number) => crowdBars({ ...props, width }).step();
  const steps = { 200: each(4, 'level'), 100: each(4, 'rotate(-90deg)'), 40: [] };
  for (const [width, step] of Object.entries(steps)) expect(fresh(+width), width).toEqual(step);
  const { c, step } = crowdBars({ ...props, width: 200 });
  for (const width of [100, 40, 100, 200]) {
    c.update({ width });
    expect(step(), String(width)).toEqual(fresh(width));
  }
});

test("barChart labels in a built-in format are measured with the value axis' ends: a value within them keeps the step, the domain moves it", () => {
  // A step of 40 px: "5,000" (35 px) fits, the end "10,000" (42 px) does not.
  const { c, step } = crowdBars({ width: 160, data: fourOf(5000), yAxis: { domain: [0, 10000] } });
  expect(step()).toEqual(each(4, 'rotate(-90deg)'));
  c.update({ data: fourOf([5000, 9999, 5000, 5000]) });
  expect(step()).toEqual(each(4, 'rotate(-90deg)'));
  c.update({ yAxis: { domain: [0, 9999] } });
  expect(step()).toEqual(each(4, 'level'));
  // With a function only the labels written are measured.
  const own = crowdBars({
    width: 160,
    data: fourOf(5000),
    yAxis: { domain: [0, 10000] },
    text: { format: String },
  });
  expect(own.step()).toEqual(each(4, 'level'));
});

test('barChart labels in a compact format turn together once one written inside the domain is wider than the end, none dropped', () => {
  const [end, inner] = [textWidth('10K'), textWidth('9.99K')];
  expect(end).toBeLessThan(inner);
  const width = 4 * ((end + inner) / 2);
  const { c, step } = crowdBars({
    width,
    data: fourOf(5000),
    yAxis: { domain: [0, 10000] },
    text: { format: { notation: 'compact', maximumFractionDigits: 2 } },
  });
  expect(step()).toEqual(each(4, 'level'));
  c.update({ data: fourOf([5000, 9990, 5000, 5000]) });
  expect(step()).toEqual(each(4, 'rotate(-90deg)'));
});

test('barChart labels below zero are measured with the wider end of the domain, "-1,000"', () => {
  const props = { width: 120, data: fourOf(-5), yAxis: { domain: [-1000, 0] } };
  expect(crowdBars(props).step()).toEqual(each(4, 'rotate(-90deg)'));
  expect(crowdBars({ ...props, text: { format: String } }).step()).toEqual(each(4, 'level'));
});

test("barChart stacked totals below zero: the minus sign of the domain's end turns the set where the end without it fits", () => {
  const [plain, signed] = [textWidth('1,000'), textWidth('-1,000')];
  expect(plain).toBeLessThan(signed);
  const stacked = (domain: number[], sign: number) =>
    crowdBars({
      width: 4 * ((plain + signed) / 2),
      data: ['a', 'b', 'c', 'd'].map(c => ({ c, v: 2 * sign, w: 3 * sign })),
      y: ['v', 'w'],
      stack: true,
      yAxis: { domain },
    }).step();
  expect(stacked([-1000, 0], -1)).toEqual(each(4, 'rotate(-90deg)'));
  expect(stacked([0, 1000], 1)).toEqual(each(4, 'level'));
});

test("barChart labels in a high-precision built-in format are measured without the float error of reading the ends back from the plot's edges", () => {
  // "11" and "5" fit a 30 px slot; 11 read back from the plot's edge as 10.999999999999998 would not.
  for (const [domain, v] of [
    [[0, 11], 5],
    [[-11, 0], -5],
    [[-4, 7], 5],
  ] as const)
    for (const top of [0, 7]) {
      const { step } = crowdBars({
        width: 120,
        height: 100 + top,
        margin: { ...NO_MARGIN, top },
        data: fourOf(v),
        yAxis: { domain },
        text: { format: { maximumFractionDigits: 16 } },
      });
      expect(step(), `${domain.join()} ${top}`).toEqual(each(4, 'level'));
    }
  for (const end of [9, 0.9, 90, 9.9, 99.99, 8.1, 0.81, 999.9])
    for (const [height, top] of [
      [100, 0],
      [137, 7],
      [251, 3],
      [313, 11],
    ])
      for (const sign of [1, -1]) {
        const { step } = crowdBars({
          width: 200,
          height,
          margin: { ...NO_MARGIN, top },
          data: fourOf((sign * end) / 2),
          yAxis: { domain: sign > 0 ? [0, end] : [-end, 0] },
          text: { format: { maximumFractionDigits: 16 } },
        });
        expect(textWidth(String(-end))).toBeLessThanOrEqual(50);
        expect(step(), `${sign * end} ${height} ${top}`).toEqual(each(4, 'level'));
      }
  // An end of 13 significant digits is its own, not float error: "1.000000000001" does not fit, and the labels turn.
  expect(textWidth('1.000000000001')).toBeGreaterThan(30);
  for (const [domain, v] of [
    [[0, 1.000000000001], 0.5],
    [[-1.000000000001, 0], -0.5],
  ] as const)
    for (const top of [0, 7]) {
      const { step } = crowdBars({
        width: 120,
        height: 100 + top,
        margin: { ...NO_MARGIN, top },
        data: fourOf(v),
        yAxis: { domain },
        text: { format: { maximumFractionDigits: 12 } },
      });
      expect(step(), `${domain.join()} ${top}`).toEqual(each(4, 'rotate(-90deg)'));
    }
});

test("barChart text: true with an axis' format as number-format options measures that axis' ends, on y, on y2 and after update()", () => {
  const [inner, end] = [textWidth('5K'), textWidth('10K')];
  expect(inner).toBeLessThan(end);
  const width = 4 * ((inner + end) / 2);
  const compact = { domain: [0, 10000], format: { notation: 'compact' } };
  expect(crowdBars({ width, data: fourOf(5000), yAxis: compact }).step()).toEqual(each(4, 'rotate(-90deg)'));
  const { c, step } = crowdBars({ width, data: fourOf(5000), yAxis: { ...compact, domain: [0, 9000] } });
  expect(step()).toEqual(each(4, 'level'));
  c.update({ yAxis: { domain: [0, 10000], format: { notation: 'compact', maximumFractionDigits: 0 } } });
  expect(step()).toEqual(each(4, 'rotate(-90deg)'));
  const onY2 = crowdBars({
    // A dodge of two: 0.8 of the step over two.
    width: 2.5 * width,
    data: ['a', 'b', 'c', 'd'].map(c => ({ c, v: 1, w: 5000 })),
    y2: 'w',
    yAxis: { domain: [0, 10] },
    y2Axis: compact,
  });
  expect(onY2.step()).toEqual(each(8, 'rotate(-90deg)'));
});

test("barChart text: true through the axis' formatter: the labels' layout calls it with no value no bar has", () => {
  const seen = (overlap?: 'drop') => {
    const values: number[] = [];
    crowdBars({
      width: 120,
      data: fourOf([1, 2, 3, 4]),
      yAxis: { domain: [0, 7.5], format: (v: number) => (values.push(v), `${v} units`) },
      text: overlap ? { overlap } : true,
    });
    return new Set(values);
  };
  expect(seen()).toEqual(seen('drop'));
  expect(seen().has(7.5)).toBe(false);
});

test('barChart bars on y and on y2 take one step: the wide labels of y2 turn those of y too', () => {
  const { step } = crowdBars({
    width: 240,
    data: ['a', 'b', 'c', 'd'].map(c => ({ c, v: 5, w: 50000 })),
    y: 'v',
    y2: 'w',
    yAxis: { domain: [0, 10] },
    y2Axis: { domain: [0, 100000] },
  });
  expect(step()).toEqual(each(8, 'rotate(-90deg)'));
});

test('barChart text.rotate 0 fixes the angle: crowded level labels are none, not turned', () => {
  const props = { width: 100, data: fourOf(1234), yAxis: { domain: [0, 2000] } };
  expect(crowdBars(props).step()).toEqual(each(4, 'rotate(-90deg)'));
  expect(crowdBars({ ...props, text: { rotate: 0 } }).step()).toEqual([]);
});

test('barChart update() to fewer bars goes back to level', () => {
  const data = Array.from({ length: 8 }, (_, i) => ({ c: `c${i}`, v: 1234 }));
  const { c, step } = crowdBars({ width: 200, data, yAxis: { domain: [0, 2000] } });
  expect(step()).toEqual(each(8, 'rotate(-90deg)'));
  c.update({ data: data.slice(0, 2) });
  expect(step()).toEqual(each(2, 'level'));
});

test("barChart labels that would leave the chart's top are written inside their bars, level and turned", () => {
  for (const [width, form] of [
    [400, 'level'],
    [100, 'rotate(-90deg)'],
  ] as const) {
    const { el, step } = crowdBars({ width, data: fourOf(2000), yAxis: { domain: [0, 2000] } });
    expect(step()).toEqual(each(4, form));
    const root = el.firstElementChild!.getBoundingClientRect();
    for (const d of labelsIn(el)) {
      const r = d.getBoundingClientRect();
      expect(r.top - root.top, form).toBeGreaterThanOrEqual(0);
      expect(r.bottom - root.top, form).toBeLessThanOrEqual(300);
    }
  }
});

test("the loupe's values on a lying group take no part in the chart's step: the chart writes none, the loupe its own", async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: Array.from({ length: 12 }, (_, j) => ({ c: 'a', s: `s${j}`, v: 30 })),
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    text: true,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 40] },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  expect(labelsIn(el)).toEqual([]);
  hover(el, chart.xPx(10), chart.yPx(0));
  await nextFrame();
  const box = loupeBox(el)!;
  expect([...box.querySelectorAll('div')].filter(d => d.style.textAlign === 'center').length).toBeGreaterThan(
    0,
  );
  el.remove();
});

/** A bar chart drawn from its spec, with the chart's internals to read its scales by. */
const capChart = (props: object) => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    ...TEXT_BOX,
    x: 'c',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi' },
    ...props,
  } as never);
  plot(el, { ...spec, use: [...spec.use!, c => ((chart = c), { destroy() {} })] });
  const [label] = labelsIn(el);
  return { chart, label: label! };
};
const labelsIn = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(
    d => !d.children.length && d.style.lineHeight === '16px' && d.style.position === 'absolute',
  );
const boxOf = (d: HTMLElement) => {
  const [l, t, w] = [d.style.left, d.style.top, d.style.width].map(parseFloat) as [number, number, number];
  return { l, t, r: l + w, b: t + 16 };
};

test("barChart text at 'cap' writes the label beyond the error bar's end farther from zero, upright and lying, either sign", () => {
  const cap = { at: 'cap' } as const;
  const up = capChart({ data: [{ c: 'a', v: 5, lo: 3, hi: 8 }], yAxis: { domain: [0, 10] }, text: cap });
  expect(boxOf(up.label).b).toBeCloseTo(Math.round(up.chart.yPx(8)), 5);
  const down = capChart({
    data: [{ c: 'a', v: -5, lo: -8, hi: -3 }],
    yAxis: { domain: [-10, 0] },
    text: cap,
  });
  expect(boxOf(down.label).t).toBeCloseTo(Math.round(down.chart.yPx(-8)), 5);
  const right = capChart({
    data: [{ c: 'a', v: 5, lo: 3, hi: 8 }],
    horizontal: true,
    xAxis: { domain: [0, 10] },
    text: cap,
  });
  expect([right.label.style.textAlign, boxOf(right.label).l]).toEqual([
    'center',
    Math.round(right.chart.xPx(8)) + 4,
  ]);
  const left = capChart({
    data: [{ c: 'a', v: -5, lo: -8, hi: -3 }],
    horizontal: true,
    xAxis: { domain: [-10, 0] },
    text: cap,
  });
  expect(boxOf(left.label).r).toBeCloseTo(Math.round(left.chart.xPx(-8)) - 4, 5);
});

test("barChart text at 'cap' on one series stacked writes beyond the error bar, as unstacked, upright and lying", () => {
  const data = [{ c: 'a', v: 5, lo: 3, hi: 8 }];
  const up = capChart({ data, stack: true, yAxis: { domain: [0, 10] }, text: { at: 'cap' } });
  expect(boxOf(up.label).b).toBeCloseTo(Math.round(up.chart.yPx(8)), 5);
  const right = capChart({
    data,
    stack: true,
    horizontal: true,
    xAxis: { domain: [0, 10] },
    text: { at: 'cap' },
  });
  expect(boxOf(right.label).l).toBeCloseTo(Math.round(right.chart.xPx(8)) + 4, 5);
});

test("barChart text at 'cap' writes at the bar's end for a row without both ends, and a chart without errorBars", () => {
  const cap = { at: 'cap' } as const;
  const end = (props: object, v: number) => {
    const { chart, label } = capChart({ yAxis: { domain: [-10, 10] }, text: cap, ...props });
    return v < 0 ? boxOf(label).t - Math.round(chart.yPx(v)) : Math.round(chart.yPx(v)) - boxOf(label).b;
  };
  expect(end({ data: [{ c: 'a', v: 5, lo: null, hi: 8 }] }, 5)).toBeCloseTo(0, 5);
  expect(end({ data: [{ c: 'a', v: -5, lo: -8, hi: null }] }, -5)).toBeCloseTo(0, 5);
  expect(end({ data: [{ c: 'a', v: 5 }], errorBars: undefined }, 5)).toBeCloseTo(0, 5);
  // An error bar that ends short of its bar has no end beyond it.
  expect(end({ data: [{ c: 'a', v: 5, lo: 1, hi: 4 }] }, 5)).toBeCloseTo(0, 5);
});

test("barChart text at 'cap' fills each dodged series' bar mark with its rows' far ends, a row missing an end with none", () => {
  const spec = barChart.spec({
    data: [
      { c: 'a', s: 'p', v: 5, lo: 3, hi: 8 },
      { c: 'b', s: 'p', v: -5, lo: -8, hi: -3 },
      { c: 'a', s: 'q', v: 0, lo: -1, hi: 2 },
      { c: 'b', s: 'q', v: 4, lo: null, hi: 6 },
    ],
    x: 'c',
    y: 'v',
    series: 's',
    errorBars: { low: 'lo', high: 'hi' },
    text: { at: 'cap', rotate: -45 },
  });
  const bars = spec.marks.filter(m => m.type === 'bar').map(m => m.options as BarOptions);
  expect(bars.map(o => [...(o.textAt as Float64Array)])).toEqual([
    [8, -8],
    [2, NaN],
  ]);
  expect(bars.map(o => o.textRotate)).toEqual([-45, -45]);
  const plain = barChart.spec({
    data: [{ c: 'a', v: 1, lo: 0, hi: 2 }],
    x: 'c',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi' },
    text: true,
  });
  expect(
    plain.marks.filter(m => m.type === 'bar').map(m => 'textAt' in m.options || 'textRotate' in m.options),
  ).toEqual([false]);
});

test("barChart text at 'cap' turned on dodged series writes the labels the explicit bars write, series by series", () => {
  const spec = barChart.spec({
    ...TEXT_BOX,
    data: [
      { c: 'a', s: 'p', v: 5, lo: 3, hi: 8 },
      { c: 'b', s: 'p', v: -5, lo: -8, hi: -3 },
      { c: 'a', s: 'q', v: 0, lo: -1, hi: 2 },
      { c: 'b', s: 'q', v: 4, lo: null, hi: 6 },
    ],
    x: 'c',
    y: 'v',
    series: 's',
    errorBars: { low: 'lo', high: 'hi' },
    yAxis: { domain: [-10, 10] },
    text: { at: 'cap', rotate: -45 },
  } as never);
  const drawn = (marks: Mark[]) => {
    const el = host();
    plot(el, { ...spec, marks });
    const out = labelsIn(el).map(d => [d.textContent, d.style.cssText]);
    el.remove();
    return out;
  };
  const said = { dodge: 'd', x: [0, 1], text: (_: number, v: number) => String(v), textRotate: -45 };
  const explicit = drawn([
    bar({ ...said, y: [5, -5], textAt: [8, -8], color: (spec.marks[0]!.options as BarOptions).color }),
    bar({ ...said, y: [0, 4], textAt: [2, NaN], color: (spec.marks[1]!.options as BarOptions).color }),
    ...spec.marks.filter(m => m.type === 'errorBars'),
  ]);
  expect(explicit).toHaveLength(4);
  expect(drawn(spec.marks)).toEqual(explicit);
});

test("barChart text.rotate turns a lying bar's labels, and the loupe writes them turned too", async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: [
      { c: 'a', v: 10 },
      { c: 'b', v: 20 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 40] },
    text: { rotate: -90 },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  expect(labelsIn(el).map(d => d.style.transform)).toEqual(['rotate(-90deg)', 'rotate(-90deg)']);
  hover(el, chart.xPx(5), chart.yPx(0));
  await nextFrame();
  const inLoupe = [...loupeBox(el)!.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
  expect(inLoupe.length).toBeGreaterThan(0);
  for (const d of inLoupe) expect(d.style.transform).toBe('rotate(-90deg)');
  el.remove();
});

test("barChart text at 'cap' writes a lying group's values in the loupe 4 px beyond each bar's cap", async () => {
  const inLoupe = async (text: object) => {
    const el = host();
    let chart!: Internals;
    const spec = barChart.spec({
      data: [
        { c: 'a', s: 'p', v: 10, lo: 8, hi: 14 },
        { c: 'a', s: 'q', v: 12, lo: 8, hi: 13 },
      ],
      x: 'c',
      y: 'v',
      series: 's',
      horizontal: true,
      errorBars: { low: 'lo', high: 'hi' },
      width: 400,
      height: 300,
      xAxis: { domain: [0, 40] },
      text,
    } as never);
    plot(el, {
      ...spec,
      use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
    });
    hover(el, chart.xPx(12), chart.yPx(0));
    await nextFrame();
    const box = loupeBox(el)!;
    const boxes = Object.fromEntries(
      [...box.querySelectorAll('div')]
        .filter(d => d.style.textAlign === 'center' && d.textContent)
        .map(d => [d.textContent, { l: parseFloat(d.style.left), w: parseFloat(d.style.width) }]),
    );
    el.remove();
    return boxes;
  };
  const end = await inLoupe({ at: 'end' });
  const cap = await inLoupe({ at: 'cap' });
  expect(Object.keys(end).sort()).toEqual(['10', '12']);
  expect(Object.keys(cap).sort()).toEqual(['10', '12']);
  // Each label moves by its cap's distance beyond its bar, 4 and 1, in the loupe's one scale.
  // At its end each value is inside its bar, its box ending 4 px short of it: that gives the loupe's scale.
  const at = (k: string) => end[k]!.l + end[k]!.w + 4;
  const unit = (at('12') - at('10')) / 2;
  expect(unit).toBeGreaterThan(1);
  expect(cap['10']!.l).toBeCloseTo(at('10') + 4 * unit + 4, 0);
  expect(cap['12']!.l).toBeCloseTo(at('12') + unit + 4, 0);
});

test("barChart text: { overlap: 'drop' } hands the bars textOverlap and drops crowded labels one at a time, level, as 0.17 did", () => {
  const props = {
    width: 240,
    data: Array.from({ length: 8 }, (_, i) => ({ c: `c${i}`, v: 1234 })),
    yAxis: { domain: [0, 2000] },
  };
  const marksOf = (text: unknown) =>
    barChart
      .spec({ ...props, x: 'c', y: 'v', text } as never)
      .marks.filter(m => m.type === 'bar')
      .map(m => (m.options as BarOptions).textOverlap);
  expect(marksOf({ overlap: 'drop' })).toEqual(['drop']);
  expect(marksOf(true)).toEqual([undefined]);
  // A step of 30 px and "1,234" 35 px wide: the step turns all eight; dropping keeps every other label that fits the chart.
  expect(crowdBars(props).step()).toEqual(each(8, 'rotate(-90deg)'));
  const { el, step } = crowdBars({ ...props, text: { overlap: 'drop' } });
  expect(step()).toEqual(each(3, 'level'));
  expect(barTexts(el).map(l => l.mid)).toEqual([45, 105, 165]);
});

test('barChart draws every series with the text.rotate, text.overlap and text.at its marks are keyed by', () => {
  // Validation reads each once and the key once; a read after those would draw what the key does not name.
  const turning = (first: unknown, later: unknown) => {
    let reads = 0;
    return { enumerable: true, get: () => (++reads > 2 ? later : first) };
  };
  const text = Object.defineProperties(
    {},
    { rotate: turning(0, 45), overlap: turning(undefined, 'drop'), at: turning('end', 'cap') },
  );
  const { marks } = barChart.spec({
    data: ['p', 'q'].map(s => ({ c: 'a', s, v: 5, lo: 3, hi: 8 })),
    x: 'c',
    y: 'v',
    series: 's',
    errorBars: { low: 'lo', high: 'hi' },
    text,
  } as never);
  const said = marks
    .filter(m => m.type === 'bar')
    .map(m => m.options as BarOptions)
    .map(o => [o.textRotate, o.textOverlap, o.textAt]);
  expect(said).toEqual([
    [0, undefined, undefined],
    [0, undefined, undefined],
  ]);
});

test('barChart update() of text.at, text.rotate or text.overlap lays the labels out as a chart mounted with it, and back', () => {
  const css = (el: HTMLElement) => labelsIn(el).map(d => d.style.cssText);
  const eight = Array.from({ length: 8 }, (_, i) => ({ c: `c${i}`, v: 1234 }));
  for (const [props, text] of [
    [
      {
        data: [{ c: 'a', v: 5, lo: 3, hi: 8 }],
        errorBars: { low: 'lo', high: 'hi' },
        yAxis: { domain: [0, 10] },
      },
      { at: 'cap' },
    ],
    [{ width: 200, data: fourOf(1234), yAxis: { domain: [0, 2000] } }, { rotate: -45 }],
    [{ width: 240, data: eight, yAxis: { domain: [0, 2000] } }, { overlap: 'drop' }],
  ] as const) {
    const fresh = (t: object | boolean) => css(crowdBars({ ...props, text: t }).el);
    const [before, after] = [fresh({}), fresh(text)];
    expect(after.length, JSON.stringify(text)).toBeGreaterThan(0);
    expect(after, JSON.stringify(text)).not.toEqual(before);
    const { el, c } = crowdBars({ ...props, text: {} });
    c.update({ text });
    expect(css(el), JSON.stringify(text)).toEqual(after);
    c.update({ text: {} });
    expect(css(el), JSON.stringify(text)).toEqual(before);
  }
});

test('format options: an equal copy sends nothing, and other options or another locale write the axis again', () => {
  const props = () =>
    ({
      data: PRICED,
      x: 'n',
      y: 'v',
      yAxis: { format: { style: 'currency', currency: 'EUR' } },
      text: { format: { style: 'percent' } },
    }) as const;
  const c = barChart(host(), { ...BOX, ...props() });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  for (const change of [
    { yAxis: { format: { style: 'currency', currency: 'USD' } } },
    { text: { format: { style: 'percent', minimumFractionDigits: 1 } } },
    { locale: 'de-DE' },
  ] as const) {
    c.update(change);
    expect(update).toHaveBeenCalledTimes(1);
    update.mockClear();
  }
});

test('format options Intl reads through the prototype or a non-enumerable key count when the options change', () => {
  const data = [{ c: 'a', p: 0.5 }];
  const hidden = Object.defineProperty({}, 'style', { value: 'percent' });
  for (const percent of [Object.create({ style: 'percent' }), hidden]) {
    const el = host();
    const c = barChart(el, { ...TEXT_BOX, data, x: 'c', y: 'p', text: { format: percent } });
    expect(barTexts(el).map(l => l.text)).toEqual(['50%']);
    c.update({ text: { format: {} } });
    expect(barTexts(el).map(l => l.text)).toEqual(['0.5']);
  }
});

test('format options with an unrelated throwing getter still write the label', () => {
  const el = host();
  const text = {
    style: 'percent',
    get other() {
      throw new Error('read');
    },
  } as Intl.NumberFormatOptions;
  barChart(el, { ...TEXT_BOX, data: [{ c: 'a', p: 0.5 }], x: 'c', y: 'p', text: { format: text } });
  expect(barTexts(el).map(l => l.text)).toEqual(['50%']);
});

test('format options make one Intl.NumberFormat per new locale and options, and none for an equal copy', () => {
  const kept = new Map<string, unknown>();
  const memo = <T>(name: string, _deps: readonly unknown[], make: () => T): T =>
    (kept.get(name) ?? kept.set(name, make()).get(name)) as T;
  const made = vi.spyOn(Intl, 'NumberFormat');
  for (const locale of [undefined, 'en-US', 'de-DE'])
    for (const options of [{ style: 'percent' }, { style: 'percent' }, { minimumFractionDigits: 1 }] as const)
      formatter('f', options, locale, memo);
  expect(made).toHaveBeenCalledTimes(6);
  made.mockRestore();
});

test('format options Intl rejects throw at build and at update, and the chart before the update stays', () => {
  const bad = { yAxis: { format: { style: 'currency' } } } as const;
  const props = { ...BOX, data: PRICED, x: 'n', y: 'v', yAxis: { format: { style: 'percent' } } } as const;
  expect(() => lineChart(host(), { ...props, ...bad })).toThrow(
    'lineChart: yAxis.format takes options Intl.NumberFormat accepts: ',
  );
  for (const [chart, name] of [
    [histogramChart, 'histogramChart'],
    [candlestickChart, 'candlestickChart'],
  ] as const)
    expect(() => (chart.spec as (p: object) => unknown)({ data: [1, 2], ...bad })).toThrow(
      `${name}: yAxis.format takes options`,
    );
  const el = host();
  const c = lineChart(el, props);
  const [shown, chart] = [el.textContent, c.chart];
  expect(() => c.update(bad)).toThrow('lineChart: yAxis.format takes options');
  expect([el.textContent, c.chart]).toEqual([shown, chart]);
  const update = vi.spyOn(c.chart, 'update');
  c.update({ yAxis: { format: { style: 'percent' } } });
  expect(update).not.toHaveBeenCalled();
});

test('a bad locale with format options throws as it does without them', () => {
  const bad = { locale: 'xx_invalid!' } as const;
  const thrown = (made: () => unknown) => {
    try {
      made();
    } catch (e) {
      return `${(e as Error).name}: ${(e as Error).message}`;
    }
    return 'nothing thrown';
  };
  const props = { ...BOX, data: PRICED, x: 'n', y: 'v', ...bad } as const;
  const plain = thrown(() => lineChart(host(), props));
  expect(plain).toMatch(/^RangeError: /);
  expect(thrown(() => lineChart(host(), { ...props, yAxis: { format: { style: 'percent' } } }))).toBe(plain);
  expect(thrown(() => barChart(host(), { ...props, text: { format: { style: 'percent' } } }))).toBe(plain);
  expect(thrown(() => histogramChart.spec({ data: [1, 2], ...bad }))).toBe(plain);
  for (const chart of [histogramChart, candlestickChart] as const) {
    const spec = chart.spec as (p: object) => unknown;
    expect(thrown(() => spec({ data: [1, 2], ...bad, yAxis: { format: { style: 'percent' } } }))).toBe(plain);
  }
  const c = lineChart(host(), {
    ...BOX,
    data: PRICED,
    x: 'n',
    y: 'v',
    yAxis: { format: { style: 'percent' } },
  });
  expect(thrown(() => c.update(bad))).toBe(plain);
});

test('format options throw on dates and categories, where a function is still taken as before', () => {
  const options = { format: { style: 'percent' } } as const;
  const dated = days(2, i => ({ v: i }));
  const throws = (made: () => unknown, message: string) => expect(made).toThrow(message);
  throws(
    () => lineChart.spec({ data: dated, xAxis: options }),
    'lineChart: xAxis.format as options does not apply to dates',
  );
  throws(
    () => barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', xAxis: options }),
    'barChart: xAxis.format as options does not apply to categories',
  );
  throws(
    () => barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', horizontal: true, yAxis: options }),
    'barChart: yAxis.format as options does not apply to categories',
  );
  throws(
    () => scatterChart.spec({ data: [{ a: 1, t: 'p' }], x: 'a', y: 't', yAxis: options }),
    'scatterChart: yAxis.format as options does not apply to categories',
  );
  throws(
    () =>
      candlestickChart.spec({
        data: [{ day: '2026-11-01', open: 1, high: 2, low: 0, close: 1 }],
        xAxis: options,
      }),
    'candlestickChart: xAxis.format as options does not apply to dates',
  );
  throws(
    () => comboChart.spec({ data: [{ t: 'a', v: 1 }], x: 't', lines: 'v', xAxis: options }),
    'comboChart: xAxis.format as options does not apply to categories',
  );
  expect(() => lineChart.spec({ data: dated, xAxis: { format: String } })).not.toThrow();
  expect(() =>
    barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', xAxis: { format: String } }),
  ).not.toThrow();
  const el = host();
  const c = (lineChart as unknown as Loose)(el, { ...BOX, data: PRICED, x: 'n', y: 'v', xAxis: options });
  const shown = el.textContent;
  expect(() => c.update({ data: dated, x: 'date' })).toThrow(
    'lineChart: xAxis.format as options does not apply to dates',
  );
  expect(el.textContent).toBe(shown);
});

test('an update that throws once built keeps the tooltip, the keys and the table on the last good data', async () => {
  const el = host();
  const c = (lineChart as unknown as Loose)(el, {
    ...A11Y_BOX,
    data: PRICED,
    x: 'n',
    y: 'v',
    table: true,
    xAxis: { format: { style: 'percent' } },
  });
  const read = async () => {
    hover(el, 10, 100);
    hover(el, 150, 100);
    const tip = tipRows(el);
    groupOf(el).focus();
    await keys('{End}');
    const spoken = said(el);
    viewData(el).click();
    const table = dataOf(el);
    viewData(el).click();
    (document.activeElement as HTMLElement).blur();
    return { tip, spoken, table };
  };
  const good = await read();
  expect(good.tip).toEqual(['2', 'v: 2,500']);
  expect(good.table!.body).toHaveLength(3);
  const words = [
    { c: 'a', v: 7 },
    { c: 'b', v: 8 },
    { c: 'c', v: 9 },
  ];
  const bad: [object, string][] = [
    [{ data: words, x: 'c' }, 'lineChart: xAxis.format as options does not apply to categories'],
    [
      { data: days(3, i => ({ v: i })), x: 'date' },
      'lineChart: xAxis.format as options does not apply to dates',
    ],
    [{ data: words, x: 'c', xAxis: undefined, grid: 'z' }, "grid takes true, false, 'x', 'y' or 'both'"],
    [{ data: words, x: 'c', xAxis: undefined, follow: true }, 'lineChart: follow does not apply to a text x'],
  ];
  for (const [props, message] of bad) {
    expect(() => c.update(props)).toThrow(message);
    expect(await read()).toEqual(good);
  }
});

test('a histogram update that throws once built keeps the keys and the table on the last good data', async () => {
  const el = host();
  const c = histogramChart(el, { ...A11Y_BOX, data: [1, 2, 2, 3], table: true });
  const read = async () => {
    groupOf(el).focus();
    await keys('{End}');
    const spoken = said(el);
    viewData(el).click();
    const table = dataOf(el);
    viewData(el).click();
    return { spoken, table };
  };
  const good = await read();
  expect(good.table!.body.length).toBeGreaterThan(0);
  expect(() => c.update({ data: [100, 500, 900], grid: 'z' as never })).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
  expect(await read()).toEqual(good);
});

test.each([
  [
    'lineChart',
    (el: HTMLElement) => lineChart(el, { ...A11Y_BOX, data: PRICED, x: 'n', y: 'v', table: true }),
    { data: [{ n: 1, v: 7 }] },
  ],
  [
    'candlestickChart',
    (el: HTMLElement) => candlestickChart(el, { ...A11Y_BOX, data: candles(), table: true }),
    { data: candles().slice(1) },
  ],
  [
    'histogram',
    (el: HTMLElement) => histogramChart(el, { ...A11Y_BOX, data: [1, 2, 2, 3], table: true }),
    { data: [100, 500, 900] },
  ],
] as const)(
  'a %s update that throws anywhere keeps the keys and the table on the last good text',
  async (_, make, next) => {
    const el = host();
    const c = make(el) as { update(p: object): void };
    const read = async () => {
      groupOf(el).focus();
      await keys('{End}');
      const spoken = said(el);
      viewData(el).click();
      const table = dataOf(el);
      viewData(el).click();
      (document.activeElement as HTMLElement).blur();
      return { spoken, table };
    };
    const good = await read();
    expect(good.table!.body.length).toBeGreaterThan(0);
    const boom = () => {
      throw new Error('boom');
    };
    const bad: [object, string][] = [
      [{ zoom: { min: 5, max: 1 }, yAxis: { format: () => 'rejected' } }, 'zoom() min 5 is above max 1'],
      [{ yAxis: { format: boom } }, 'boom'],
      [{ zoom: true, yAxis: { format: boom } }, 'boom'],
    ];
    for (const [props, message] of bad) {
      expect(() => c.update({ ...next, ...props })).toThrow(message);
      expect(await read()).toEqual(good);
    }
  },
);

test('an error message writes its numbers as in en-US whatever the locale', () => {
  expect(() => histogramChart(host(), { locale: 'ru-RU', data: [1, 2], bins: 2_000_000 })).toThrow(
    '2,000,000 bins are over the limit of 1,000,000',
  );
});

test.each<[locale: string | undefined, x: number, title: string, format?: object]>([
  [undefined, 1950, '1950'],
  [undefined, 1950.25, '1950.25'],
  [undefined, 1950.123456, '1950.123456'],
  [undefined, 0.1 + 0.2, '0.3'],
  [undefined, 0.075, '0.075'],
  [undefined, 1e-7, '1e-7'],
  [undefined, -0, '0'],
  [undefined, -1950.5, '-1950.5'],
  [undefined, 1e21, '1e+21'],
  [undefined, 1234567890123456, '1234567890123456'],
  [undefined, 1e15 + 6.25, '1000000000000006.2'],
  [undefined, -1e15 - 6.25, '-1000000000000006.2'],
  ['ru-RU', 1e15 + 6.25, '1_000_000_000_000_006,2'],
  ['ru-RU', 1950.123456, '1_950,123456'],
  ['ru-RU', 0.1 + 0.2, '0,3'],
  ['en-US', 0.1 + 0.2, '0.3'],
  ['ru-RU', -0, '0'],
  ['en-US', 1e21, '1,000,000,000,000,000,000,000'],
  [undefined, 1950, '1,950.0', { minimumFractionDigits: 1 }],
])(
  'locale %s: a number x of %d is titled %s in the tooltip, the table and the live region, on each chart with such an axis, and its tick reads the same',
  async (locale, n, wanted, valueFormat) => {
    const title = nb(wanted);
    const other = n + Math.max(1, Math.abs(n));
    const data = [n, other].map((n, i) => ({ n, v: i + 1, lo: i + 0.5, hi: i + 1.5 }));
    const prices = { open: 'v', high: 'hi', low: 'lo', close: 'v' };
    for (const [chart, more, dot] of [
      [lineChart, { y: 'v' }],
      [areaChart, { y: 'v' }],
      [comboChart, { lines: 'v' }],
      [comboChart, { bars: 'v' }],
      [candlestickChart, { ...prices, xAxis: { valueFormat, domain: [n - 2 * (other - n), 2 * other - n] } }],
      [scatterChart, { y: 'v' }, true],
    ] as const) {
      const el = host();
      const c = (chart as unknown as Loose)(el, {
        ...BOX,
        data,
        x: 'n',
        table: true,
        locale,
        xAxis: { valueFormat },
        yAxis: { domain: [0, 3] },
        ...more,
      });
      hover(el, internalsOf(c as never).xPx(n), internalsOf(c as never).yPx(1));
      const [first] = tipRows(el)!;
      expect(first!.replace(/^v: /, '').split(dot ? ', ' : ' · ')[0]).toBe(title);
      viewData(el).click();
      expect(dataOf(el)!.body.map(r => r[0])).toContain(title);
      viewData(el).click();
      groupOf(el).focus();
      await keys('{ArrowRight}');
      expect(said(el).join(' ')).toContain(title);
      if (valueFormat) continue;
      const spec = (chart as unknown as { spec(p: object): Options }).spec({
        data,
        x: 'n',
        ...more,
        locale,
        xAxis: { ticks: [n] },
      });
      const told = vi.fn<(l: Layout) => void>();
      plot(host(), { ...spec, width: 300, height: 100, use: [onLayout(told)] });
      // A listed tick keeps the float noise that the title leaves out.
      const tick = n === 0.1 + 0.2 ? title.replace('3', '30000000000000004') : title;
      expect(told.mock.lastCall![0].x!.ticks.map(t => t.label)).toEqual([tick]);
    }
  },
);

test('the ends of an error bar along x are written as x is', () => {
  const el = host();
  const c = scatterChart(el, {
    ...BOX,
    data: [{ n: 1950, v: 1, lo: 1949.125, hi: 1950.1 + 0.2 }],
    x: 'n',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi', axis: 'x' } as never,
  });
  hover(el, internalsOf(c).xPx(1950), internalsOf(c).yPx(1));
  expect(tipRows(el)).toEqual(['v: 1950 (1949.125 – 1950.3), 1']);
});

test.each<[name: string, lo: number, n: number, hi: number, said: string[], more?: object]>([
  [
    'from 1e15',
    1e15 + 6.25,
    1e15 + 6.5,
    1e15 + 7,
    ['1000000000000006.2', '1000000000000006.5', '1000000000000007'],
  ],
  [
    'from 1e15 below zero',
    -1e15 - 7,
    -1e15 - 6.5,
    -1e15 - 6.25,
    ['-1000000000000007', '-1000000000000006.5', '-1000000000000006.2'],
  ],
  [
    'across 1e15',
    1e15 - 1,
    1e15 - 0.125,
    1e15 + 0.125,
    ['999999999999999', '1000000000000000', '1000000000000000.1'],
  ],
  [
    'from 1e15 in a locale',
    1e15 + 6.25,
    1e15 + 6.5,
    1e15 + 7,
    ['1.000.000.000.000.006,2', '1.000.000.000.000.006,5', '1.000.000.000.000.007'],
    { locale: 'de-DE' },
  ],
  [
    'from 1e15 with a valueFormat',
    1e15 + 6.25,
    1e15 + 6.5,
    1e15 + 7,
    ['6.25 past', '6.5 past', '7 past'],
    { xAxis: { valueFormat: (v: number) => `${v - 1e15} past` } },
  ],
])(
  'the ends of an error bar along x and its point %s read in their order in the tooltip, the table and the live region',
  async (_, lo, n, hi, [low, at, high], more) => {
    const el = host();
    const c = scatterChart(el, {
      ...BOX,
      data: [{ n, v: 1, lo, hi }],
      x: 'n',
      y: 'v',
      table: true,
      errorBars: { low: 'lo', high: 'hi', axis: 'x' } as never,
      ...more,
    });
    hover(el, internalsOf(c).xPx(n), internalsOf(c).yPx(1));
    expect(tipRows(el)).toEqual([`v: ${at} (${low} – ${high}), 1`]);
    viewData(el).click();
    const [row] = dataOf(el)!.body;
    expect(row).toEqual(expect.arrayContaining([low, at, high]));
    viewData(el).click();
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(said(el).join(' ')).toContain(`${at} (${low} – ${high})`);
  },
);

test.each([undefined, 'en-US'])(
  'locale %s: numbers of an x side by side read in their order at every size, and only noise is cut',
  locale => {
    const text = exactText(locale);
    const ulp = (v: number) => 2 ** Math.max(Math.floor(Math.log2(v)) - 52, -1074);
    for (let k = -7; k <= 17; k++)
      for (const m of [1, 1.234567890123456, 2.5, 7.3, 9.00719925474099, 9.99]) {
        const from = m * 10 ** k;
        const near = new Set<number>();
        for (let i = -40; i <= 40; i++)
          for (const v of [
            from + i * ulp(from),
            from + i / 8,
            Math.round(from) + i,
            from * (1 + i * 1e-15),
            from * (1 + i * 1e-14),
          ])
            near.add(v).add(-v);
        let [before, read] = [-Infinity, -Infinity];
        for (const v of [...near].sort((a, b) => a - b)) {
          const now = +text(v).replaceAll(',', '');
          const told = `${before} reads ${read}, ${v} reads ${now}`;
          if (now < read) expect.fail(told);
          if (Math.abs(now - v) > Math.abs(v) * 5.1e-15) expect.fail(told);
          if ((Number.isInteger(v) || Math.abs(v) >= 1e15) && now !== v) expect.fail(told);
          [before, read] = [v, now];
        }
      }
    expect([0.1 + 0.2, 1950.1 + 0.2, -0.1 - 0.2, -0, 1e15 - 0.125].map(text)).toEqual(
      locale
        ? ['0.3', '1,950.3', '-0.3', '0', '1,000,000,000,000,000']
        : ['0.3', '1950.3', '-0.3', '0', '1000000000000000'],
    );
  },
);

const E = Number.EPSILON;
test.each<[string, number[], string[], string?]>([
  ['15 digits merge', [1, 1 + 5 * E, 1 + 9 * E], ['1', '1.000000000000001', '1.000000000000002']],
  [
    'one pair of several',
    [0, 0.1 + 0.2, 0.5, 0.5 + E],
    ['0', '0.30000000000000004', '0.5', '0.5000000000000002'],
  ],
  [
    'a fraction rounds past a whole number',
    [1e15, 1e15 + 6.25, 1e15 + 7],
    ['1000000000000000', '1000000000000006.2', '1000000000000007'],
  ],
  [
    'the same is below zero',
    [-1e15 - 7, -1e15 - 6.25, -1e15],
    ['-1000000000000007', '-1000000000000006.2', '-1000000000000000'],
  ],
  [
    'a fraction rounds to another whole number far from the next edge',
    [1e15, 1e15 + 6.25, 1e15 + 1000],
    ['1000000000000000', '1000000000000006.2', '1000000000001000'],
  ],
  [
    'a fraction rounds to the whole number beside it',
    [1e14, 1e14 + 0.5, 1e14 + 1],
    ['100000000000000', '100000000000000.5', '100000000000001'],
  ],
  [
    'below 1e15 a fraction far from the other edges is cut',
    [1e14, 1e14 + 10.5, 1e14 + 20],
    ['100000000000000', '100000000000011', '100000000000020'],
  ],
  ['15 digits stretch a bin', [1, 1 + 23 * E, 1 + 68 * E], ['1', '1.000000000000005', '1.000000000000015']],
  [
    'a locale rounds a fraction beside whole numbers',
    [1e15, 1e15 + 6.25, 1e15 + 7],
    ['1.000.000.000.000.000', '1.000.000.000.000.006,2', '1.000.000.000.000.007'],
    'de-DE',
  ],
  ['below zero', [-1 - 5 * E, -1, 2], ['-1.000000000000001', '-1', '2']],
  ['15 digits keep apart', [0, 0.1 + 0.2, 0.3 + 1e-14], ['0', '0.3', '0.30000000000001']],
  ['a list with two equal edges', [0, 0.1 + 0.2, 0.1 + 0.2, 0.35], ['0', '0.3', '0.35']],
  ['past 20 decimals', [1e-5, 1e-5 + 1e-20, 2e-5], ['0.00001', '0.000010000000000000011', '0.00002']],
  [
    'past 20 decimals in a locale',
    [1e-5, 1e-5 + 1e-20, 2e-5],
    ['0,00001', '0,000010000000000000011', '0,00002'],
    'de-DE',
  ],
])(
  'the edges of a histogram list where %s read apart in the table and the tooltip',
  (_, bins, edges, locale) => {
    for (const cumulative of [false, true]) {
      const el = host();
      const c = histogramChart(el, { ...A11Y_BOX, locale, data: bins, bins, cumulative, table: true });
      const last = edges.length - 1;
      const ranges = edges
        .slice(1)
        .map((to, i) => (cumulative ? `${i === last - 1 ? '≤' : '<'} ${to}` : `${edges[i]} – ${to}`));
      viewData(el).click();
      expect(dataOf(el)!.body.map(r => r[0])).toEqual(ranges);
      viewData(el).click();
      const widest = bins.slice(1).reduce((w, v, i) => (v - bins[i]! > bins[w + 1]! - bins[w]! ? i : w), 0);
      hover(el, internalsOf(c).xPx((bins[widest]! + bins[widest + 1]!) / 2), internalsOf(c).yPx(0.5));
      expect(tipRows(el)![0]!.split(' · ')[0]).toBe(ranges[widest]);
    }
  },
);

test('histogram edges read back from their text keep their strict order, each within half the narrowest bin', () => {
  const tiny = Array.from({ length: 14 }, (_, i) => (1 + i) * 1e-25);
  const lists: [data: number[], bins: number[] | number][] = [[tiny, 7]];
  for (const from of [0.3, 1, 9, 1e14, 1e15, 4e15, -0.3, -9, -1e14, -1e15])
    for (const gap of [1, 4, 11, 30]) {
      const list = [0, 1, 3, 4, 9].map(k => from + k * gap * Math.abs(from) * E);
      const whole = list.map((v, i) => (i % 2 ? v : Math.round(v))).sort((x, y) => x - y);
      lists.push([list, list]);
      if (Math.abs(from) >= 1e14) lists.push([whole, whole]);
    }
  for (const [data, bins] of lists)
    for (const locale of [undefined, 'en-US']) {
      const el = host();
      const c = histogramChart(el, { ...A11Y_BOX, locale, data, bins, table: true });
      const { x1, x2 } = bin(data, bins);
      const wide = Array.from(x1, (v, i) => [v, x2[i]!] as const).filter(([from, to]) => from < to);
      const half = Math.min(...wide.map(([from, to]) => to - from)) / 2;
      viewData(el).click();
      const read = dataOf(el)!.body.map(r => r[0]!.split(' – ').map(s => +s.replaceAll(',', '')));
      expect(read).toHaveLength(wide.length);
      wide.forEach(([from, to], i) => {
        const [a, b] = read[i]!;
        const said = `${locale} ${from} ${to}: ${a} ${b}`;
        expect(a, said).toBeLessThan(b!);
        expect(Math.max(Math.abs(a! - from), Math.abs(b! - to)), said).toBeLessThan(half);
      });
      c.destroy();
    }
});

test('a histogram list added up in steps of 0.1 reads without its noise', () => {
  const bins: number[] = [];
  for (let v = 0; bins.length < 40; v += 0.1) bins.push(v);
  const el = host();
  histogramChart(el, { ...A11Y_BOX, data: bins, bins, table: true });
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r[0])).toEqual(bins.slice(1).map((_, i) => `${i / 10} – ${(i + 1) / 10}`));
});

test('adjacent histogram bins keep edges apart in a locale', () => {
  const el = host();
  histogramChart(el, {
    width: 300,
    height: 200,
    margin: ZERO,
    animate: false,
    locale: 'ru-RU',
    data: [1000, 1000.001, 1000.002, 1000.003],
    bins: [1000, 1000.001, 1000.002, 1000.003],
  });
  const tips = new Set<string>();
  for (let x = 2; x < 300; x += 4) {
    hover(el, x, 195);
    if (tipOf(el)()) tips.add(tipRows(el)![0]!);
  }
  expect([...tips]).toEqual([
    nb('1_000 – 1_000,001 · count: 1'),
    nb('1_000,001 – 1_000,002 · count: 1'),
    nb('1_000,002 – 1_000,003 · count: 2'),
  ]);
});

test('empty stays shown over a rule label that covers it', () => {
  const el = host();
  const text = 'a rule label that reaches past the middle';
  const props = {
    ...BOX,
    width: 300,
    data: null,
    yAxis: { domain: [0, 1] as [number, number] },
    rules: [{ y: 0.5, text }],
  };
  lineChart(el, props);
  expect(emptyText(el, text)).toBeDefined();
  const both = host();
  lineChart(both, { ...props, empty: 'No data' });
  expect(emptyText(both, text)).toBeUndefined();
  expect(emptyText(both)!.style.visibility).toBe('');
});

test('empty takes no legend entry, no tooltip and no click hit, and leaves the axes as without it', () => {
  const onClick = vi.fn();
  const layouts: Layout[][] = [[], []];
  const [el, plain] = [host(), host()];
  const c = lineChart(el, {
    ...BOX,
    empty: 'No data',
    legend: true,
    onClick,
    onLayout: l => layouts[0]!.push(l),
  });
  const d = lineChart(plain, { ...BOX, onLayout: l => layouts[1]!.push(l) });
  const blank = lineChart.spec({ empty: 'No data', data: null }).marks.find(m => m.type === 'empty')!;
  for (const k of ['label', 'entries', 'ramp']) expect(blank).not.toHaveProperty(k);
  hover(el, 50, 50);
  hover(plain, 50, 50);
  expect(tipRows(el)).toEqual(tipRows(plain));
  click(el, 50, 50);
  expect(onClick).toHaveBeenCalledWith(null, expect.anything());
  for (const chart of [c, d]) {
    chart.update({
      data: [
        { x: 5, a: 100 },
        { x: 9, a: 300 },
      ],
    });
    chart.update({ data: [] });
  }
  expect(JSON.stringify(layouts[0]!.at(-1))).toBe(JSON.stringify(layouts[1]!.at(-1)));
  expect(emptyText(el)).toBeDefined();
});

test('empty beside a rule keeps the axes the data left, and once the rules go resets them, as without it', () => {
  const layouts: Layout[][] = [[], []];
  const kept: string[] = [];
  for (const [i, empty] of [
    [0, 'No data'],
    [1, undefined],
  ] as const) {
    const c = lineChart(host(), {
      ...BOX,
      empty,
      rules: [{ y: 200 }],
      data: [
        { x: 5, a: 100 },
        { x: 9, a: 300 },
      ],
      onLayout: l => layouts[i]!.push(l),
    });
    c.update({ data: [] });
    kept.push(JSON.stringify(layouts[i]!.at(-1)));
    c.update({ rules: [] });
  }
  expect(kept[0]).toBe(kept[1]);
  expect(JSON.stringify(layouts[0]!.at(-1))).toBe(JSON.stringify(layouts[1]!.at(-1)));
  expect(JSON.stringify(layouts[0]!.at(-1))).not.toBe(kept[0]);
});

test('empty shows once a reveal ends, on the first paint and after the data leaves', async () => {
  const el = host();
  const c = barChart(el, { ...SIZE, empty: 'No data' });
  await expect.poll(() => emptyText(el)?.style.visibility).toBe('');
  c.update({ data: ramp(3) });
  await nextFrame();
  c.update({ data: [] });
  await expect.poll(() => emptyText(el)?.style.visibility).toBe('');
});

test('a donut with center and empty writes only empty while it has no data', () => {
  const el = host();
  const c = pieChart(el, { ...BOX, inner: 0.6, center: 'All', empty: 'No data' });
  expect(emptyText(el)).toBeDefined();
  expect(emptyText(el, 'All')).toBeUndefined();
  c.update({ data: visits(), value: 'visits', text: false });
  expect(emptyText(el)).toBeUndefined();
  expect(emptyText(el, 'All')).toBeDefined();
});

test('types: an axis constant typed with the exported axis types needs no cast', () => {
  const x: XAxisProps = { domain: [0, 'nice'] };
  const y: YAxisProps = { domain: [0, 'nice'] };
  const y2: Y2AxisProps = { domain: ['data', 100], align: 'zero' };
  const data = [{ a: 1, b: 2 }];
  expect(lineChart.spec({ data, y: 'a', y2: 'b', xAxis: x, yAxis: y, y2Axis: y2 }).y).toMatchObject({
    domain: [0, 'nice'],
  });
  expect(barChart.spec({ data, y: 'a', y2: 'b', yAxis: y, y2Axis: y2 }).y).toMatchObject({
    domain: [0, 'nice'],
  });
  const logY: ScaledYAxisProps = { domain: [1, 1000], scale: 'log' };
  const logY2: ScaledY2AxisProps = { scale: 'log' };
  expect(lineChart.spec({ data, y: 'a', y2: 'b', yAxis: logY, y2Axis: logY2 }).y).toMatchObject({
    base: 10,
  });
});

const DAU = days(3, i => ({ dau: i + 1, mau: 10 * (i + 1) }));
const labelled = { field: 'dau', label: 'DAU' } as const;

test('a series given as { field, label } shows the label in the legend, the tooltip and the default description', () => {
  const el = host();
  lineChart(el, { data: DAU, ...BOX, y: [labelled, 'mau'], yAxis: { domain: [0, 40] } });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['DAU', 'mau']);
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['Jan 2, 2024', 'DAU: 2', 'mau: 20']);
  expect(el.querySelector('canvas')!.getAttribute('aria-label')).toBe('date: DAU, mau');

  const mixed = lineChart.spec({ data: DAU, y: ['mau', labelled] });
  expect(mixed.marks.map(m => [m.label, m.group])).toEqual([
    ['mau', 'mau'],
    ['DAU', 'dau'],
  ]);
  expect(mixed.marks.map(m => m.color)).toEqual(
    lineChart.spec({ data: DAU, y: ['mau', 'dau'] }).marks.map(m => m.color),
  );
  expect(lineChart.spec({ data: DAU, y: labelled }).y).toMatchObject({ label: 'DAU' });
  expect(lineChart.spec({ data: DAU, y: 'mau', y2: { field: 'dau', label: 'DAU' } }).y2).toMatchObject({
    label: 'DAU',
  });
});

test('hidden and the legend go by the field name of a labelled series', () => {
  const el = host();
  const onHiddenChange = vi.fn();
  const props = { data: DAU, ...BOX, y: [labelled, 'mau'], colors: [RED, BLUE], onHiddenChange } as const;
  lineChart(el, { ...props, hidden: ['dau'] });
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([false, true]);
  const toggled = host();
  lineChart(toggled, props);
  hideFirst(toggled);
  expect(onHiddenChange).toHaveBeenLastCalledWith(['dau']);
  expect([shows(toggled, RED), shows(toggled, BLUE)]).toEqual([false, true]);
});

test('colors by id go by the field of a { field, label } series, not by its label', () => {
  const colorOf = (colors: Record<string, string>) =>
    lineChart.spec({ data: DAU, y: [labelled, 'mau'], colors }).marks.find(m => m.group === 'dau')!.color;
  const slot = colorOf({});
  expect(slot).not.toBe(RED);
  expect(colorOf({ dau: RED })).toBe(RED);
  expect(colorOf({ DAU: RED })).toBe(slot);
});

test('a labelled series reads its own values: running totals, a log axis and y2 give the text they give unlabelled', () => {
  const rename = (rows: (string | null)[] | undefined, from: string, to: string) =>
    rows?.map(r => r?.replace(`${from}:`, `${to}:`));

  const cumulative = (y: LineChartProps<{ date: string; v: number }[]>['y']) => {
    const el = host();
    lineChart(el, { data: days(3, i => ({ v: [1205, 35, 10][i]! })), y, cumulative: true, ...BOX });
    hover(el, 50, 50);
    return tipRows(el);
  };
  expect(cumulative('v')).toEqual(['Jan 2, 2024', 'v: 1,240 (+35)']);
  expect(cumulative({ field: 'v', label: 'Total' })).toEqual(rename(cumulative('v'), 'v', 'Total'));

  const growth = [{ week: 1, users: 100.123456789012 }];
  const logged = (y: ScatterChartProps<typeof growth>['y']) => {
    const el = host();
    scatterChart(el, {
      data: growth,
      x: 'week',
      y,
      ...BOX,
      xAxis: { domain: [0, 4] },
      yAxis: { scale: 'log', format: String, domain: [1, 1e4] },
    });
    hover(el, 25, 50);
    return tipRows(el);
  };
  expect(logged('users')).toEqual(['users: 1, 100.123456789012']);
  expect(logged({ field: 'users', label: 'Users' })).toEqual(rename(logged('users'), 'users', 'Users'));

  const second = (y2: BarChartProps<{ name: string; p: number; q: number }[]>['y2']) => {
    const el = host();
    barChart(el, {
      data: [{ name: 'a', p: 2, q: 30 }],
      y: 'p',
      y2,
      ...BOX,
      legend: false,
      yAxis: { domain: [0, 4], format: v => `${v} h` },
      y2Axis: { domain: [0, 40], format: v => `${v} mm` },
    });
    hover(el, 70, 90);
    return tipRows(el);
  };
  expect(second('q')).toEqual(['a', 'p: 2 h', 'q: 30 mm']);
  expect(second({ field: 'q', label: 'Rain' })).toEqual(['a', 'p: 2 h', 'Rain: 30 mm']);
});

test('two fields labelled alike stay two series, each with its own running total', () => {
  const el = host();
  const data = days(3, i => ({ a: i + 1, b: 10 * (i + 1) }));
  const y = [
    { field: 'a', label: 'Total' },
    { field: 'b', label: 'Total' },
  ] as const;
  lineChart(el, { data, y, cumulative: true, ...BOX, width: 300, height: 300 });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['Total', 'Total']);
  hover(el, 150, 150);
  expect(tipRows(el)).toEqual(['Jan 2, 2024', 'Total: 3 (+2)', 'Total: 30 (+20)']);
  expect(lineChart.spec({ data, y }).marks.map(m => m.group)).toEqual(['a', 'b']);
});

test("the tooltip's value and text get the label, and an easy chart's format one number", () => {
  const x = Float64Array.of(0, 1, 2);
  const y = Float64Array.of(1, 2, 3);
  const value = vi.fn(String);
  const text = vi.fn(String);
  const options = {
    ...SIZE,
    x: { label: '', domain: [0, 2] },
    y: { label: '', domain: [0, 4] },
  } satisfies Partial<Options>;
  const lined = host();
  plot(lined, {
    ...options,
    marks: [line({ key: 'l', label: 'DAU', group: 'dau', x, y, color: RED })],
    use: [tooltip({ mode: 'x', title: String, value })],
  });
  hover(lined, 50, 50);
  expect(value).toHaveBeenLastCalledWith(2, 'y', 'DAU');
  const dotted = host();
  plot(dotted, {
    ...options,
    marks: [dots({ key: 'd', label: 'DAU', group: 'dau', x, y, r: Float64Array.of(4, 4, 4), color: RED })],
    use: [tooltip({ mode: 'nearest', text })],
  });
  hover(dotted, 50, 50);
  expect(text.mock.lastCall?.[0]).toBe('DAU');

  const format = vi.fn((v: number) => String(v));
  const el = host();
  lineChart(el, { data: DAU, ...BOX, y: [labelled, 'mau'], yAxis: { domain: [0, 40], format } });
  format.mockClear();
  hover(el, 50, 50);
  expect(format.mock.calls).toEqual([[2], [20]]);
  for (const args of format.mock.calls) expect(args).toEqual([expect.any(Number)]);
});

test('an accessor with a label is named by it; a labelled field that is not one throws as a bad name does', () => {
  const spec = lineChart.spec({ data: DAU, y: [{ field: d => d.dau * 2, label: 'Double' }, 'mau'] });
  expect(spec.marks.map(m => [m.label, m.group])).toEqual([
    ['Double', 'Double'],
    ['mau', 'mau'],
  ]);
  expect(lineChart.spec({ data: DAU, y: { field: d => d.dau, label: 'Daily' } }).y).toMatchObject({
    label: 'Daily',
  });

  const messageOf = (f: () => unknown) => {
    try {
      f();
    } catch (e) {
      return (e as Error).message;
    }
    throw new Error('did not throw');
  };
  expect(messageOf(() => lineChart.spec({ data: DAU, y: { field: 'nope', label: 'Nope' } as never }))).toBe(
    messageOf(() => lineChart.spec({ data: DAU, y: 'nope' as never })),
  );
  const unlabelled = messageOf(() => lineChart.spec({ data: DAU, y: { field: 'dau' } as never }));
  expect(unlabelled).toMatch(
    /^lineChart: y \{"field":"dau"\} .+\. The fields are date \(time\), dau \(number\), mau \(number\)\. Pass y as one of these fields\.$/,
  );

  const line = lineChart(host(), { data: DAU, ...BOX, y: 'dau' });
  expect(() => line.update({ data: DAU, ...BOX, y: { field: 'dau' } as never })).toThrow(
    /y \{"field":"dau"\}/,
  );
  const radar = radarChart(host(), { data: LABELLED_DATA, ...BOX, x: 'name', y: 'a' });
  expect(() => radar.update({ data: LABELLED_DATA, ...BOX, x: 'name', y: { field: 'a' } as never })).toThrow(
    /y \{"field":"a"\}/,
  );
  const combo = comboChart(host(), { data: DAU, ...BOX, lines: 'dau' });
  expect(() => combo.update({ data: DAU, ...BOX, lines: { field: 'dau' } as never })).toThrow(
    /lines \{"field":"dau"\}/,
  );
});

test('a labelled accessor named like a field toggles apart from it, and with series the ids are the groups', () => {
  const y = ['mau', { field: (d: (typeof DAU)[0]) => d.dau, label: 'mau' }] as const;
  expect(lineChart.spec({ data: DAU, y }).marks.map(m => [m.label, m.group])).toEqual([
    ['mau', 'mau'],
    ['mau', 'mau (2)'],
  ]);
  const el = host();
  const onHiddenChange = vi.fn();
  lineChart(el, { data: DAU, y, ...BOX, colors: [RED, BLUE], onHiddenChange });
  hideFirst(el);
  expect(onHiddenChange).toHaveBeenLastCalledWith(['mau']);
  hideFirst(el);
  entriesOf(el)[1]!.click();
  expect(onHiddenChange).toHaveBeenLastCalledWith(['mau (2)']);
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, false]);

  const long = [
    { x: 1, s: 'a', v: 1 },
    { x: 1, s: 'b', v: 2 },
  ];
  const grouped = lineChart.spec({ data: long, x: 'x', y: { field: 'v', label: 'Value' }, series: 's' });
  expect(grouped.marks.map(m => [m.label, m.group])).toEqual([
    ['a', 'a'],
    ['b', 'b'],
  ]);
  expect(grouped.y).toMatchObject({ label: 'Value' });
});

const LABELLED_DATA = [
  { name: 'p', x: 1, a: 1, b: 2 },
  { name: 'q', x: 2, a: 2, b: 1 },
  { name: 'r', x: 3, a: 3, b: 3 },
];
const NUMBERS = LABELLED_DATA.map(({ x, a, b }) => ({ x, a, b }));
const ALPHA = { field: 'a', label: 'Alpha' } as const;
test.each([
  ['line', (el: HTMLElement) => lineChart(el, { data: NUMBERS, ...BOX, x: 'x', y: [ALPHA, 'b'] })],
  ['area', (el: HTMLElement) => areaChart(el, { data: NUMBERS, ...BOX, x: 'x', y: [ALPHA, 'b'] })],
  ['bar', (el: HTMLElement) => barChart(el, { data: LABELLED_DATA, ...BOX, x: 'name', y: [ALPHA, 'b'] })],
  ['scatter', (el: HTMLElement) => scatterChart(el, { data: NUMBERS, ...BOX, x: 'x', y: ALPHA, y2: 'b' })],
  ['combo', (el: HTMLElement) => comboChart(el, { data: NUMBERS, ...BOX, x: 'x', lines: ALPHA, bars: 'b' })],
  ['radar', (el: HTMLElement) => radarChart(el, { data: LABELLED_DATA, ...BOX, x: 'name', y: [ALPHA, 'b'] })],
] as const)('%s shows the label of a labelled series in its legend', (_, draw) => {
  const el = host();
  draw(el);
  expect(
    entriesOf(el)
      .map(e => e.textContent)
      .sort(),
  ).toEqual(['Alpha', 'b']);
});

test('types: a series takes { field, label } where it names a series, and nowhere else', () => {
  type Row = { date: string; api: number; lag: number | null; note: string; open: number };
  const rows: Row[] = [];
  lineChart.spec({ data: rows, y: [{ field: 'api', label: 'API' }, 'lag'] });
  lineChart.spec({ data: rows, y: { field: d => d.api, label: 'API' }, y2: { field: 'lag', label: 'Lag' } });
  // @ts-expect-error a text field is not a y, labelled or not
  lineChart.spec({ data: rows, y: { field: 'note', label: 'Note' } });
  // @ts-expect-error a label is required beside the field
  lineChart.spec({ data: rows, y: { field: 'api' } });
  const columns = { t: [] as number[], '2024': [] as number[], name: [] as string[] };
  lineChart.spec({ data: columns, x: 't', y: { field: '2024', label: 'This year' } });
  // @ts-expect-error not a column of numbers
  lineChart.spec({ data: columns, y: { field: 'name', label: 'Name' } });
  lineChart.spec({ y: { field: 'api', label: 'API' } });
  const later = lineChart(host(), {});
  later.update({ data: rows, y: [{ field: 'api', label: 'API' }] });
  areaChart.spec({ data: rows, y: [{ field: 'api', label: 'API' }] });
  barChart.spec({ data: rows, y: { field: 'api', label: 'API' } });
  comboChart.spec({
    data: rows,
    lines: { field: 'api', label: 'API' },
    y2Bars: [{ field: 'lag', label: 'Lag' }],
  });
  radarChart.spec({ data: rows, x: 'note', y: [{ field: 'api', label: 'API' }] });
  scatterChart.spec({ data: rows, y: 'note' });
  scatterChart.spec({ data: rows, y: { field: 'note', label: 'Note' } });
  scatterChart.spec({ data: rows, y: 'api', r: 'lag', errorBars: { low: 'lag', high: d => d.api } });
  // @ts-expect-error r takes a field, not a labelled one
  scatterChart.spec({ data: rows, r: { field: 'lag', label: 'Lag' } });
  // @ts-expect-error error bounds take a field, not a labelled one
  lineChart.spec({ data: rows, y: 'api', errorBars: { low: { field: 'lag', label: 'Lag' }, high: 'api' } });
  barChart.spec({ data: rows, y: 'api', errorBars: { low: 'lag', high: 'api' } });
  // @ts-expect-error error bounds take a field, not a labelled one
  barChart.spec({ data: rows, y: 'api', errorBars: { low: 'lag', high: { field: 'api', label: 'API' } } });
  pieChart.spec({ data: rows, value: 'api' });
  // @ts-expect-error a pie's value is not a series
  pieChart.spec({ data: rows, value: { field: 'api', label: 'API' } });
  candlestickChart.spec({ data: rows, open: 'open' });
  // @ts-expect-error a price is not a series
  candlestickChart.spec({ data: rows, open: { field: 'open', label: 'Open' } });
});

const textOf = (build: Build<never>, props: object) => {
  const b = build(props as never, {
    source: source((props as { data?: Data }).data) as Source<never>,
    theme: light,
    memo: (_name, _deps, make) => make(),
  });
  b.adopt?.();
  return b.text!;
};

test('an easy chart makes its text without a tooltip: a time chart its date title, a combo its snapping', () => {
  const dated = textOf(xy('lineChart') as Build<never>, { data: days(3, i => ({ v: i })), tooltip: false });
  expect(dated.mode === 'x' && dated.title(Date.UTC(2024, 0, 3))).toBe('Jan 3, 2024');
  const combo = textOf(comboBuild as Build<never>, { data: ramp(3), lines: 'a', tooltip: false });
  expect(combo.mode === 'x' && combo.snapOn!(0.8, 0, undefined as never)).toBe(1);
});

test("a line chart's and a combo's mode-x text write a value plainly in its axis' format, y2's on y2, without a running total's change", () => {
  const data = [
    { x: 1, a: 1234.5, b: 2 },
    { x: 2, a: 2, b: 3 },
  ];
  const plainOf = (t: ReturnType<typeof textOf>) => {
    if (t.mode !== 'x') throw new Error('not mode x');
    return t;
  };
  const both = plainOf(
    textOf(xy('lineChart') as Build<never>, {
      data,
      x: 'x',
      y: 'a',
      y2: 'b',
      yAxis: { format: (v: number) => `$${v}` },
      y2Axis: { format: (v: number) => `${v}%` },
    }),
  );
  expect([both.plain!(1234.5, 'y'), both.plain!(2, 'y2')]).toEqual(['$1234.5', '2%']);
  const running = plainOf(
    textOf(xy('lineChart') as Build<never>, { data, x: 'x', y: 'a', cumulative: true }),
  );
  expect(running.plain!(1234.5, 'y')).toBe('1,234.5');
  expect(running.value(1234.5, 'y', 'a', 'a', 0)).toBe('1,234.5 (+1,234.5)');
  const combo = plainOf(textOf(comboBuild as Build<never>, { data, x: 'x', lines: 'a', y2Lines: 'b' }));
  expect([combo.plain!(2, 'y'), combo.plain!(3, 'y2')]).toEqual(['2', '3']);
});

test('a slice gives its name, value and share as cells, and a heatmap cell its column, row and value', () => {
  const pie = textOf(pieBuild as Build<never>, { data: visits(), value: 'visits', locale: 'ru-RU' });
  if (pie.mode !== 'nearest') throw new Error('pie is not nearest');
  expect(pie.text('direct', 0.5, 0.5, 1, 'visits')).toBe('direct: 1');
  expect(pie.cells!('direct', 0.5, 0.5, 1, 'visits')).toEqual([
    { header: 'source', value: 'direct' },
    { header: 'visits', value: '1' },
    { header: 'share', value: '50\u00a0%' },
  ]);
  const thirds = textOf(pieBuild as Build<never>, { data: [1, 6, 1] });
  if (thirds.mode !== 'nearest') throw new Error('pie is not nearest');
  expect(thirds.cells!('', 0.5, 0.5, 0, 'value')[2]).toEqual({ header: 'share', value: '12%' });
  const huge = textOf(pieBuild as Build<never>, { data: [Number.MAX_VALUE, Number.MAX_VALUE] });
  if (huge.mode !== 'nearest') throw new Error('pie is not nearest');
  expect(huge.cells!('', 0.5, 0.5, 0, 'value')[2]).toEqual({ header: 'share', value: '50%' });
  const reused = Float64Array.of(1, 1);
  const before = textOf(pieBuild as Build<never>, { data: reused });
  if (before.mode !== 'nearest') throw new Error('pie is not nearest');
  expect(before.cells!('', 0.5, 0.5, 0, 'value')[2]).toEqual({ header: 'share', value: '50%' });
  reused[0] = 3;
  const after = textOf(pieBuild as Build<never>, { data: reused });
  if (after.mode !== 'nearest') throw new Error('pie is not nearest');
  expect(after.cells!('', 0.5, 0.5, 0, 'value')[2]).toEqual({ header: 'share', value: '75%' });
  const cells = textOf(heatmapBuild as Build<never>, {
    data: [{ d: 'a', h: 'b', v: 1234.5 }],
    x: 'd',
    y: 'h',
    value: 'v',
  });
  if (cells.mode !== 'nearest') throw new Error('heatmap is not nearest');
  expect(cells.text('v', 0, 0, 0, 'v')).toBe('a · b · v: 1,234.5');
  expect(cells.cells!('v', 0, 0, 0, 'v')).toEqual([
    { header: 'd', value: 'a' },
    { header: 'h', value: 'b' },
    { header: 'v', value: '1,234.5' },
  ]);
});

const NEAREST_BUILDS: [string, Build<never>, object][] = [
  ['scatterChart', xy('scatterChart', 'scatter') as Build<never>, { data: ramp(3) }],
  ['barChart', xy('barChart', 'bar') as Build<never>, { data: ramp(3), tooltip: { mode: 'nearest' } }],
  ['pieChart', pieBuild as Build<never>, { data: visits(), value: 'visits' }],
  ['funnelChart', funnelBuild as Build<never>, { data: visits(), value: 'visits' }],
  ['radialBarChart', radialBarBuild as Build<never>, { data: visits(), value: 'visits' }],
  ['radarChart', radarBuild as Build<never>, { data: ratings(), x: 'feature', y: ['a', 'b'] }],
  [
    'heatmapChart',
    heatmapBuild as Build<never>,
    { data: [{ d: 'a', h: 'b', v: 1 }], x: 'd', y: 'h', value: 'v' },
  ],
  ['histogramChart', buildHistogram as Build<never>, { data: [1, 2, 3] }],
  ['cumulative histogramChart', buildHistogram as Build<never>, { data: [1, 2, 3], cumulative: true }],
  ['boxPlotChart', buildBoxPlot as Build<never>, { data: [1, 2, 3] }],
  [
    'candlestickChart',
    candlestickBuild as Build<never>,
    { data: [{ t: 0, o: 1, h: 2, l: 0, c: 1 }], x: 't', open: 'o', high: 'h', low: 'l', close: 'c' },
  ],
  ['sankeyChart', sankeyBuild as Build<never>, { data: [{ source: 'a', target: 'b', value: 1 }] }],
  ['treemapChart', treemapBuild as Build<never>, { data: disk() }],
  ['sunburstChart', sunburstBuild as Build<never>, { data: disk() }],
];

test.each(NEAREST_BUILDS)(
  '%s gives the values its tooltip text holds as cells under headers',
  (_, build, props) => {
    const t = textOf(build, props);
    if (t.mode !== 'nearest') throw new Error('not nearest');
    for (const row of [0, 1]) {
      const args = ['L', 0, 1, row, 'L'] as const;
      const text = t.text(...args);
      const cells = t.cells!(...args);
      expect(cells.length).toBeGreaterThanOrEqual(2);
      for (const c of cells) {
        expect(typeof c.header).toBe('string');
        if (c.header !== 'share') expect(text).toContain(c.value);
      }
    }
  },
);
/** Each kind with its props, and the props that leave a11y out. */
const A11Y_KINDS: [string, unknown, object, object][] = [
  ...LOCALE_KINDS.map(([name, chart, given]): [string, unknown, object, object] =>
    name === 'mount'
      ? [
          name,
          chart,
          { ...given, use: [tooltip(plotText), a11y(plotText)] },
          { ...given, use: [tooltip(plotText)] },
        ]
      : [name, chart, given, { ...given, a11y: false }],
  ),
  [
    'scatterChart with ticks',
    scatterChart,
    { data: ROWS, shape: 'tick' },
    { data: ROWS, shape: 'tick', a11y: false },
  ],
];
/** Tabs from just before the chart until focus leaves the elements before its plot. */
async function tabTo(el: HTMLElement) {
  const before = el.parentNode!.insertBefore(document.createElement('button'), el);
  before.focus();
  for (let i = 0; i < 10 && document.activeElement !== groupOf(el); i++) await userEvent.tab();
  before.remove();
  return document.activeElement;
}

test.each(A11Y_KINDS)(
  "%s is reached by Tab and announces on Right the tooltip's text there; a11y: false leaves no trace",
  async (_, chart, given, without) => {
    const el = host();
    (chart as Loose)(el, { ...A11Y_BOX, ...given });
    expect(await tabTo(el)).toBe(groupOf(el));
    expect(await keys('{ArrowRight}')).toBe(true);
    expect(said(el).join('')).not.toBe('');
    expect(said(el)).toEqual(tipRows(el));

    const [on, off] = [host(), host()];
    (chart as Loose)(on, { ...A11Y_BOX, ...given });
    (chart as Loose)(off, { ...A11Y_BOX, ...without });
    expect(off.querySelector('[role=group], [aria-live], canvas[aria-hidden]')).toBeNull();
    groupOf(on).remove();
    on.querySelector('canvas')!.removeAttribute('aria-hidden');
    expect(off.innerHTML).toBe(on.innerHTML);
  },
);

test('a combo chart steps along x and reads its lines and its bars', async () => {
  const el = host();
  comboChart(el, { ...A11Y_BOX, data: ROWS, bars: 'a', lines: 'b' });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['1000.25', 'a: 1,234.5', 'b: 2,345.75']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['2000.5', 'a: 2,345.75', 'b: 1,234.5']);
});

test('a combo chart of an unsorted x with gaps reads, rings and reports the same bar on each key', async () => {
  const data = { n: [null, 3, 1, null, 2], v: [99, 30, 10, 99, 20] };
  for (const stack of [false, true]) {
    const el = host();
    const onHover = vi.fn();
    comboChart(el, { ...A11Y_BOX, data, x: 'n', bars: 'v', stack, onHover });
    const ring = groupOf(el).querySelector<HTMLElement>('div[style*="border-radius"]')!;
    groupOf(el).focus();
    for (const [key, row] of [
      ['{Home}', 2],
      ['{ArrowRight}', 4],
      ['{ArrowRight}', 1],
    ] as const) {
      await keys(key);
      expect(said(el)).toEqual([String(data.n[row]), `v: ${data.v[row]}`]);
      const { hit } = onHover.mock.lastCall![0]!;
      expect(hit.row).toBe(row);
      expect(parseFloat(ring.style.left)).toBeCloseTo(hit.px, 0);
    }
  }
});

test('the keys reach a line where no bar listed before it is drawn, from the first key, Home and End', async () => {
  const el = host();
  comboChart(el, {
    ...A11Y_BOX,
    data: { n: [1, 2, 3], a: [null, null, null], l: [5, 6, 7] },
    x: 'n',
    bars: 'a',
    lines: 'l',
  });
  groupOf(el).focus();
  for (const [key, row] of [
    ['{ArrowRight}', 0],
    ['{ArrowRight}', 1],
    ['{End}', 2],
    ['{Home}', 0],
  ] as const) {
    await keys(key);
    expect(said(el).at(-1)).toBe(`l: ${row + 5}`);
  }
  // On a bar a new window no longer draws, the next key starts over on the line.
  const moved = host();
  const c = comboChart(moved, {
    ...A11Y_BOX,
    data: { n: [1, 2, 3, 11, 12], a: [1, 2, 3, null, null], l: [5, 6, 7, 8, 9] },
    x: 'n',
    bars: 'a',
    lines: 'l',
  });
  groupOf(moved).focus();
  await keys('{Home}');
  expect(said(moved)).toEqual(['1', 'a: 1', 'l: 5']);
  c.update({ xAxis: { domain: [10, 13] } });
  await keys('{ArrowRight}');
  expect(said(moved)).toEqual(['l', '11', 'l: 8']);
});

test('a stacked combo bar drawn wholly outside the y domain is not stepped to', async () => {
  const el = host();
  const onHover = vi.fn();
  comboChart(el, {
    ...A11Y_BOX,
    data: [{ n: 1, a: 10, b: 2 }],
    x: 'n',
    bars: ['a', 'b'],
    stack: true,
    yAxis: { domain: [0, 5] },
    onHover,
  });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['1', 'a: 10', 'b: 2']);
  expect(onHover.mock.lastCall![0]!.hit.row).toBe(0);
  const calls = onHover.mock.calls.length;
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['1', 'a: 10', 'b: 2']);
  expect(onHover.mock.calls.length).toBe(calls);
});

test('with tooltip: false a time chart announces a date and a combo reads the snapped row', async () => {
  const dated = host();
  lineChart(dated, { ...A11Y_BOX, data: days(3, i => ({ v: i })), tooltip: false });
  groupOf(dated).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(said(dated)).toEqual(['Jan 2, 2024', 'v: 1']);
  const combo = host();
  comboChart(combo, { ...A11Y_BOX, data: ROWS, bars: 'a', lines: 'b', tooltip: false });
  groupOf(combo).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(said(combo)).toEqual(['2000.5', 'a: 2,345.75', 'b: 1,234.5']);
});

test('the label a screen reader gets is on the group alone, and update({ a11y }) turns it off and on', () => {
  const el = host();
  const heard = () => [...el.querySelectorAll('[aria-label]')].filter(e => !e.closest('[aria-hidden=true]'));
  const c = lineChart(el, { ...A11Y_BOX, data: ROWS, description: 'Sales' });
  expect(heard()).toEqual([groupOf(el)]);
  expect(groupOf(el).getAttribute('aria-label')).toBe('Sales');
  const first = c.chart;
  c.update({ a11y: false });
  expect(c.chart).not.toBe(first);
  expect(el.querySelector('[role=group]')).toBeNull();
  expect(heard()).toEqual([el.querySelector('canvas')]);
  c.update({ a11y: true });
  expect(heard()).toEqual([groupOf(el)]);
});

test.each(DOORS)('%s() takes a11y() as a feature', async (_, mount) => {
  const el = host();
  mount(el, { ...explicit(), description: 'Half', use: [a11y({ mode: 'x', title: String, value: String })] });
  expect(groupOf(el).getAttribute('aria-label')).toBe('Half');
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual([String(XS[0]), 'a: 0.5']);
});

test.each(DOORS)(
  '%s() given a11y: tip reads as with use: [a11y(tip)], and update turns it off and on and keeps a new tip of one mode',
  async (_, mount) => {
    const [prop, used] = [host(), host()];
    const m = mount(prop, { ...explicit(), defaults: false, description: 'Half', a11y: tipFrom('p') });
    mount(used, { ...explicit(), defaults: false, description: 'Half', use: [a11y(tipFrom('p'))] });
    for (const el of [prop, used]) {
      expect(groupOf(el).tabIndex).toBe(0);
      expect(groupOf(el).getAttribute('aria-label')).toBe('Half');
      groupOf(el).focus();
      expect(await keys('{ArrowRight}')).toBe(true);
    }
    expect(said(prop)).toEqual(['p0', 'a: p0.5']);
    expect(said(prop)).toEqual(said(used));

    const first = m.chart;
    m.update({ a11y: tipFrom('q') });
    expect(m.chart).toBe(first);
    press(prop);
    expect(said(prop)).toEqual([`q${XS[1]}`, 'a: q0.5']);

    m.update({ a11y: undefined });
    expect(prop.querySelector('[role=group], [aria-live], canvas[aria-hidden]')).toBeNull();
    m.update({ a11y: tipFrom('q') });
    const back = m.chart;
    expect(groupOf(prop).textContent).toContain('Left and right arrows step along x');
    m.update({ a11y: { mode: 'nearest', text: label => label } });
    expect(m.chart).not.toBe(back);
    expect(groupOf(prop).textContent).toContain('Left and right arrows step through the rows.');
  },
);

test.each(DOORS)('%s() keeps the tip it drew with when an update with a new tip throws', (_, mount) => {
  const el = host();
  const m = mount(el, { ...explicit(), a11y: tipFrom('p') });
  expect(() => m.update({ a11y: tipFrom('q'), grid: 'z' as never })).toThrow();
  press(el);
  expect(said(el)).toEqual(['p0', 'a: p0.5']);
});

test.each(DOORS)(
  '%s() given table: tip or { tip, label, x } shows the View data button, and update turns it off and on',
  (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), table: tipFrom('p') });
    expect(viewData(el).textContent).toBe('View data');
    viewData(el).click();
    expect(dataOf(el)!.head).toEqual(['', 'a']);
    expect(dataOf(el)!.body[0]).toEqual(['p0', 'p0.5']);

    m.update({ table: undefined });
    expect(viewData(el)).toBeNull();
    m.update({ table: { tip: tipFrom('q'), label: 'Rows', x: 'day' } });
    expect(viewData(el).textContent).toBe('Rows');
    viewData(el).click();
    expect(dataOf(el)!.head).toEqual(['day', 'a']);
    expect(dataOf(el)!.body[0]).toEqual(['q0', 'q0.5']);

    const kept = m.chart;
    m.update({ table: { tip: tipFrom('r'), label: 'Rows', x: 'day' } });
    expect(m.chart).toBe(kept);
    expect(dataOf(el)!.body[0]).toEqual(['r0', 'r0.5']);
    m.update({ table: { tip: tipFrom('r'), label: 'Values', x: 'day' } });
    expect(m.chart).not.toBe(kept);
    expect(viewData(el).textContent).toBe('Values');
  },
);

test.each(DOORS)(
  '%s() given a new table tip of the same mode redraws the open table on the page it shows',
  (_, mount) => {
    const el = host();
    const xs = Float64Array.from({ length: 150 }, (_, i) => i);
    const marks = [line({ key: 'a', label: 'a', x: xs, y: new Float64Array(150).fill(0.5), color: RED })];
    const m = mount(el, { ...explicit(), marks, table: tipFrom('p') });
    viewData(el).click();
    [...el.querySelectorAll('button')].find(b => b.textContent === 'Next')!.click();
    expect(dataOf(el)!.body[0]).toEqual(['p100', 'p0.5']);
    const kept = m.chart;
    m.update({ table: tipFrom('q') });
    expect(m.chart).toBe(kept);
    expect(viewData(el).getAttribute('aria-expanded')).toBe('true');
    expect(dataOf(el)!.body[0]).toEqual(['q100', 'q0.5']);
    expect(el.textContent).toContain('Rows 101–150 of 150');
  },
);

test("an easy chart's open table shows a new y format at once", () => {
  const el = host();
  const data = [
    { x: 0, y: 1 },
    { x: 1, y: 2 },
  ];
  const c = lineChart(el, {
    ...A11Y_BOX,
    data,
    x: 'x',
    y: 'y',
    table: true,
    yAxis: { format: v => `${v} kg` },
  });
  viewData(el).click();
  expect(dataOf(el)!.body[0]![1]).toBe('1 kg');
  c.update({ yAxis: { format: v => `${v} lb` } });
  expect(dataOf(el)!.body[0]![1]).toBe('1 lb');
});

test('an update whose formatter throws for an open table row throws and keeps the last working text, on mount() as on an easy chart', () => {
  const failing = () => {
    throw new Error('no text');
  };
  const [plain, easy] = [host(), host()];
  const m = mount(plain, { ...explicit(), table: tipFrom('p') });
  const c = lineChart(easy, {
    ...A11Y_BOX,
    data: [
      { x: 0, y: 1 },
      { x: 1, y: 2 },
    ],
    x: 'x',
    y: 'y',
    table: true,
    yAxis: { format: v => `${v} kg` },
  });
  viewData(plain).click();
  viewData(easy).click();
  expect(() => m.update({ table: { ...tipFrom('p'), value: failing } })).toThrow('no text');
  expect(() => c.update({ yAxis: { format: failing } })).toThrow('no text');
  for (const el of [plain, easy]) {
    expect(viewData(el).getAttribute('aria-expanded')).toBe('false');
    viewData(el).click();
  }
  expect(dataOf(plain)!.body[0]![0]).toBe('p0');
  expect(dataOf(easy)!.body[0]![1]).toBe('1 kg');
  m.update({ table: tipFrom('q') });
  expect(dataOf(plain)!.body[0]![0]).toBe('q0');
});

test.each(DOORS)(
  "%s() given a11y or table both as a prop and in use installs both, but for mount()'s a11y, whose place the one in use takes",
  (name, mount) => {
    const el = host();
    mount(el, {
      ...explicit(),
      a11y: tipFrom('p'),
      table: tipFrom('p'),
      use: [a11y(tipFrom('p')), tableOf(tipFrom('p'))],
    });
    expect(el.querySelectorAll('[role=group]')).toHaveLength(name === 'mount' ? 1 : 2);
    expect(el.querySelectorAll('button[aria-expanded]')).toHaveLength(2);
  },
);
const counted = () => {
  const made = { features: 0, updates: 0 };
  const probe: Feature = () => (made.features++, { update: () => void made.updates++, destroy() {} });
  return { made, probe };
};

test.each(DOORS)(
  '%s() given tooltip shows its text, and a new tip of one mode is read by the open tooltip and the next on the same chart',
  (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), defaults: false, tooltip: tipFrom('p') });
    const [chart, canvas] = [m.chart, el.querySelector('canvas')];
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual([`p${5 * DAY}`, 'a: p0.5']);

    const sized = (names: string[]) =>
      ({
        mode: 'x',
        title: (x: number) => names[x / DAY]!,
        value: (y: number) => `${y * 100}%`,
        snap: (x: number) => Math.floor(x / DAY / 2) * 2 * DAY,
      }) as const;
    const names = Array.from({ length: 11 }, (_, i) => `arm ${i}`);
    m.update({ tooltip: sized(names) });
    expect(tipRows(el)).toEqual(['arm 4', 'a: 50%']);
    hover(el, 130, 50);
    expect(tipRows(el)).toEqual(['arm 6', 'a: 50%']);
    m.update({ tooltip: sized(names.map(n => n.toUpperCase())) });
    expect(tipRows(el)).toEqual(['ARM 6', 'a: 50%']);
    m.update({ tooltip: tipFrom('q') });
    expect(tipRows(el)).toEqual([`q${6.5 * DAY}`, 'a: q0.5']);
    expect([m.chart, el.querySelector('canvas')]).toEqual([chart, canvas]);

    const near = (p: string) =>
      ({ mode: 'nearest', text: (label: string, x: number) => `${p}${label} ${x / DAY}` }) as const;
    m.update({ tooltip: near('p'), marks: dotted() });
    const rebuilt = m.chart;
    expect(rebuilt).not.toBe(chart);
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual(['pa 5']);
    m.update({ tooltip: near('q') });
    expect(tipRows(el)).toEqual(['qa 5']);
    expect(m.chart).toBe(rebuilt);

    m.update({ tooltip: undefined });
    expect(tipRows(el)).toBeUndefined();
    hover(el, 100, 50);
    expect(tipRows(el)).toBeUndefined();
  },
);

test.each(DOORS)(
  '%s() given one tip as tooltip, a11y and table reads a new one in all three, and an equal copy runs no feature update()',
  (_, mount) => {
    const el = host();
    const { made, probe } = counted();
    const all = (tip: ReturnType<typeof tipFrom>) => ({ tooltip: tip, a11y: tip, table: tip });
    const p = tipFrom('p');
    const m = mount(el, { ...explicit(), ...all(p), use: [probe] });
    hover(el, 100, 50);
    viewData(el).click();
    const updates = made.updates;
    m.update(all({ ...p }));
    expect(made).toEqual({ features: 1, updates });
    m.update(all(tipFrom('q')));
    expect(made.features).toBe(1);
    expect(tipRows(el)).toEqual([`q${5 * DAY}`, 'a: q0.5']);
    expect(dataOf(el)!.body[0]).toEqual(['q0', 'q0.5']);
    press(el);
    expect(said(el)).toEqual(['q0', 'a: q0.5']);
  },
);

test.each(DOORS)(
  '%s() given only a11y runs no feature update() for a new tip of the same mode',
  (_, mount) => {
    const { made, probe } = counted();
    const m = mount(host(), { ...explicit(), a11y: tipFrom('p'), use: [probe] });
    const updates = made.updates;
    m.update({ a11y: tipFrom('q') });
    expect(made).toEqual({ features: 1, updates });
  },
);

test.each(DOORS)(
  '%s() keeps the tooltip it drew with when an update with a new tip throws, or its formatter throws on the open tooltip',
  (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), tooltip: tipFrom('p') });
    expect(() => m.update({ tooltip: tipFrom('q'), grid: 'z' as never })).toThrow();
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual([`p${5 * DAY}`, 'a: p0.5']);
    const failing = () => {
      throw new Error('no text');
    };
    expect(() => m.update({ tooltip: { ...tipFrom('q'), title: failing } })).toThrow('no text');
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual([`p${5 * DAY}`, 'a: p0.5']);
  },
);

test.each(DOORS)(
  '%s() given tooltip both as a prop and in use installs one of each, the one in use',
  (_, mount) => {
    for (const own of [tooltip, hoverOf]) {
      const el = host();
      mount(el, { ...explicit(), tooltip: tipFrom('p'), use: [own(tipFrom('u'))] });
      expect(tipBoxesOf(el)).toHaveLength(1);
      expect(crossesOf(el)).toHaveLength(1);
      hover(el, 100, 50);
      expect(tipRows(el)).toEqual([`u${5 * DAY}`, 'a: u0.5']);
    }
  },
);

test.each(DOORS)(
  "%s() given a crosshair of mode 'nearest' in use draws no line for its tooltip prop",
  (_, mount) => {
    const el = host();
    mount(el, { ...explicit(), tooltip: tipFrom('p'), use: [crosshair({ mode: 'nearest' })] });
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual([`p${5 * DAY}`, 'a: p0.5']);
    expect(crossesOf(el)).toEqual([]);
  },
);

test.each([
  ['before', (defaults: readonly Feature[], own: Feature) => [own, ...defaults]],
  ['after', (defaults: readonly Feature[], own: Feature) => [...defaults, own]],
] as const)("a hover feature listed %s a spec's own is not installed twice", (place, list) => {
  const spec = lineChart.spec({ data: [1, 2], ...BOX });
  const spots = scatterChart.spec({ data: [1, 2], ...BOX });
  const installed = ({ use, ...options }: Options, own: Feature) => {
    const el = host();
    plot(el, { ...options, use: [...list(use!, own)] });
    const boxes = tipBoxesOf(el);
    hover(el, 50, 50);
    return { el, count: [boxes.length, crossesOf(el).length] };
  };
  expect(installed(spec, crosshair()).count).toEqual([1, 1]);
  expect(installed(spec, hoverOf(tipFrom('u'))).count).toEqual([1, 1]);
  expect(installed(spec, crosshair({ mode: 'nearest' })).count).toEqual([1, place === 'before' ? 0 : 1]);
  expect(installed(spots, crosshair()).count).toEqual([1, 1]);
  for (const chart of [scatterChart, barChart])
    for (const dim of [false, 1, 0.3] as const) {
      const off = chart.spec({ data: [1, 2], ...BOX, tooltip: false, dim });
      const own = installed(off, hoverOf(tipFrom('u')));
      expect([...own.count, linesShown(own.el)]).toEqual([1, 1, 1]);
      expect(installed(off, tooltip(tipFrom('u'))).count).toEqual([1, 0]);
    }
  expect(installed(spots, hoverOf(tipFrom('u'))).count).toEqual([1, place === 'before' ? 1 : 0]);
  const { el, count } = installed(spec, tooltip(tipFrom('u')));
  expect(count).toEqual([1, 1]);
  expect(tipRows(el)![0]!.startsWith('u')).toBe(place === 'before');
});

test.each([
  ['a line', { mark: lineChart, props: {}, lines: ['50px'] }],
  ['an area', { mark: areaChart, props: {}, lines: ['50px'] }],
  ['a standing bar', { mark: barChart, props: {}, lines: [] }],
  ['a lying bar', { mark: barChart, props: { horizontal: true }, lines: [] }],
  ['a line with no tooltip', { mark: lineChart, props: { tooltip: false }, lines: ['50px'] }],
  ['a bar with no tooltip', { mark: barChart, props: { tooltip: false }, lines: [] }],
] as const)(
  "%s chart draws the crosshair where its kind's tooltip is in mode x",
  (_, { mark, props, lines }) => {
    const el = host();
    mark(el, { data: [1, 2, 3], ...BOX, xAxis: false, yAxis: false, ...props } as never);
    hover(el, 50, 50);
    const shown = crossesOf(el).filter(d => d.style.display !== 'none');
    expect(shown.map(d => d.style.left)).toEqual(lines);
  },
);

const ROW_XS = [0, 5, 10];
const lineA = (color = RED) => line({ label: 'a', x: ROW_XS, y: [2, 2, 2], color, width: 4 });
const dotsOf = (label: string, x: number, color: string) => dots({ label, x: [x], y: [2], r: [6], color });
const tipBoxes = (el: HTMLElement) => tipBoxesOf(el).length;

test.each([
  [
    'a line',
    [lineA(), line({ label: 'b', x: ROW_XS, y: [1, 1, 1], color: BLUE, width: 4 })],
    [100, 50],
    ['5', 'a: 2 kg', 'b: 1 kg'],
    true,
  ],
  [
    'bars',
    [
      bar({ label: 'a', x1: [4], x2: [6], y: [3], color: RED }),
      bar({ label: 'b', x1: [8], x2: [10], y: [3], color: BLUE }),
    ],
    [100, 50],
    ['5 · a: 3 kg'],
    false,
  ],
  ['dots', [dotsOf('a', 5, RED), dotsOf('b', 9, BLUE)], [100, 50], ['5 · a: 2 kg'], false],
] as const)(
  'mount() over %s has every easy default, and each opt-out turns its own off',
  async (_, marks, [px, py], text, crossed) => {
    const opened = (o: Partial<PlotOptions> = {}) => {
      const el = host();
      const m = mount(el, framed({ marks: [...marks], ...o }));
      return { el, m };
    };
    const { el } = opened();
    expect(shows(el, RED)).toBe(false);
    await expect.poll(() => shows(el, RED)).toBe(true);
    hover(el, px, py);
    expect(tipRows(el)).toEqual(text);
    expect(linesShown(el)).toBe(crossed ? 1 : 0);
    const blue = () => shows(el, BLUE);
    await expect.poll(blue).toBe(false);
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(said(el).at(-1)).toContain('kg');

    const still = opened({ animate: false }).el;
    expect(shows(still, RED)).toBe(true);
    hover(still, px, py);
    expect(shows(still, BLUE)).toBe(false);

    const bright = opened({ animate: false, dim: false }).el;
    hover(bright, px, py);
    expect(shows(bright, BLUE)).toBe(true);
    expect(tipRows(bright)).toEqual(text);

    const boxless = opened({ animate: false, tooltip: false }).el;
    hover(boxless, px, py);
    expect(tipBoxes(boxless)).toBe(0);
    expect(shows(boxless, BLUE)).toBe(false);
    expect(linesShown(boxless)).toBe(crossed ? 1 : 0);
    groupOf(boxless).focus();
    await keys('{ArrowRight}');
    expect(said(boxless).join()).toBe(said(el).join());

    const lineless = opened({ crosshair: false }).el;
    expect([crossesOf(lineless).length, tipBoxes(lineless)]).toEqual([0, 1]);

    const mute = opened({ a11y: false }).el;
    expect(mute.querySelector('[role=group], [aria-live], canvas[aria-hidden]')).toBeNull();
    expect(tipBoxes(mute)).toBe(1);

    const off = opened({ defaults: false }).el;
    const bare = host();
    mountBare(bare, framed({ marks: [...marks] }) as never);
    expect(off.innerHTML).toBe(bare.innerHTML);
    expect(drawn(off)).toBe(drawn(bare));
    hover(off, px, py);
    expect(shows(off, BLUE)).toBe(true);
  },
);

test('mount() puts one of each where a default and its twin in use meet', () => {
  const counts = (o: Partial<PlotOptions>) => {
    const el = host();
    mount(el, framed({ marks: [lineA()], ...o }));
    hover(el, 100, 50);
    return [tipBoxes(el), crossesOf(el).length, el.querySelectorAll('[role=group]').length, tipRows(el)?.[0]];
  };
  const u = tipFrom('u');
  expect(counts({})).toEqual([1, 1, 1, '5']);
  expect(counts({ use: [tooltip(u)] })).toEqual([1, 1, 1, 'u5']);
  expect(counts({ use: [hoverOf(u)] })).toEqual([1, 1, 1, 'u5']);
  expect(counts({ use: [crosshair()] })).toEqual([1, 1, 1, '5']);
  expect(counts({ use: [crosshair({ mode: 'nearest' })] })).toEqual([1, 0, 1, '5']);
  expect(counts({ use: [a11y(u)], a11y: u })).toEqual([1, 1, 1, '5']);
  expect(counts({ use: [tooltip(u)], tooltip: false })).toEqual([1, 1, 1, 'u5']);
  expect(counts({ tooltip: u, use: [hoverOf(tipFrom('w'))] })).toEqual([1, 1, 1, 'w5']);
});

test("an animate() in use, even one that does nothing, stands in place of mount()'s, and so does a painter of the app's own", () => {
  for (const feature of [
    swiftplot.animate({ duration: 0 }),
    ((c: Internals) => (c.onPaint(draw => draw()), { destroy() {} })) as Feature,
  ]) {
    const el = host();
    mount(el, framed({ marks: [lineA()], use: [feature] }));
    expect(shows(el, RED)).toBe(true);
  }
});

test('a11y with no text of its own reads that of the tooltip given as a prop or in use', async () => {
  for (const o of [
    { tooltip: tipFrom('u') },
    { use: [tooltip(tipFrom('u'))] },
    { use: [hoverOf(tipFrom('u'))] },
  ]) {
    const el = host();
    mount(el, framed({ marks: [lineA()], ...o }));
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(said(el)).toEqual(['u0', 'a: u2']);
  }
  const el = host();
  mount(el, framed({ marks: [lineA()], a11y: tipFrom('p') }));
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5', 'a: 2 kg']);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['p0', 'a: p2']);
});

test('update() turns the defaults of mount() off and on, and reads the axes and marks it has now', () => {
  const el = host();
  const m = mount(el, framed({ marks: [], animate: false }));
  const empty = m.chart;
  m.update({ marks: [lineA()] });
  expect(m.chart).not.toBe(empty);
  const first = m.chart;
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5', 'a: 2 kg']);
  m.update({ y: { domain: [0, 4], label: '', format: v => `${v} lb` } });
  expect(tipRows(el)).toEqual(['5', 'a: 2 lb']);
  m.update({
    y: { domain: [0, 4], label: '' },
    locale: 'de',
    marks: [line({ label: 'a', x: ROW_XS, y: [2, 2.5, 2], color: RED })],
  });
  expect(tipRows(el)).toEqual(['5', 'a: 2,5']);
  expect(m.chart).toBe(first);
  m.update({ tooltip: false });
  expect(tipBoxes(el)).toBe(0);
  m.update({ tooltip: undefined, marks: [dotsOf('a', 5, RED)] });
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5 · a: 2']);
  m.update({ defaults: false });
  expect([tipBoxes(el), groupOf(el)]).toEqual([0, null]);
  m.update({ defaults: undefined });
  expect([tipBoxes(el), groupOf(el).tabIndex]).toEqual([1, 0]);
});

test('mount() keeps a tooltip and an a11y that an update leaves out, gives its own for undefined and none for false', () => {
  const el = host();
  const m = mount(
    el,
    framed({ marks: [lineA()], animate: false, tooltip: tipFrom('p'), a11y: tipFrom('p') }),
  );
  const shown = (px: number) => {
    hover(el, px, 50);
    const tip = tipRows(el);
    press(el, 'Home');
    return [tip, said(el)];
  };
  m.update({ grid: false });
  expect(shown(100)).toEqual([
    ['p5', 'a: p2'],
    ['p0', 'a: p2'],
  ]);
  m.update({ tooltip: undefined, a11y: undefined });
  expect(shown(180)).toEqual([
    ['10', 'a: 2 kg'],
    ['0', 'a: 2 kg'],
  ]);
  m.update({ tooltip: false, a11y: false });
  expect([tipBoxes(el), groupOf(el)]).toEqual([0, null]);
});

test('with defaults: false what is given is on, and nothing else', () => {
  const seen = (o: Partial<PlotOptions>) => {
    const el = host();
    mount(el, framed({ defaults: false, marks: [lineA()], ...o }));
    return [tipBoxes(el), crossesOf(el).length, el.querySelectorAll('[role=group]').length, shows(el, RED)];
  };
  const tip = tipFrom('p');
  expect(seen({})).toEqual([0, 0, 0, true]);
  expect(seen({ tooltip: tip })).toEqual([1, 1, 0, true]);
  expect(seen({ tooltip: tip, crosshair: false })).toEqual([1, 0, 0, true]);
  expect(seen({ crosshair: true })).toEqual([0, 1, 0, true]);
  expect(seen({ a11y: tip })).toEqual([0, 0, 1, true]);
  expect(seen({ animate: true })).toEqual([0, 0, 0, false]);
  expect(seen({ dim: 0.3 })).toEqual([0, 0, 0, true]);
});

test('a bar with a hoverColor takes it on mount() with neither a dim nor a tooltip', () => {
  const el = host();
  mount(
    el,
    framed({
      animate: false,
      dim: false,
      tooltip: false,
      marks: [bar({ label: 'a', x1: [4], x2: [6], y: [4], color: RED, hoverColor: BLUE })],
    }),
  );
  hover(el, 100, 50);
  expect(shows(el, BLUE)).toBe(true);
});

test('a dim or a hoverColor given with defaults: false shows on hover with nothing else on', () => {
  const b = line({ label: 'b', x: ROW_XS, y: [1, 1, 1], color: BLUE, width: 4 });
  const opened = (o: Partial<PlotOptions>) => {
    const el = host();
    const m = mount(el, framed({ defaults: false, marks: [lineA(), b], ...o }));
    hover(el, 100, 50);
    return { el, m };
  };
  for (const [dim, lit] of [
    [undefined, true],
    [false, true],
    [1, true],
    [0.3, false],
    [0, false],
  ] as const)
    expect(shows(opened({ dim }).el, BLUE), String(dim)).toBe(lit);

  const { el, m } = opened({});
  for (const dim of [0.3, undefined, 0.3, false] as const) {
    m.update({ dim });
    hover(el, 100, 50);
    expect(shows(el, BLUE)).toBe(!dim);
    expect([tipBoxes(el), crossesOf(el).length, groupOf(el)]).toEqual([0, 0, null]);
  }
  m.update({ dim: 0.3, marks: [dotsOf('a', 5, RED), dotsOf('b', 9, BLUE)] });
  hover(el, 100, 50);
  expect(shows(el, BLUE)).toBe(false);

  const bars = [bar({ label: 'a', x1: [4], x2: [6], y: [4], color: RED, hoverColor: BLUE })];
  expect(shows(opened({ marks: bars }).el, BLUE)).toBe(true);
});

test("the default text of mount() is each axis's own", () => {
  const said = (px: number, py: number, o: Partial<PlotOptions> & Pick<PlotOptions, 'marks'>) => {
    const el = host();
    mount(el, framed(o));
    hover(el, px, py);
    return tipRows(el);
  };
  const y2 = { domain: [0, 100] as Span, label: '', format: (v: number) => `${v} %` };
  const onY2 = dots({ label: 'a', x: [8], y: [50], r: [6], color: BLUE, yAxis: 'y2' });
  expect(said(100, 50, { y2, marks: [dotsOf('a', 5, RED), onY2] })).toEqual(['5 · a: 2 kg']);
  expect(said(160, 50, { y2, marks: [dotsOf('a', 5, RED), onY2] })).toEqual(['8 · a: 50 %']);
  const lineY2 = line({ label: 'a', x: ROW_XS, y: [50, 50, 50], color: BLUE, yAxis: 'y2' });
  expect(said(100, 50, { y2, marks: [lineA(), lineY2] })).toEqual(['5', 'a: 2 kg', 'a: 50 %']);

  const gappy = line({ label: 'a', x: ROW_XS, y: [2, NaN, 2], color: RED });
  expect(said(100, 50, { marks: [gappy, line({ label: 'b', x: [5], y: [1e21], color: BLUE })] })).toEqual([
    '5',
    'a: –',
    'b: 1e+21 kg',
  ]);
  // Between rows the nearest row is read.
  expect(said(140, 50, { marks: [lineA()] })).toEqual(['5', 'a: 2 kg']);
  expect(said(100, 50, { marks: [line({ x: ROW_XS, y: [2, 2, 2], color: RED })] })).toEqual(['5']);
  expect(said(100, 50, { marks: [dots({ x: [5], y: [2], r: [6], color: RED })] })).toEqual(['5 · 2 kg']);

  const named = swiftplot.band({ label: '', categories: ['mon', 'tue'] });
  expect(
    said(150, 50, { x: named, marks: [bar({ label: 'a', dodge: 'd', x: [0, 1], y: [3, 4], color: RED })] }),
  ).toEqual(['tue · a: 4 kg']);
  expect(
    said(50, 75, {
      x: { domain: [0, 10], label: '' },
      y: named,
      valueAxis: 'x',
      marks: [bar({ label: 'a', dodge: 'd', x: [6, 8], y: [0, 1], horizontal: true, color: RED })],
    }),
  ).toEqual(['mon · a: 6']);

  const days = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2), Date.UTC(2026, 0, 3)];
  expect(
    said(100, 50, {
      x: time({ label: '' }),
      marks: [line({ label: 'a', x: days, y: [2, 2, 2], color: RED })],
    }),
  ).toEqual(['2026-01-02', 'a: 2 kg']);
  expect(
    said(100, 50, {
      x: time({ label: '', format: () => 'day' }),
      marks: [line({ label: 'a', x: days, y: [2, 2, 2], color: RED })],
    }),
  ).toEqual(['day', 'a: 2 kg']);

  const powers = swiftplot.log({ label: '', domain: [0.001, 10] });
  expect(
    said(100, 50, {
      y: powers,
      marks: [dots({ label: 'a', x: [5], y: powers.col([0.003]), r: [100], color: RED })],
    }),
  ).toEqual(['5 · a: 0.003']);

  const grid = swiftplot.heatmap({ values: [7, 8], columns: 2 });
  expect(said(50, 50, { x: named, y: named, marks: [grid] })).toEqual(['mon · mon · 7']);

  const polar = { x: undefined, y: undefined, frame: 'polar' } as const;
  const slices = (labels?: string[]) =>
    swiftplot.arcs({ values: [1, 3], colors: [RED, BLUE], ...(labels && { labels }) });
  expect(said(110, 30, { ...polar, marks: [slices(['one', 'two'])] })).toEqual(['one: 1']);
  expect(said(110, 30, { ...polar, marks: [slices()] })).toEqual(['1']);
});

const highLine = () =>
  line({ label: 'ma', x: ROW_XS, y: [3.9, 3.9, 3.9], color: BLUE, hit: swiftplot.nearestOnLine });

test.each([
  [
    'candles',
    () =>
      swiftplot.candlestick({
        label: 'c',
        x: [5],
        open: [1],
        high: [3.5],
        low: [0.5],
        close: [3],
        color: RED,
      }),
    '5 · c: 3 kg',
  ],
  [
    'boxes',
    () =>
      swiftplot.box({
        label: 'b',
        x: [5],
        min: [0.5],
        q1: [1],
        median: [2],
        q3: [3],
        max: [3.5],
        color: RED,
      }),
    '5 · b: 2 kg',
  ],
  ['a heatmap', () => swiftplot.heatmap({ values: Array(55).fill(7), columns: 11 }), '5 · 2 kg · 7'],
  ['ticks', () => swiftplot.ticks({ label: 't', x: [5], y: [2], size: 8, color: RED }), '5 · t: 2 kg'],
  ['bars', () => bar({ label: 'b', x1: [4], x2: [6], y: [3], color: RED }), '5 · b: 3 kg'],
  ['dots', () => dotsOf('d', 5, RED), '5 · d: 2 kg'],
] as const)('the default text and keys of mount() reach %s beside a line', async (_, mark, text) => {
  const el = host();
  mount(el, framed({ animate: false, marks: [mark(), highLine()] }));
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual([text]);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el).join()).toMatch(/ · /);
  await keys('{ArrowDown}');
  expect(said(el).join()).toContain('ma: 3.9 kg');
});

test('the default text of mount() reads lines and areas at the x beside rules, zones and error bars', () => {
  const marks = [
    swiftplot.zone({ x1: 2, x2: 4, color: BLUE }),
    swiftplot.rule({ y: 1, color: BLUE }),
    swiftplot.errorBars({ x: [5], y1: [1], y2: [3], color: RED }),
  ];
  const filled = swiftplot.area({ label: 'f', x: ROW_XS, y: [1, 1, 1], color: RED });
  expect(pointed(100, 50, { marks: [...marks, lineA(), filled] })).toEqual(['5', 'a: 2 kg', 'f: 1 kg']);
  expect(pointed(140, 50, { marks })).toEqual([]);
});

test.each([true, false] as const)(
  'mount() keeps the chart as marks come and go beside a line, with tooltip: %s',
  tooltip => {
    const el = host();
    const onHover = vi.fn();
    const m = mount(el, framed({ animate: false, marks: [lineA()], tooltip, onHover } as never));
    const { chart } = m;
    const rows = tooltip ? ['5', 'a: 2 kg'] : undefined;
    hover(el, 100, 50);
    onHover.mockClear();
    for (const extra of [[dotsOf('d', 5, BLUE)], [], [bar({ x1: [4], x2: [6], y: [3], color: RED })], []]) {
      m.update({ marks: [lineA(), ...extra] });
      expect(m.chart).toBe(chart);
      expect(linesShown(el)).toBe(1);
      expect(tipRows(el)).toEqual(rows);
    }
    expect(onHover).not.toHaveBeenCalledWith(null);

    m.update({ marks: [dotsOf('d', 5, RED)] });
    expect(m.chart).not.toBe(chart);
    hover(el, 100, 50);
    expect(tipRows(el)).toEqual(tooltip ? ['5 · d: 2 kg'] : undefined);
    const spots = m.chart;
    m.update({ marks: [lineA(), dotsOf('d', 5, RED)] });
    expect(m.chart).toBe(spots);
  },
);

test('a failed update() of mount() and a tooltip given for a while leave the mode of the default text', () => {
  const el = host();
  const m = mount(el, framed({ animate: false, marks: [lineA()] }));
  const both = [lineA(), dotsOf('d', 5, BLUE)];
  expect(() => m.update({ marks: [dotsOf('d', 5, BLUE)], grid: 'z' as never })).toThrow();
  m.update({ marks: both });
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5', 'a: 2 kg']);
  m.update({ tooltip: { mode: 'nearest', text: () => 'own' } });
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['own']);
  m.update({ tooltip: undefined });
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5', 'a: 2 kg']);
});

test('the default mode of mount() follows the marks it has had, through failed updates and tooltips given for a while', () => {
  const lines = () => [lineA()];
  const both = () => [lineA(), dotsOf('d', 5, BLUE)];
  const spots = () => [dotsOf('d', 5, BLUE)];
  const own = { mode: 'nearest', text: () => 'own' } as const;
  const steps = [lines, both, spots, () => []].flatMap(marks =>
    [undefined, own, tipFrom('u')].flatMap(tooltip =>
      [false, true].map(fails => ({ marks, tooltip, fails })),
    ),
  );
  type Has = Pick<(typeof steps)[number], 'tooltip'> & { x: boolean };
  const modeOf = ({ tooltip, x }: Has) => tooltip?.mode ?? (x ? 'x' : 'nearest');
  for (const start of [lines, spots])
    for (const a of steps)
      for (const b of steps) {
        const el = host();
        const m = mount(el, framed({ animate: false, marks: start() }));
        let has: Has = { tooltip: undefined, x: start === lines };
        const now = { marks: both, tooltip: undefined, fails: false };
        for (const s of [now, a, b, now]) {
          const { chart } = m;
          const update = () =>
            m.update({ marks: s.marks(), tooltip: s.tooltip, ...(s.fails && { grid: 'z' as never }) });
          if (s.fails) {
            expect(update).toThrow();
            continue;
          }
          update();
          const next = { tooltip: s.tooltip, x: s.marks === lines || (has.x && s.marks === both) };
          expect(m.chart === chart).toBe(modeOf(next) === modeOf(has));
          has = next;
        }
        hover(el, 100, 50);
        expect(tipRows(el)).toEqual(has.x ? ['5', 'a: 2 kg'] : ['5 · d: 2 kg']);
        m.destroy();
        el.remove();
      }
});

test('the default time title of mount() is made once for the same columns, zone, locale and unit', () => {
  const el = host();
  const sorts = vi.spyOn(Object.getPrototypeOf(Float64Array.prototype) as Float64Array, 'sort');
  const at = (step: number) => [0, 1, 2].map(i => Date.UTC(2026, 0, 1, 9) + i * step);
  const [minutes, halves] = [at(6e4), at(3e4)];
  const given = (x: Col, o: object = {}, locale?: string) =>
    framed({
      animate: false,
      locale,
      x: time({ label: '', ...o }),
      marks: [line({ label: 'a', x, y: [2, 2, 2], color: RED })],
    });
  const m = mount(el, given(minutes));
  const title = (x: Col, o?: object, locale?: string) => {
    for (let i = 0; i < 3; i++) {
      m.update(given(x, o, locale));
      hover(el, 98 + i, 50);
    }
    return tipRows(el)![0]!;
  };
  hover(el, 100, 50);
  expect(title(minutes)).toBe('2026-01-01 09:01');
  expect(sorts).toHaveBeenCalledTimes(1);
  expect(title(halves)).toBe('2026-01-01 09:00:30');
  expect(title(halves, { timeZone: 'Asia/Tokyo' })).toBe('2026-01-01 18:00:30');
  expect(title(halves, { utc: false })).toBe('2026-01-01 04:00:30');
  expect(title(halves, {}, 'de')).toBe('1. Jan. 2026, 09:00:30');
  expect(sorts).toHaveBeenCalledTimes(5);
  expect(title(halves, { unit: 'day' })).toBe('2026-01-01');
  expect(title(minutes)).toBe('2026-01-01 09:01');
  expect(sorts).toHaveBeenCalledTimes(6);

  title(minutes, { utc: false });
  expect(sorts).toHaveBeenCalledTimes(7);
  const options = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...options,
    timeZone: 'America/Chicago',
  });
  title(minutes, { utc: false });
  expect(sorts).toHaveBeenCalledTimes(8);
});

test.each(['x', 'y', 'y2'] as const)(
  'the default title on %s of mount() after any updates is that of a chart made anew',
  k => {
    const real = new Intl.DateTimeFormat().resolvedOptions();
    const system = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    const move = (utc: boolean) => system.mockReturnValue({ ...real, ...(utc && { timeZone: 'UTC' }) });
    const at = (step: number) => [0, 1, 2].map(i => Date.UTC(2026, 0, 1, 9) + i * step);
    const minutes = at(6e4);
    const columns = [minutes, at(1e3), at(DAY)];
    const axes: [string, Axis][] = [
      ['utc', time({ label: '' })],
      ['local', time({ label: '', utc: false })],
      ['named', time({ label: '', timeZone: 'Asia/Tokyo' })],
      ['a unit', time({ label: '', unit: 'day' })],
      ['a format', time({ label: '', utc: false, format: t => `at ${t}` })],
      ['numbers', { domain: 'nice', label: '' }],
    ];
    const other = k === 'y' ? 'y2' : 'y';
    const given = (axis: Axis, c: Col) =>
      framed({
        animate: false,
        x: { domain: [0, 10], label: '' },
        ...(k !== 'x' && { [other]: { domain: [0, 4], label: '' } }),
        [k]: axis,
        marks: [
          line({
            label: 'a',
            x: k === 'x' ? c : ROW_XS,
            y: k === 'x' ? [2, 2, 2] : c,
            color: RED,
            yAxis: k === 'y2' ? 'y2' : 'y',
          }),
          ...(k === 'x' ? [] : [line({ label: 'b', x: ROW_XS, y: [1, 1.5, 2], color: BLUE, yAxis: other })]),
        ],
      });
    const read = (el: HTMLElement) => {
      hover(el, 98, 50);
      hover(el, 100, 50);
      return tipRows(el);
    };
    const fresh = (o: PlotOptions) => {
      const el = host();
      const m = mount(el, o);
      const rows = read(el);
      m.destroy();
      el.remove();
      return rows;
    };
    // Other columns on one axis and other axes over one column; the product of both takes seconds.
    const options = axes.flatMap(([name, axis], n) =>
      (n ? [minutes] : columns).map((c, i) => ({ name: `${name} ${i}`, o: () => given(axis, c) })),
    );
    for (const a of options)
      for (const b of options) {
        move(true);
        const el = host();
        const m = mount(el, a.o());
        expect(read(el), a.name).toEqual(fresh(a.o()));
        expect(() => m.update({ ...b.o(), grid: 'z' as never })).toThrow();
        expect(read(el), `${a.name}, a failed ${b.name}`).toEqual(fresh(a.o()));
        m.update(b.o());
        move(false);
        m.update(b.o());
        expect(read(el), `${a.name}, ${b.name}`).toEqual(fresh(b.o()));
        m.update(a.o());
        expect(read(el), `${a.name}, ${b.name}, ${a.name}`).toEqual(fresh(a.o()));
        m.destroy();
        el.remove();
      }
    move(true);
    expect(fresh(options[3]!.o())!.join()).toContain('2026-01-01 09:01');
    move(false);
    expect(fresh(options[3]!.o())!.join()).toContain('2026-01-01 04:01');
  },
);

test.each<[string, (x: Col) => Mark[]]>([
  ['a line', x => [line({ label: 'a', x, y: [2, 2, 2], color: RED })]],
  ['an area', x => [swiftplot.area({ label: 'a', x, y: [2, 2, 2], color: RED })]],
  ['dots', x => [dots({ label: 'a', x, y: [2, 2, 2], r: [4, 4, 4], color: RED })]],
  ['bars', x => [bar({ x1: x, x2: x, y: [2, 2, 2], color: RED })]],
  ['stacked bars', x => [bar({ x, y: [2, 2, 2], stack: 's', width: 3e4, color: RED })]],
  ['lying stacked bars', x => [bar({ x, y: [1, 2, 3], stack: 's', horizontal: true, color: RED })]],
  [
    'a line and error bars with a missing end',
    x => [
      line({ label: 'a', x, y: [2, 2, 2], color: RED }),
      swiftplot.errorBars({ x, y1: [1, Number.NaN, 1], y2: [3, 3, 3], color: RED }),
    ],
  ],
  [
    'a line and level error bars with a missing end',
    x => [
      line({ label: 'a', x, y: [2, 2, 2], color: RED }),
      swiftplot.errorBars({ y: [1, 2, 3], x1: x, x2: [x[2]!, x[2]!, Number.NaN], color: RED }),
    ],
  ],
  [
    'a line and a heatmap',
    x => [
      line({ label: 'a', x, y: [2, 2, 2], color: RED }),
      swiftplot.heatmap({ values: [1, 2, 3], columns: 3, x: [x[0]!, x[2]!], y: [0, 4] }),
    ],
  ],
])('the default title of mount() over %s sorts its times again only for other columns', (_, marks) => {
  const minutes = (n: number) => Float64Array.from([0, 1, 2], i => Date.UTC(2026, 0, 1, 9 + n) + i * 6e4);
  const [a, b] = [minutes(0), minutes(1)];
  const sorts = vi.spyOn(Object.getPrototypeOf(Float64Array.prototype) as Float64Array, 'sort');
  const memos = new Map<string, { deps: readonly unknown[]; value: unknown }>();
  const memo = <T>(name: string, deps: readonly unknown[], make: () => T): T => {
    const hit = memos.get(name);
    if (hit?.deps.length === deps.length && hit.deps.every((d, i) => Object.is(d, deps[i])))
      return hit.value as T;
    const value = make();
    memos.set(name, { deps, value });
    return value;
  };
  const read = (x: Col, axis: Axis) => {
    const list = marks(x);
    const tip = defaultTip({ marks: list, x: axis }, () => list, { memo });
    // As the mark reports it: a lying bar declares its value on x.
    const hit = {
      x: x[1]!,
      y: 2,
      distance: 0,
      row: 1,
      mark: list[0]!,
      ...(lies(list[0]!) && { valueAxis: 'x' }),
    };
    return tip.mode === 'x' ? tip.title(x[1]!) : tip.text('', x[1]!, 2, undefined, '', 'y', hit as never);
  };
  const axis = time({ label: '' });
  for (let i = 0; i < 3; i++) expect(read(a, axis)).toContain('2026-01-01 09:01');
  expect(sorts).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 3; i++) expect(read(b, axis)).toContain('2026-01-01 10:01');
  expect(sorts).toHaveBeenCalledTimes(2);
  read(b, { domain: 'nice', label: '' });
  expect(memos.get('title x')!.deps).toEqual([]);
  expect(read(b, axis)).toContain('2026-01-01 10:01');
  read(b, time({ label: '', format: String }));
  expect(memos.get('title x')!.deps).toEqual([]);
});

test('the default title of a heatmap and of level error bars has the time where their days alone are not enough', () => {
  const t = Date.UTC(2026, 0, 1);
  const H = 36e5;
  const values = Array.from({ length: 25 }, (_, i) => i);
  const x = time({ label: '', domain: [t, t + 25 * H] });
  // The first and the last of the 25 hours are a day apart.
  const hours = [t, t + 25 * H] as Span;
  const grid = (o: object) => [swiftplot.heatmap({ values, columns: 25, ...o } as never)];
  expect(pointed(100, 50, { x, marks: grid({ x: hours, y: [0, 4] }) })![0]).toMatch(/^2026-01-01 12:30/);
  const up = time({ label: '', domain: hours });
  expect(pointed(100, 50, { y: up, marks: grid({ columns: 1, x: [0, 10], y: hours }) })![0]).toContain(
    '2026-01-01 12:30',
  );
  const days = [t, t + 3 * DAY] as Span;
  const three = { values: [1, 2, 3], columns: 3, x: days, y: [0, 4] };
  expect(pointed(100, 50, { x: time({ label: '', domain: days }), marks: grid(three) })![0]).toMatch(
    /^2026-01-02 12:00|^2026-01-02 ·/,
  );
  for (const columns of [1, 0, 1.5, Number.NaN, Infinity])
    expect(pointed(100, 50, { x, marks: grid({ values: [1], columns, x: hours, y: [0, 4] }) })![0]).toMatch(
      /^2026-01-01 ·/,
    );
  expect(pointed(100, 50, { x, marks: grid({ values: [], x: hours, y: [0, 4] }) })).toEqual([]);

  const level = swiftplot.errorBars({
    y: [1, 2],
    x1: [t, t + 9 * H],
    x2: [t + 12 * H, t + 16 * H],
    color: RED,
  });
  expect(pointed(100, 50, { x, marks: [level] })![0]).toBe('2 kg · 2026-01-01 12:30');
});

const HOUR = 36e5;
const FOLD = [Date.UTC(2026, 9, 30, 4), Date.UTC(2026, 9, 30, 4) + 100 * HOUR] as Span;
const grid = (columns: number, rows: number, edges: object) =>
  swiftplot.heatmap({ values: Array<number>(columns * rows).fill(1), columns, ...edges });

test.each<[string, 'x' | 'y', (c: (...days: number[]) => Col) => Mark[], string?]>([
  ['dots', 'x', c => [dots({ x: c(1, 1.5, 3), y: [1, 2, 3], r: [9, 9, 9], color: RED })]],
  ['dots', 'y', c => [dots({ y: c(1, 1.5, 3), x: [1, 5, 9], r: [9, 9, 9], color: RED })]],
  ['bars over spans', 'x', c => [bar({ x1: c(0, 0), x2: c(4, 3), y1: [0, 2], y2: [1, 4], color: RED })]],
  [
    'lying bars over spans',
    'y',
    c => [bar({ y1: c(0, 0), y2: c(4, 3), x1: [0, 5], x2: [3, 9], horizontal: true, color: RED })],
  ],
  ['bars to an end', 'y', c => [bar({ y1: c(0, 0), y2: c(3, 2.5), x1: [0, 5], x2: [3, 9], color: RED })]],
  ['bars to an x and a y', 'x', () => [bar({ x: [18e4, 12e4], y: [1, 3], color: RED })], 'minutes'],
  ['bars to an x and a y', 'y', () => [bar({ x: [4, 2], y: [12e4, 18e4], color: RED })], 'minutes'],
  ['bars over spans to a y', 'x', c => [bar({ x1: c(0, 0), x2: c(4, 3), y: [1, 3], color: RED })]],
  ['bars over spans to a y', 'y', c => [bar({ x1: [0, 4], x2: [4, 9], y: c(2.375, 2.625), color: RED })]],
  ['lying bars to an x', 'x', c => [bar({ x: c(2.375, 2.625), y1: [0, 2], y2: [2, 4], color: RED })]],
  ['lying bars to an x', 'y', c => [bar({ x: [3, 9], y1: c(0, 0), y2: c(4, 3), color: RED })]],
  [
    'lying bars to an x and a y',
    'x',
    () => [bar({ x: [18e4, 12e4], y: [1, 3], horizontal: true, color: RED } as BarOptions)],
    'minutes',
  ],
  [
    'lying bars to an x and a y',
    'y',
    () => [bar({ x: [4, 2], y: [12e4, 18e4], horizontal: true, color: RED } as BarOptions)],
    'minutes',
  ],
  ...(['stack', 'dodge'] as const).flatMap(by => {
    const way = { [by]: 'a', width: DAY / 4, color: RED };
    const [at, to] = [
      [1, 2],
      [1.375, 2.625],
    ] as const;
    const flat = { ...way, horizontal: true };
    return [
      [`a ${by} of bars`, 'x', c => [bar({ ...way, x: c(...at), y: [3, 3] } as never)]],
      [`a ${by} of bars`, 'y', c => [bar({ ...way, x: [2, 6], width: 2, y: c(...to) } as never)]],
      [`lying ${by} of bars`, 'x', c => [bar({ ...flat, x: c(...to), y: [1, 3], width: 1 } as never)]],
      [`lying ${by} of bars`, 'y', c => [bar({ ...flat, x: [9, 9], y: c(...at) } as never)]],
    ] as [string, 'x' | 'y', (c: (...days: number[]) => Col) => Mark[]][];
  }),
  ['level error bars', 'x', c => [errorBars({ y: [1, 3], x1: c(1, 1), x2: c(3, 4), color: RED })]],
  ['upright error bars', 'y', c => [errorBars({ x: [2, 8], y1: c(1, 1), y2: c(3, 4), color: RED })]],
  [
    'level error bars with points',
    'x',
    c => [errorBars({ y: [1, 3], x1: c(1, 1), x2: c(3, 3), point: c(2.375, 2.625), color: RED })],
  ],
  [
    'upright error bars with points',
    'y',
    c => [errorBars({ x: [2, 8], y1: c(1, 1), y2: c(3, 3), point: c(2.375, 2.625), color: RED })],
  ],
  [
    'error bars with a point missing',
    'x',
    c => [errorBars({ y: [1, 3], x1: c(1, 1), x2: c(3, 3), point: c(Number.NaN, 2.375), color: RED })],
  ],
  [
    'boxes',
    'y',
    c => [
      swiftplot.box({
        x: [2, 8],
        min: c(0, 0),
        q1: c(1, 1),
        median: c(2.375, 2.625),
        q3: c(3, 3),
        max: c(4, 4),
        width: 3,
        color: RED,
      }),
    ],
  ],
  [
    'candles',
    'y',
    c => [
      swiftplot.candlestick({
        x: [2, 8],
        open: c(1, 1),
        high: c(4, 4),
        low: c(0, 0),
        close: c(2.375, 2.625),
        width: 3,
        color: RED,
      }),
    ],
  ],
  ['a heatmap', 'x', c => [grid(4, 2, { x: Array.from(c(0, 4)), y: [0, 4] })]],
  ['a heatmap', 'y', c => [grid(2, 4, { y: Array.from(c(0, 4)), x: [0, 10] })]],
  ['a heatmap of minutes not whole', 'x', () => [grid(4, 1, { x: [3e4, 19e4], y: [0, 4] })], 'minutes'],
  ['a heatmap of minutes not whole', 'y', () => [grid(1, 4, { y: [19e4, 3e4], x: [0, 10] })], 'minutes'],
  ['a heatmap over a clock change', 'x', () => [grid(100, 1, { x: FOLD, y: [0, 4] })], 'fold'],
  ['a heatmap over a clock change', 'y', () => [grid(1, 100, { y: FOLD, x: [0, 10] })], 'fold'],
])(
  'the default titles over %s on %s are those of the times its hits report, no two alike',
  (_name, on, marks, at) => {
    const t = Date.UTC(2026, 0, 1);
    const domain = (
      at === 'minutes'
        ? [3e4, 19e4]
        : at === 'fold'
          ? [FOLD[0] + 48 * HOUR, FOLD[0] + 52 * HOUR]
          : [t, t + 4 * DAY]
    ) as Span;
    const zone = at === 'fold' ? 'America/New_York' : 'UTC';
    const el = host();
    const onHover = vi.fn();
    mount(
      el,
      framed({
        animate: false,
        [on]: time({ label: '', domain, timeZone: zone }),
        marks: marks((...days) => days.map(d => t + d * DAY)),
        onHover,
      }),
    );
    const titles = new Map<number, string>();
    for (let px = 3; px < 200; px += 10)
      for (let py = 2; py < 100; py += 5) {
        hover(el, px, py);
        const hit = lastHit(onHover);
        // A hit whose value is on x writes its place on y first.
        if (hit)
          titles.set(
            hit[on],
            tipRows(el)![0]!.split(' · ')[(on === 'x') === (hit.valueAxis === 'x') ? 1 : 0]!,
          );
      }
    expect(titles.size).toBeGreaterThan(1);
    const times = [...titles.keys()];
    const read = times.map(v => titles.get(v)!);
    expect(new Set(read).size).toBe(times.length);
    expect(read).toEqual(times.map(timeTitle([times], zone, true)));
  },
);

test('a heatmap reads its cells anew for another number of them, and bars for other spans', () => {
  const x = time({ label: '', domain: [3e4, 19e4] });
  const el = host();
  const of = (columns: number, count = columns) =>
    swiftplot.heatmap({ values: Array<number>(count).fill(1), columns, x: [3e4, 19e4], y: [0, 4] });
  const m = mount(el, framed({ animate: false, x, marks: [of(1)] }));
  const title = (marks: Mark[], px = 125) => {
    m.update({ marks });
    hover(el, px, 50);
    hover(el, px + 1, 50);
    return tipRows(el)![0]!.split(' · ')[0];
  };
  expect(title([of(1)])).toBe('1970-01-01');
  expect(title([of(4)])).toBe('1970-01-01 00:02:10');
  // Two cells of a row of four are drawn, in minutes apart.
  expect(title([of(4, 2)], 25)).toBe('1970-01-01 00:00');
  const spans = (x1: number[], x2: number[]) => [bar({ x1, x2, y1: [0, 2], y2: [2, 4], color: RED })];
  expect(title(spans([3e4, 3e4], [19e4, 19e4]))).toBe('1970-01-01');
  expect(title(spans([3e4, 3e4], [19e4, 189e3]), 30)).toMatch(/^1970-01-01 00:01:(49|50)$/);
});
const stepsDown = (el: HTMLElement) =>
  el.querySelector('[role=group] > [hidden]')!.textContent.startsWith('Up and down arrows step');

test('the default text of mount() reads each bar by its own orientation and axis, whatever bars are beside it', () => {
  const up = bar({ label: 'up', x1: [1], x2: [3], y: [3], color: RED });
  const down = bar({ label: 'down', x: [9], y1: [0.2], y2: [0.6], color: BLUE });
  const el = host();
  const m = mount(el, framed({ animate: false, marks: [up] }));
  hover(el, 40, 50);
  expect(tipRows(el)).toEqual(['2 · up: 3 kg']);
  expect(stepsDown(el)).toBe(false);
  m.update({ marks: [up, down] });
  expect(tipRows(el)).toEqual(['2 · up: 3 kg']);
  expect(stepsDown(el)).toBe(false);
  hover(el, 150, 90);
  expect(tipRows(el)).toEqual(['0.4 kg · down: 9']);
  m.update({ marks: [down] });
  expect(stepsDown(el)).toBe(true);

  const y2 = { domain: [0, 100] as Span, label: '', format: (v: number) => `${v} %` };
  const onY2 = bar({ label: 'b', x: [9], y1: [5], y2: [15], yAxis: 'y2', color: BLUE });
  expect(pointed(150, 90, { y2, marks: [up, onY2] })).toEqual(['10 % · b: 9']);
});

test('the default text and keys of mount() take a bar given a single x and y edges as lying, as bar() does', async () => {
  const el = host();
  const y = swiftplot.band({ label: '', categories: ['mon', 'tue'] });
  const [y1, y2] = swiftplot.bands(2);
  mount(el, framed({ animate: false, y, marks: [bar({ label: 'Orders', x: [6, 8], y1, y2, color: RED })] }));
  hover(el, 50, 75);
  expect(tipRows(el)).toEqual(['mon · Orders: 6']);
  expect(stepsDown(el)).toBe(true);
  groupOf(el).focus();
  await keys('{Home}{ArrowUp}');
  expect(said(el)).toEqual(['tue · Orders: 8']);
});

test('the default x of mount() snaps to the rows of the shown lines alone', async () => {
  const el = host();
  const a = line({ label: 'a', x: [0, 10], y: [2, 2], color: RED });
  const b = line({ label: 'b', x: [5], y: [1], color: BLUE });
  const m = mount(el, framed({ animate: false, marks: [a, b], use: [legend()] }));
  hover(el, 120, 60);
  expect(tipRows(el)).toEqual(['5', 'a: 2 kg', 'b: 1 kg']);
  const entry = entriesOf(el)[1]!;
  entry.dispatchEvent(new MouseEvent('click', middleOf(entry)));
  hover(el, 120, 60);
  expect(tipRows(el)).toEqual(['10', 'a: 2 kg']);
  m.update({ hidden: ['a'] });
  expect(tipRows(el)).toEqual(['5', 'b: 1 kg']);
  m.update({ hidden: ['a', 'b'] });
  expect(tipRows(el)).toEqual(['6']);
  m.update({ hidden: [] });
  expect(tipRows(el)![0]).toBe('5');
});

test('the default text of mount() names a dodged or stacked bar by the place of its row', () => {
  const DAY = 864e5;
  const days = [1, 2, 3].map(d => Date.UTC(2026, 0, d));
  const x = time({ label: '', domain: [days[0]! - DAY, days[2]! + DAY] });
  const two = (o: {
    x: Col;
    width?: number;
    dodge?: string;
    stack?: string;
    horizontal?: boolean;
    y?: Col;
  }) => ['a', 'b'].map(label => bar({ label, y: [3, 3, 3], color: RED, ...o } as BarOptions));
  const daily = two({ x: days, dodge: 'd', width: 0.8 * DAY });
  expect(pointed(90, 90, { x, marks: daily })).toEqual(['2026-01-02 · a: 3 kg']);
  expect(pointed(110, 90, { x, marks: daily })).toEqual(['2026-01-02 · b: 3 kg']);
  const plain = two({ x: [1, 2, 3], dodge: 'd' });
  expect(pointed(36, 90, { marks: plain })).toEqual(['2 · a: 3 kg']);
  expect(pointed(44, 90, { marks: plain })).toEqual(['2 · b: 3 kg']);
  const logged = swiftplot.log({ label: '', domain: [1, 1000] });
  expect(pointed(50, 90, { x: logged, marks: two({ x: logged.col([1, 10, 100]), dodge: 'd' }) })).toEqual([
    '10 · a: 3 kg',
  ]);
  const y = { domain: [0, 8] as Span, label: '' };
  const x1 = [1.1, 2.2, 3.3];
  expect(pointed(44, 45, { y, marks: two({ x: x1, stack: 's', width: 0.7 }) })).toEqual(['2.2 · b: 3']);

  const over = time({ label: '', domain: x.domain as Span });
  const lying = { y: days, horizontal: true, width: 0.8 * DAY };
  expect(pointed(50, 55, { y: over, marks: two({ ...lying, x: [6, 7, 8], dodge: 'd' }) })).toEqual([
    '2026-01-02 · a: 7',
  ]);
  expect(pointed(80, 50, { y: over, marks: two({ ...lying, x: [3, 3, 3], stack: 's' }) })).toEqual([
    '2026-01-02 · b: 3',
  ]);
});

test('the default text of mount() writes every digit of a number and no error of a float sum', () => {
  const at = (x: number, y: number) => dots({ x: [x], y: [y], r: [6], color: RED });
  const on = (lo: number, hi: number): Axis => ({ domain: [lo, hi], label: '' });
  const ms = 1234567890123;
  expect(pointed(100, 50, { x: on(ms - 5, ms + 5), y: on(ms - 5, ms + 5), marks: [at(ms, ms)] })).toEqual([
    `${ms} · ${ms}`,
  ]);
  const most = Number.MAX_SAFE_INTEGER;
  expect(pointed(100, 50, { x: on(0, 2 * most), marks: [at(most, 2)] })).toEqual([`${most} · 2 kg`]);
  expect(pointed(100, 50, { x: on(0, 0.6), marks: [at(0.1 + 0.2, 2)] })).toEqual(['0.3 · 2 kg']);
  expect(pointed(100, 50, { x: on(-1, 1), marks: [at(0, 2)] })).toEqual(['0 · 2 kg']);
  const x = swiftplot.log({ label: '', domain: [1e12, 1e13] });
  const px = (Math.log10(ms) - 12) * 200;
  expect(pointed(px, 50, { x, marks: [at(x.to(ms, x), 2)] })).toEqual([`${ms} · 2 kg`]);
});

test('the default text of mount() gives each part of a tree and a sankey its name and value', async () => {
  const bare = { x: undefined, y: undefined, frame: 'blank' } as const;
  // A parent listed after its child.
  const tree = {
    nodes: ['a', 'root', 'b', 'c'],
    parent: [1, -1, 1, 1],
    value: [3, 99, 1, -2],
    colors: [RED, BLUE],
    text: false,
  } as const;
  expect(
    pointed(20, 50, {
      ...bare,
      marks: [swiftplot.treemap({ ...tree, nodes: [...tree.nodes], colors: [...tree.colors] })],
    }),
  ).toEqual(['a: 3']);
  const rings = swiftplot.sunburst({
    ...tree,
    nodes: [...tree.nodes],
    colors: [...tree.colors],
    label: 'Sizes',
  });
  expect(pointed(100, 50, { ...bare, frame: 'polar', marks: [rings] })).toEqual(['root: 4']);
  expect(pointed(140, 60, { ...bare, frame: 'polar', marks: [rings] })).toEqual(['a: 3']);

  const links = swiftplot.fromLinks([
    { source: 'A', target: 'B', value: 5 },
    { source: 'A', target: 'C', value: 3 },
    { source: 'B', target: 'D', value: Number.NaN },
  ]);
  for (const label of [undefined, 'Flow']) {
    const marks = [swiftplot.sankey({ ...links, colors: [RED, BLUE], text: false, ...(label && { label }) })];
    const el = host();
    mount(el, framed({ ...bare, animate: false, marks }));
    hover(el, 5, 50);
    expect(tipRows(el)).toEqual(['A: 8']);
    groupOf(el).focus();
    await keys('{End}');
    expect(said(el).at(-1)).toBe('A → C: 3');
    await keys('{ArrowLeft}');
    expect(said(el).at(-1)).toBe('A → B: 5');
  }
});

test('the default text of mount() reads a band without the error of taking one end from the other', async () => {
  const x = [0, 5, 10];
  const each = (v: number) => [v, v, v];
  const on = (hi: number): Axis => ({ domain: [0, hi], label: '' });
  const rows = (y: Axis, marks: Mark[]) => pointed(100, 50, { y, marks })!.slice(1);
  const layer = (label: string, v: number) =>
    swiftplot.area({ label, x, y: each(v), stack: 's', color: RED });
  const band = (y1: number, y2: number) =>
    swiftplot.area({ label: 'a', x, y1: each(y1), y2: each(y2), color: RED });

  const el = host();
  mount(el, framed({ animate: false, y: on(110), marks: [layer('a', 100.1), layer('b', 0.2)] }));
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual(['5', 'a: 100.1', 'b: 0.2']);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(expect.arrayContaining(['a: 100.1', 'b: 0.2']));

  expect(rows(on(2e6), [layer('a', 1000000.1), layer('b', 0.2)])).toEqual(['a: 1000000.1', 'b: 0.2']);
  expect(rows(on(110), [band(100.1, 100.3)])).toEqual(['a: 0.2']);
  expect(rows(on(110), [band(100.3, 100.1)])).toEqual(['a: -0.2']);
  expect(rows(on(110), [band(100.1, 100.1)])).toEqual(['a: 0']);
  expect(rows(on(110), [band(0, 0)])).toEqual(['a: 0']);
  expect(rows(on(4e-200), [band(1e-200, 3e-200)])).toEqual(['a: 2e-200']);
  expect(pointed(100, 50, { y: on(1), locale: 'en-US', marks: [band(0.1 + 0.2, 0.3)] })![1]).toBe('a: 0');
  const most = Number.MAX_SAFE_INTEGER;
  expect(rows(on(2 * most), [band(0, most)])).toEqual([`a: ${most}`]);
  const y = swiftplot.log({ label: '', domain: [1, 1000] });
  const at = (v: number) => y.to(v, y);
  expect(rows(y, [band(at(100.1), at(100.3))])).toEqual(['a: 0.2']);
  const own = swiftplot.log({ label: '', domain: [1, 1000], format: v => `${v} own` });
  const exact = own.from(at(100.3), own) - own.from(at(100.1), own);
  expect(exact).not.toBe(0.2);
  expect(rows(own, [band(at(100.1), at(100.3))])).toEqual([`a: ${exact} own`]);
});

test("the default text of mount() reads a band's thickness between its rows without the error of sampling its edges", async () => {
  const y: Axis = { domain: [0, 200], label: '' };
  const read = async (y1: number[], y2: number[], curve?: typeof monotoneX) => {
    const el = host();
    const marks = [
      line({ label: 'l', x: [0, 1, 2, 3, 4], y: [1, 1, 1, 1, 1], color: BLUE }),
      swiftplot.area({ label: 'a', x: [0, 2, 4].slice(0, y1.length), y1, y2, curve, color: RED }),
    ];
    mount(el, framed({ animate: false, y, marks }));
    hover(el, 20, 50);
    const tip = tipRows(el)![2];
    groupOf(el).focus();
    await keys('{Home}', '{ArrowRight}');
    return [tip, said(el).find(s => s.startsWith('a'))];
  };
  expect(await read([25.2, 123.6], [25.6, 124])).toEqual(['a: 0.4', 'a: 0.4']);
  expect(await read([33.87, 13.27, 160.57], [34.27, 13.67, 160.97], monotoneX)).toEqual(['a: 0.4', 'a: 0.4']);
  const big = 1e14;
  const far: Axis = { domain: [big - 1, big + 65], label: '' };
  /** The band's text at the rows' midpoint x = 1 and at its row x = 2. */
  const atBig = (y1: number[], y2: number[]) =>
    [20, 40].map(px => {
      const el = host();
      const marks = [
        line({ label: 'l', x: [0, 1, 2], y: [big, big, big], color: BLUE }),
        swiftplot.area({ label: 'a', x: [0, 2], y1, y2, color: RED }),
      ];
      mount(el, framed({ animate: false, y: far, marks }));
      hover(el, px, 50);
      return tipRows(el)![2];
    });
  const thin = 2 ** -5;
  expect(atBig([big, big], [big + thin, big + thin])).toEqual(['a: 0.03', 'a: 0.03']);
  expect(atBig([big, big + 64], [big + thin, big + 64 + thin])).toEqual(['a: 0.03', 'a: 0.03']);
  expect(atBig([big, big], [big + 0.25, big + 0.25])).toEqual(['a: 0.25', 'a: 0.25']);
  // Two interpolated edges at 1e14 are each off by up to 0.02, so 0.3 is as near as the thickness can be read there.
  expect(atBig([big, big + 64], [big + 0.25, big + 64.25])).toEqual(['a: 0.3', 'a: 0.25']);
  expect(atBig([big, big], [big, big])).toEqual(['a: 0', 'a: 0']);
});

const FAR = 1e14;
const BANDS_READ: [string, y1: number, y2: number, text: string][] = [
  ['a fraction over a large baseline', FAR, FAR + 0.25, '0.25'],
  ['the same below zero', -FAR, -FAR - 0.25, '-0.25'],
  ['two steps of a large baseline', FAR, FAR + 2 ** -5, '0.03'],
  ['one step, which is the rounding of its edges', FAR, FAR + 2 ** -6, '0'],
  ['whole numbers', FAR, FAR + 3, '3'],
  ['one layer on another', 100.1, 100.1 + 0.2, '0.2'],
  ['edges given as decimals', 1735.6, 1740.4, '4.8'],
  ['a thickness the size of its edges', -0.1, 0.2, '0.3'],
  ['tiny edges', 1e-200, 3e-200, '2e-200'],
  ['edges that meet', 100.1, 100.1, '0'],
  ['an edge of -0', 0, -0, '0'],
];
test.each(BANDS_READ)(
  'a band of %s reaches a formatter as measured, and the default text without its rounding error',
  async (_, y1, y2, text) => {
    const x = Array.from({ length: 1001 }, (__, i) => i / 100);
    const pad = Math.max(1, Math.abs(y2 - y1));
    const y = { domain: [Math.min(y1, y2) - pad, Math.max(y1, y2) + pad] as Span, label: '' };
    const marks = [swiftplot.area({ label: 'a', x, y1: x.map(() => y1), y2: x.map(() => y2), color: RED })];
    const el = host();
    const m = mount(el, framed({ animate: false, y, marks }));
    const read = async () => {
      hover(el, 100, 50);
      const tip = tipRows(el)![1]!;
      groupOf(el).focus();
      await keys('{Home}', '{ArrowRight}');
      return [tip, ...said(el).slice(1)];
    };
    expect(await read()).toEqual([`a: ${text}`, `a: ${text}`, `a, passed over: ${text} to ${text}`]);

    const value = vi.fn((v: number) => (Object.is(v, y2 - y1) ? 'measured' : String(v)));
    const tip = { mode: 'x', title: String, value } as const;
    m.update({ tooltip: tip });
    expect(await read()).toEqual(['a: measured', 'a: measured', 'a, passed over: measured to measured']);
    expect(value.mock.calls.every((c: unknown[]) => c.length === 3)).toBe(true);
    const tabled = host();
    mount(tabled, framed({ animate: false, y, marks, table: tip }));
    viewData(tabled).click();
    expect(dataOf(tabled)!.body[0]![1]).toBe('measured');

    const y2Axis = host();
    const right = marks.map(k => ({ ...k, yAxis: 'y2' as const }));
    mount(y2Axis, framed({ animate: false, y2: y, marks: right }));
    hover(y2Axis, 100, 50);
    expect(tipRows(y2Axis)![1]).toBe(`a: ${text}`);

    for (const on of ['y', 'y2'] as const) {
      const format = vi.fn((v: number) => (Object.is(v, y2 - y1) ? 'measured' : String(v)));
      const own = host();
      const given = marks.map(k => ({ ...k, yAxis: on }));
      mount(own, framed({ animate: false, locale: 'en-US', [on]: { ...y, format }, marks: given }));
      format.mockClear();
      hover(own, 100, 50);
      expect(tipRows(own)![1]).toBe('a: measured');
      expect(format).toHaveBeenLastCalledWith(y2 - y1);
      groupOf(own).focus();
      await keys('{Home}', '{ArrowRight}');
      expect(said(own).slice(1)).toEqual(['a: measured', 'a, passed over: measured to measured']);
    }
  },
);

test('the range passed over runs from the least row to the greatest, in either direction', async () => {
  const x = Array.from({ length: 41 }, (_, i) => i / 4);
  const y = x.map((_, i) => [2, 1, 3][i % 3]!);
  const el = host();
  mount(el, framed({ animate: false, marks: [line({ label: 'a', x, y, color: RED })] }));
  groupOf(el).focus();
  await keys('{Home}', '{PageUp}');
  expect(said(el).at(-1)).toBe('a, passed over: 1 kg to 3 kg');
  await keys('{End}', '{PageDown}');
  expect(said(el).at(-1)).toBe('a, passed over: 1 kg to 3 kg');
});

test('the totals of a tree read the rows of its nodes alone and end on any columns', () => {
  const nodes = ['r', 'a', 'b'];
  const total = (parent: Col, value: Col = [0, 2, 3, 100], of = nodes) =>
    Array.from(totalsUnder({ nodes: of, parent, value }));
  for (const extra of [NaN, 9, 3, 0, 1, -1, 0.5, Infinity]) {
    expect(total(Float64Array.of(-1, 0, 0, extra))).toEqual([5, 2, 3]);
    expect(total([-1, 0, 0, extra])).toEqual([5, 2, 3]);
  }
  // Columns no chart draws, as one changed in place after it was drawn may be.
  for (const parent of [NaN, 9, 0.5, Infinity, 1]) expect(total([-1, parent, 0])).toHaveLength(3);
  expect(total([1, 2, 0])).toEqual([0, 0, 0]);
  expect(total([-1])).toHaveLength(3);
  expect(total([-1, 0, 0], [0, 2])).toEqual([2, 2, 0]);
  expect(total([], [], [])).toEqual([]);
});

test.each([
  ['treemap', swiftplot.treemap, 'blank', 20, 50, /^[ab]: [23]$/],
  ['sunburst', swiftplot.sunburst, 'polar', 100, 50, /^r: 5$/],
] as const)(
  'the default text of mount() over a %s with more parents than nodes reads what is drawn',
  (_, draw, frame, px, py, text) => {
    const bare = { x: undefined, y: undefined, frame };
    for (const extra of [NaN, 9, 0]) {
      const parent = Float64Array.of(-1, 0, 0, extra);
      const mark = draw({
        nodes: ['r', 'a', 'b'],
        parent,
        value: [0, 2, 3, 100],
        colors: [RED],
        text: false,
      });
      expect(pointed(px, py, { ...bare, marks: [mark] })).toEqual([expect.stringMatching(text)]);
    }
  },
);

test('the default text of mount() tells the rows of a time axis apart', async () => {
  const noon = Date.UTC(2026, 0, 1, 12);
  const titles = (ts: number[], o: object = {}, locale?: string) => {
    const x = time({ label: '', domain: [ts[0]!, ts.at(-1)!], ...o });
    return ts.map(
      (t, i) =>
        pointed((200 * i) / (ts.length - 1), 50, {
          x,
          ...(locale && { locale }),
          marks: [line({ label: 'a', x: ts, y: ts.map(() => 2), color: RED })],
        })![0],
    );
  };
  const close = [noon + 1e3, noon + 45e3];
  const seconds = ['2026-01-01 12:00:01', '2026-01-01 12:00:45'];
  expect(titles(close, { unit: 'second' })).toEqual(seconds);
  expect(titles(close)).toEqual(seconds);
  expect(titles(close, {}, 'en-GB')).toEqual(['1 Jan 2026, 12:00:01', '1 Jan 2026, 12:00:45']);
  expect(titles([noon, noon + 1])).toEqual(['2026-01-01 12:00:00.000', '2026-01-01 12:00:00.001']);
  expect(titles([noon, noon + 6e4])).toEqual(['2026-01-01 12:00', '2026-01-01 12:01']);
  expect(titles([noon, noon + 864e5])).toEqual(['2026-01-01', '2026-01-02']);
  const fold = [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)];
  for (const zone of [{ utc: false }, { timeZone: 'America/New_York' }])
    expect(titles(fold, zone)).toEqual(['2026-11-01 01:30 UTC-04:00', '2026-11-01 01:30 UTC-05:00']);

  const el = host();
  const x = time({ label: '', domain: [noon, noon + 6e4] });
  const at = (label: string, t: number) => line({ label, x: [t], y: [2], color: RED });
  mount(el, framed({ animate: false, x, marks: [at('a', close[0]!), at('b', close[1]!)] }));
  hover(el, 5, 50);
  expect(tipRows(el)![0]).toBe(seconds[0]);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toContain(seconds[0]);

  const spot = (px: number, o: Partial<PlotOptions>, marks: Mark[]) => pointed(px, 50, { ...o, marks });
  const dot = (label: string, t: number) => dots({ label, x: [t], y: [2], r: [6], color: RED });
  expect(spot(150, { x }, [dot('a', close[0]!), dot('b', close[1]!)])).toEqual([`${seconds[1]} · b: 2 kg`]);
  const y = time({ label: '', domain: close as Span });
  const up = dots({ label: 'a', x: [5, 5], y: close, r: [6, 6], color: RED });
  expect(pointed(100, 98, { y, marks: [up] })).toEqual([`5 · a: ${seconds[0]}`]);
});

test('the default text of mount() adds up a tree and a sankey once for all reads, and again after an update', () => {
  const bare = { x: undefined, y: undefined, frame: 'blank', animate: false } as const;
  let reads = 0;
  const counted = (of: number[]) =>
    new Proxy(of, {
      get: (c, k) => {
        if (typeof k === 'string' && /^\d+$/.test(k)) reads++;
        return Reflect.get(c, k);
      },
    });
  const parent = counted([-1, 0, 0, 0, 0]);
  const tree = (value: number[]) =>
    swiftplot.treemap({ nodes: ['r', 'a', 'b', 'c', 'd'], parent, value, colors: [RED], text: false });
  const el = host();
  const m = mount(el, framed({ ...bare, marks: [tree([0, 1, 1, 1, 1])] }));
  const text = (px: number, py: number) => {
    hover(el, px, py);
    return tipRows(el)![0]!;
  };
  expect(text(20, 20)).toMatch(/^[abcd]: 1$/);
  reads = 0;
  for (const [px, py] of [
    [22, 22],
    [180, 80],
    [20, 80],
    [180, 20],
  ] as const)
    expect(text(px, py)).toMatch(/^[abcd]: 1$/);
  expect(reads).toBe(0);
  m.update({ marks: [tree([0, 2, 2, 2, 2])] });
  expect(text(20, 20)).toMatch(/^[abcd]: 2$/);

  const source = counted([0, 0]);
  const flow = (value: number[]) =>
    swiftplot.sankey({ nodes: ['A', 'B', 'C'], source, target: [1, 2], value, colors: [RED], text: false });
  m.update({ marks: [flow([12345678901234, 0.25])] });
  expect(text(5, 50)).toBe('A: 12345678901234.25');
  reads = 0;
  expect(text(5, 52)).toBe('A: 12345678901234.25');
  const unread = reads;
  m.update({ marks: [flow([12345678901234, 0.5])] });
  expect(text(5, 50)).toBe('A: 12345678901234.5');
  expect(unread).toBe(0);

  // A chain 200 deep over 200 leaves: walking each leaf's parents would read the column 40000 times.
  const depth = 200;
  const chain = counted([
    -1,
    ...Array.from({ length: depth }, (_, i) => i),
    ...Array<number>(depth).fill(depth),
  ]);
  const n = chain.length;
  const deep = swiftplot.sunburst({
    nodes: Array.from({ length: n }, (_, i) => `n${i}`),
    parent: chain,
    value: [
      ...Array<number>(depth + 1).fill(0),
      12345678901234,
      0.25,
      ...Array<number>(depth - 2).fill(1e-9),
    ],
    colors: [RED],
    text: false,
  });
  const round = host();
  mount(round, framed({ ...bare, frame: 'polar', marks: [deep] }));
  reads = 0;
  hover(round, 100, 50);
  expect(tipRows(round)).toEqual(['n0: 12345678901234.2500002']);
  expect(reads).toBeGreaterThan(0);
  expect(reads).toBeLessThan(10 * n);
  reads = 0;
  hover(round, 101, 50);
  expect(tipRows(round)).toEqual(['n0: 12345678901234.2500002']);
  expect(reads).toBe(0);
});

test('the default text of mount() gives a total without the error of adding up, and one value in full', () => {
  const bare = { x: undefined, y: undefined, frame: 'polar' } as const;
  const rings = (value: number[]) =>
    swiftplot.sunburst({
      nodes: ['root', ...value.map((_, i) => `n${i}`)],
      parent: [-1, ...value.map(() => 0)],
      value: [0, ...value],
      colors: [RED],
      text: false,
    });
  const root = (value: number[]) => pointed(100, 50, { ...bare, marks: [rings(value)] });
  expect(root(Array<number>(1000).fill(0.1))).toEqual(['root: 100']);
  expect(root([1234567890123, 1])).toEqual(['root: 1234567890124']);
  expect(root([1234567890123, 0.5])).toEqual(['root: 1234567890123.5']);
  expect(root([10000000000.1, 2345678901.15])).toEqual(['root: 12345678901.25']);
  expect(root([90000000000.1, 9999999999.85])).toEqual(['root: 99999999999.95']);
  expect(root([100000000000.1, 23456789012.15])).toEqual(['root: 123456789012.25']);
  expect(root(Array<number>(10_000).fill(0.7))).toEqual(['root: 7000']);
  expect(root(Array<number>(10_000).fill(0.07))).toEqual(['root: 700']);
  expect(root(Array<number>(100_000).fill(0.1))).toEqual(['root: 10000']);
  expect(root([0.1, 0.2])).toEqual(['root: 0.3']);
  expect(root([1234567890123456, 0.5])).toEqual(['root: 1234567890123456.5']);
  expect(root([1e15, 0.25])).toEqual(['root: 1000000000000000.2']);
  const wraps = 59;
  const nested = swiftplot.sunburst({
    nodes: [...Array<string>(wraps).fill('p'), ...Array<string>(wraps + 1).fill('leaf')],
    parent: [
      -1,
      ...Array.from({ length: wraps - 1 }, (_, i) => i),
      ...Array.from({ length: wraps }, (_, i) => i),
      wraps - 1,
    ],
    value: [...Array<number>(wraps).fill(0), ...Array<number>(wraps + 1).fill(0.1)],
    colors: [RED],
    text: false,
  });
  expect(pointed(100, 50, { ...bare, marks: [nested] })).toEqual(['p: 6']);
  expect(root([0, -1])).toEqual([]);
  const alone = swiftplot.sunburst({
    nodes: ['one'],
    parent: [-1],
    value: [1700000000.125],
    colors: [RED],
    text: false,
  });
  expect(pointed(100, 50, { ...bare, marks: [alone] })).toEqual(['one: 1700000000.125']);
  const huge = swiftplot.sunburst({
    nodes: ['one'],
    parent: [-1],
    value: [1234567890123456.5],
    colors: [RED],
    text: false,
  });
  expect(pointed(100, 50, { ...bare, marks: [huge] })).toEqual(['one: 1234567890123456.5']);
  const flow = swiftplot.sankey({
    nodes: ['A', 'B', 'C'],
    source: [0, 0],
    target: [1, 2],
    value: [10000000000.1, 2345678901.15],
    colors: [RED],
    text: false,
  });
  expect(pointed(5, 50, { x: undefined, y: undefined, frame: 'blank', marks: [flow] })).toEqual([
    'A: 12345678901.25',
  ]);
  const links = 10_000;
  const many = swiftplot.sankey({
    nodes: ['A', 'B'],
    source: Array<number>(links).fill(0),
    target: Array<number>(links).fill(1),
    value: Array<number>(links).fill(0.7),
    colors: [RED],
    text: false,
  });
  expect(pointed(5, 50, { x: undefined, y: undefined, frame: 'blank', marks: [many] })).toEqual(['A: 7000']);
});

test('the default text of mount() writes a sunburst, treemap or sankey total from 1e13 to 1e15 as the exact sum of the values it adds up', () => {
  const blank = { x: undefined, y: undefined, frame: 'blank' } as const;
  const root = (value: number[], own = 0, locale?: string) =>
    pointed(100, 50, {
      ...blank,
      frame: 'polar',
      locale,
      marks: [
        swiftplot.sunburst({
          nodes: ['root', ...value.map((_, i) => `n${i}`)],
          parent: [-1, ...value.map(() => 0)],
          value: [own, ...value],
          colors: [RED],
          text: false,
        }),
      ],
    });
  expect(root([12345678901234, 0.25])).toEqual(['root: 12345678901234.25']);
  expect(root([1e13, 0.25])).toEqual(['root: 10000000000000.25']);
  expect(root([12345678901234.1, 0.2])).toEqual(['root: 12345678901234.3']);
  expect(root([99999999999999.9, 0.1])).toEqual(['root: 100000000000000']);
  expect(root([123456789012345, 0.25])).toEqual(['root: 123456789012345.25']);
  expect(root([300000000000000, 0.5])).toEqual(['root: 300000000000000.5']);
  expect(root([999999999999999, 0.25])).toEqual(['root: 999999999999999.25']);
  expect(root([999999999999999, 0.25], 0, 'en-US')).toEqual(['root: 999,999,999,999,999.25']);
  expect(root([999999999999999, 0.06])).toEqual(['root: 999999999999999.06']);
  expect(root([999999999999999, 0.99])).toEqual(['root: 999999999999999.99']);
  expect(root([999999999999999, 0.99], 0, 'en-US')).toEqual(['root: 999,999,999,999,999.99']);
  expect(root([999999999999999.9, 0.1])).toEqual(['root: 1000000000000000']);
  expect(root([9999999999999.99, 0.01])).toEqual(['root: 10000000000000']);
  expect(root([9999999999999.9, 0.09])).toEqual(['root: 9999999999999.99']);
  expect(root([12345678901234.1, 0.2, 0.1 * 0.1])).toEqual(['root: 12345678901234.31']);
  expect(root([12345678901234.1, 0.2, 0.1 * 0.1], 0, 'en-US')).toEqual(['root: 12,345,678,901,234.31']);
  expect(root([12345678901234.1, 0.2, 1e-8])).toEqual(['root: 12345678901234.3']);
  expect(root([12345678901234, 5e-8])).toEqual(['root: 12345678901234.0000001']);
  expect(root([12345678901234, 4.9e-8])).toEqual(['root: 12345678901234']);
  expect(root([99999999999999, 0.99999995])).toEqual(['root: 100000000000000']);
  expect(root([12345678901234, 0.075], 0, 'en-US')).toEqual(['root: 12,345,678,901,234.075']);
  expect(root([12345678901234.1, 0.2], 0.001)).toEqual(['root: 12345678901234.3']);
  expect(root([12345678901234, 0.1, 0.2], 12345678901234.299)).toEqual(['root: 12345678901234.3']);
  expect(root([12345678901234, 0.1, 0.2, -0.125, NaN])).toEqual(['root: 12345678901234.3']);
  expect(root([12345678901234, 0.25], 12345678901234.25)).toEqual(['root: 12345678901234.25']);
  expect(root([12345678901234, 1e-7])).toEqual(['root: 12345678901234.0000001']);
  expect(root([12345678901234, 1e-8])).toEqual(['root: 12345678901234']);
  expect(root([17592186044415, 0.99])).toEqual(['root: 17592186044415.99']);
  expect(root([12345678901234, 0.1, 0.025])).toEqual(['root: 12345678901234.125']);
  expect(root([1e14, 0.01, 0.02])).toEqual(['root: 100000000000000.03']);
  expect(root([12345678901234, 1 / 3])).toEqual(['root: 12345678901234.3333333']);
  expect(root([9999999999999, 0.25])).toEqual(['root: 9999999999999.25']);
  expect(root([12345678901234, 1])).toEqual(['root: 12345678901235']);
  const flow = swiftplot.sankey({
    nodes: ['A', 'B', 'C'],
    source: [0, 0],
    target: [1, 2],
    value: [12345678901234, 0.25],
    colors: [RED],
    text: false,
  });
  expect(pointed(5, 50, { ...blank, marks: [flow] })).toEqual(['A: 12345678901234.25']);
  expect(pointed(5, 50, { ...blank, locale: 'en-US', marks: [flow] })).toEqual(['A: 12,345,678,901,234.25']);
  const through = (into: number[], out: number[], locale?: string) =>
    pointed(100, 50, {
      ...blank,
      locale,
      marks: [
        swiftplot.sankey({
          nodes: ['S', 'A', 'T'],
          source: [...into.map(() => 0), ...out.map(() => 1)],
          target: [...into.map(() => 1), ...out.map(() => 2)],
          value: [...into, ...out],
          colors: [RED],
          text: false,
        }),
      ],
    });
  expect(through([0.001], [12345678901234.1, 0.2])).toEqual(['A: 12345678901234.3']);
  expect(through([12345678901234.1, 0.2], [0.125])).toEqual(['A: 12345678901234.3']);
  expect(through([999999999999999, 0.25], [0.5], 'en-US')).toEqual(['A: 999,999,999,999,999.25']);
  expect(through([0.5], [999999999999999, 0.99])).toEqual(['A: 999999999999999.99']);
  expect(through([12345678901234.1, 0.2, 0.1 * 0.1], [0.125])).toEqual(['A: 12345678901234.31']);
  expect(through([0.125], [12345678901234.1, 0.2, 1e-8])).toEqual(['A: 12345678901234.3']);
  const crowd = 2000;
  const tree = swiftplot.treemap({
    nodes: ['r', 'q', 'p', ...Array.from({ length: crowd }, (_, i) => `p${i}`)],
    parent: [-1, 0, 0, ...Array<number>(crowd).fill(2)],
    value: [0, 111111111111110, 0, 12345678901234, 0.25, ...Array<number>(crowd - 2).fill(0)],
    colors: [RED],
    text: false,
  });
  expect(pointed(190, 50, { ...blank, marks: [tree] })).toEqual(['p: 12345678901234.25']);
});

test('the default text of mount() writes every digit of a line value from 1e15 with an axis object and without', () => {
  const v = 1234567890123456.5;
  const read = (y: Axis | undefined, at = v, locale?: string) =>
    pointed(100, 50, { y, locale, marks: [line({ label: 'a', x: [5], y: [at], color: RED })] });
  const axis = { domain: [-2e15, 2e15] as Span, label: '' };
  expect(read(axis)).toEqual(['5', `a: ${v}`]);
  expect(read(undefined)).toEqual(['5', `a: ${v}`]);
  expect(read(axis, -v)).toEqual(['5', `a: ${-v}`]);
  expect(read(axis, v, 'en-US')).toEqual(['5', 'a: 1,234,567,890,123,456.5']);
  expect(read(axis, 123456789012.25)).toEqual(['5', 'a: 123456789012.25']);
});

test.each([...LOCALE_KINDS, ['mountBare', mountBare, LOCALE_KINDS.at(-1)![2]]] as const)(
  '%s takes reach, as the schema gives every kind, and throws for one below 0, NaN or not a number, at build and update',
  (name, chart, given) => {
    const make = chart as unknown as Loose;
    const kind = name.replace(/Chart$/, '') as keyof typeof schema.$defs;
    if (name.endsWith('Chart')) expect(schema.$defs[kind].properties).toHaveProperty('reach');
    for (const reach of [0, 12.5, Infinity, null, undefined])
      expect(() => make(host(), { ...given, reach })).not.toThrow();
    for (const reach of [-1, Number.NaN, '20', true])
      expect(() => make(host(), { ...given, reach }), String(reach)).toThrow(
        `${name}: reach takes 0 or more`,
      );
    const c = make(host(), given);
    expect(() => c.update({ reach: -0.5 })).toThrow(`${name}: reach takes 0 or more`);
    expect(() => c.update({ reach: 40 })).not.toThrow();
    expect(() => c.update({ reach: undefined })).not.toThrow();
    const spec = (chart as { spec?: (p: object) => Options }).spec;
    if (spec) {
      expect(spec({ ...given, reach: 40 })).not.toHaveProperty('reach');
      expect(() => spec({ ...given, reach: -1 })).toThrow(`${name}: reach takes 0 or more`);
    }
  },
);

/** A scatter of one dot at (2, 2), 300 by 200, with what it reports and where the dot is drawn. */
const lone = (props: object = {}, chart: Loose = scatterChart as unknown as Loose) => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const onClick = vi.fn();
  let layout!: Layout;
  const el = host();
  const made = chart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: [
      { x: 0, y: 0 },
      { x: 2, y: 2 },
      { x: 4, y: 4 },
    ],
    x: 'x',
    y: 'y',
    xAxis: { domain: [0, 4] },
    yAxis: { domain: [0, 4] },
    onHover,
    onClick,
    onLayout: (l: Layout) => (layout = l),
    ...props,
  });
  const at = () => [layout.xPx!(2), layout.yPx!(2)] as const;
  const row = () => onHover.mock.lastCall?.[0]?.hit?.row;
  return { el, made, onHover, onClick, at, row };
};

test('reach on an easy chart reaches onHover, onClick, the tooltip and the focus, and update() moves it at the next move with no build', () => {
  let reads = 0;
  const { el, made, onClick, at, row } = lone({ y: (r: { y: number }) => (reads++, r.y) });
  const [x, y] = at();
  const tip = tipOf(el);
  hover(el, x, y + 30);
  expect([row(), tip()]).toEqual([undefined, false]);
  const chart = made.chart;
  reads = 0;
  made.update({ reach: 40 });
  expect(reads).toBe(0);
  expect(made.chart).toBe(chart);
  hover(el, x, y + 31);
  expect([row(), tip()]).toEqual([1, true]);
  click(el, x, y + 31);
  expect(onClick.mock.lastCall![0]?.row).toBe(1);
  made.update({ reach: undefined });
  hover(el, x, y + 30);
  expect([row(), tip()]).toEqual([undefined, false]);
  expect(reads).toBe(0);
  expect(() => made.update({ reach: -1 })).toThrow('scatterChart: reach takes 0 or more');
  hover(el, x, y + 31);
  expect(row()).toBeUndefined();
});

test("a feature in use keeps its own reach beside mount()'s, and one without takes mount()'s", () => {
  const own = vi.fn<(h: Hover | null) => void>();
  const plain = vi.fn<(h: Hover | null) => void>();
  const el = host();
  mount(el, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' })],
    reach: 40,
    use: [onHoverOf(own, { reach: 5 }), onHoverOf(plain)],
  });
  hover(el, 50, 80);
  expect([own.mock.lastCall![0]?.hit, plain.mock.lastCall![0]?.hit?.row]).toEqual([null, 0]);
});

test("a chart's spec drops reach from plot()'s options and still hands it to the pointer", () => {
  const { at } = lone();
  const [x, y] = at();
  const onHover = vi.fn<(h: Hover | null) => void>();
  const el = host();
  const props = {
    width: 300,
    height: 200,
    animate: false,
    data: [
      { x: 0, y: 0 },
      { x: 2, y: 2 },
      { x: 4, y: 4 },
    ],
    x: 'x',
    y: 'y',
    xAxis: { domain: [0, 4] },
    yAxis: { domain: [0, 4] },
    onHover,
  };
  plot(el, scatterChart.spec({ ...props, reach: 40 } as never));
  hover(el, x, y + 31);
  expect(onHover.mock.lastCall![0]?.hit?.row).toBe(1);
  const other = host();
  plot(other, scatterChart.spec(props as never));
  hover(other, x, y + 31);
  expect(onHover.mock.lastCall![0]?.hit).toBeNull();
  for (const door of [mount, mountBare]) {
    const on = host();
    const c = door(on, scatterChart.spec({ ...props, reach: 40 } as never));
    const row = (dy: number) => (hover(on, x, y + dy), onHover.mock.lastCall![0]?.hit?.row);
    expect(row(31)).toBe(1);
    c.update({ reach: 5 });
    expect(row(30)).toBeUndefined();
    c.update({ reach: undefined });
    expect(row(31)).toBe(1);
  }
});

test("a chart's spec keeps the reach it was given, whatever becomes of the object it came in", () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const plain = {
    width: 300,
    height: 200,
    margin: ZERO,
    animate: false,
    data: [{ x: 2, y: 2 }],
    x: 'x',
    y: 'y',
    xAxis: { domain: [0, 4] },
    yAxis: { domain: [0, 4] },
    onHover,
    reach: 40,
  };
  let read = 40;
  const getter = Object.defineProperty({ ...plain }, 'reach', {
    get: () => read,
    set(v) {
      read = v;
    },
  });
  for (const props of [plain, { ...plain, dim: null }, getter]) {
    const el = host();
    plot(el, scatterChart.spec(props as never));
    props.reach = 5;
    hover(el, 150, 131);
    expect(onHover.mock.lastCall![0]?.hit?.row).toBe(0);
  }
});

test('a report that changes reach leaves the reports after it on the hit picked before it', () => {
  const chartClick = vi.fn();
  const chartHover = vi.fn<(h: Hover | null) => void>();
  const el = host();
  const made = mount(el, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' })],
    tooltip: false,
    use: [onHoverOf(() => made.update({ reach: 15 })), onClickOf(() => made.update({ reach: 40 }))],
    onHover: chartHover,
    onClick: chartClick,
  });
  // The dot is at (50, 50), 10 px from the pointer.
  hover(el, 50, 60);
  expect(chartHover.mock.lastCall![0]?.hit?.row).toBe(0);
  click(el, 50, 60);
  expect(chartClick.mock.lastCall![0]?.row).toBe(0);
});

test('at reach Infinity a dense scatter answers with its nearest dot anywhere in the plot', () => {
  const data = Array.from({ length: 400 }, (_, i) => ({ x: (i * 37) % 101, y: (i * 53) % 97 }));
  const onHover = vi.fn<(h: Hover | null) => void>();
  let layout!: Layout;
  const el = host();
  scatterChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: data.filter(d => d.x < 60 || d.y < 40),
    x: 'x',
    y: 'y',
    reach: Infinity,
    onHover,
    onLayout: l => (layout = l),
  });
  const shown = data.filter(d => d.x < 60 || d.y < 40);
  for (const [vx, vy] of [
    [90, 90],
    [70, 60],
    [100, 95],
  ] as const) {
    const [px, py] = [layout.xPx!(vx), layout.yPx!(vy)];
    hover(el, px, py);
    const d = shown.map(r => Math.hypot(layout.xPx!(r.x) - px, layout.yPx!(r.y) - py));
    const nearest = Math.min(...d);
    expect(nearest).toBeGreaterThan(20);
    const hit = onHover.mock.lastCall![0]!.hit!;
    expect(hit.distance).toBeCloseTo(nearest, 5);
    expect(d[hit.source!]).toBeCloseTo(nearest, 5);
  }
});

test('at reach Infinity a comboChart answers a line within 20 px first, then the bar the pointer is in, then the nearest of the two', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  let layout!: Layout;
  const el = host();
  comboChart(el, {
    width: 300,
    height: 200,
    animate: false,
    legend: false,
    data: [
      { x: 0, b: 1, l: 3 },
      { x: 1, b: 4, l: 3 },
      { x: 2, b: 1, l: 3 },
    ],
    x: 'x',
    bars: 'b',
    lines: 'l',
    yAxis: { domain: [0, 4] },
    reach: Infinity,
    onHover,
    onLayout: l => (layout = l),
  });
  const kind = (px: number, py: number) => {
    hover(el, px, py);
    const hit = onHover.mock.lastCall![0]?.hit;
    return hit && [hit.mark.type, hit.row];
  };
  const mid = layout.xPx!(1);
  const [line, half] = [layout.yPx!(3), layout.yPx!(1.5)];
  expect(kind(mid, line + 3)).toEqual(['line', 1]);
  expect(kind(mid, half)).toEqual(['bar', 1]);
  // Over the low first bar: its top is nearer than the line once the pointer is well below the line.
  const left = layout.xPx!(0);
  const top = layout.yPx!(1);
  expect(kind(left, top - 5)).toEqual(['bar', 0]);
  expect(kind(left, line - 25)?.[0]).toBe('line');
});

test('the hover kinds are every easy kind', () => {
  const names = Object.keys(schema.$defs).map(kind => `${kind}Chart`);
  expect(HOVER_KINDS.map(([name]) => name).sort()).toEqual(names.sort());
});

test.each(HOVER_KINDS)(
  '%s without its tooltip dims, draws its crosshair and calls onHover the same, with no tooltip box',
  (_, chart, given, along) => {
    const made = (props: object) => {
      const el = host();
      chart(el, { width: 300, height: 200, animate: false, ...given, ...props });
      return el;
    };
    const lit = made({});
    const rest = drawn(lit);
    const spots = Array.from({ length: 19 * 29 }, (_, i) => [
      (i % 29) * 10 + 10,
      Math.floor(i / 29) * 10 + 10,
    ]);
    const at = spots.find(([x, y]) => (hover(lit, x!, y!), drawn(lit) !== rest)) as [number, number];
    expect(at).toBeDefined();
    const dimmed = drawn(lit);
    const seen = (props: object) => {
      const el = made(props);
      hover(el, ...at);
      const now = drawn(el);
      return [now === dimmed ? 'dimmed' : now === rest ? 'rest' : 'other', linesShown(el)];
    };
    const line = along ? 1 : 0;
    expect(seen({})).toEqual(['dimmed', line]);
    for (const more of [{ tooltip: true }, { tooltip: false }, { tooltip: false, onHover() {} }]) {
      expect(seen(more)).toEqual(['dimmed', line]);
      expect(seen({ ...more, crosshair: false })).toEqual(['dimmed', 0]);
      for (const dim of [false, 1]) expect(seen({ ...more, dim })).toEqual(['rest', line]);
      expect(seen({ ...more, dim: false, crosshair: false })).toEqual(['rest', 0]);
    }
    const told = [vi.fn<(hover: Hover | null) => void>(), vi.fn<(hover: Hover | null) => void>()];
    const full = made({ onHover: told[0] });
    const bare = made({ tooltip: false, onHover: told[1] });
    for (const [x, y] of [...spots.filter((_, i) => i % 29 === 14), at] as [number, number][]) {
      hover(full, x, y);
      hover(bare, x, y);
      expect([drawn(bare), linesShown(bare)]).toEqual([drawn(full), linesShown(full)]);
    }
    expect(drawn(bare)).toBe(dimmed);
    expect(tipBoxes(bare)).toBe(0);
    const places = told.map(f =>
      f.mock.calls.map(([r]) => r && [r.px, r.py, r.hit?.px, r.hit?.py, r.hit?.row, r.hit?.mark.label]),
    );
    expect(places[1]).toEqual(places[0]);
    const reports = told[1]!.mock.calls.flatMap(([r]) => r ?? []);
    expect(reports.length).toBeGreaterThan(0);
    for (const { px, py } of reports.flatMap(r => [r, r.hit ?? r]))
      expect([px, py].every(Number.isFinite)).toBe(true);
    bare.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave'));
    expect([drawn(bare) === rest, linesShown(bare)]).toEqual([true, 0]);
  },
);
