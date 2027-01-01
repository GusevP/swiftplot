import { expect, test, type Page } from '@playwright/test';
import { listed } from '../../src/examples/index';
import { chartPages } from '../../src/examples/pages';
import { countWebgl, expectChartDrawn, liveWebgl, watch } from './charts';

const field = (page: Page) => page.getByRole('searchbox', { name: `Search all ${listed.length} examples` });
const count = (page: Page) => page.locator('main').getByRole('status');
const found = (page: Page) => page.locator('.browse a:visible');
const titles = (page: Page) => page.locator('.browse a:visible b');
const chart = (page: Page, id: string) => page.locator(`.group .chart[data-id="${id}"]`);

test.beforeEach(({ page }) => countWebgl(page));

test('/examples marks Examples in the top bar, and every card draws its chart in a data colour', async ({
  page,
}) => {
  test.slow();
  const errors = watch(page);

  await page.goto('/examples');
  await expect(page.locator('nav[aria-label="Main"] [aria-current="page"]')).toHaveText(['Examples']);
  await expect(page.locator('.charts .chart')).toHaveCount(16);
  await expect(page.locator('.group .chart:visible')).toHaveCount(54);
  for (const el of await page.locator('.browse .chart:visible').all()) await expectChartDrawn(page, el);
  expect(errors).toEqual([]);
});

test('a chart card opens its chart page and says how many datasets and recipes the page has', async ({
  page,
}) => {
  await page.goto('/examples');
  const card = (name: string) =>
    page.locator('.charts a').filter({ has: page.getByText(name, { exact: true }) });
  await expect(card('Line').locator('span')).toHaveText('7 datasets, 22 recipes');
  await expect(card('Area').locator('span')).toHaveText('3 datasets, 3 recipes');
  await expect(card('Combo').locator('span')).toHaveText('2 datasets, 1 recipe');
  await expect(card('Sankey').locator('span')).toHaveText('1 recipe');
  await expect(card('Candlestick').locator('span')).toHaveText('2 recipes');
  // The tabs of a heatmap and of candlesticks share one data file.
  for (const name of ['Heatmap', 'Radar']) await expect(card(name).locator('span')).toHaveCount(0);
  await expect(page.locator('.browse h3')).toHaveText([
    'Line',
    'Area',
    'Bar',
    'Scatter',
    'Pie',
    'Candlestick',
    'Combo',
    'Sankey',
    'Clicks, linking and export',
  ]);
  await card('Bar').click();
  await expect(page).toHaveURL('/examples/bar');
});

test('a card chart is created near the viewport, destroyed once it leaves, and drawn again when it comes back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/examples');
  const last = chart(page, 'custom-element');
  await expect(page.locator('.charts .chart canvas').first()).toBeAttached();
  await page.waitForTimeout(300);
  for (let i = 0; i < 2; i++) {
    await expect(last.locator('canvas')).toHaveCount(0);
    await expectChartDrawn(page, last);
    await page.evaluate(() => scrollTo(0, 0));
  }
});

test('"error bars" finds the bar example that is on a chart page, and the keyboard opens it at its own address', async ({
  page,
}) => {
  await page.goto('/examples');
  await expect(count(page)).toHaveText('');
  await field(page).focus();
  await page.keyboard.type('error bars');
  await expect(titles(page)).toHaveText([
    'Bars with error bars',
    'Turned labels over error bars',
    'Error bars',
  ]);
  await expect(count(page)).toHaveText('3 examples match “error bars”');
  await expect(page.locator('.browse :is(h2, h3):visible')).toHaveCount(0);
  await expectChartDrawn(page, chart(page, 'bar-error-bars'));
  await page.keyboard.press('Tab');
  await expect(found(page).first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/examples/bar-error-bars');

  await page.goBack();
  await expect(field(page)).toHaveValue('error bars');
  await expect(found(page)).toHaveCount(3);
});

test('a search holds the WebGL of what it shows, and Escape brings everything back and lets it go', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/examples');
  const all = await found(page).count();
  for (let i = 0; i < 2; i++) {
    await field(page).fill('40,000');
    await expect(titles(page)).toHaveText(['Scatter of 40,000 points']);
    await expect(count(page)).toHaveText('1 example matches “40,000”');
    await expectChartDrawn(page, chart(page, 'scatter-large'));
    expect(await liveWebgl(page)).toBe(1);
    await field(page).press('Escape');
    await expect(field(page)).toHaveValue('');
    await expect(count(page)).toHaveText('');
    await expect(found(page)).toHaveCount(all);
    await expect(chart(page, 'scatter-large').locator('canvas')).toHaveCount(0);
    expect(await liveWebgl(page)).toBe(0);
  }
});

test('the search takes words in any order and case, a chart type and the other spelling of colour', async ({
  page,
}) => {
  await page.goto('/examples');
  const all = await found(page).count();
  await field(page).fill('  BARS   Error ');
  await expect(found(page)).toHaveCount(3);
  await field(page).fill('combo');
  await expect(titles(page)).toHaveText([
    'Stacked bars with a line',
    'Two y axes',
    'A line that answers over bars',
  ]);
  await field(page).fill('colour per bar');
  await expect(titles(page)).toHaveText(['A colour per bar']);
  await field(page).fill('color per bar');
  await expect(titles(page)).toHaveText(['A colour per bar']);
  await field(page).fill('   ');
  await expect(count(page)).toHaveText('');
  await expect(found(page)).toHaveCount(all);
});

test('the card of turned labels writes each one above its bar, or in white on it', async ({ page }) => {
  for (const [path, widths] of [
    ['/examples', [1920, 1440, 1101, 641, 561]],
    ['/examples/bar', [1440, 1101, 700, 390]],
  ] as const)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const card = page.locator('.cards .chart[data-id="bar-turned-labels"]');
      await expectChartDrawn(page, card);
      const labels = card.getByText(/^\d+ ms$/);
      await expect(labels).toHaveCount(12);
      const middle = async (tick: string) => {
        const { y, height } = (await card.getByText(tick, { exact: true }).boundingBox())!;
        return y + height / 2;
      };
      const [zero, top] = [await middle('0'), await middle('500')];
      const grey = await labels.evaluateAll(els =>
        els
          .filter(
            el => getComputedStyle(el)[el instanceof SVGElement ? 'fill' : 'color'] !== 'rgb(255, 255, 255)',
          )
          .map(el => ({ value: parseFloat(el.textContent), bottom: el.getBoundingClientRect().bottom })),
      );
      for (const { value, bottom } of grey)
        expect(bottom, `${path} at ${width}: ${value} ms`).toBeLessThan(
          zero - ((zero - top) * value) / 500 + 2,
        );
    }
});

test('a search that finds nothing says what to try, and each of those finds something', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/examples');
  const nothing = 'waterfall'.repeat(20);
  await field(page).fill(nothing);
  await expect(found(page)).toHaveCount(0);
  await expect(count(page)).toHaveText(
    `No example matches “${nothing}”. Try a chart, such as pie, or a feature, such as tooltip or zoom.`,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (const word of ['pie', 'tooltip', 'zoom']) {
    await field(page).fill(word);
    await expect(count(page)).toHaveText(/^\d+ examples match/);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('/examples links every chart page and every example, and has no search to try', async ({ page }) => {
    await page.goto('/examples');
    await expect(page.locator('.charts a:visible')).toHaveCount(16);
    await expect(page.locator('.group a:visible')).toHaveCount(listed.length);
    await expect(page.locator('.find')).toBeHidden();
  });
});

test('every card links to its example page, which loads with no error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/examples');
  const links = await page
    .locator('.browse a')
    .evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')!))]);
  expect(links).toHaveLength(new Set([...listed.map(e => e.id), ...chartPages.map(p => p.slug)]).size);
  for (const href of links) {
    expect(href).toMatch(/^\/examples\/[a-z-]+$/);
    expect((await page.goto(href))?.status(), href).toBe(200);
    await expect(page.locator(':is([data-example], [data-scripted]) .chart canvas').first()).toBeAttached();
  }
  expect(errors).toEqual([]);
});
