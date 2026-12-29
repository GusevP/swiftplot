import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { examples } from '../../src/examples/index';
import { contents } from '../../src/examples/tree';
import {
  days,
  hover,
  loupeOf,
  segment,
  seriesPixels,
  tooltipOf,
  watch,
  xTicks,
  yTicks,
  zoomIn,
} from './charts';

const chart = '[data-example] .chart';
const plot = (page: Page) => page.locator(chart);

const shownCode = (page: Page) => page.locator('code[data-live]:visible').textContent();

test('each switch on /examples/line-zoom changes what it should, and the code with it', async ({ page }) => {
  const errors = watch(page);

  await page.goto('/examples/line-zoom');
  const code = await shownCode(page);
  expect(code).toContain('zoom: true');

  await expect.poll(() => xTicks(plot(page)).then(t => t.length)).toBeGreaterThan(1);
  const whole = days(await xTicks(plot(page)));
  await zoomIn(page, plot(page));
  await expect.poll(() => xTicks(plot(page)).then(days)).toBeLessThan(whole);
  await page.reload();
  await page.getByLabel('Zoom').uncheck();
  expect(await shownCode(page)).not.toContain('zoom');
  await expect.poll(() => xTicks(plot(page)).then(t => t.length)).toBeGreaterThan(1);
  const before = await xTicks(plot(page));
  await zoomIn(page, plot(page));
  await page.waitForTimeout(300);
  expect(await xTicks(plot(page))).toEqual(before);

  const tip = tooltipOf(plot(page));
  await hover(page, plot(page));
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('api');
  await page.mouse.move(0, 0);
  const withTooltip = await shownCode(page);
  await page.getByLabel('Tooltip').uncheck();
  expect(await shownCode(page)).not.toEqual(withTooltip);
  expect(await shownCode(page)).toContain('tooltip: false');
  await hover(page, plot(page));
  await page.waitForTimeout(300);
  await expect(tip).toBeHidden();

  const entries = page.locator(`${chart} [aria-pressed]`);
  await expect(entries).toHaveText(['api', 'web', 'jobs']);
  await page.getByLabel('Legend').uncheck();
  await expect(entries).toHaveCount(0);
  expect(await shownCode(page)).toContain('legend: false');

  await page.mouse.move(0, 0);
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  const smooth = await seriesPixels(plot(page));
  const unsaid = await shownCode(page);
  await segment(page, 'Curve', 'step').check();
  await expect.poll(() => seriesPixels(plot(page))).not.toEqual(smooth);
  expect(unsaid).not.toContain('curve');
  expect(await shownCode(page)).toContain("curve: 'step'");

  expect(errors).toEqual([]);
});

test('/examples/line-loupe shows a loupe beyond the tooltip, its import in the code, and its switches put it in a corner and leave two parts out', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/examples/line-loupe');
  expect(await shownCode(page)).toContain("import 'swiftplot/loupe';");
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  const tip = tooltipOf(plot(page));
  const lens = loupeOf(plot(page));
  await hover(page, plot(page));
  await expect(tip).toBeVisible();
  await expect(lens).toBeVisible();
  const [t, l] = [(await tip.boundingBox())!, (await lens.boundingBox())!];
  const apart = [l.x >= t.x + t.width, l.x + l.width <= t.x, l.y >= t.y + t.height, l.y + l.height <= t.y];
  expect(apart).toContain(true);

  await page.mouse.move(0, 0);
  await page.getByLabel('Place').selectOption('top-right');
  expect(await shownCode(page)).toContain("place: 'top-right'");
  await hover(page, plot(page));
  await expect(lens).toBeVisible();
  const [c, corner] = [(await plot(page).boundingBox())!, (await lens.boundingBox())!];
  expect(corner.x + corner.width).toBeGreaterThan(c.x + c.width / 2);
  expect(corner.y).toBeLessThan(c.y + c.height / 2);

  await page.mouse.move(0, 0);
  await page.getByLabel('Badge', { exact: true }).uncheck();
  await page.getByLabel('Grid', { exact: true }).uncheck();
  expect(await shownCode(page)).toContain("parts: ['line', 'dot', 'caption', 'window']");
  await plot(page).scrollIntoViewIfNeeded();
  await hover(page, plot(page));
  await expect(lens).toBeVisible();
  expect(errors).toEqual([]);
});

test('switch values in the URL set those switches and the code; unknown keys and values are ignored', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/examples/bar-grouped?stack=true&legend=maybe&bogus=1');
  await expect(page.getByLabel('Stack')).toBeChecked();
  await expect(page.getByLabel('Legend')).toBeChecked();
  await expect.poll(() => shownCode(page)).toContain('stack: true');
  expect(await shownCode(page)).not.toContain('legend');

  await page.goto('/examples/line-zoom?curve=step');
  await expect(segment(page, 'Curve', 'step')).toBeChecked();
  await expect.poll(() => shownCode(page)).toContain("curve: 'step'");

  await page.goto('/examples/line-zoom?curve=bogus');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  await expect(segment(page, 'Curve', 'smooth')).toBeChecked();
  expect(await shownCode(page)).not.toContain('curve');
  expect(errors).toEqual([]);
});

test('a switch that does not fit the data is off, says why, and stays out of the code and the tabs', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/examples/bar-grouped-stacked?stack=false&text=true');
  const stack = page.getByRole('switch', { name: 'Stack' });
  await expect(stack).toBeDisabled();
  await expect(stack).toBeChecked();
  await expect(stack).toHaveAccessibleDescription('Always stacked here');
  await expect(page.getByText('Always stacked here')).toBeVisible();
  await expect.poll(() => shownCode(page)).toContain('text: true');
  expect(await shownCode(page)).toContain('stack: true');
  await expect(page.getByRole('link', { name: 'Several series' })).toHaveAttribute(
    'href',
    '/examples/bar-grouped?text=true',
  );

  await page.goto('/examples/bar-time-target');
  for (const [name, why] of [
    ['Legend', 'Needs several series'],
    ['Stack', 'Needs several series'],
    ['Horizontal', 'Not with a line on y'],
  ] as const) {
    const control = page.getByRole('switch', { name });
    await expect(control).toBeDisabled();
    await expect(control).not.toBeChecked();
    await expect(control).toHaveAccessibleDescription(why);
  }
  expect(errors).toEqual([]);
});

test('the lines the last switch changed are marked, in the code of every framework, and none at the start', async ({
  page,
}) => {
  await page.goto('/examples/bar-grouped?stack=true');
  await expect.poll(() => shownCode(page)).toContain('stack: true');
  const marks = page.locator('.panel mark');
  const inJs = page.locator('.panel [data-live="js"] mark');
  await expect(marks).toHaveCount(0);
  await page.getByRole('switch', { name: 'Values' }).check();
  await expect(marks).toHaveText([/^\s*text: true,$/, /<BarChart .* text /, /<BarChart .* text /]);
  await page.getByRole('switch', { name: 'Legend' }).uncheck();
  await expect(inJs).toHaveText([/^\s*legend: false,$/]);
  await page.getByRole('switch', { name: 'Legend' }).check();
  await expect(inJs).toHaveCount(0);
});

test('a line marked below the edge of the code box is scrolled to, and the page stays where it is', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await page.goto('/examples/bar-error-bars');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  const grid = page.getByRole('switch', { name: 'Grid' });
  await grid.scrollIntoViewIfNeeded();
  const at = await page.evaluate(() => scrollY);
  await grid.uncheck();
  const mark = page.locator('.panel mark:visible');
  await expect(mark).toHaveCount(1);
  const [line, box] = [
    (await mark.boundingBox())!,
    (await page.locator('.panel pre:visible').boundingBox())!,
  ];
  expect(line.y).toBeGreaterThanOrEqual(box.y);
  expect(line.y + line.height).toBeLessThanOrEqual(box.y + box.height);
  expect(await page.evaluate(() => scrollY)).toBe(at);
});

test('a tab beside the code shows the first rows of the data file, and how many more it has', async ({
  page,
}) => {
  await page.goto('/examples/scatter-large');
  const panel = page.locator('.panel');
  await segment(page, 'File', 'points.json').check();
  const rows = (await panel.locator('code:visible').textContent())!.split('\n');
  expect(rows).toHaveLength(13);
  expect(rows.at(-1)).toBe('… 39,988 more rows');
  await expect(panel.getByRole('button', { name: 'Copy' })).toBeHidden();
  await segment(page, 'File', 'chart.js').check();
  await expect(panel.locator('code:visible')).toContainText('scatterChart');

  await page.goto('/examples/bar-grouped');
  await segment(page, 'File', 'sales.json').check();
  expect(JSON.parse((await panel.locator('code:visible').textContent())!)).toEqual(
    contents(examples.get('bar-grouped')!.data),
  );
});

for (const [id, reference] of [
  ['bar-grouped', '/reference/bar-chart'],
  ['plot-last-dot', '/reference/plot'],
  ['line-dashed', '/reference/line-chart'],
  ['click-pin', '/reference'],
] as const)
  test(`/examples/${id} links to ${reference} and to the text for AI assistants`, async ({ page }) => {
    await page.goto(`/examples/${id}`);
    await expect(page.getByRole('link', { name: 'All options' })).toHaveAttribute('href', reference);
    await expect(page.getByRole('link', { name: 'For AI assistants' })).toHaveAttribute(
      'href',
      '/llms-full.txt',
    );
  });

test('a tab keeps what the reader switched where its data takes it, and nothing else', async ({ page }) => {
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Datasets' }).getByRole('link', { name });
  await page.goto('/examples/bar-grouped');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  await expect(tab('Below zero')).toHaveAttribute('href', '/examples/bar-negative');
  await page.getByRole('switch', { name: 'Horizontal' }).check();
  await page.getByRole('switch', { name: 'Grid' }).uncheck();
  await page.getByRole('switch', { name: 'Tooltip' }).uncheck();
  await page.getByRole('switch', { name: 'Values' }).check();
  await page.getByRole('switch', { name: 'Values' }).uncheck();
  await expect(tab('Below zero')).toHaveAttribute('href', '/examples/bar-negative?grid=false&tooltip=false');
  await expect(tab('Written values')).toHaveAttribute('href', '/examples/bar-labels');

  await tab('One series').click();
  await expect(page).toHaveURL(/\/examples\/bar-from-rows\?/);
  await expect(page.getByRole('switch', { name: 'Horizontal' })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Grid' })).not.toBeChecked();
  await expect.poll(() => shownCode(page)).toContain('grid: false');
  await expect(tab('Several series')).toHaveAttribute('href', /horizontal=true/);
});

test('the switches and the segments work by keyboard, and Enter leaves the page as it is', async ({
  page,
}) => {
  await page.goto('/examples/line-zoom');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  await page.getByRole('switch', { name: 'Legend' }).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => shownCode(page)).toContain('legend: false');
  await page.keyboard.press('Enter');
  await segment(page, 'Curve', 'smooth').focus();
  await page.keyboard.press('ArrowRight');
  await expect(segment(page, 'Curve', 'step')).toBeChecked();
  await expect.poll(() => shownCode(page)).toContain("curve: 'step'");
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await expect(page).toHaveURL(/\/examples\/line-zoom$/);
  expect(await shownCode(page)).toContain('legend: false');
});

test('the switches of /examples/bar-counts tick its counts as its notes say', async ({ page }) => {
  const errors = watch(page);
  const ticks = () => yTicks(plot(page)).then(t => t.map(Number).sort((a, b) => a - b));
  await page.goto('/examples/bar-counts');
  await expect.poll(ticks).toEqual([0, 1, 2, 3]);
  await page.getByLabel('Ticks for a count').uncheck();
  await expect.poll(ticks).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3]);
  await segment(page, 'Counts', 'large').check();
  await expect.poll(ticks).toEqual([0, 20, 40, 60, 80, 100, 120, 140, 160, 180]);
  await page.getByLabel('Ticks for a count').check();
  await expect.poll(ticks).toEqual([0, 50, 100, 150, 200]);
  expect(errors).toEqual([]);
});

test('the framework select swaps the file name, the code and the install line; Copy copies what is shown', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/examples/line-zoom');
  const panel = page.locator('.panel');
  const installs = page.locator('.snip:visible').nth(1);
  const select = page.getByLabel('Framework');

  for (const [fw, file, install, marker] of [
    ['js', 'chart.js', 'npm i swiftplot', 'lineChart(el, {'],
    ['react', 'Chart.tsx', 'npm i swiftplot @swiftplot/react', '<LineChart data={rows}'],
    ['vue', 'Chart.vue', 'npm i swiftplot @swiftplot/vue', '<LineChart :data="rows"'],
  ] as const) {
    await select.selectOption(fw);
    await expect(panel.locator('.file')).toHaveText(file, { useInnerText: true });
    await expect(installs.locator('code')).toHaveText(install, { useInnerText: true });
    const shown = panel.locator('code:visible');
    await expect(shown).toContainText(marker);
    await panel.getByRole('button', { name: 'Copy' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await shown.textContent());
  }

  await segment(page, 'Curve', 'linear').check();
  const shown = panel.locator('code:visible');
  await expect(shown).toContainText('curve="linear"');
  await expect(shown.locator('mark')).toHaveCount(1);
  await panel.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await shown.textContent());

  await segment(page, 'Code for', 'React').check();
  await expect(select).toHaveValue('react');
  await expect(shown).toContainText('<LineChart data={rows}');
  await select.selectOption('js');
  await expect(segment(page, 'Code for', 'JavaScript')).toBeChecked();
});

for (const [id, component] of [
  ['pie-donut', 'PieChart'],
  ['funnel', 'FunnelChart'],
  ['radial-bars', 'RadialBarChart'],
  ['radar', 'RadarChart'],
  ['heatmap', 'HeatmapChart'],
  ['histogram', 'HistogramChart'],
  ['box-plot', 'BoxPlotChart'],
  ['candlesticks', 'CandlestickChart'],
  ['sankey', 'SankeyChart'],
  ['treemap', 'TreemapChart'],
  ['sunburst', 'SunburstChart'],
  ['error-bars', 'ScatterChart'],
  ['bubbles', 'ScatterChart'],
  ['two-y-axes', 'ComboChart'],
  ['line-log', 'LineChart'],
  ['line-annotated', 'LineChart'],
  ['line-brush', 'LineChart'],
  ['line-live', 'LineChart'],
  ['strip-plot', 'ScatterChart'],
] as const)
  test(`the React and Vue code on /examples/${id} is a ${component}`, async ({ page }) => {
    await page.goto(`/examples/${id}`);
    for (const fw of ['react', 'vue']) {
      await page.getByLabel('Framework').selectOption(fw);
      const code = page.locator('code[data-live]:visible');
      await expect(code).toContainText(`<${component}`);
      await expect(code).not.toContainText('<Plot');
    }
  });

test('the data downloads as valid JSON with 30 rows', async ({ page }) => {
  await page.goto('/examples/line-zoom');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download requests.json' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('requests.json');
  const rows = JSON.parse(await readFile((await download.path())!, 'utf8')) as unknown[];
  expect(rows).toHaveLength(30);
});

for (const e of examples.values()) {
  if (e.data.kind !== 'json') continue;
  const { file, value } = e.data;
  test(`/examples/${e.id} serves ${file} as the JSON it draws, and its code imports that file`, async ({
    page,
    request,
  }) => {
    await page.goto(`/examples/${e.id}`);
    const link = page.getByRole('link', { name: `Download ${file}` });
    expect(await (await request.get((await link.getAttribute('href'))!)).json()).toEqual(value);
    expect(await shownCode(page)).toContain(`import data from './${file}';`);
  });
}

test('the chart types and the tabs mark the page shown, or the one it stands under', async ({ page }) => {
  const types = page.getByRole('navigation', { name: 'Chart types' });
  const tabs = page.getByRole('navigation', { name: 'Datasets' });
  const marked = (nav: Locator) =>
    nav.locator('[aria-current]').evaluateAll(as => as.map(a => [a.textContent.trim(), a.ariaCurrent]));

  await page.goto('/examples/bar-grouped');
  await expect(types.getByRole('link')).toHaveCount(16);
  expect(await marked(types)).toEqual([['Bar', 'page']]);
  expect(await marked(tabs)).toEqual([['Several series', 'page']]);

  await page.goto('/examples/bar-horizontal');
  expect(await marked(types)).toEqual([['Bar', 'true']]);
  expect(await marked(tabs)).toEqual([['Several series', 'true']]);
  await tabs.getByRole('link', { name: 'Over time' }).click();
  await expect(page).toHaveURL(/\/examples\/bar-time-target$/);

  await page.goto('/examples/funnel');
  await expect(tabs).toHaveCount(0);
});

for (const [id, back, to] of [
  ['bar-colours', 'Back to bar chart', 'bar'],
  ['line-dashed', 'Back to line chart', 'line'],
] as const)
  test(`the recipe /examples/${id} leads back to its chart page`, async ({ page }) => {
    await page.goto(`/examples/${id}`);
    await page.getByRole('link', { name: back }).click();
    await expect(page).toHaveURL(new RegExp(`/examples/${to}$`));
  });

test('the pager stays among the recipes of one page, and a page of its own chart has none', async ({
  page,
}) => {
  const pager = page.locator('nav.pager a');
  const titles = (ids: string[]) => ids.map(id => new RegExp(examples.get(id)!.title));
  await page.goto('/examples/bar-empty');
  await expect(pager).toHaveText(titles(['bar-locale']));
  await page.goto('/examples/bar-locale');
  await expect(pager).toHaveText(titles(['bar-empty', 'bar-turned-labels']));
  await page.goto('/examples/combo-lines-answer');
  await expect(pager).toHaveCount(0);
  await page.goto('/examples/bar-grouped');
  await expect(pager).toHaveCount(0);
  await expect(page.locator('.cards a')).toHaveCount(11);
  await page.goto('/examples/click-pin');
  await expect(page.locator('.back a')).toHaveAttribute('href', '/examples');
  await expect(pager).toHaveCount(1);
});

test('the chart and its code stand side by side, and in one column with no sideways scroll when narrow', async ({
  page,
}) => {
  const boxes = async () => [
    (await page.locator('.split .demo').boundingBox())!,
    (await page.locator('.beside').boundingBox())!,
  ];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/examples/bar-grouped');
  const [chart, code] = await boxes();
  expect(code!.x).toBeGreaterThanOrEqual(chart!.x + chart!.width);
  expect(code!.y).toBe(chart!.y);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of [
    'bar-grouped',
    'bar-time-target',
    'bar-error-bars',
    'bar-turned-labels',
    'time-zone',
    'line-dashed',
  ]) {
    await page.goto(`/examples/${id}`);
    const [chart, code] = await boxes();
    expect(code!.y, id).toBeGreaterThanOrEqual(chart!.y + chart!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), id).toBeLessThanOrEqual(390);
  }
});

test('a chart of a set width wider than its panel scrolls to its right edge in its own box', async ({
  page,
}) => {
  const box = plot(page);
  for (const [view, width, beyond] of [
    [390, 560, true],
    [390, 360, true],
    [390, 240, false],
    [1010, 560, true],
  ] as const) {
    const at = `${width} px at ${view}`;
    await page.setViewportSize({ width: view, height: 844 });
    await page.goto(`/examples/bar-turned-labels?width=${width}`);
    await expect.poll(() => seriesPixels(box).then(p => p.length), at).toBeGreaterThan(0);
    const seen = await box.evaluate(el => {
      el.scrollTo(el.scrollWidth, el.scrollHeight);
      const [frame, drawn] = [el, el.querySelector('canvas')!].map(e => e.getBoundingClientRect());
      return {
        width: drawn!.width,
        past: drawn!.right - frame!.right,
        left: el.scrollLeft,
        top: el.scrollTop,
        page: document.documentElement.scrollWidth,
        controls: el.parentElement!.querySelector('form')!.getBoundingClientRect().right,
      };
    });
    expect(seen.width, at).toBe(width);
    expect(seen.past, at).toBeLessThanOrEqual(0.5);
    expect(seen.left > 0, at).toBe(beyond);
    expect(seen.top, at).toBe(0);
    expect(seen.page, at).toBeLessThanOrEqual(view);
    expect(seen.controls, at).toBeLessThanOrEqual(view);
  }
});

test('the code carries the light theme colours the chart is drawn in', async ({ page }) => {
  await page.goto('/examples/line-zoom');
  const colors = await page.evaluate(() =>
    ['--c1', '--c2', '--c3'].map(n => getComputedStyle(document.documentElement).getPropertyValue(n).trim()),
  );
  expect(await shownCode(page)).toContain(`colors: [${colors.map(c => `'${c}'`).join(', ')}]`);
});

test('the theme switch repaints the chart in the dark chart colour', async ({ page }) => {
  await page.goto('/examples/line-zoom');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  const light = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--c1'),
  );
  await page.getByRole('button', { name: 'Dark' }).click();
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c1')),
  ).not.toBe(light);
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page already shows the starting code for JavaScript', async ({ page }) => {
    await page.goto('/examples/line-zoom');
    const visible = page.locator('.snip:visible');
    await expect(page.locator('.file')).toHaveText('chart.js', { useInnerText: true });
    await expect(visible.first().locator('code:visible')).toContainText('zoom: true');
    await expect(page.getByRole('radiogroup', { name: 'Code for', includeHidden: true })).toBeHidden();
    await segment(page, 'File', 'requests.json').check();
    await expect(visible.first().locator('code:visible')).toContainText('"date":"2026-11-01"');
    await expect(visible.nth(1).locator('code')).toHaveText('npm i swiftplot', { useInnerText: true });
  });
});

test('line-from-rows draws its lines with no error and links to the tabs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/examples/line-from-rows');
  await expect.poll(() => seriesPixels(plot(page)).then(p => p.length)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Several series' }).click();
  await expect(page).toHaveURL(/\/examples\/line-zoom\/?$/);
  expect(errors).toEqual([]);
});

test('re-rendered code shows quotes, backslashes, <, > and & literally', async ({ page }) => {
  await page.goto('/examples/line-zoom');
  await segment(page, 'Curve', 'linear').evaluate((radio: HTMLInputElement) => {
    radio.value = 'a\'b"c\\d<e>f&g';
    radio.click();
  });
  await expect(page.locator('code[data-live="js"]')).toContainText(`curve: 'a\\'b"c\\\\d<e>f&g',`);
  await expect(page.locator('code[data-live="vue"]')).toContainText(`curve="a'b&quot;c\\d&lt;e&gt;f&amp;g"`);
  await expect(page.locator('code[data-live="js"] span', { hasText: '<e>' })).toHaveCount(1);
});
