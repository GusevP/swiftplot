import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { dateRange, heatWave, perYear, yearlyMeans } from '../../src/stories/weather/derive';
import {
  drag,
  drawing,
  expectChartDrawn,
  hover,
  inWords,
  loupeOf,
  settled,
  tooltipOf,
  watch,
  watchAnswering,
  xTicks,
  yTicks,
  zoomIn,
} from './charts';

const current = 'nav[aria-label="Main"] [aria-current="page"]';

test('/stories lists the weather story, which opens under the same top-bar item', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/');
  await expect(page.locator(current)).toHaveCount(0);
  await page.locator('nav[aria-label="Main"]').getByRole('link', { name: 'Stories' }).click();
  await expect(page).toHaveURL('/stories');
  await expect(page.locator(current)).toHaveText(['Stories']);
  await page.locator('main').getByRole('link', { name: "85 years of Tokyo's weather" }).click();
  await expect(page).toHaveURL('/stories/weather');
  await expect(page.locator(current)).toHaveText(['Stories']);
  await expect(page.locator('main[data-pagefind-body] h1')).toHaveText("85 years of Tokyo's weather");
  const credit = page.locator('main .credit');
  await expect(credit.getByRole('link')).toHaveText([
    'Open-Meteo',
    'Copernicus Climate Change Service',
    'CC BY 4.0',
    'daily file',
    'code that counts',
  ]);
  await expect(credit).toContainText('averaged and counted here');
  expect(errors).toEqual([]);
});

test('a chapter of the weather story has a link of its own', async ({ page }) => {
  await page.goto('/stories/weather#warm-nights-year-by-year');
  const chapter = page.locator('h2:target');
  await expect(chapter).toHaveText('Warm nights, year by year');
  await expect(chapter).toBeInViewport();
  await expect(page.locator('main h2')).toHaveCount(12);
});

test('the top bar leaves a linked chapter clear at every width, sticky and with search wherever it was', async ({
  page,
}) => {
  for (const width of [320, 940, 941, 1100, 1101, 1200, 1240, 1241, 1400]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/stories/weather#warm-nights-year-by-year');
    const header = page.locator('header.bar');
    const bar = (await header.boundingBox())!;
    const chapter = (await page.locator('h2:target').boundingBox())!;
    expect(chapter.y, `at ${width}px`).toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(await header.evaluate(e => getComputedStyle(e).position), `at ${width}px`).toBe(
      width > 940 ? 'sticky' : 'relative',
    );
    await expect(header.getByRole('searchbox'), `at ${width}px`).toBeVisible({ visible: width > 1100 });
  }
});

const daily = JSON.parse(
  readFileSync(new URL('../../src/stories/weather/data/daily.json', import.meta.url), 'utf8'),
) as { start: string; max: number[]; min: number[]; mean: number[]; rain: number[] };
const firstHighs = daily.max.slice(0, 12).join(',');

/** The scripts a page asks for that hold the daily values: over 400 KB, with a run of the first highs. */
async function dailyChunks(page: Page, path: string) {
  const scripts: Promise<string | undefined>[] = [];
  const listen = (response: Response) => {
    if (response.ok() && response.url().endsWith('.js'))
      scripts.push(
        response
          .text()
          .then(body => (body.length > 400_000 && body.includes(firstHighs) ? response.url() : undefined)),
      );
  };
  page.on('response', listen);
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  page.off('response', listen);
  return (await Promise.all(scripts)).filter(url => url !== undefined);
}

test('the weather page loads the daily values, and an example page and the examples index do not', async ({
  page,
}) => {
  expect(await dailyChunks(page, '/stories/weather')).toHaveLength(1);
  expect(await dailyChunks(page, '/examples/line-annotated')).toEqual([]);
  expect(await dailyChunks(page, '/examples')).toEqual([]);
});

test('the warm-night chart is drawn, and its fold opens to its code', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const figure = page.locator('figure.story-chart').first();
  await expectChartDrawn(page, figure.locator('.chart'));
  const code = figure.locator('code[data-live]:visible');
  await expect(code).toHaveCount(0);
  await figure.locator('summary').click();
  await expect(code).toContainText("import rows from './warm-nights.json'");
  await expect(figure.getByRole('link', { name: 'Download warm-nights.json' })).toBeVisible();
  await expect(figure.locator('figcaption a')).toHaveAttribute('href', '/examples/line-annotated');
  expect(errors).toEqual([]);
});

test('the long view and the month grid are drawn, the years without a thousands separator', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const longView = page.locator('[data-example="weather-long-view"] .chart');
  await expectChartDrawn(page, longView);
  await expect.poll(() => xTicks(longView)).toContain('1960');
  expect((await xTicks(longView)).filter(t => t?.includes(','))).toEqual([]);
  await expectChartDrawn(page, page.locator('[data-example="weather-months"] .chart'));
  expect(errors).toEqual([]);
});

test("the long view's rules are named in the key line above it, not on the chart, at 1280 and 390 px", async ({
  page,
}) => {
  const errors = watch(page);
  const rows = yearlyMeans(daily);
  const one = (key: 'high' | 'low', from: number, to: number) => perYear(rows, key, from, to).toFixed(1);
  const named = [
    [1961, 1990],
    [1991, 2020],
  ].map(
    ([from, to]) => `${from}-${to}: highs ${one('high', from!, to!)} C, lows ${one('low', from!, to!)} C`,
  );
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/stories/weather');
    const chart = page.locator('[data-example="weather-long-view"] .chart');
    await expectChartDrawn(page, chart);
    const key = page.locator('.rule-key span');
    await expect(key, `at ${width}px`).toHaveText(named);
    await expect(chart, `at ${width}px`).not.toContainText(/\d{4}-\d{4}|\d C/);
    const swatches = await key.evaluateAll(spans =>
      spans.map(s => getComputedStyle(s, '::before').borderTopColor),
    );
    // The rules' canvas is the 2D one after the chart's own; a rule is a band of rows inked along 8 px or more.
    const rules = await chart.evaluate(c => {
      const root = c.querySelector('canvas')!.parentElement!;
      const lines = [...root.querySelectorAll<HTMLCanvasElement>(':scope > canvas')]
        .slice(1)
        .find(x => x.getContext('2d'))!;
      const { width: w, height: h } = lines;
      const k = w / parseFloat(lines.style.width);
      const d = lines.getContext('2d')!.getImageData(0, 0, w, h).data;
      const found: string[] = [];
      for (let y = 0, was = false; y < h; y++) {
        let [count, at] = [0, 0];
        for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] === 255) [count, at] = [count + 1, x];
        const p = (y * w + at) * 4;
        if (count >= 8 * k && !was) found.push(`rgb(${d[p]}, ${d[p + 1]}, ${d[p + 2]})`);
        was = count >= 8 * k;
      }
      return found;
    });
    expect(rules, `at ${width}px`).toHaveLength(4);
    expect(new Set(rules), `at ${width}px`).toEqual(new Set(swatches));
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `at ${width}px`).toBe(width);
  }
  expect(errors).toEqual([]);
});

test('every day is drawn, and ctrl with the wheel narrows its axis', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-every-day"] .chart');
  await expectChartDrawn(page, chart);
  const first = async () => Date.parse((await xTicks(chart))[0]!);
  const last = async () => Date.parse((await xTicks(chart)).at(-1)!);
  await expect.poll(() => xTicks(chart).then(t => t.length)).toBeGreaterThan(1);
  const whole = (await last()) - (await first());
  await zoomIn(page, chart);
  await expect.poll(async () => (await last()) - (await first())).toBeLessThan(whole / 2);
  expect(errors).toEqual([]);
});

/** The keyboard group of a chart and the lines its live region reads. */
const keyed = (chart: Locator) => {
  const group = chart.locator('[role="group"][aria-roledescription="chart"]');
  return { group, said: group.locator('[aria-live="polite"] > div') };
};
const dateAt = (k: number) => new Date(Date.parse(daily.start) + k * DAY).toISOString().slice(0, 10);
const celsius = (v: number) => `${+v.toFixed(1)} C`;

test('every day takes the keyboard: Home reads the first day, End the last, each by its low and high', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-every-day"] .chart');
  await expectChartDrawn(page, chart);
  const { group, said } = keyed(chart);
  const day = (k: number) => [
    dateAt(k),
    `Low to high: ${celsius(daily.max[k] - daily.min[k])}`,
    `Low: ${daily.min[k]} C`,
    `High: ${daily.max[k]} C`,
  ];
  await group.focus();
  await expect(group).toBeFocused();
  await page.keyboard.press('Home');
  await expect(said).toHaveText(day(0));
  await page.keyboard.press('End');
  await expect(said).toHaveText(day(daily.max.length - 1));
  expect(errors).toEqual([]);
});

test('two periods: a button or a drag of ten years or more sets the period against 1961-1990, a shorter drag says so, and the theme keeps it', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const demo = page.locator('[data-story-scripted="weather-periods"]');
  await demo.scrollIntoViewIfNeeded();
  const [yearly, spread] = [
    demo.locator('.chart > div > div').nth(0),
    demo.locator('.chart > div > div').nth(1),
  ];
  await expectChartDrawn(page, yearly);
  await expectChartDrawn(page, spread);
  const legend = spread.locator('[aria-pressed]');
  const pressed = demo.locator('p > button[aria-pressed="true"]');
  const note = demo.getByRole('status');
  await expect(legend).toHaveText(['1961-1990', '1991-2020']);
  await expect(pressed).toHaveText(['1991-2020']);

  let shown = await drawing(spread);
  await demo.getByRole('button', { name: '1941-1970' }).click();
  await expect(legend).toHaveText(['1961-1990', '1941-1970']);
  await expect(pressed).toHaveText(['1941-1970']);
  await expect.poll(() => drawing(spread)).not.toBe(shown);

  shown = await drawing(spread);
  await yearly.evaluate(e => e.scrollIntoView({ block: 'center' }));
  await drag(page, yearly, [0.5, 0.5], [0.75, 0.5]);
  await expect(legend.nth(1)).not.toHaveText('1941-1970');
  const [from, to] = (await legend.nth(1).textContent())!.split('-').map(Number);
  expect(to! - from! + 1).toBeGreaterThanOrEqual(15);
  expect(to! - from! + 1).toBeLessThanOrEqual(25);
  await expect(pressed).toHaveCount(0);
  await expect(note).toHaveText('');
  await expect.poll(() => drawing(spread)).not.toBe(shown);

  const picked = `${from}-${to}`;
  await settled(spread);
  shown = await drawing(spread);
  await drag(page, yearly, [0.3, 0.5], [0.33, 0.5]);
  await expect(note).toHaveText('Pick ten years or more to compare them.');
  await expect(legend).toHaveText(['1961-1990', picked]);
  expect(await drawing(spread)).toBe(shown);

  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => drawing(spread)).not.toBe(shown);
  await expect(legend).toHaveText(['1961-1990', picked]);
  await expect(note).toHaveText('Pick ten years or more to compare them.');
  expect(errors).toEqual([]);
});

test('two periods: the year fields set ten years or more from the keyboard, a shorter or reversed span says so, and a button or a drag writes its years in them', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const demo = page.locator('[data-story-scripted="weather-periods"]');
  await demo.scrollIntoViewIfNeeded();
  const [yearly, spread] = [
    demo.locator('.chart > div > div').nth(0),
    demo.locator('.chart > div > div').nth(1),
  ];
  await expectChartDrawn(page, yearly);
  await expectChartDrawn(page, spread);
  const legend = spread.locator('[aria-pressed]');
  const pressed = demo.locator('p > button[aria-pressed="true"]');
  const note = demo.getByRole('status');
  const [start, end] = [demo.getByLabel('From', { exact: true }), demo.getByLabel('to', { exact: true })];
  const typed = async () => [await start.inputValue(), await end.inputValue()];
  expect(await typed()).toEqual(['1991', '2020']);

  await demo.getByRole('button', { name: '1941-1970' }).click();
  await expect(legend).toHaveText(['1961-1990', '1941-1970']);
  expect(await typed()).toEqual(['1941', '1970']);

  await settled(spread);
  let shown = await drawing(spread);
  await start.fill('1950');
  await end.fill('1969');
  await end.press('Enter');
  await expect(legend).toHaveText(['1961-1990', '1950-1969']);
  await expect(pressed).toHaveCount(0);
  await expect(note).toHaveText('');
  await expect.poll(() => drawing(spread)).not.toBe(shown);

  await settled(spread);
  shown = await drawing(spread);
  for (const [from, to] of [
    ['1960', '1968'],
    ['2000', '1980'],
  ]) {
    await note.evaluate(e => (e.textContent = ''));
    await start.fill(from!);
    await end.fill(to!);
    await demo.getByRole('button', { name: 'Compare' }).focus();
    await page.keyboard.press('Enter');
    await expect(note).toHaveText('Pick ten years or more to compare them.');
    await expect(legend).toHaveText(['1961-1990', '1950-1969']);
  }
  await start.fill('1900');
  await end.fill('1969');
  await end.press('Enter');
  expect(await start.evaluate(i => (i as HTMLInputElement).validity.rangeUnderflow)).toBe(true);
  await expect(legend).toHaveText(['1961-1990', '1950-1969']);
  expect(await drawing(spread)).toBe(shown);

  await yearly.evaluate(e => e.scrollIntoView({ block: 'center' }));
  await drag(page, yearly, [0.5, 0.5], [0.75, 0.5]);
  await expect(legend.nth(1)).not.toHaveText('1950-1969');
  expect((await typed()).join('-')).toBe(await legend.nth(1).textContent());
  await expect(note).toHaveText('');
  expect(errors).toEqual([]);
});

test('the long view and the upper chart of the two periods read each year without a separator, by pointer and by keyboard', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const rows = yearlyMeans(daily);
  const years = rows.map(r => String(r.year));
  await page.locator('[data-story-scripted="weather-periods"]').scrollIntoViewIfNeeded();
  for (const [chart, high] of [
    [page.locator('[data-example="weather-long-view"] .chart'), 'high'],
    [page.locator('[data-story-scripted="weather-periods"] .chart > div > div').first(), 'Mean daily high'],
  ] as const) {
    await expectChartDrawn(page, chart);
    const box = (await chart.boundingBox())!;
    const tooltip = tooltipOf(chart);
    const [a, b] = (await tickPlaces(chart, 'x')).map(t => ({ value: Number(t.text), at: t.at }));
    const across = (v: number) => a!.at + ((v - a!.value) * (b!.at - a!.at)) / (b!.value - a!.value);
    // Most of a year before the first, where only a held snap still names a row; the axis ends at the last.
    for (const [v, k] of [
      [rows[0]!.year - 0.8, 0],
      [rows[40]!.year + 0.3, 40],
      [rows.at(-1)!.year - 0.3, rows.length - 1],
    ] as const) {
      await page.mouse.move(across(v), box.y + box.height / 2);
      await expect(tooltip).toContainText(`${years[k]}${high}${rows[k]!.high}`);
      await expect(tooltip).toHaveText(new RegExp(`^${years[k]}[a-zA-Z]`));
    }
    await page.mouse.move(across(rows.at(-1)!.year + 0.8), box.y + box.height / 2);
    await expect(tooltip).toBeHidden();
    const { group, said } = keyed(chart);
    await group.focus();
    await page.keyboard.press('Home');
    await expect(said.first()).toHaveText(years[0]!);
    await page.keyboard.press('End');
    await expect(said.first()).toHaveText(years.at(-1)!);
  }
  expect(errors).toEqual([]);
});

const wave = heatWave(daily);
const HOURS = '/stories/weather/hours-v1.i16';
const asked = (page: Page) => {
  const urls: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname === HOURS) urls.push(request.url());
  });
  return urls;
};
const DAY = 86_400_000;
const ticksIn = async (chart: Locator) => {
  await expect.poll(() => xTicks(chart).then(t => t.length)).toBeGreaterThan(1);
  return (await xTicks(chart)).map(t => Date.parse(t!.includes(' ') ? `${t!.replace(' ', 'T')}Z` : t!));
};
/** The heat wave's button, which comes with the chart once the hours have loaded. */
const everyHour = (chart: Locator) =>
  chart.getByRole('button', { name: /^(Show every hour|Back to the heat wave)$/ });
/** Waits until the hours have loaded and the chart is drawn with its x ticks. */
const waveDrawn = async (chart: Locator) => {
  await chart.scrollIntoViewIfNeeded();
  await expect(everyHour(chart)).toBeVisible();
  await expectChartDrawn(chart.page(), chart);
  await ticksIn(chart);
};

test('the heat wave asks for the hourly file once, opens on the seven months round its week, shows every hour on a double-click, and keeps the zoom through a theme change', async ({
  page,
}) => {
  const errors = watch(page);
  const urls = asked(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await waveDrawn(chart);
  const opened = await ticksIn(chart);
  for (const t of await xTicks(chart)) expect(t).toMatch(/^\d{4}-\d\d-\d\d$/);
  const [from, to] = [Date.parse(wave.from), Date.parse(wave.to) + DAY];
  expect(Math.min(...opened)).toBeGreaterThanOrEqual(from - 120 * DAY);
  expect(Math.max(...opened)).toBeLessThanOrEqual(to + 120 * DAY);
  expect(Math.max(...opened) - Math.min(...opened)).toBeGreaterThan(100 * DAY);

  const box = (await chart.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  const [first, last] = [Date.parse(daily.start), Date.parse(daily.start) + (daily.max.length - 1) * DAY];
  await expect.poll(async () => Math.min(...(await ticksIn(chart)))).toBeLessThan(first + 20 * 365 * DAY);
  const whole = await ticksIn(chart);
  for (const t of await xTicks(chart)) expect(t).toMatch(/^\d{4}-\d\d-\d\d$/);
  expect(Math.min(...whole)).toBeGreaterThanOrEqual(first);
  expect(Math.max(...whole)).toBeGreaterThan(last - 20 * 365 * DAY);
  expect(Math.max(...whole)).toBeLessThanOrEqual(last);

  await zoomIn(page, chart);
  await expect
    .poll(async () => Math.max(...(await ticksIn(chart))) - Math.min(...(await ticksIn(chart))))
    .toBeLessThan((Math.max(...whole) - Math.min(...whole)) / 2);
  await page.mouse.move(0, 0);
  const zoomed = await xTicks(chart);
  const shown = await drawing(chart);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => drawing(chart)).not.toBe(shown);
  expect(await xTicks(chart)).toEqual(zoomed);
  expect(urls).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('the heat wave shows a button where the hourly file failed, in the height the chart takes, and the button asks again and draws', async ({
  page,
}) => {
  const errors = watch(page);
  const urls = asked(page);
  let fail = true;
  await page.route(`**${HOURS}`, route => (fail ? ((fail = false), route.abort()) : route.continue()));
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  const retry = chart.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await expect(everyHour(chart)).toHaveCount(0);
  const height = (await chart.boundingBox())!.height;
  await retry.click();
  await waveDrawn(chart);
  await expect(retry).toHaveCount(0);
  expect((await chart.boundingBox())!.height).toBe(height);
  expect(urls).toHaveLength(2);
  const failed = urls[0]!;
  expect(errors).toHaveLength(2);
  expect(errors).toEqual(expect.arrayContaining([failed, expect.stringContaining('net::ERR_FAILED')]));
});

test('the loupe over every hour follows a move within 50 ms, the median of twenty', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await waveDrawn(chart);
  const box = (await chart.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await hover(page, chart);
  await expect(loupeOf(chart)).toBeVisible();
  // A draw over a frame leaves the loupe blank while the pointer moves and paints it once it rests, so a move is
  // timed to the loupe's next stroke, not to the next frame.
  await loupeOf(chart)
    .locator('canvas')
    .evaluate(canvas => {
      const took: number[] = [];
      let t0: number | undefined;
      Object.assign(window, { took });
      const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
      const stroke = ctx.stroke.bind(ctx) as (...path: Path2D[]) => void;
      ctx.stroke = (...path: Path2D[]) => {
        stroke(...path);
        if (t0 === undefined) return;
        const start = t0;
        t0 = undefined;
        setTimeout(() => took.push(performance.now() - start));
      };
      window.addEventListener('pointermove', () => (t0 = performance.now()), { capture: true });
    });
  const took = () => page.evaluate(() => (window as unknown as { took: number[] }).took.length);
  for (let k = 0; k < 20; k++) {
    await page.mouse.move(box.x + box.width * (0.2 + 0.03 * k), box.y + box.height * (0.4 + 0.005 * k));
    await expect.poll(took).toBe(k + 1);
  }
  await expect(loupeOf(chart)).toBeVisible();
  const times = await page.evaluate(() =>
    (window as unknown as { took: number[] }).took.toSorted((a, b) => a - b),
  );
  const median = (times[9]! + times[10]!) / 2;
  test.info().annotations.push({ type: 'loupe median (ms)', description: median.toFixed(1) });
  console.log(
    `loupe over every hour: median ${median.toFixed(1)} ms of ${times.map(t => t.toFixed(1)).join(', ')}`,
  );
  expect(median).toBeLessThan(50);
  expect(errors).toEqual([]);
});

test('the heat wave zoomed into a day writes each tick with its time, no two alike', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await waveDrawn(chart);
  const span = async () => Math.max(...(await ticksIn(chart))) - Math.min(...(await ticksIn(chart)));
  for (let k = 0; k < 12 && (await span()) >= DAY; k++) await zoomIn(page, chart);
  await expect.poll(span).toBeLessThan(DAY);
  const ticks = await xTicks(chart);
  expect(ticks.length).toBeGreaterThan(1);
  expect(new Set(ticks).size).toBe(ticks.length);
  for (const t of ticks) expect(t).toMatch(/^\d{4}-\d\d-\d\d( \d\d:\d\d)?$/);
  expect(ticks.some(t => t!.includes(':'))).toBe(true);
  expect(errors).toEqual([]);
});

const hourFile = readFileSync(new URL('../../public/stories/weather/hours-v1.i16', import.meta.url));
/** The index in the hourly file of an hour written as the chart writes it, in Tokyo time. */
const hourOf = (text: string) =>
  (Date.parse(`${text.replace(' ', 'T')}Z`) - Date.parse(wave.start)) / 3_600_000;
/** A time in Tokyo, as the chart writes an hour. */
const isoHour = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');

test("the heat wave's tooltip and loupe name the whole hour whose temperature they read, by pointer at two zooms and by keyboard", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await waveDrawn(chart);
  const box = (await chart.boundingBox())!;
  const tooltip = tooltipOf(chart);
  /**
   * Points at a time a share of the way between the first and last ticks, set `past` of an hour after a whole hour,
   * and checks the tooltip and the loupe name the nearest hour, within the hours one pixel spans, and read its value.
   */
  const readAt = async (share: number, past: number) => {
    const ticks = await tickPlaces(chart, 'x');
    const [a, b] = [ticks[0]!, ticks.at(-1)!].map(t => ({
      value: Date.parse(t.text.includes(' ') ? `${t.text.replace(' ', 'T')}Z` : t.text),
      at: t.at,
    }));
    const target = Math.floor(hourOf(isoHour(a!.value + share * (b!.value - a!.value)))) + past;
    const hoursAPixel = (b!.value - a!.value) / (b!.at - a!.at) / 3_600_000;
    const at =
      a!.at +
      ((Date.parse(wave.start) + target * 3_600_000 - a!.value) * (b!.at - a!.at)) / (b!.value - a!.value);
    await page.mouse.move(at, box.y + box.height / 3);
    await expect(tooltip).toHaveText(/^\d{4}-\d\d-\d\d \d\d:00\D/);
    const title = (await tooltip.textContent())!.slice(0, 16);
    if (hoursAPixel < 0.2)
      expect(title).toBe(isoHour(Date.parse(wave.start) + Math.round(target) * 3_600_000));
    else expect(Math.abs(hourOf(title) - target)).toBeLessThanOrEqual(0.5 + hoursAPixel);
    await expect(tooltip).toHaveText(`${title} Temperature ${hourFile.readInt16LE(2 * hourOf(title)) / 10}`, {
      useInnerText: true,
    });
    await expect(loupeOf(chart)).toContainText(title);
  };
  await readAt(0.37, 0.3);
  await readAt(0.61, 0.7);
  const span = async () => Math.max(...(await ticksIn(chart))) - Math.min(...(await ticksIn(chart)));
  for (let k = 0; k < 12 && (await span()) >= DAY; k++) await zoomIn(page, chart);
  await expect.poll(span).toBeLessThan(DAY);
  for (const [share, past] of [
    [0.33, 0.3],
    [0.47, 0.7],
    [0.71, 0.4],
  ] as const)
    await readAt(share, past);

  const { group, said } = keyed(chart);
  /** The keyboard's reading: a whole hour, then that hour's temperature. */
  const keyedHour = async () => {
    await expect(said.first()).toHaveText(/^\d{4}-\d\d-\d\d \d\d:00$/);
    const title = (await said.first().textContent())!;
    await expect(said.nth(1)).toHaveText(`Temperature: ${hourFile.readInt16LE(2 * hourOf(title)) / 10}`);
    return hourOf(title);
  };
  await group.focus();
  await page.keyboard.press('Home');
  const home = await keyedHour();
  await page.keyboard.press('ArrowRight');
  expect(await keyedHour()).toBe(home + 1);
  expect(errors).toEqual([]);
});

test('the heat wave shows every hour and goes back by a button pressed from the keyboard, and the keys then reach the first and the last hour; after a double-click or a zoom the button names what it will do', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await waveDrawn(chart);
  const { group, said } = keyed(chart);
  const button = everyHour(chart);
  const [firstHour, lastHour] = [0, hourFile.length / 2 - 1].map(k =>
    isoHour(Date.parse(wave.start) + k * 3_600_000),
  );
  /** The hours Home and End read, once the chart is still. */
  const ends = async () => {
    await settled(chart);
    await group.focus();
    await page.keyboard.press('Home');
    await expect(said.first()).toHaveText(/^\d{4}-\d\d-\d\d \d\d:00$/);
    const home = (await said.first().textContent())!;
    await page.keyboard.press('End');
    await expect(said.first()).not.toHaveText(home);
    return [home, (await said.first().textContent())!];
  };
  const opened = await ends();
  expect(opened.map(hourOf)[0]).toBeGreaterThan(hourOf(`${wave.from} 00:00`) - 120 * 24);
  expect(opened.map(hourOf)[1]).toBeLessThan(hourOf(`${wave.to} 23:00`) + 120 * 24);

  await expect(button).toHaveText('Show every hour');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveText('Back to the heat wave');
  expect(await ends()).toEqual([firstHour, lastHour]);

  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveText('Show every hour');
  expect(await ends()).toEqual(opened);

  const box = (await chart.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(button).toHaveText('Back to the heat wave');
  expect(await ends()).toEqual([firstHour, lastHour]);
  await button.click();
  await expect(button).toHaveText('Show every hour');
  expect(await ends()).toEqual(opened);

  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(button).toHaveText('Back to the heat wave');
  await zoomIn(page, chart);
  await expect(button).toHaveText('Show every hour');
  await button.click();
  await expect(button).toHaveText('Back to the heat wave');
  expect(await ends()).toEqual([firstHour, lastHour]);
  expect(errors).toEqual([]);
});

test('every day and the newest days read the day under the pointer as the keys do', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const ranges = new Map(dateRange(daily).map(r => [r.day, r]));
  for (const [id, rows] of [
    [
      'weather-every-day',
      (k: number) => [
        `Low to high ${celsius(daily.max[k] - daily.min[k])}`,
        `Low ${daily.min[k]} C`,
        `High ${daily.max[k]} C`,
      ],
    ],
    [
      'weather-newest',
      (k: number) => {
        const { low, high } = ranges.get(dateAt(k).slice(5))!;
        return [
          `Lowest to highest since 1940 ${celsius(high - low)}`,
          `Daily mean ${celsius(daily.mean[k])}`,
          `Lowest since 1940 ${low} C`,
          `Highest since 1940 ${high} C`,
        ];
      },
    ],
  ] as const) {
    const chart = page.locator(`[data-story-scripted="${id}"] .chart, [data-example="${id}"] .chart`);
    await expectChartDrawn(page, chart);
    await hover(page, chart);
    const tooltip = tooltipOf(chart);
    await expect(tooltip, id).toHaveText(/^\d{4}-\d\d-\d\d\s/, { useInnerText: true });
    const date = (await tooltip.innerText()).slice(0, 10);
    const k = (Date.parse(date) - Date.parse(daily.start)) / DAY;
    expect(Number.isInteger(k), id).toBe(true);
    await expect(tooltip, id).toHaveText([date, ...rows(k)].join(' '), { useInnerText: true });
  }
  expect(errors).toEqual([]);
});

test('the decade boxes are drawn, the part decades at both ends named by their years', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-decades"] .chart');
  await expectChartDrawn(page, chart);
  await expect.poll(() => xTicks(chart)).toContain('1941-1949');
  const ticks = await xTicks(chart);
  expect([ticks[0], ticks.at(-1)]).toEqual(['1941-1949', '2020-2025']);
  expect(errors).toEqual([]);
});

test('the month climate is drawn, months along x', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-climate"] .chart');
  await expectChartDrawn(page, chart);
  await expect.poll(() => xTicks(chart)).toContain('Jan');
  expect(errors).toEqual([]);
});

test('the downpour lines are drawn, and at 25 mm the tooltip counts the days of each period once', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-downpours"] .chart');
  await expectChartDrawn(page, chart);
  const box = (await chart.boundingBox())!;
  const tooltip = tooltipOf(chart);
  const y = box.y + box.height / 2;
  const mmAt = async (x: number) => {
    await page.mouse.move(x, y);
    await expect(tooltip).toContainText('mm or more');
    return Number(/(\d+) mm or more/.exec((await tooltip.textContent())!)![1]);
  };
  const [x1, x2] = [box.x + box.width * 0.3, box.x + box.width * 0.7];
  const [mm1, mm2] = [await mmAt(x1), await mmAt(x2)];
  const perMm = (x2 - x1) / (mm2 - mm1);
  let x = x1 + (25 - mm1) * perMm;
  for (let tries = 0, mm = await mmAt(x); mm !== 25 && tries < 5; tries++)
    mm = await mmAt((x += (25 - mm) * perMm));
  await expect(tooltip).toContainText('25 mm or more');
  const text = (await tooltip.textContent())!;
  expect([text.split('of 10,957 days').length - 1, text.split('of 10,958 days').length - 1]).toEqual([1, 1]);
  expect(text).toContain('392 of 10,957 days');
  expect(text).toContain('425 of 10,958 days');
  expect(errors).toEqual([]);
});

test("the year-on-year lines are drawn, and Home puts the tooltip on the newest year's first day, naming the day 365 before", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-example="weather-year-on-year"] .chart');
  await expectChartDrawn(page, chart);
  const dayOf = (k: number) => new Date(Date.parse(daily.start) + k * 86_400_000).toISOString().slice(0, 10);
  const [first, before] = [inWords(dayOf(daily.max.length - 365)), inWords(dayOf(daily.max.length - 730))];
  await chart.locator('[role="group"][aria-roledescription="chart"]').focus();
  await page.keyboard.press('Home');
  const tooltip = tooltipOf(chart);
  await expect(tooltip).toHaveText(new RegExp(`^${first}The newest 365 days`));
  await expect(tooltip).toContainText(`The 365 days before${daily.mean.at(-730)} (${before}, `);
  expect(errors).toEqual([]);
});

const cities = JSON.parse(
  readFileSync(new URL('../../src/stories/weather/data/cities.json', import.meta.url), 'utf8'),
) as { cities: { city: string; hot: number[]; above: number[] }[] };

/** Where each tick of an axis stands: its text and the middle of its box, across for x and down for y. */
const tickPlaces = (chart: Locator, axis: 'x' | 'y') =>
  chart.evaluate(
    (el, axis) =>
      [...el.querySelectorAll<HTMLElement>('div')]
        .filter(d => d.style.transform === (axis === 'x' ? 'translate(-50%, 0px)' : 'translate(-100%, -50%)'))
        .map(d => {
          const r = d.getBoundingClientRect();
          return { text: d.textContent!, at: axis === 'x' ? r.x + r.width / 2 : r.y + r.height / 2 };
        }),
    axis,
  );

test("five cities: the toggle re-sorts the cities, each city's dots on its own row, through a theme change", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const demo = page.locator('[data-story-scripted="weather-cities"]');
  const chart = demo.locator('.chart');
  await expectChartDrawn(page, chart);
  const pressed = demo.locator('p > button[aria-pressed="true"]');
  const tooltip = tooltipOf(chart);

  /** Points at each city's two dots, where its days a year fall on its row, and reads the tooltip there. */
  const dotsOnRows = async (metric: 'hot' | 'above') => {
    await settled(chart);
    const x = (await tickPlaces(chart, 'x')).map(t => ({
      value: Number(t.text.replace(/,/g, '')),
      at: t.at,
    }));
    const [a, b] = [x[0]!, x.at(-1)!];
    const across = (v: number) => a.at + ((v - a.value) * (b.at - a.at)) / (b.value - a.value);
    for (const row of await tickPlaces(chart, 'y')) {
      const name = row.text.split(' (')[0];
      const c = cities.cities.find(c => c.city === name)!;
      for (const n of c[metric]) {
        const days = Math.round(n / 3) / 10;
        await page.mouse.move(across(days), row.at);
        await expect(tooltip).toContainText(row.text);
        await expect(tooltip).toContainText(String(days));
      }
    }
  };

  const before = await yTicks(chart);
  await expect(pressed).toHaveText(['Days of 30 C or more']);
  await dotsOnRows('hot');
  await demo.getByRole('button', { name: "Days above the city's 1961-1990 95th percentile" }).click();
  await expect(pressed).toHaveText(["Days above the city's 1961-1990 95th percentile"]);
  await expect.poll(() => yTicks(chart)).not.toEqual(before);
  const after = await yTicks(chart);
  const names = (ticks: (string | null)[]) => ticks.map(t => t!.split(' (')[0]);
  expect(names(after).toSorted()).toEqual(names(before).toSorted());
  expect(names(after)).not.toEqual(names(before));
  await dotsOnRows('above');

  const shown = await drawing(chart);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => drawing(chart)).not.toBe(shown);
  expect(await yTicks(chart)).toEqual(after);
  await expect(pressed).toHaveText(["Days above the city's 1961-1990 95th percentile"]);
  expect(errors).toEqual([]);
});

/** How many of the chart's pixels, once it is still, are each of the page's colours `names`, within a few levels. */
const pixelsIn = async (chart: Locator, names: readonly string[]) => {
  const png = (await settled(chart)).toString('base64');
  return chart.page().evaluate(
    async ({ png, names }) => {
      const style = getComputedStyle(document.documentElement);
      const wanted = names.map(name => {
        const hex = style.getPropertyValue(name).trim();
        return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      });
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), {
        width: image.width,
        height: image.height,
      });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      return wanted.map(rgb => {
        let count = 0;
        for (let i = 0; i < data.length; i += 4)
          if (rgb.every((v, c) => Math.abs(data[i + c]! - v) <= 6)) count++;
        return count;
      });
    },
    { png, names },
  );
};

/** Whether each of the buttons a story chart's own code makes is drawn as the site's: no border, the site's font, and the tone, or the ink once pressed. */
const siteButtons = (demo: Locator) =>
  demo.locator('p > button').evaluateAll(buttons =>
    buttons.map(b => {
      const probe = b.parentElement!.appendChild(document.createElement('i'));
      probe.style.background = b.getAttribute('aria-pressed') === 'true' ? 'var(--ink)' : 'var(--tone)';
      const want = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const style = getComputedStyle(b);
      return (
        style.backgroundColor === want &&
        style.borderStyle === 'none' &&
        style.fontWeight === '500' &&
        style.fontFamily === getComputedStyle(document.documentElement).fontFamily
      );
    }),
  );

/** Whether each year field a story chart's own code makes is drawn as the site's: the buttons' height and font, the surface and the tone's border. */
const siteFields = (demo: Locator) =>
  demo.locator('p input').evaluateAll(inputs =>
    inputs.map(input => {
      const probe = input.parentElement!.appendChild(document.createElement('i'));
      probe.style.cssText = 'background: var(--surface); border-color: var(--tone); color: var(--ink)';
      const want = getComputedStyle(probe);
      const [background, border, ink] = [want.backgroundColor, want.borderTopColor, want.color];
      probe.remove();
      const style = getComputedStyle(input);
      const button = input.closest('p')!.querySelector('button')!;
      return (
        Math.abs(input.getBoundingClientRect().height - button.getBoundingClientRect().height) < 0.5 &&
        style.backgroundColor === background &&
        style.borderTopColor === border &&
        style.color === ink &&
        style.fontFamily === getComputedStyle(button).fontFamily &&
        style.fontSize === getComputedStyle(button).fontSize
      );
    }),
  );

test("the hand-written charts draw their series in the site's colours and their buttons in its look, light, dark and opened dark", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const series = {
    periods: ['--c1', '--c2'],
    'heat-wave': ['--c1'],
    cities: ['--c1', '--c2'],
    newest: ['--c1'],
  };
  const buttons = { periods: 4, 'heat-wave': 1, cities: 2, newest: 1 };
  const check = async (theme: string) => {
    for (const [name, colours] of Object.entries(series)) {
      const demo = page.locator(`[data-story-scripted="weather-${name}"]`);
      const chart = demo.locator('.chart');
      await expectChartDrawn(page, chart);
      const counts = await pixelsIn(chart, colours);
      counts.forEach((n, k) => expect(n, `${name}, ${colours[k]} in ${theme}`).toBeGreaterThan(200));
      expect(await siteButtons(demo), `${name} in ${theme}`).toEqual(
        Array<boolean>(buttons[name as keyof typeof buttons]).fill(true),
      );
    }
    expect(
      await siteFields(page.locator('[data-story-scripted="weather-periods"]')),
      `fields in ${theme}`,
    ).toEqual([true, true]);
  };
  await check('light');
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await check('dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await check('a page opened dark');
  expect(errors).toEqual([]);
});

test('the heat wave opens with y fitted to the hours of its seven months, and a double-click widens y with x', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-heat-wave"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await waveDrawn(chart);
  const degrees = async () => {
    await expect.poll(() => yTicks(chart).then(t => t.length)).toBeGreaterThan(1);
    return (await yTicks(chart)).map(t => Number(t!.replace('\u{2212}', '-'))).toSorted((a, b) => a - b);
  };
  const xs = await ticksIn(chart);
  // The shown window ends less than a month past its outer ticks, so these hours hold all it shows.
  const hour = (ms: number) => Math.round((ms - Date.parse(wave.start)) / 3_600_000);
  const around: number[] = [];
  for (
    let i = Math.max(hour(Math.min(...xs) - 31 * DAY), 0);
    i <= Math.min(hour(Math.max(...xs) + 31 * DAY), hourFile.length / 2 - 1);
    i++
  )
    around.push(hourFile.readInt16LE(2 * i) / 10);
  const [low, high] = [Math.min(...around), Math.max(...around)];
  const opened = await degrees();
  const step = opened[1]! - opened[0]!;
  expect(opened[0]).toBeGreaterThan(low - step);
  expect(opened.at(-1)).toBeLessThan(high + step);

  const box = (await chart.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(async () => (await degrees())[0]).toBeLessThan(opened[0]!);
  expect(errors).toEqual([]);
});

const NEWEST = /^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?/;
const lastDate = new Date(Date.parse(daily.start) + (daily.max.length - 1) * DAY).toISOString().slice(0, 10);

/** The archive's answer: `count` hours from midnight UTC of the snapshot's last date, each at `temperature`. */
const hourly = (count: number, temperature: number) => ({
  latitude: 35.75,
  longitude: 139.75,
  utc_offset_seconds: 0,
  hourly: {
    time: Array.from({ length: count }, (_, i) =>
      new Date(Date.parse(lastDate) + i * 3_600_000).toISOString().slice(0, 16),
    ),
    temperature_2m: Array<number>(count).fill(temperature),
  },
});

/** The newest-days chart with each request to the archive answered in turn: an answer to send, or 'fail'. */
async function newestDays(page: Page, answers: readonly (object | 'fail')[]) {
  const urls: string[] = [];
  const errors = await watchAnswering(page, [
    {
      url: NEWEST,
      answer: route => {
        urls.push(route.request().url());
        const next = answers[urls.length - 1]!;
        return next === 'fail'
          ? route.abort()
          : route.fulfill({ json: next, headers: { 'access-control-allow-origin': '*' } });
      },
    },
  ]);
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
  await page.goto('/stories/weather');
  const chart = page.locator('[data-story-scripted="weather-newest"] .chart');
  await chart.scrollIntoViewIfNeeded();
  await expectChartDrawn(page, chart);
  const button = chart.getByRole('button', { name: 'Load the newest days from Open-Meteo' });
  const status = chart.getByRole('status');
  /** Presses the button and waits for the line under the chart to say what came of it. */
  const press = async (says: string | RegExp) => {
    await button.click();
    await expect(status).toHaveText(says);
    await expect(button).toBeEnabled();
  };
  /** The canvases once the chart is still. */
  const painted = async () => {
    await settled(chart);
    return drawing(chart);
  };
  return { chart, urls, errors, press, painted };
}

const tenOn = dateAt(daily.max.length - 1 + 10);
const added = (days: number, to: string) =>
  `${days} days after ${lastDate}, to ${to}, dashed: ERA5's newest days can still be revised.`;

test('the newest days call nothing before the press, then ask the archive for the days since the snapshot and add them, through a theme change', async ({
  page,
}) => {
  const { chart, urls, errors, press, painted } = await newestDays(page, [hourly(260, 25)]);
  await page.waitForLoadState('networkidle');
  expect(urls).toEqual([]);
  const ticks = await xTicks(chart);
  const shown = await painted();
  await press(added(10, tenOn));
  expect(urls).toEqual([
    `https://archive-api.open-meteo.com/v1/archive?latitude=35.75&longitude=139.75&start_date=${lastDate}&end_date=2026-12-16&hourly=temperature_2m&models=era5&timezone=GMT`,
  ]);
  expect(await painted()).not.toBe(shown);
  const grown = await xTicks(chart);
  expect(grown).not.toEqual(ticks);
  const light = await painted();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await painted()).not.toBe(light);
  expect(await xTicks(chart)).toEqual(grown);
  expect(errors).toEqual([]);
});

test('the newest days: an answer with nothing new leaves the chart and says so, and a second answer replaces the days by date', async ({
  page,
}) => {
  const { urls, errors, press, painted } = await newestDays(page, [
    hourly(38, 25),
    hourly(260, 25),
    hourly(260, 35),
    hourly(260, 25),
  ]);
  const shown = await painted();
  await press(`The archive has no whole day after ${lastDate} yet; the chart is as it was.`);
  expect(await painted()).toBe(shown);
  await press(added(10, tenOn));
  const first = await painted();
  expect(first).not.toBe(shown);
  await press(added(10, tenOn));
  expect(await painted()).not.toBe(first);
  await press(added(10, tenOn));
  expect(await painted()).toBe(first);
  expect(urls).toHaveLength(4);
  expect(errors).toEqual([]);
});

test('the newest days take the keyboard: Home reads the first day, End the last, and after the press the last added day', async ({
  page,
}) => {
  const { chart, errors, press } = await newestDays(page, [hourly(260, 25)]);
  const ranges = new Map(dateRange(daily).map(r => [r.day, r]));
  const { group, said } = keyed(chart);
  const day = (date: string, mean: number) => {
    const { low, high } = ranges.get(date.slice(5))!;
    return [
      date,
      `Lowest to highest since 1940: ${celsius(high - low)}`,
      `Daily mean: ${celsius(mean)}`,
      `Lowest since 1940: ${low} C`,
      `Highest since 1940: ${high} C`,
    ];
  };
  const first = daily.mean.length - 60;
  await group.focus();
  await expect(group).toBeFocused();
  await page.keyboard.press('Home');
  await expect(said).toHaveText(day(dateAt(first), daily.mean[first]));
  await page.keyboard.press('End');
  await expect(said).toHaveText(day(lastDate, daily.mean.at(-1)!));
  const newest = dateAt(daily.mean.length - 1 + 10);
  await press(added(10, newest));
  await group.focus();
  await page.keyboard.press('End');
  await expect(said).toHaveText(day(newest, 25));
  expect(errors).toEqual([]);
});

test('the newest days: a failed request leaves the chart as it was and says so', async ({ page }) => {
  const { chart, urls, errors, press, painted } = await newestDays(page, ['fail', { hourly: {} }]);
  const shown = await painted();
  await press('The newest days did not load; the chart is as it was.');
  expect(await painted()).toBe(shown);
  await chart.getByRole('status').evaluate(e => (e.textContent = ''));
  await press('The newest days did not load; the chart is as it was.');
  expect(await painted()).toBe(shown);
  expect(urls).toHaveLength(2);
  expect(errors).toEqual(expect.arrayContaining([urls[0], expect.stringContaining('net::ERR_FAILED')]));
  expect(errors).toHaveLength(2);
});

test('the newest days: an answer for another zone or grid cell after a load leaves the chart, and the line under it stays above the code at 320px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const { urls, errors, press, painted } = await newestDays(page, [
    hourly(260, 25),
    { ...hourly(260, 35), utc_offset_seconds: 32400 },
    { ...hourly(260, 35), latitude: 35.5 },
  ]);
  const status = page.locator('[data-story-scripted="weather-newest"] [role="status"]');
  const summary = page.locator('figure:has([data-story-scripted="weather-newest"]) summary');
  await press(added(10, tenOn));
  const first = await painted();
  const bottom = async () => {
    const line = (await status.boundingBox())!;
    return line.y + line.height;
  };
  expect(await bottom()).toBeLessThanOrEqual((await summary.boundingBox())!.y);
  for (let i = 0; i < 2; i++) {
    await status.evaluate(e => (e.textContent = ''));
    await press('The newest days did not load; the chart is as it was.');
    expect(await painted()).toBe(first);
  }
  expect(await bottom()).toBeLessThanOrEqual((await summary.boundingBox())!.y);
  expect(urls).toHaveLength(3);
  expect(errors).toEqual([]);
});

test('a request the test answers is no error, another to another origin is, and a failed answer names its request', async ({
  page,
}) => {
  const archive = 'https://archive-api.open-meteo.com/v1/archive?start_date=2026-08-31';
  const failing = 'https://archive-api.open-meteo.com/v1/archive?start_date=2026-09-01';
  const errors = await watchAnswering(page, [
    {
      url: /^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?start_date=2026-08-31$/,
      answer: route =>
        route.fulfill({ json: { answered: true }, headers: { 'access-control-allow-origin': '*' } }),
    },
    {
      url: /^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?start_date=2026-09-01$/,
      answer: route => route.abort(),
    },
  ]);
  await page.goto('/stories');
  const ask = (url: string) =>
    page.evaluate(
      url =>
        fetch(url).then(
          r => r.json() as Promise<unknown>,
          () => 'failed',
        ),
      url,
    );
  expect(await ask(archive)).toEqual({ answered: true });
  expect(errors).toEqual([]);
  expect(await ask(failing)).toBe('failed');
  await expect.poll(() => errors.length).toBe(2);
  expect(errors).toEqual(expect.arrayContaining([failing, expect.stringContaining('net::ERR_FAILED')]));
  errors.length = 0;
  const elsewhere = 'http://127.0.0.1:9/';
  expect(await ask(elsewhere)).toBe('failed');
  await expect.poll(() => errors.length).toBe(3);
  expect(errors).toEqual(
    expect.arrayContaining([`another origin: ${elsewhere}`, elsewhere, expect.stringContaining('net::ERR_')]),
  );
  await expect(watchAnswering(page, [])).rejects.toThrow('answers are declared before the page opens');
});
