import { expect, test, type Locator, type Page } from '@playwright/test';
import { scripted } from '../../src/examples/index';
import { hover, inWords, loupeOf, tooltipOf, watch, xTicks, zoomIn } from './charts';

const demo = (page: Page) => page.locator('[data-scripted] .chart');

/** The middle of the first run of strongly coloured pixels on a canvas, in CSS pixels from its corner: somewhere on a mark. */
const onMark = (canvas: Locator) =>
  canvas.evaluate((c: HTMLCanvasElement) => {
    const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    const scale = c.width / c.clientWidth;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (data[i + 3] !== 255 || Math.max(r, g, b) - Math.min(r, g, b) < 80) continue;
      const at = i / 4;
      return { x: ((at % c.width) + 2) / scale, y: (Math.floor(at / c.width) + 2) / scale };
    }
    throw new Error('nothing is drawn');
  });

/** A click at a point of a canvas: the chart listens above its canvases, which take no pointer events. */
async function clickAt(page: Page, canvas: Locator, at: { x: number; y: number }) {
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + at.x, box.y + at.y);
}

async function open(page: Page, id: string) {
  await page.goto(`/examples/${id}`);
  const canvas = demo(page).locator('canvas').first();
  await expect.poll(() => onMark(canvas).catch(() => null)).not.toBeNull();
  await page.waitForTimeout(600);
  return canvas;
}

const painted = (chart: Locator, rgb: readonly number[], near = 0) =>
  chart.locator('canvas').evaluateAll(
    (canvases: HTMLCanvasElement[], { rgb, near }) => {
      let n = 0;
      for (const c of canvases) {
        const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < data.length; i += 4)
          if ([...rgb, 255].every((v, k) => Math.abs(data[i + k]! - v) <= near)) n++;
      }
      return n;
    },
    { rgb, near },
  );

test('every hand-written example is listed, shows its three files and one at a time', async ({ page }) => {
  for (const { id, title } of scripted) {
    await page.goto(`/examples/${id}`);
    await expect(page.locator('h1')).toHaveText(title);
    const files = page.locator('.snip', {
      has: page.locator('header span', { hasText: /^(chart\.js|Chart\.tsx|Chart\.vue)$/ }),
    });
    await expect(files).toHaveCount(3);
    await expect(files.locator('visible=true')).toHaveCount(1);
    await expect(files.locator('visible=true').locator('code')).toContainText('swiftplot');
  }
});

test('/examples/bar-new-data redraws its bars for each button', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'bar-new-data');
  const drawn = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  for (const name of ['New scores', 'Sort']) {
    const before = await drawn();
    await demo(page).getByRole('button', { name }).click();
    await expect.poll(drawn).not.toBe(before);
    await page.waitForTimeout(500);
  }
  expect(errors).toEqual([]);
});

test('/examples/bar-geometry keeps a total on each stack and moves it with new sales', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'bar-geometry');
  const totals = demo(page).locator('span:visible', { hasText: /^\d+$/ });
  await expect(totals).toHaveCount(8);
  await expect(demo(page).locator('span:visible', { hasText: /^[NS]$/ })).toHaveCount(8);
  const first = await totals.first().elementHandle();
  const top = () => first!.evaluate(n => (n as HTMLElement).style.top);
  const before = await top();
  await expect(totals.first()).toHaveText('73');
  // Four sales of 43 each, as a random one can put the first stack back at its 73.
  await page.evaluate(() => void (Math.random = () => 0.5));
  await demo(page).getByRole('button', { name: 'New sales' }).click();
  await expect(totals).toHaveText(Array(8).fill('86'));
  await expect.poll(top).not.toBe(before);
  expect(await first!.evaluate(n => (n as HTMLElement).style.transition)).toContain('300ms');
  expect(await first!.evaluate(n => n.isConnected)).toBe(true);

  const letters = demo(page).locator('span:visible', { hasText: /^[NS]$/ });
  await demo(page).getByRole('button', { name: 'North, phones' }).click();
  await expect(totals).toHaveText(Array(4).fill(['43', '86']).flat());
  await expect(letters).toHaveCount(8);
  await demo(page).getByRole('button', { name: 'North, laptops' }).click();
  await expect(totals).toHaveText(Array(4).fill('86'));
  await expect(letters).toHaveText(Array(4).fill('S'));
  await demo(page).getByRole('button', { name: 'North, phones' }).click();
  await expect(totals).toHaveText(Array(4).fill(['43', '86']).flat());
  expect(errors).toEqual([]);
});

test('/examples/click-pin pins the dot clicked and lets it go on a second click', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'click-pin');
  const note = demo(page).locator('p');
  await expect(note).toHaveText('Click a dot to pin it.');
  await clickAt(page, canvas, await onMark(canvas));
  await expect(note).toHaveText(/^Pinned: \S/);
  await page.mouse.move(0, 0);
  await clickAt(page, canvas, await onMark(canvas));
  await expect(note).toHaveText('Click a dot to pin it.');
  expect(errors).toEqual([]);
});

test('/examples/bar-drill-down draws the days of the bar clicked', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'bar-drill-down');
  const below = demo(page).locator('canvas').nth(1);
  await expect(below).toBeHidden();
  await clickAt(page, canvas, await onMark(canvas));
  await expect(below).toBeVisible();
  await expect.poll(() => onMark(below).catch(() => null)).not.toBeNull();
  expect(errors).toEqual([]);
});

test('/examples/linked-crosshairs shows the day pointed at in both charts', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'linked-crosshairs');
  const box = (await canvas.boundingBox())!;
  const tips = tooltipOf(demo(page));
  const days = new Set<string>();
  // A tenth of the plot holds six of the sixty days, so the steps cross noons, each a change of the day named.
  for (let i = 0; i <= 10; i++) {
    await page.mouse.move(box.x + box.width * (0.45 + i / 100), box.y + box.height / 2);
    await expect(tips).toHaveCount(2);
    const [first, second] = (await tips.allTextContents()).map(
      t => t.match(/[A-Z][a-z]{2} \d{1,2}, \d{4}/)?.[0],
    );
    expect(first).toBeDefined();
    expect(second).toBe(first);
    days.add(first!);
  }
  expect(days.size).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('/examples/linked-line-bars shows the day of the bar pointed at on the line', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'linked-line-bars');
  const bars = demo(page).locator('canvas').nth(1);
  await expect.poll(() => onMark(bars).catch(() => null)).not.toBeNull();
  const box = (await bars.boundingBox())!;
  const at = await onMark(bars);
  await page.mouse.move(box.x + at.x + 4, box.y + at.y + 20);
  const tips = tooltipOf(demo(page));
  await expect(tips).toHaveCount(2);
  const days = async () => {
    const [line, bars] = await tips.allTextContents();
    const iso = bars!.match(/\d{4}-\d\d-\d\d/)?.[0];
    return [line!.match(/[A-Z][a-z]{2} \d{1,2}, \d{4}/)?.[0], iso && inWords(iso)];
  };
  const [line, bar] = await days();
  expect(bar).toBeDefined();
  expect(line).toBe(bar);
  const lineBox = (await demo(page).locator('canvas').first().boundingBox())!;
  const lit = new Set<string>();
  // Two fifths of the plot hold five of the fourteen days, so the steps cross noons.
  for (let i = 0; i <= 10; i++) {
    await page.mouse.move(lineBox.x + lineBox.width * (0.3 + i / 25), lineBox.y + lineBox.height / 2);
    await expect(tips).toHaveCount(2);
    const [onLine, onBars] = await days();
    expect(onLine).toBeDefined();
    expect(onBars).toBe(onLine);
    lit.add(onLine!);
  }
  expect(lit.size).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('/examples/line-dashed picks out the series of the button pointed at, and lets it go', async ({
  page,
}) => {
  const errors = watch(page);
  const canvas = await open(page, 'line-dashed');
  const drawn = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await drawn();
  const web = demo(page).locator('button', { hasText: /^web$/ });
  await web.hover();
  await expect.poll(drawn).not.toBe(before);
  await page.mouse.move(0, 0);
  await expect.poll(drawn).toBe(before);
  await web.click();
  await expect(web).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  const pinned = await drawn();
  expect(pinned).not.toBe(before);
  const box = (await canvas.boundingBox())!;
  const over = async () => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40);
    await page.waitForTimeout(400);
    return drawn();
  };
  const overPinned = await over();
  await page.mouse.move(0, 0);
  await expect.poll(drawn).toBe(pinned);
  await web.click();
  await page.mouse.move(0, 0);
  await expect.poll(drawn).toBe(before);
  expect(await over()).not.toBe(overPinned);
  expect(errors).toEqual([]);
});

test('/examples/line-hit names the row of the step pointed at, lets it go, and a bin far off answers at Infinity', async ({
  page,
}) => {
  const errors = watch(page);
  const canvas = await open(page, 'line-hit');
  const note = demo(page).locator('p').first();
  await expect(note).toHaveText('Point at a step of either line.');
  const at = await onMark(canvas);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + at.x, box.y + at.y);
  await expect(note).toHaveText(/^(Treated|Control), month \d+: \d+% event-free, \d+ at risk$/);
  await page.mouse.move(0, 0);
  await expect(note).toHaveText('Point at a step of either line.');

  const bins = (await demo(page).locator('canvas').nth(1).boundingBox())!;
  const binNote = demo(page).locator('p').nth(1);
  const above = { x: bins.x + bins.width / 2, y: bins.y + 30 };
  await page.mouse.move(above.x, above.y);
  await expect(binNote).toHaveText('Point at a bin.');
  await demo(page).locator('input[type=range]').fill('2');
  await page.mouse.move(above.x + 1, above.y);
  await expect(binNote).toHaveText(/^\d+ loads in the bin at \d+ ms$/);
  expect(errors).toEqual([]);
});

test('/examples/series-hidden keeps its checkboxes and the legend in step', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'series-hidden');
  const box = (name: string) => demo(page).locator('label', { hasText: name }).locator('input');
  const entry = (name: string) => demo(page).locator('[aria-pressed]', { hasText: name });
  await expect(entry('jobs')).toHaveAttribute('aria-pressed', 'false');
  await box('web').uncheck();
  await expect(entry('web')).toHaveAttribute('aria-pressed', 'false');
  await entry('api').click();
  await expect(box('api')).not.toBeChecked();
  await entry('jobs').click();
  await expect(box('jobs')).toBeChecked();
  expect(errors).toEqual([]);
});

test('/examples/overlay-tooltip shows its own markers, and a tooltip by the dot pointed at', async ({
  page,
}) => {
  const errors = watch(page);
  const canvas = await open(page, 'overlay-tooltip');
  for (const name of ['Brew Lab', 'Elm Street', 'Juniper'])
    await expect(demo(page).locator('span', { hasText: name })).toBeVisible();
  const box = (await canvas.boundingBox())!;
  const at = await onMark(canvas);
  const tip = demo(page).getByText('rated 4.9').locator('..');
  await expect(tip).toBeHidden();
  await page.mouse.move(box.x + at.x, box.y + at.y);
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('Juniper');
  const { x, y, width, height } = (await tip.boundingBox())!;
  expect(Math.abs(x + width + 12 - box.x - at.x)).toBeLessThan(12);
  expect(Math.abs(y + height / 2 - box.y - at.y)).toBeLessThan(12);
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();
  expect(errors).toEqual([]);
});

test('/examples/hover-own-tooltip shows its card by the bar pointed at, and its switches what else the pointer lights', async ({
  page,
}) => {
  const errors = watch(page);
  const canvas = await open(page, 'hover-own-tooltip');
  const card = demo(page).locator('div:has(> b)');
  const crosshair = demo(page).locator('div[style*="dashed"]');
  const [teal, amber] = [
    [8, 145, 178],
    [245, 158, 11],
  ] as const;
  const point = async () => {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 60);
    await page.mouse.move(box.x + box.width / 2 + 8, box.y + box.height - 60);
  };

  await expect(card).toBeHidden();
  await point();
  await expect(card).toHaveText('Thu104 of 240 seats booked');
  await expect(tooltipOf(demo(page))).toHaveCount(0);
  await expect(crosshair).toBeVisible();
  await expect.poll(() => painted(demo(page), amber)).toBeGreaterThan(1000);
  await expect.poll(() => painted(demo(page), teal, 80)).toBe(0);
  const [inner, outer] = [(await card.boundingBox())!, (await canvas.boundingBox())!];
  expect(inner.x).toBeGreaterThanOrEqual(outer.x);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);

  for (const name of ['Dim', 'Crosshair', 'Hover colour']) await page.getByLabel(name).uncheck();
  await point();
  await expect(card).toBeVisible();
  await expect(crosshair).toBeHidden();
  await expect.poll(() => painted(demo(page), teal, 80)).toBeGreaterThan(100);
  expect(await painted(demo(page), amber)).toBe(0);
  await page.mouse.move(0, 0);
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('/examples/line-million keeps its zoom and its walk through a theme switch', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'line-million');
  const chart = demo(page);
  const whole = await xTicks(chart);
  await zoomIn(page, chart);
  await expect.poll(() => xTicks(chart)).not.toEqual(whole);
  await page.waitForTimeout(600);
  const zoomed = await xTicks(chart);
  const read = async () => {
    await page.mouse.move(0, 0);
    await hover(page, chart);
    await expect(tooltipOf(chart)).toBeVisible();
    return tooltipOf(chart).textContent();
  };
  const before = await read();
  await page.mouse.move(0, 0);
  await canvas.evaluate(c => Object.assign(window, { walkCanvas: c }));
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.waitForTimeout(300);
  expect(await canvas.evaluate(c => c === (window as unknown as { walkCanvas: unknown }).walkCanvas)).toBe(
    true,
  );
  expect(await xTicks(chart)).toEqual(zoomed);
  expect(await read()).toBe(before);
  expect(errors).toEqual([]);
});

test('/examples/css-variables repaints its bars and text from the variables changed', async ({ page }) => {
  const errors = watch(page);
  const canvas = await open(page, 'css-variables');
  const at = await onMark(canvas);
  const colours = async () => ({
    bar: await canvas.evaluate((c: HTMLCanvasElement, { x, y }) => {
      const scale = c.width / c.clientWidth;
      return [...c.getContext('2d')!.getImageData((x + 10) * scale, (y + 10) * scale, 1, 1).data];
    }, at),
    text: await demo(page)
      .getByText('Cobalt')
      .evaluate(e => getComputedStyle(e).color),
  });
  await expect.poll(colours).toEqual({ bar: [8, 145, 178, 255], text: 'rgb(51, 65, 85)' });
  await demo(page).getByRole('button', { name: 'Dark' }).click();
  await expect.poll(colours).toEqual({ bar: [34, 211, 238, 255], text: 'rgb(203, 213, 225)' });
  await demo(page).getByRole('button', { name: 'Light' }).click();
  await expect.poll(colours).toEqual({ bar: [8, 145, 178, 255], text: 'rgb(51, 65, 85)' });
  expect(errors).toEqual([]);
});

test('/examples/css-defaults themes both charts from one rule, and refresh() re-brands the right one', async ({
  page,
}) => {
  const errors = watch(page);
  await open(page, 'css-defaults');
  const [left, right] = [demo(page).locator(':scope > div > div > div'), demo(page).locator('section')];
  const look = (chart: Locator) =>
    chart.getByText('Jan', { exact: true }).evaluate(e => {
      const s = getComputedStyle(e);
      return [s.color, s.fontFamily, s.fontSize];
    });
  const [teal, pink] = [
    [13, 148, 136],
    [219, 39, 119],
  ] as const;
  const family = await look(left).then(([, f]) => f);
  expect(family).not.toContain('Georgia');
  for (const chart of [left, right]) {
    await expect.poll(() => painted(chart, teal)).toBeGreaterThan(100);
    expect(await painted(chart, pink)).toBe(0);
    expect(await look(chart)).toEqual(['rgb(30, 41, 59)', family, '12px']);
  }
  await demo(page).getByRole('button', { name: 'Brand the right chart' }).click();
  await expect.poll(() => painted(right, pink)).toBeGreaterThan(100);
  expect(await painted(right, teal)).toBe(0);
  expect(await look(right)).toEqual(['rgb(131, 24, 67)', 'Georgia, serif', '14px']);
  expect(await painted(left, teal)).toBeGreaterThan(100);
  expect(await look(left)).toEqual(['rgb(30, 41, 59)', family, '12px']);
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => look(right)).toEqual(['rgb(251, 207, 232)', 'Georgia, serif', '14px']);
  expect(await painted(right, pink)).toBeGreaterThan(100);
  expect(await painted(right, teal)).toBe(0);
  await expect.poll(() => look(left)).toEqual(['rgb(226, 232, 240)', family, '12px']);
  expect(await painted(left, teal)).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Light' }).click();
  await expect.poll(() => look(right)).toEqual(['rgb(131, 24, 67)', 'Georgia, serif', '14px']);
  await demo(page).getByRole('button', { name: 'Plain again' }).click();
  await expect.poll(() => painted(right, teal)).toBeGreaterThan(100);
  expect(await look(right)).toEqual(['rgb(30, 41, 59)', family, '12px']);
  expect(errors).toEqual([]);
});

test('/examples/text-fonts sets a role by the prop or by a class of variables, and the prop wins', async ({
  page,
}) => {
  const errors = watch(page);
  await open(page, 'text-fonts');
  const tick = () =>
    demo(page)
      .getByText('Q1', { exact: true })
      .evaluate(e => getComputedStyle(e).fontWeight);
  const ticks = demo(page).getByRole('combobox', { name: /^Ticks/ });
  const fromCss = demo(page).getByRole('checkbox', { name: 'From CSS' });
  expect(await tick()).toBe('400');
  await fromCss.check();
  await expect.poll(tick).toBe('600');
  await ticks.selectOption('bold');
  await expect.poll(tick).toBe('700');
  await fromCss.uncheck();
  await page.waitForTimeout(100);
  expect(await tick()).toBe('700');
  await ticks.selectOption('as the chart');
  await expect.poll(tick).toBe('400');
  await demo(page)
    .getByRole('combobox', { name: /^Whole chart/ })
    .selectOption('bold');
  await expect.poll(tick).toBe('700');
  await fromCss.check();
  await expect.poll(tick).toBe('600');
  const colour = () =>
    demo(page)
      .getByText('Q1', { exact: true })
      .evaluate(e => getComputedStyle(e).color);
  const light = await colour();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(colour).not.toBe(light);
  expect(await tick()).toBe('600');
  await expect(fromCss).toBeChecked();
  expect(errors).toEqual([]);
});

test('/examples/custom-element draws its lines inside the <swift-plot> element', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'custom-element');
  await expect(demo(page).locator('swift-plot canvas').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('/examples/loupe-own-badge shows a loupe beside the tooltip, its badge the rate the app writes', async ({
  page,
}) => {
  const errors = watch(page);
  await open(page, 'loupe-own-badge');
  await hover(page, demo(page));
  await expect(tooltipOf(demo(page))).toContainText('so far');
  await expect(loupeOf(demo(page))).toContainText(/\d+ a minute/);

  const perMinute = Array.from({ length: 1440 }, (_, m) =>
    Math.round(30 + 50 * Math.sin((Math.PI * m) / 1440) ** 2 + ((m * 7919) % 17)),
  );
  const box = (await demo(page).boundingBox())!;
  // Some 1440 rows over a few hundred pixels: these points fall between rows, where the line is interpolated.
  for (const at of [0.31, 0.5, 0.77]) {
    await page.mouse.move(box.x + box.width * at, box.y + box.height / 3);
    await expect
      .poll(async () => {
        const [tip, lens] = await Promise.all(
          [tooltipOf(demo(page)), loupeOf(demo(page))].map(b => b.textContent()),
        );
        const [, hh, mm] = /(\d\d):(\d\d)/.exec(tip ?? '') ?? [];
        const m = Number(hh) * 60 + Number(mm);
        const served = perMinute.slice(0, m + 1).reduce((a, b) => a + b, 0);
        return [
          tip?.includes(`${served.toLocaleString('en')} so far`),
          lens?.includes(`${perMinute[m]} a minute`),
        ];
      })
      .toEqual([true, true]);
  }
  expect(errors).toEqual([]);
});

test('/examples/own-design draws each chart in the series colour of each of three random designs', async ({
  page,
}) => {
  const errors = watch(page);
  await open(page, 'own-design');
  const inColour = (name: string, hex: string) =>
    demo(page)
      .locator(`[data-chart="${name}"] canvas`)
      .first()
      .evaluate((c: HTMLCanvasElement, hex) => {
        const want = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
        const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
        let n = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 3]! > 0 && want.every((v, k) => Math.abs(data[i + k]! - v) <= 16)) n++;
        return n;
      }, hex);
  for (let i = 0; i < 3; i++) {
    await demo(page).getByRole('button', { name: 'Random' }).click();
    const [first] = JSON.parse((await demo(page).locator('pre[data-props="line"]').textContent())!).colors;
    for (const name of ['one', 'three', 'bars'])
      await expect.poll(() => inColour(name, first), `${name}, design ${i + 1}`).toBeGreaterThan(20);
  }
  expect(errors).toEqual([]);
});
