import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  countWebgl,
  days,
  expectChartDrawn,
  hover,
  liveWebgl,
  seriesPixels,
  settled,
  tooltipOf,
  watch,
  xTicks,
  zoomIn,
} from './charts';

const hero = '.hero .swarm';
// One sample screenshots and decodes ~200k points, which takes ~3 s when the suite's workers share the GPU.
const sampling = { timeout: 15_000 };

const pixelsByColour = async (page: Page, swarm: Locator) => {
  const png = (
    await swarm.screenshot({ mask: [page.locator('.lead, .live')], maskColor: '#000000' })
  ).toString('base64');
  return page.evaluate(
    async ({ png, selector }) => {
      const hue = (r: number, g: number, b: number) => {
        const max = Math.max(r, g, b);
        const d = max - Math.min(r, g, b);
        const h = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
        return (h * 60 + 360) % 360;
      };
      const style = getComputedStyle(document.querySelector(selector)!);
      const wanted = ['--c1', '--c2', '--c3'].map(name => {
        const hex = style.getPropertyValue(name).trim();
        return hue(...([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]));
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
      const counts = wanted.map(() => 0);
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
        if (Math.max(r, g, b) - Math.min(r, g, b) < 80) continue;
        const h = hue(r, g, b);
        const k = wanted.findIndex(w => Math.min(Math.abs(h - w), 360 - Math.abs(h - w)) < 12);
        if (k >= 0) counts[k]!++;
      }
      return counts;
    },
    { png, selector: hero },
  );
};

test('the first screen draws its points in the three chart colours, with no error', async ({ page }) => {
  const errors = watch(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('swiftplot');
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveAttribute(
    'href',
    '/guides/getting-started',
  );
  await expect
    .poll(async () => Math.min(...(await pixelsByColour(page, page.locator(hero)))), sampling)
    .toBeGreaterThan(200);
  await page.locator('.close .swarm').scrollIntoViewIfNeeded();
  await expect
    .poll(async () => Math.min(...(await pixelsByColour(page, page.locator('.close .swarm')))), sampling)
    .toBeGreaterThan(200);
  expect(errors).toEqual([]);
});

test('the install line follows the framework and Copy copies it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const select = page.getByLabel('Framework');
  for (const [fw, line] of [
    ['js', 'npm i swiftplot'],
    ['react', 'npm i swiftplot @swiftplot/react'],
    ['vue', 'npm i swiftplot @swiftplot/vue'],
  ] as const) {
    await select.selectOption(fw);
    const shown = page.locator('.cp:visible');
    await expect(shown.locator('code')).toHaveText([line], { useInnerText: true });
    await shown.getByRole('button', { name: 'Copy' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(line);
  }
});

const twoShots = async (page: Page) => {
  const swarm = page.locator(hero);
  await expect
    .poll(async () => Math.min(...(await pixelsByColour(page, swarm))), sampling)
    .toBeGreaterThan(200);
  const first = await swarm.screenshot();
  await page.waitForTimeout(1000);
  return [first, await swarm.screenshot()] as const;
};

test('the points move, and stand still under reduced motion', async ({ page }) => {
  await page.goto('/');
  const [moving, later] = await twoShots(page);
  expect(moving.equals(later)).toBe(false);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const [still, after] = await twoShots(page);
  expect(still.equals(after)).toBe(true);
});

test('at 390 px wide nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const fw of ['js', 'react', 'vue']) {
    await page.goto(`/?fw=${fw}`);
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  }
});

test('at 360 px wide the first-draw chart and the reasons stay inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const edge = document.documentElement.clientWidth;
    return [...document.querySelectorAll('.why, .why *')]
      .map(el => el.getBoundingClientRect().right - edge)
      .filter(over => over > 0.5);
  });
  expect(overflow).toEqual([]);
});

for (const width of [1440, 1024, 768, 430, 390, 360])
  test(`at ${width} px each headline number stays on one line`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const lines = await page.locator('.big3 b').evaluateAll(numbers =>
      numbers.map(b => {
        const range = document.createRange();
        range.selectNodeContents(b);
        const fits = range.getBoundingClientRect().width <= b.clientWidth + 0.5;
        return fits ? new Set([...range.getClientRects()].map(r => Math.round(r.top))).size : 0;
      }),
    );
    expect(lines).toEqual([1, 1, 1]);
  });

for (const [width, shown] of [
  [490, true],
  [480, false],
] as const) {
  test(`at ${width} px the wordmark is ${shown ? 'shown' : 'hidden'} and the home link keeps its name`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/');
    const home = page.locator('header').getByRole('link', { name: 'swiftplot', exact: true });
    await expect(home).toBeVisible();
    const box = await home.locator('span').boundingBox();
    expect(box!.width > 1).toBe(shown);
  });
}

test('the wall, the million points, the first-draw chart, the design demo and the two code demos all draw, within eight WebGL contexts', async ({
  page,
}) => {
  const errors = watch(page);
  await countWebgl(page);

  await page.goto('/');
  const tiles = page.locator('.wall a');
  await expect(tiles).toHaveCount(21);
  for (const href of await tiles.evaluateAll(as => as.map(a => a.getAttribute('href')!)))
    expect(href).toMatch(/^\/examples\/[a-z-]+(\?[\w.=&]+)?$/);
  await expect(page.locator('.wall a[href^="/examples/"]')).toHaveCount(21);
  for (const kind of ['Candlestick', 'Combo'])
    await expect(page.locator('.wall .kind', { hasText: kind })).toHaveCount(1);

  for (const chart of [
    ...(await page.locator('.wall .chart').all()),
    page.locator('#million-chart'),
    page.locator('#first-draw'),
    page.locator('#design-chart'),
    page.locator('#features .chart'),
    page.locator('#out-chart'),
  ])
    await expectChartDrawn(page, chart);
  await expect(page.locator('.wall [aria-pressed]')).toHaveCount(0);
  expect(await liveWebgl(page)).toBeGreaterThanOrEqual(3);
  expect(await liveWebgl(page)).toBeLessThanOrEqual(8);
  expect(errors).toEqual([]);
});

test('every wall tile links to a page that exists', async ({ page }) => {
  await page.goto('/');
  const links = new Set(
    await page.locator('.wall a').evaluateAll(as => as.map(a => a.getAttribute('href')!)),
  );
  for (const href of links) expect((await page.request.get(href)).status(), href).toBe(200);
  expect(links).toContain('/examples/line-zoom?curve=step');
  expect(links).toContain('/examples/pie-donut?inner=0.6');
  expect(links).toContain('/examples/line-band?curve=true');
  expect(links).toContain('/examples/line-million');

  await page.locator('.wall a', { hasText: 'Stacked bars' }).click();
  await expect(page).toHaveURL(/\/examples\/bar-grouped\?stack=true$/);
  await expect(page.getByLabel('Stack')).toBeChecked();

  await page.goto('/');
  await page.locator('.wall a', { hasText: 'Band' }).click();
  await expect(page).toHaveURL(/\/examples\/line-band\?curve=true$/);
  await expect(page.getByLabel('Smooth')).toBeChecked();
});

test('a wall tile reached by keyboard shows its focus outline', async ({ page }) => {
  await page.goto('/');
  await page.locator('#charts h2').click();
  await page.keyboard.press('Tab');
  const focused = page.locator('.wall a:focus-visible');
  await expect(focused).toHaveCount(1);
  expect(await focused.evaluate(a => getComputedStyle(a).outlineStyle)).not.toBe('none');
});

for (const theme of ['light', 'dark'] as const)
  for (const width of [360, 582, 601, 768, 1001, 1280])
    test(`at ${width} px in ${theme} the wall fills every row and its labels fit`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.locator('.wall').evaluate(wall => {
        const edge = document.documentElement.clientWidth;
        const rows = new Map<number, { left: number; right: number }>();
        for (const a of wall.querySelectorAll('a')) {
          const box = a.getBoundingClientRect();
          const top = Math.round(box.top);
          const row = rows.get(top) ?? { left: box.left, right: box.right };
          rows.set(top, { left: Math.min(row.left, box.left), right: Math.max(row.right, box.right) });
        }
        const frame = wall.getBoundingClientRect();
        const labels = [...wall.querySelectorAll<HTMLElement>('.kind, .fact')];
        return {
          scrolls: document.documentElement.scrollWidth > edge,
          ragged: [...rows.values()].filter(r => r.left - frame.left > 1 || frame.right - r.right > 1).length,
          clipped: labels.filter(l => l.scrollWidth > l.clientWidth || l.getBoundingClientRect().right > edge)
            .length,
          wrapped: labels.filter(l => {
            const range = document.createRange();
            range.selectNodeContents(l);
            return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1;
          }).length,
          faint: labels.filter(
            l => getComputedStyle(l).color === getComputedStyle(l.closest('a')!).backgroundColor,
          ).length,
        };
      });
      expect(layout).toEqual({ scrolls: false, ragged: 0, clipped: 0, wrapped: 0, faint: 0 });
    });

test('each code demo links the data its code imports, as a download of valid JSON', async ({ page }) => {
  await page.goto('/');
  for (const section of ['#features', '#code']) {
    const link = page.locator(`${section} .out a[download]`);
    await expect(link).toHaveAttribute('download', 'requests.json');
    await expect(page.locator(`${section} code`).first()).toContainText('./requests.json');
    const response = await page.request.get((await link.getAttribute('href'))!);
    expect(response.status()).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  }
});

for (const width of [1440, 430, 390])
  test(`the first-draw chart labels every case on its x axis at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const chart = page.locator('#first-draw');
    await chart.scrollIntoViewIfNeeded();
    for (const [label, count] of [
      ['600', 1],
      ['6k', 1],
      ['500', 1],
      ['10k', 1],
      ['100k', 2],
    ] as const) {
      const ticks = chart.getByText(label, { exact: true });
      await expect(ticks).toHaveCount(count);
      for (const tick of await ticks.all()) await expect(tick).toBeVisible();
    }
    for (const kind of ['Line', 'Scatter'])
      await expect(chart.getByText(kind, { exact: true })).toBeVisible();
  });

test('the size buttons change the point count shown and the chart', async ({ page }) => {
  await page.goto('/');
  const chart = page.locator('#million-chart');
  await expectChartDrawn(page, chart);
  await expect(page.locator('#count')).toHaveText('1,000,000 points');
  const canvas = chart.locator('canvas[aria-label]');
  await expect(canvas).toHaveAttribute('aria-label', 'A random walk of 1,000,000 points');
  let before = await chart.screenshot();
  for (const [name, count] of [
    ['10k', '10,000 points'],
    ['100k', '100,000 points'],
    ['1M', '1,000,000 points'],
  ] as const) {
    const button = page.getByRole('button', { name, exact: true });
    await button.click();
    await expect(page.locator('#count')).toHaveText(count);
    await expect(canvas).toHaveAttribute('aria-label', `A random walk of ${count}`);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.sizes [aria-pressed="true"]')).toHaveCount(1);
    await expect.poll(async () => (await chart.screenshot()).equals(before)).toBe(false);
    before = await chart.screenshot();
  }
  await page.getByRole('button', { name: '10k', exact: true }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(canvas).toHaveAttribute('aria-label', 'A random walk of 10,000 points');
});

test('the size buttons show one walk: a size picked again, or after another, draws the same values', async ({
  page,
}) => {
  await page.goto('/');
  const chart = page.locator('#million-chart');
  await expectChartDrawn(page, chart);
  const pick = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).click();
    await page.mouse.move(0, 0);
    await hover(page, chart);
    const tip = tooltipOf(chart);
    await expect(tip).toBeVisible();
    return tip.textContent();
  };
  const tenK = await pick('10k');
  expect(await pick('10k')).toBe(tenK);
  const hundredK = await pick('100k');
  expect(hundredK).not.toBe(tenK);
  expect(await pick('100k')).toBe(hundredK);
  expect(await pick('10k')).toBe(tenK);
  const million = await pick('1M');
  expect(await pick('1M')).toBe(million);
});

const pixelsOverFrames = (page: Page, label: string) =>
  page.evaluate(
    async ({ label }) => {
      const section = document.getElementById('features')!;
      const hex = getComputedStyle(document.documentElement).getPropertyValue('--c1').trim();
      const want = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      const count = () => {
        const canvas = section.querySelector<HTMLCanvasElement>('.chart canvas')!;
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let n = 0;
        for (let i = 0; i < data.length; i += 4)
          if (want.every((v, c) => Math.abs(data[i + c]! - v) <= 8)) n++;
        return n;
      };
      [...section.querySelectorAll('label')].find(l => l.textContent?.trim() === label)!.click();
      const counts: number[] = [];
      const start = performance.now();
      while (performance.now() - start < 600) {
        await new Promise(requestAnimationFrame);
        counts.push(count());
      }
      return counts;
    },
    { label },
  );

test('each feature switch changes what it should, and the code with it', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/');
  const features = page.locator('#features');
  const chart = features.locator('.chart');
  const shown = () => features.locator('code[data-live]:visible').textContent();
  await chart.scrollIntoViewIfNeeded();
  expect(await shown()).toContain("lineChart(el, {\n    data: rows,\n    colors: ['#");

  await expect.poll(() => xTicks(chart).then(t => t.length)).toBeGreaterThan(1);
  const before = await xTicks(chart);
  await zoomIn(page, chart);
  await page.waitForTimeout(300);
  expect(await xTicks(chart)).toEqual(before);
  await features.getByLabel('Zoom and pan').check();
  expect(await shown()).toContain('zoom: true');
  await expect.poll(() => xTicks(chart).then(t => t.length)).toBeGreaterThan(1);
  const whole = days(await xTicks(chart));
  await zoomIn(page, chart);
  await expect.poll(() => xTicks(chart).then(days)).toBeLessThan(whole);

  await page.reload();
  await chart.scrollIntoViewIfNeeded();
  const tip = tooltipOf(chart);
  await expect.poll(() => seriesPixels(chart).then(p => p.length)).toBeGreaterThan(0);
  await hover(page, chart);
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('api');
  await page.mouse.move(0, 0);
  await features.getByLabel('Tooltip').uncheck();
  expect(await shown()).toContain('tooltip: false');
  await hover(page, chart);
  await page.waitForTimeout(300);
  await expect(tip).toBeHidden();
  await page.mouse.move(0, 0);

  const entries = chart.locator('[aria-pressed]');
  await expect(entries).toHaveText(['api', 'web', 'jobs']);
  await features.getByLabel('Legend').uncheck();
  await expect(entries).toHaveCount(0);
  expect(await shown()).toContain('legend: false');

  await pixelsOverFrames(page, 'Animation');
  expect(await shown()).toContain('animate: false');
  const atOnce = await pixelsOverFrames(page, 'Tooltip');
  expect(new Set(atOnce.slice(2)).size).toBe(1);
  const revealed = await pixelsOverFrames(page, 'Animation');
  expect(Math.min(...revealed)).toBeLessThan(Math.max(...revealed) * 0.8);
  expect(await shown()).not.toContain('animate');

  expect(errors).toEqual([]);
});

test('the framework buttons and the top-bar select change both code blocks, and stay in step', async ({
  page,
}) => {
  await page.goto('/');
  const buttons = page.getByRole('group', { name: 'Code for' });
  const select = page.getByLabel('Framework');
  const data = page.locator('#code .snip:visible');
  const features = page.locator('#features .snip:visible');
  for (const [label, fw, file, marker] of [
    ['React', 'react', 'Chart.tsx', '<LineChart data={rows} colors={['],
    ['Vue', 'vue', 'Chart.vue', '<LineChart :data="rows" :colors="['],
    ['JavaScript', 'js', 'chart.js', 'lineChart(el, {'],
  ] as const) {
    await buttons.getByRole('button', { name: label }).click();
    await expect(buttons.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    await expect(buttons.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(select).toHaveValue(fw);
    for (const snip of [data, features]) {
      await expect(snip.locator('header span')).toHaveText([file]);
      await expect(snip.locator('code')).toContainText(marker);
    }
  }
  await select.selectOption('vue');
  await expect(buttons.getByRole('button', { name: 'Vue' })).toHaveAttribute('aria-pressed', 'true');
});

test('"Start with one line" shows the install line of each framework', async ({ page }) => {
  await page.goto('/');
  const lines = page.locator('#start code');
  await expect(lines).toHaveText(
    ['npm i swiftplot', 'npm i swiftplot @swiftplot/react', 'npm i swiftplot @swiftplot/vue'],
    { useInnerText: true },
  );
});

test('the package manager picked rewrites every install line, is what Copy copies, and is kept', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const hero = page.locator('.cp:visible');
  await page.locator('.lead').getByRole('button', { name: 'pnpm' }).click();
  await expect(hero.locator('code')).toHaveText('pnpm add swiftplot', { useInnerText: true });
  await expect(page.locator('#start code').first()).toHaveText('pnpm add swiftplot', { useInnerText: true });
  await hero.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('pnpm add swiftplot');

  await page.goto('/examples/line-zoom');
  const install = page.locator('.snip:visible', { has: page.locator('.pm') });
  await expect(install.locator('code')).toHaveText('pnpm add swiftplot', { useInnerText: true });
  await expect(install.getByRole('button', { name: 'pnpm' })).toHaveAttribute('aria-pressed', 'true');
  await install.getByRole('button', { name: 'bun' }).click();
  await expect(install.locator('code')).toHaveText('bun add swiftplot', { useInnerText: true });
});

const seededRandom = (page: Page) =>
  page.addInitScript(() => {
    let seed = 7;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });

/** The landing with a seeded Math.random and a clock the test moves on, scrolled to the design demo once it has drawn. */
async function openDesign(page: Page) {
  const errors = watch(page);
  await seededRandom(page);
  await page.clock.install();
  await page.goto('/');
  const demo = page.locator('#design');
  const chart = page.locator('#design-chart');
  await expectChartDrawn(page, chart);
  await page.mouse.move(0, 0);
  const props = demo.locator('pre code');
  const toggle = demo.locator('[data-design="toggle"]');
  const shown = async () => (await props.textContent())!;
  return { errors, demo, chart, props, toggle, shown, first: await shown() };
}

const august = async (page: Page, chart: Locator) => {
  const box = (await chart.locator('canvas').first().boundingBox())!;
  await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width - 30, box.y + box.height / 2);
  const tip = tooltipOf(chart);
  await expect(tip).toBeVisible();
  return tip.textContent();
};

test('the design demo draws a new design after 5 s and again after 10 s, on one canvas, with August read the same', async ({
  page,
}) => {
  const { errors, chart, props, shown } = await openDesign(page);
  await chart
    .locator('canvas')
    .first()
    .evaluate(c => Object.assign(window, { designCanvas: c }));
  const canvases = await chart.locator('canvas').count();
  const firstTip = await august(page, chart);
  for (const value of ['204', '108', '58']) expect(firstTip).toContain(value);
  await page.mouse.move(0, 0);

  const live = () => page.locator('#design [aria-live]').allTextContents();
  const said = await live();
  let before = await settled(chart);
  let was = await shown();
  for (const step of [1, 2]) {
    await august(page, chart);
    await page.mouse.move(0, 0);
    await page.clock.fastForward(3000);
    expect(await shown(), `step ${step}, at 3 s`).toBe(was);
    await page.clock.fastForward(2100);
    await expect(props).not.toHaveText(was);
    const design = JSON.parse(await shown());
    expect(design.colors).toHaveLength(3);
    expect(Object.keys(design)).toEqual(expect.arrayContaining(['theme', 'colors', 'curve', 'lineWidth']));
    const swatches = await page
      .locator('#design .swatch')
      .evaluateAll(s => s.map(e => getComputedStyle(e).backgroundColor));
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
    expect(swatches).toEqual(design.colors.map(rgb));
    await expect.poll(async () => (await chart.screenshot()).equals(before)).toBe(false);
    expect(await chart.locator('canvas').count()).toBe(canvases);
    expect(
      await chart
        .locator('canvas')
        .first()
        .evaluate(c => c === (window as unknown as { designCanvas: unknown }).designCanvas),
    ).toBe(true);
    expect(await live()).toEqual(said);
    expect(await august(page, chart)).toBe(firstTip);
    before = await settled(chart);
    was = await shown();
  }
  expect(errors).toEqual([]);
});

test('Pause holds the design, Next draws one and stays paused, Copy copies what is shown and pauses, Resume waits a fresh 5 s', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors, demo, props, toggle, shown, first } = await openDesign(page);
  await toggle.click();
  await expect(toggle).toHaveText('Resume');
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(first);

  await demo.getByRole('button', { name: 'Next design' }).click();
  await expect(props).not.toHaveText(first);
  await expect(toggle).toHaveText('Resume');
  const next = await shown();
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(next);

  await toggle.click();
  await expect(toggle).toHaveText('Pause');
  await demo.getByRole('button', { name: 'Copy' }).click();
  await expect(toggle).toHaveText('Resume');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied)).toEqual(JSON.parse(next));
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(next);

  await toggle.click();
  await page.clock.fastForward(3000);
  expect(await shown()).toBe(next);
  await page.clock.fastForward(2100);
  await expect(props).not.toHaveText(next);
  expect(errors).toEqual([]);
});

test('Copy on the first design view gives the colours and theme the chart is drawn in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors, demo, chart, toggle, first } = await openDesign(page);
  const props = JSON.parse(first);
  const site = await page.evaluate(() =>
    ['--c1', '--c2', '--c3'].map(v => getComputedStyle(document.documentElement).getPropertyValue(v).trim()),
  );
  expect(props).toEqual({ colors: site, theme: 'light' });
  await demo.getByRole('button', { name: 'Copy' }).click();
  await expect(toggle).toHaveText('Resume');
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual(props);
  const rgb = (hex: string) => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
  expect(
    await demo.locator('.swatch').evaluateAll(s => s.map(e => getComputedStyle(e).backgroundColor)),
  ).toEqual(props.colors.map(rgb));
  await page.mouse.move(0, 0);
  for (const hex of props.colors as string[]) {
    const want = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const drawn = await chart.locator('canvas').evaluateAll(
      (canvases: HTMLCanvasElement[], want) =>
        canvases.some(c => {
          const data = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
          for (let i = 0; i < data.length; i += 4)
            if (data[i + 3] === 255 && want.every((v, k) => Math.abs(data[i + k]! - v) <= 4)) return true;
          return false;
        }),
      want,
    );
    expect(drawn, hex).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('the design demo waits while it is scrolled away or its tab is hidden', async ({ page }) => {
  const { errors, props, shown, first } = await openDesign(page);
  const frames = () =>
    page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => scrollTo(0, 0));
  await frames();
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(first);
  await page.locator('#design-chart').scrollIntoViewIfNeeded();
  await frames();
  await page.clock.fastForward(5100);
  await expect(props).not.toHaveText(first);

  const was = await shown();
  const hide = (hidden: boolean) =>
    page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(was);
  await hide(false);
  await page.clock.fastForward(5100);
  await expect(props).not.toHaveText(was);
  expect(errors).toEqual([]);
});

test('under reduced motion the design demo starts paused and Next still works; turning it on stops the rotation', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { errors, demo, props, toggle, shown, first } = await openDesign(page);
  await expect(toggle).toHaveText('Resume');
  await expect(toggle).toBeDisabled();
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(first);
  await demo.getByRole('button', { name: 'Next design' }).click();
  await expect(props).not.toHaveText(first);
  const next = await shown();
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(next);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(toggle).toBeEnabled();
  await toggle.click();
  await expect(toggle).toHaveText('Pause');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(toggle).toHaveText('Resume');
  await page.clock.fastForward(12_000);
  expect(await shown()).toBe(next);
  expect(errors).toEqual([]);
});

test('each design is dark on the dark site and light on the light one, and a theme switch draws one in the new family', async ({
  page,
}) => {
  const { errors, demo, props, shown, first } = await openDesign(page);
  const panelDark = () =>
    demo.locator('.panel').evaluate(p => {
      const [r, g, b] = getComputedStyle(p).backgroundColor.match(/\d+/g)!.map(Number) as [
        number,
        number,
        number,
      ];
      return (r + g + b) / 3 < 128;
    });
  await demo.getByRole('button', { name: 'Next design' }).click();
  await expect(props).not.toHaveText(first);
  expect(await panelDark()).toBe(false);
  const light = await shown();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(props).not.toHaveText(light);
  expect(await panelDark()).toBe(true);
  for (let i = 0; i < 3; i++) {
    const was = await shown();
    await demo.getByRole('button', { name: 'Next design' }).click();
    await expect(props).not.toHaveText(was);
    expect(await panelDark()).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('keyboard focus into the design demo pauses it, and its buttons work from the keyboard', async ({
  page,
}) => {
  const { errors, demo, props, toggle, first } = await openDesign(page);
  await demo.locator('h2').click();
  await page.keyboard.press('Tab');
  await expect(toggle).toHaveText('Resume');
  await page.clock.fastForward(12_000);
  await expect(props).toHaveText(first);
  for (
    let i = 0;
    i < 20 &&
    !(await demo.getByRole('button', { name: 'Next design' }).evaluate(b => b === document.activeElement));
    i++
  )
    await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(props).not.toHaveText(first);
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveText('Pause');
  expect(errors).toEqual([]);
});

test('at 360 px the design demo stacks chart, controls and code, and nothing scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  const demo = page.locator('#design');
  await demo.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const [chart, controls, code] = await Promise.all(
    ['.panel', '.controls', '.snip'].map(async s => (await demo.locator(s).boundingBox())!),
  );
  expect(chart.y < controls.y && controls.y < code.y).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
  const over = await demo.evaluate(d =>
    [...d.querySelectorAll('*')]
      .map(e => e.getBoundingClientRect().right - document.documentElement.clientWidth)
      .filter(x => x > 0.5),
  );
  expect(over).toEqual([]);
});
