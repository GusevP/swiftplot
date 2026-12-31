import { expect, test, type Page } from '@playwright/test';
import core from '../../../packages/core/package.json' with { type: 'json' };
import { chartOf, codeOf, drawing, expectChartDrawn, watch } from './charts';

const visible = (page: Page, selector: string) =>
  page
    .locator(`.doc ${selector}`)
    .evaluateAll(els =>
      els
        .filter(el => el.checkVisibility())
        .map(el => ({ for: el.closest('[data-for]')?.getAttribute('data-for'), text: el.textContent })),
    );

test('/guides/getting-started draws both charts, the second with the one field it names', async ({
  page,
}) => {
  const errors = watch(page);

  await page.goto('/guides/getting-started');
  await expect(page.locator('nav[aria-label="Main"] [aria-current="page"]')).toHaveText(['Guides']);
  const charts = page.locator('.doc [data-example] .chart');
  await expect(charts).toHaveCount(2);
  for (const chart of await charts.all()) await expectChartDrawn(page, chart);
  await expect(charts.nth(0).locator('[aria-pressed]')).toHaveText(['api', 'web', 'jobs']);
  await expect(charts.nth(1).locator('[aria-pressed]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('/guides/marks-and-plot draws Room under the axis, a symbol under each bar between the axis and its labels', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/guides/marks-and-plot');
  const chart = page.locator('.doc [data-scripted="axis-tick-padding"] .chart');
  await expectChartDrawn(page, chart);
  const symbols = chart.locator('span', { hasText: /^[▲▼●]$/ });
  await expect(symbols).toHaveCount(5);
  const ticks = await chart.evaluate(el => {
    const tick = (move: RegExp, text: string) =>
      [...el.querySelectorAll<HTMLElement>('div')]
        .find(d => move.test(d.style.transform) && d.textContent === text)!
        .getBoundingClientRect();
    return {
      zero: tick(/^translate\(-100%, -50%\)$/, '0'),
      north: tick(/^translate\(-50%, 0(px)?\)$/, 'North'),
    };
  });
  const axis = ticks.zero.y + ticks.zero.height / 2;
  for (const box of await Promise.all((await symbols.all()).map(s => s.boundingBox()))) {
    expect(box!.y).toBeGreaterThanOrEqual(axis);
    expect(box!.y + box!.height).toBeLessThanOrEqual(ticks.north.y);
  }
  expect(errors).toEqual([]);
});

test('the framework select changes every code block but the one import all three share, and every framework-specific sentence', async ({
  page,
}) => {
  await page.goto('/guides/getting-started');
  await expect(page.locator('.doc pre.astro-code span[style*="--code-key"]').first()).toBeAttached();
  const select = page.getByLabel('Framework');
  let before: { code: (string | null)[]; prose: (string | null)[] } | undefined;
  for (const fw of ['js', 'react', 'vue', 'js']) {
    await select.selectOption(fw);
    const blocks = await visible(page, 'pre code');
    expect(blocks.filter(b => !b.for).map(b => b.text)).toEqual(["import 'swiftplot/all';"]);
    const code = blocks.filter(b => b.for);
    const prose = await visible(page, 'div[data-for] > p');
    expect(code).toHaveLength(fw === 'js' ? 5 : 4);
    expect(prose).toHaveLength(3);
    for (const shown of [...code, ...prose]) expect(shown.for).toBe(fw);
    const now = { code: code.map(c => c.text), prose: prose.map(p => p.text) };
    if (before)
      for (const kind of ['code', 'prose'] as const)
        now[kind].forEach((text, i) => expect(text).not.toEqual(before![kind][i]));
    before = now;
  }
});

for (const id of ['custom-element', 'getting-started'])
  test(`the CDN script of /guides/${id} names the package's version and the file jsDelivr serves`, async ({
    page,
  }) => {
    await page.goto(`/guides/${id}`);
    await expect(page.locator('.doc pre.astro-code', { hasText: 'jsdelivr' })).toContainText(
      `<script src="https://cdn.jsdelivr.net/npm/swiftplot@${core.version}/${core.jsdelivr.slice(2)}"></script>`,
    );
  });

test('a recipe guide shows its own install line under every framework, in the package manager picked', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  for (const [id, packages] of [
    ['from-recharts', 'swiftplot @swiftplot/react'],
    ['mantine', 'swiftplot @swiftplot/react'],
    ['chakra', 'swiftplot @swiftplot/react'],
    ['json-render', 'swiftplot @swiftplot/react @json-render/core @json-render/react zod'],
    ['ai-sdk', 'swiftplot @swiftplot/react ai @ai-sdk/react ajv'],
  ]) {
    await page.goto(`/guides/${id}`);
    const install = page.locator('.doc .snip:visible', { has: page.locator('header .pm') });
    await expect(install.locator('code')).toHaveText(`npm i ${packages}`, { useInnerText: true });
    await page.getByLabel('Framework').selectOption('vue');
    await expect(install.locator('code')).toHaveText(`npm i ${packages}`, { useInnerText: true });
    await page.getByLabel('Framework').selectOption('js');
  }
  const install = page.locator('.doc .snip:visible', { has: page.locator('header .pm') });
  await install.getByRole('button', { name: 'yarn' }).click();
  await expect(install.locator('code')).toHaveText(
    'yarn add swiftplot @swiftplot/react ai @ai-sdk/react ajv',
    {
      useInnerText: true,
    },
  );
  await install.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'yarn add swiftplot @swiftplot/react ai @ai-sdk/react ajv',
  );
});

const guides = [
  'getting-started',
  'marks-and-plot',
  'interaction',
  'updates-and-animation',
  'themes-and-colours',
  'default-look',
  'react-and-vue',
  'large-data',
  'small-charts',
  'mantine',
  'chakra',
  'mcp-apps',
  'json-render',
  'ai-sdk',
  'accessibility',
  'testing',
  'export',
  'custom-element',
  'dashboard',
  'migrating',
  'from-recharts',
  'from-chartjs',
];
const chartless = new Set([
  'default-look',
  'migrating',
  'mantine',
  'chakra',
  'mcp-apps',
  'json-render',
  'ai-sdk',
  'testing',
  'export',
  'custom-element',
  'dashboard',
]);

for (const id of guides.slice(1).filter(id => !chartless.has(id)))
  test(`/guides/${id} loads and draws every embedded chart`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/guides/${id}`);
    const charts = page.locator('.doc :is([data-example], [data-scripted]) .chart');
    expect(await charts.count()).toBeGreaterThan(0);
    for (const chart of await charts.all()) await expectChartDrawn(page, chart);
    expect(errors).toEqual([]);
  });

test('the sidebar lists every guide in order, and previous / next follow it', async ({ page }) => {
  for (const [i, id] of guides.entries()) {
    await page.goto(`/guides/${id}`);
    const sidebar = await page
      .locator('.side div:first-child a')
      .evaluateAll(as => as.map(a => a.getAttribute('href')));
    expect(sidebar).toEqual(guides.map(g => `/guides/${g}`));
    const pager = page.locator('nav.pager');
    const neighbour = (rel: string) => pager.locator(`a:has(span:text-is("${rel}"))`);
    if (i > 0) await expect(neighbour('Previous')).toHaveAttribute('href', `/guides/${guides[i - 1]}`);
    else await expect(neighbour('Previous')).toHaveCount(0);
    if (i < guides.length - 1)
      await expect(neighbour('Next')).toHaveAttribute('href', `/guides/${guides[i + 1]}`);
    else await expect(neighbour('Next')).toHaveCount(0);
  }
});

test("on marks-and-plot, a switch on one example leaves the other's chart and code alone", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/guides/marks-and-plot');
  const [axes, annotated] = await page.locator('.doc [data-scope]').all();
  for (const scope of [axes!, annotated!]) await expectChartDrawn(page, chartOf(scope));
  const before = { code: await codeOf(annotated!), chart: await drawing(chartOf(annotated!)) };
  const axesCode = await codeOf(axes!);

  await axes!.getByLabel('Second axis').uncheck();
  await expect.poll(() => codeOf(axes!)).not.toEqual(axesCode);
  expect(await codeOf(annotated!)).toEqual(before.code);
  expect(await drawing(chartOf(annotated!))).toEqual(before.chart);

  const axesNow = await codeOf(axes!);
  await annotated!.getByLabel('Gradient fill').uncheck();
  await expect.poll(() => codeOf(annotated!)).not.toEqual(before.code);
  expect(await codeOf(axes!)).toEqual(axesNow);
  expect(errors).toEqual([]);
});

test('on marks-and-plot, the React and Vue code of every chart from a definition is its component, showing what the guide describes', async ({
  page,
}) => {
  await page.goto('/guides/marks-and-plot');
  const scopes = await page.locator('.doc [data-scope]:not(:has([data-scripted]))').all();
  const charts = [
    { tag: '<Plot', shown: ["yAxis: 'y2'"] },
    { tag: '<Plot', shown: ['rule({', 'zone({'] },
    { tag: '<LineChart', shown: ["import 'swiftplot/notes'", 'ring: true', 'leader: true'] },
    { tag: '<Plot', shown: ['y.col('] },
    { tag: '<Plot', shown: ['ticks({'] },
  ];
  expect(scopes).toHaveLength(charts.length);
  for (const fw of ['react', 'vue']) {
    await page.getByLabel('Framework').selectOption(fw);
    for (const [i, { tag, shown }] of charts.entries())
      for (const part of [tag, ...shown]) await expect.poll(() => codeOf(scopes[i]!)).toContain(part);
  }
});

test("on react-and-vue, each wrapper's code is generated: a chart from data, and a Plot keyed by its features", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/guides/react-and-vue');
  const [bars, radar] = await page.locator('.doc [data-scope]').all();
  const select = page.getByLabel('Framework');
  for (const [fw, wrapper] of [
    ['react', '@swiftplot/react'],
    ['vue', '@swiftplot/vue'],
  ] as const) {
    await select.selectOption(fw);
    await expect.poll(() => codeOf(bars!)).toContain(`import { BarChart } from '${wrapper}'`);
    const plot = await codeOf(radar!);
    expect(plot).toContain(`from '${wrapper}'`);
    expect(plot).toMatch(/<Plot\s+key="legend-on"/);
  }
  await radar!.getByLabel('Legend').uncheck();
  await expect.poll(() => codeOf(radar!)).toMatch(/<Plot\s+key="legend-off"/);
  expect(errors).toEqual([]);
});

test('a table of a guide wider than its column scrolls inside it', async ({ page }) => {
  for (const width of [1200, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const id of ['marks-and-plot', 'mantine', 'chakra', 'themes-and-colours']) {
      await page.goto(`/guides/${id}`);
      const boxes = await page.locator('.doc .scroller').evaluateAll(all =>
        all.map(box => {
          box.scrollLeft = 1e6;
          const column = box.closest('.doc')!.getBoundingClientRect();
          const { left, right } = box.getBoundingClientRect();
          const last = box.querySelector('th:last-child')!.getBoundingClientRect();
          return left >= column.left - 1 && right <= column.right + 1 && last.right <= right + 1;
        }),
      );
      expect(boxes.length, id).toBe(await page.locator('.doc > * table, .doc > table').count());
      expect(boxes.length, id).toBeGreaterThan(0);
      expect(boxes, `${id} at ${width}`).not.toContain(false);
    }
  }
});
