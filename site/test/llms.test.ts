import { readFileSync } from 'node:fs';
import type { APIContext } from 'astro';
import { describe, expect, test } from 'vitest';
import sizes from '../scripts/size/sizes.json';
import { chartNames, referencePath } from '../src/examples/define';
import { listed, unlisted } from '../src/examples/index';
import { chartPages } from '../src/examples/pages';
import { featureNames, markNames } from '../src/examples/tree';
import { type Guide, llms } from '../src/llms';
import { GET } from '../src/pages/llms-full.txt';

const entries = (frontmatter: Record<string, Omit<Guide, 'id'>>) =>
  Object.entries(frontmatter).map(([file, data]) => ({
    id: file.split('/').pop()!.replace('.mdx', ''),
    ...data,
  }));
const guides = entries(
  import.meta.glob<Omit<Guide, 'id'>>('../src/content/guides/*.mdx', { eager: true, import: 'frontmatter' }),
);
const stories = entries(
  import.meta.glob<Omit<Guide, 'id'>>('../src/content/stories/*.mdx', { eager: true, import: 'frontmatter' }),
);

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const full = read('../../llms-full.txt');
const explicit = full.split(/^(?=## )/m).find(s => s.startsWith('## 5. The explicit API'))!;

const site = new URL('https://swiftplot.dev');
const text = llms(site, guides, stories);
const links = [...text.matchAll(/^- \[[^\]]+\]\(([^)]+)\): \S/gm)].map(m => m[1]);

describe('llms()', () => {
  test('is in the llms.txt form: a title, a summary, then sections of one-line links', () => {
    const [head, ...sections] = text.split(/^(?=## )/m);
    expect(head).toMatch(/^# swiftplot\n\n> \S/);
    expect(sections.map(s => s.split('\n')[0])).toEqual([
      '## Docs',
      '## Stories',
      '## Reference',
      '## Examples',
      '## Optional',
    ]);
    for (const s of sections)
      for (const line of s.split('\n').slice(1).filter(Boolean))
        expect(line).toMatch(/^- \[[^\]]+\]\(https:\/\/swiftplot\.dev\/[^)]*\): \S/);
  });

  test('links every listed example, every reference page and every guide, and no unlisted example', () => {
    expect(guides.length).toBeGreaterThan(0);
    const pages = links.map(l => new URL(l!).pathname);
    for (const e of listed)
      expect(text).toContain(`- [${e.title}](https://swiftplot.dev/examples/${e.id}): ${e.summary}\n`);
    expect(chartNames).toHaveLength(16);
    expect(pages).toEqual(
      expect.arrayContaining([
        '/reference/radial-bar-chart',
        '/reference/pie-chart',
        '/reference/combo-chart',
      ]),
    );
    for (const name of [...chartNames, 'plot', 'scales', ...markNames, ...featureNames])
      expect(pages).toContain(referencePath(name));
    for (const g of guides) expect(pages).toContain(`/guides/${g.id}`);
    for (const e of unlisted) expect(pages).not.toContain(`/examples/${e.id}`);
    expect(pages).toContain('/llms-full.txt');
    expect(pages).toContain('/changelog');
  });

  test('lists the sixteen chart pages before the other examples, and no address twice', () => {
    const pages = links.map(l => new URL(l!).pathname).filter(p => p.startsWith('/examples/'));
    expect(pages.slice(0, 16)).toEqual(chartPages.map(p => `/examples/${p.slug}`));
    expect(pages).toHaveLength(listed.length + 6);
    expect(new Set(pages).size).toBe(pages.length);
    expect(text).toContain(
      "- [Area chart](https://swiftplot.dev/examples/area): the chart's main page, a tab for each dataset: Several series, Long data, With gaps\n",
    );
  });

  test("describes each guide by its llms note, which leaves out the site's own controls", () => {
    for (const g of guides.filter(g => g.llms)) {
      expect(text).toContain(`/guides/${g.id}): ${g.llms}\n`);
      expect(text).not.toContain(g.summary);
    }
    expect(text).not.toMatch(/top bar/i);
  });

  test('links each story under Stories, by its llms note or else its summary', () => {
    const section = text.split(/^(?=## )/m).find(s => s.startsWith('## Stories\n'))!;
    expect(stories.map(s => s.id)).toContain('weather');
    for (const s of stories)
      expect(section).toContain(
        `- [${s.title}](https://swiftplot.dev/stories/${s.id}): ${s.llms ?? s.summary}\n`,
      );
    const plain = { id: 'plain', title: 'Plain', summary: 'Its summary.', llms: undefined };
    expect(llms(site, guides, [plain])).toContain(
      '- [Plain](https://swiftplot.dev/stories/plain): Its summary.\n',
    );
  });
});

test('the links an assistant reads for the look say that every part of it is a prop', () => {
  const line = (path: string) => text.split('\n').find(l => l.includes(`(https://swiftplot.dev${path}): `))!;
  for (const path of ['/guides/default-look', '/examples/own-design']) {
    expect(line(path), path).toMatch(/\bprop\b/);
    for (const part of ['curve', 'line width', 'tint', 'bar corners'])
      expect(line(path), path).toContain(part);
  }
  expect(line('/guides/default-look')).toContain('pass a prop only to change the look');
});

test('the Interaction guide and llms-full.txt place a loupe by the function the example runs', () => {
  const example = read('../src/examples/scripted/card-and-loupe/chart.js');
  const [clear] = /^const clear = [\s\S]*?^};$/m.exec(example.replace('export const clear', 'const clear'))!;
  for (const path of ['../src/content/guides/interaction.mdx', '../../llms-full.txt'])
    expect(read(path), path).toContain(clear);
  const body = clear.slice(clear.indexOf('\n'));
  const [minute] = /minutes\[.*\]/.exec(example)!;
  for (const file of ['Chart.tsx', 'Chart.vue']) {
    const form = read(`../src/examples/scripted/card-and-loupe/${file}`);
    expect(form, file).toContain(body);
    expect(form, file).toContain(minute);
  }
});

test('llms-full.txt has linked charts of 0.23: the sync prop with its import, and linked() without one', () => {
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  const row = props.split('\n').find(line => line.startsWith('| `sync` |'))!;
  for (const words of ["import 'swiftplot/sync'", 'swiftplot/element/all', 'throws'])
    expect(row).toContain(words);
  expect(explicit).toContain('needs no import of `swiftplot/sync`');
});

test('llms-full.txt tells that a prop without its import throws, and of the one import for all of them', () => {
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  expect(props).toContain("`import 'swiftplot/all'` turns on all six");
  const missing = full.split('\n').filter(line => /^\| .* needs import 'swiftplot\/\w+'` \| /.test(line));
  expect(missing).toHaveLength(6);
  for (const row of missing) expect(row).toContain("`import 'swiftplot/all'`");
  expect(full).not.toMatch(/logs `\w+ needs import/);
});

test('the names at the ends of lines are told with their import, and by the words a reader may search for', () => {
  const guide = read('../src/content/guides/default-look.mdx');
  for (const words of [/direct labels/i, /label at the end of/]) {
    expect(guide).toMatch(words);
    expect(full).toMatch(words);
  }
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  const row = props.split('\n').find(l => l.startsWith('| `text` |') && l.includes('`areaChart`'))!;
  for (const words of ["import 'swiftplot/text'", 'swiftplot/element/all', 'CDN files', 'throws'])
    expect(row).toContain(words);
  const texts = Object.values(
    import.meta.glob<string>('../src/content/guides/*.mdx', {
      eager: true,
      query: '?raw',
      import: 'default',
    }),
  );
  const fences = [full, ...texts].flatMap(t => [...t.matchAll(/^```\w+\n([\s\S]*?)^```$/gm)].map(m => m[1]!));
  const named = fences.filter(code => /\b(line|area)Chart\([^;]*\btext: true/.test(code));
  expect(named.length).toBeGreaterThan(1);
  for (const code of named) expect(code).toContain("import 'swiftplot/text';");
});

test('notes are told with their import, by the words a reader may search for, and never shown without it', () => {
  const guide = read('../src/content/guides/marks-and-plot.mdx');
  for (const words of [/annotation/i, /callout/i, /label a point/, /ReferenceDot/]) {
    expect(guide).toMatch(words);
    expect(full).toMatch(words);
  }
  const texts = Object.values(
    import.meta.glob<string>('../src/content/guides/*.mdx', {
      eager: true,
      query: '?raw',
      import: 'default',
    }),
  );
  const fences = [full, read('../../README.md'), ...texts].flatMap(t =>
    [...t.matchAll(/^```\w+\n([\s\S]*?)^```$/gm)].map(m => m[1]!),
  );
  const noted = fences.filter(code => /\bnotes(: \[|=\{|":\[)/.test(code));
  expect(noted.length).toBeGreaterThan(4);
  for (const code of noted) expect(code).toMatch(/import 'swiftplot\/(notes|all|element\/all)'/);
});

test('an app that draws JSON specs from outside is told to turn on every prop, by the recipe and the guide for assistants', () => {
  const section = full.split('\n### Props as JSON\n')[1]!.split('\n### ')[0]!;
  const guides = ['ai-sdk', 'marks-and-plot'].map(name => read(`../src/content/guides/${name}.mdx`));
  for (const text of [section, ...guides]) expect(text).toMatch(/^import 'swiftplot\/all';/m);
});

test("the small line chart of llms-full.txt is the example's, with the sizes measured", () => {
  const section = full.split('\n### A small line chart\n')[1]!.split('\n### ')[0]!;
  expect(section).toContain(`${sizes['small-line'].toFixed(1)} KB gzip`);
  expect(section).toContain(`is ${sizes['line-chart'].toFixed(1)} KB`);
  const example = read('../src/examples/scripted/small-line/chart.js');
  const [, code] = /^```js\n([\s\S]*?)^```$/m.exec(section)!;
  expect(code).toBe(example.replace(/^\/\*\* .*\n/gm, ''));
});

test('llms-full.txt points to the weather story before its first section', () => {
  expect(full.split('\n## ')[0]).toContain('https://swiftplot.dev/stories/weather');
});

test('llms-full.txt gives the explicit API the overlay, its callbacks and the axis rule of onLayout', () => {
  for (const name of ['overlay', 'onLayout', 'onHover', 'to', 'from'])
    expect(explicit).toContain(`\`${name}\``);
});

test('llms-full.txt gives the explicit API the imports of 0.13 and none of the spellings they replace', () => {
  for (const name of [
    'onHover(cb)',
    'onClick(cb)',
    'onPointerChange(cb)',
    'onLayout(cb)',
    'monotoneX',
    'nearestOnLine',
    'sharedZero',
    'annotate',
    'webgl',
    'arranger',
  ])
    expect(explicit).toContain(name);
  expect(explicit).toContain('dashed([4, 4], { fromX: x })');
  expect(explicit).toContain('ticked(axis, { step })');
  for (const old of ["'smooth'", 'dashFrom', 'hit: true', "align: 'zero'", 'step?'])
    expect(explicit).not.toContain(old);
});

test('llms-full.txt has a section for each feature of 0.7, a Testing section, and their props in the props table', () => {
  for (const heading of [
    '### Series labels, a donut centre, a number locale',
    '### Keyboard and screen readers',
    '### A data table',
    '### Export to PNG',
    '### The custom element',
    '## 7. Testing',
  ])
    expect(full).toContain(`\n${heading}\n`);
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0];
  for (const name of ['a11y', 'table', 'locale']) expect(props).toContain(`| \`${name}\` |`);
});

test('llms-full.txt has a section for bar labels and lying bars, and the props of 0.8 in the props table', () => {
  for (const heading of ['### Labels on bars', '### Bars lying down'])
    expect(full).toContain(`\n${heading}\n`);
  expect(full.split('\n### Bars lying down\n')[1]!.split('```')[0]).toContain('horizontal: true');
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0];
  for (const name of ['text', 'horizontal', 'grid']) expect(props).toContain(`| \`${name}\` |`);
  expect(props).toContain('source');
});

test('llms-full.txt has a section for colours and a font from CSS, with every variable and refresh()', () => {
  const section = full.split('\n### Colours and a font from CSS\n')[1]!.split('\n### ')[0];
  for (const name of ['text', 'muted', 'grid', 'surface', 'border', 'color-1', 'font-size'])
    expect(section).toContain(`--swiftplot-${name}`);
  expect(section).toContain('chart.refresh()');
  expect(full).not.toContain('it holds no methods');
});

test('llms-full.txt says where the installed copy is, has the props of 0.9 in the props tables and a dashboard section', () => {
  expect(full.split('\n## ')[0]).toContain('`node_modules/swiftplot/llms-full.txt`');
  expect(full).toContain('\n### A dashboard in Next.js\n');
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0];
  for (const name of ['focused', 'follow', 'color', 'shapes', 'dash', 'dashes', 'dashFrom'])
    expect(props).toContain(`| \`${name}\` |`);
});

test('llms-full.txt has the props of 0.10 in the props tables and a recipe each for a survival curve and a compared period', () => {
  for (const heading of ["### A survival curve's tooltip", '### Compare with the previous period'])
    expect(full).toContain(`\n${heading}\n`);
  const survival = full.split("\n### A survival curve's tooltip\n")[1]!.split('```')[1];
  expect(survival).toContain("curve: 'step'");
  expect(survival).not.toContain('hit: true');
  expect(full.split('\n### Compare with the previous period\n')[1]!.split('```')[1]).toContain(
    'compare: { days',
  );
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0];
  for (const name of ['group', 'hit', 'sparkline', 'compare']) expect(props).toContain(`| \`${name}\` |`);
  expect(props).toContain('timeZone');
  const sankey = props.split('\n').find(row => row.startsWith('| `sankeyChart` |'));
  for (const name of ['order', 'labels', "'share'"]) expect(sankey).toContain(`\`${name}\``);
  expect(props.split('\n').find(row => row.startsWith('| `pieChart` |'))).toContain("'outside'");
  const marks = full.split('Marks, each with its smallest call:')[1]!.split('```')[1]!.split('\n');
  expect(marks.find(line => line.startsWith('arcs('))).toContain('outside: true');
  expect(marks.find(line => line.startsWith('sankey('))).toContain('text: a string per node');
});

test('llms-full.txt has the props of 0.11: tooltip on <Plot> and mount(), tickWidth, yAxis.reverse and the text of an error bar', () => {
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  expect(props).toContain('| `tickWidth` |');
  expect(props.split('\n').find(row => row.startsWith('| `yAxis` |'))).toContain('reverse');
  expect(props.split('\n').find(row => row.startsWith('| `errorBars` |'))).toContain('7 (5 – 8)');
  expect(full.split('\n### In React and Vue\n')[1]!.split('\n## ')[0]).toContain('tooltip={tip}');
  expect(full).toContain('A text y is a list and reads from the top');
});

test('llms-full.txt has the tooltip of 0.16: valueFormat, a title and rows, after and missing, and the bar column', () => {
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  const row = (name: string) => props.split('\n').find(line => line.startsWith(`| \`${name}\` |`))!;
  for (const axis of ['xAxis', 'yAxis']) expect(row(axis)).toContain('valueFormat');
  const tooltip = row('tooltip');
  for (const text of ['{ title?, rows: { label, value }[] }', 'after(x, series)', 'upright bar', '`missing`'])
    expect(tooltip).toContain(text);
  expect(full).not.toContain("swiftplot's names the bar nearest the pointer");
});

test('llms-full.txt has the loupe of 0.17: the prop, its import and loupe() in use', () => {
  const props = full.split('### Every prop (there are no others)')[1]!.split('\n### ')[0]!;
  const row = props.split('\n').find(line => line.startsWith('| `loupe` |'))!;
  for (const text of [
    "import 'swiftplot/loupe'",
    'swiftplot/element/all',
    '{ zoom, size, parts, place, caption, badge }',
  ])
    expect(row).toContain(text);
  expect(explicit).toContain('loupe({ zoom, size, mode, parts, place, caption, badge })');
});

test('llms-full.txt has the geometry of 0.21: the prop, its import, what each kind gives and geometry() in use', () => {
  const of = (heading: string) => full.split(`\n${heading}\n`)[1]!.split(/\n##+ /)[0]!;
  const row = of('### Every prop (there are no others)')
    .split('\n')
    .find(line => line.startsWith('| `onGeometry` |'))!;
  for (const text of ["import 'swiftplot/geometry'", 'swiftplot/element/all', 'geometry.box(series, row)'])
    expect(row).toContain(text);
  const section = of('### Where a mark drew a row');
  for (const kind of ['bar', 'bin', 'dot', 'point', 'errorBar', 'box', 'candle', 'cell'])
    expect(section).toContain(`\n| \`${kind}\` |`);
  for (const text of [
    'geometryOf(chart)',
    '@geometry',
    'swiftplot.geometryOf',
    'transition',
    'dataVersion',
    'one device pixel',
    "Histogram: `'count'`. Candlestick: `'price'`. Box plot: the `y` field (`'y'` for a function). Heatmap: the `value` field",
    'A call can come with every box in place',
    'calls once with\n  `undefined`',
    '`chart.update(barChart.spec(next))` does not install `use` again',
    'of a tick, its own stroke',
    'when nothing but\n  bars changed',
    'before the last animation has ended',
  ])
    expect(section).toContain(text);
  expect(full).toContain('`(layout, hover, geometry) => nodes`');
  expect(full).toContain('v-slot="{ layout, hover, geometry }"');
  expect(explicit).toContain('use: [geometry(report)]');
});

test('/llms-full.txt is the root llms-full.txt byte for byte', async () => {
  const response = await GET({} as APIContext);
  expect(Buffer.from(await response.arrayBuffer())).toEqual(
    readFileSync(new URL('../../llms-full.txt', import.meta.url)),
  );
});
