import { expect, test, type Page } from '@playwright/test';
import { examples } from '../../src/examples/index';
import { chartPages } from '../../src/examples/pages';
import { watch } from './charts';

const js = (page: Page) => page.locator('code[data-live="js"]');
const lit = (page: Page) => page.getByRole('navigation', { name: 'Datasets' }).locator('[aria-current]');
const toggle = (page: Page, name: string) => page.getByRole('switch', { name, exact: true });

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const { slug, members } of chartPages)
    test(`/examples/${slug} and the address of each of its examples hold their own title, summary, tab and code`, async ({
      page,
    }) => {
      const tabs = members.filter(m => m.tab !== undefined);
      const addresses = new Map([[slug, members[0]!], ...members.map(m => [m.id, m] as const)]);
      for (const [address, member] of addresses) {
        const { title, summary, data } = examples.get(member.id)!;
        await page.goto(`/examples/${address}`);
        await expect(page).toHaveTitle(`${title} · swiftplot`);
        await expect(page.locator('h1')).toHaveText(title);
        await expect(page.locator('p.intro')).toHaveText(summary);
        const tab = member.tab ?? tabs.find(m => m.id === member.under)!.tab!;
        await expect(lit(page)).toHaveText(tabs.length > 1 ? [tab] : []);
        for (const fw of ['js', 'react', 'vue'])
          await expect(page.locator(`code[data-live="${fw}"]`)).toContainText(`./${data.file}`);
      }
    });

  test('the switches stand and the code reads as each example starts', async ({ page }) => {
    for (const [id, on, off, code] of [
      ['bar-labels', ['Values', 'Legend'], ['Stack', 'Grid', 'Y axis', 'Horizontal'], 'text: true'],
      [
        'bar-error-bars',
        ['Grid', 'Tooltip'],
        ['Horizontal', 'Values'],
        "errorBars: { low: 'low', high: 'high' }",
      ],
      ['bar-horizontal', ['Horizontal', 'Values'], ['Stack'], 'horizontal: true'],
      ['bar-grouped-stacked', ['Stack'], ['Horizontal'], 'stack: true'],
      [
        'line-gaps',
        ['Fill', 'Grid', 'Crosshair'],
        ['Points', 'Zoom', 'Legend'],
        "xAxis: { label: 'Minute' }",
      ],
      ['pie-binary', ['Tooltip'], ['Legend'], "text: 'outside'"],
      ['heatmap-colours', ['Legend'], ['Reversed'], "locale = 'en-US'"],
    ] as const) {
      await page.goto(`/examples/${id}`);
      for (const name of on) await expect(toggle(page, name), `${id}: ${name}`).toBeChecked();
      for (const name of off) await expect(toggle(page, name), `${id}: ${name}`).not.toBeChecked();
      await expect(js(page)).toContainText(code);
    }
  });
});

test('an old query still sets its switches, on the first tab and on the page that opens on it', async ({
  page,
}) => {
  const errors = watch(page);
  for (const address of ['bar-grouped', 'bar']) {
    await page.goto(`/examples/${address}?stack=true`);
    await expect(toggle(page, 'Stack')).toBeChecked();
    await expect(js(page)).toContainText('stack: true');
    await expect(page.getByRole('link', { name: 'Written values' })).toHaveAttribute(
      'href',
      '/examples/bar-labels?stack=true',
    );
  }
  await page.goto('/examples/bar-grouped?tooltip=nearest&stack=true');
  await expect(js(page)).toContainText('stack: true');
  await expect(toggle(page, 'Tooltip')).toBeChecked();
  await expect(js(page)).not.toContainText('tooltip');
  await page.goto('/examples/pie-donut?inner=0.6');
  await expect(js(page)).toContainText('inner: 0.6');
  expect(errors).toEqual([]);
});

test('a chart type leads to its page, marked there and on the first tab’s own address', async ({ page }) => {
  const types = page.getByRole('navigation', { name: 'Chart types' });
  await page.goto('/examples/funnel');
  await types.getByRole('link', { name: 'Pie' }).click();
  await expect(page).toHaveURL(/\/examples\/pie$/);
  for (const address of ['pie', 'pie-donut']) {
    await page.goto(`/examples/${address}`);
    await expect(types.locator('[aria-current]')).toHaveText('Pie');
    await expect(types.locator('[aria-current]')).toHaveAttribute('aria-current', 'page');
    await expect(lit(page)).toHaveAttribute('aria-current', 'page');
  }
});

test('the keyboard meets every control below the top bar, forward, back and between the files', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const under: string[] = [];
  let met = 0;
  const press = async (key: string) => {
    await page.keyboard.press(key);
    const at = await page.evaluate(() => {
      const el = document.activeElement!;
      const bar = document.querySelector('header.bar')!;
      if (el === document.body) return;
      const { value, name = '' } = el as Partial<HTMLInputElement>;
      return {
        what: `${el.tagName} ${name} ${value ?? el.textContent!.trim().slice(0, 30)}`,
        file: name === 'file',
        hidden: !bar.contains(el) && el.getBoundingClientRect().top < bar.getBoundingClientRect().bottom,
      };
    });
    if (at) met++;
    if (at?.hidden) under.push(`${key}: ${at.what}`);
    return at;
  };
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1000, 720],
    [941, 720],
  ] as const)
    for (const address of ['/examples/line', '/examples', '/examples/scatter-shapes']) {
      await page.setViewportSize({ width, height });
      await page.goto(address);
      met = 0;
      for (let at = await press('Tab'); at; at = await press('Tab'))
        if (at.file) for (let i = 0; i < 3; i++) await press('ArrowRight');
      const forward = met;
      expect(forward).toBeGreaterThan(40);
      while (await press('Shift+Tab'));
      expect(met - forward).toBeGreaterThan(40);
      expect(under, `${address} at ${width}×${height}`).toEqual([]);
    }
});

test('a linked heading, recipe group and option each stop 84 px from the top', async ({ page }) => {
  for (const address of [
    '/examples/line#recipes',
    '/examples#bar',
    '/guides/interaction#zoom-and-pan',
    '/reference/line-chart#tooltip',
  ]) {
    await page.goto(address);
    const { y } = (await page.locator(':target').boundingBox())!;
    expect(Math.abs(y - 84), `${address} at ${y}`).toBeLessThan(2);
  }
});

for (const width of [390, 900, 941, 1440])
  test(`a click or a tap on a control in view leaves the page where it is, ${width} px wide`, async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: width === 390,
      baseURL: test.info().project.use.baseURL!,
    });
    const page = await context.newPage();
    for (const [address, control] of [
      ['/examples/line', '.toggle:has(input:enabled)'],
      ['/examples/line', '.controls .seg label:has(input:enabled:not(:checked))'],
      ['/examples/scatter-shapes', '.controls select:enabled'],
      ['/examples/line', '.panel .files label:has(input:not(:checked))'],
      ['/examples/line', '.panel .seg label:has(input:not(:checked))'],
      ['/guides/interaction', '.knobrow label'],
      ['/examples', '.find'],
    ] as const) {
      await page.goto(address);
      const next = page.locator(control).first();
      await next.scrollIntoViewIfNeeded();
      const bar = await page.evaluate(() => {
        const header = document.querySelector('header.bar')!;
        return getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0;
      });
      for (const gap of [1, 4, 15, 50]) {
        // A key pressed before the click must not make the browser treat the click as the keyboard's.
        await page.keyboard.press('Shift');
        // The click checks this control, so the :not(:checked) locator would then find another one.
        const target = (await next.elementHandle())!;
        const { x, y, height, before } = await target.evaluate(
          (el, top) => {
            scrollBy(0, el.getBoundingClientRect().top - top);
            const box = el.getBoundingClientRect();
            (document.activeElement as HTMLElement).blur();
            return { x: box.x, y: box.y, height: box.height, before: scrollY };
          },
          Math.ceil(bar) + gap,
        );
        expect(y, `${address} ${control}`).toBeGreaterThanOrEqual(bar);
        const at = [x + 6, y + height / 2] as const;
        if (width === 390) await page.touchscreen.tap(...at);
        else await page.mouse.click(...at);
        await page.evaluate(
          () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))),
        );
        // A click can change the code above its control: the browser then scrolls to keep the control in place.
        const [scrolled, shifted] = await target.evaluate(
          (el, was) => [scrollY - was.before, el.getBoundingClientRect().top - was.y],
          { before, y },
        );
        expect(
          Math.min(Math.abs(scrolled!), Math.abs(shifted!)),
          `${address} ${control}, ${gap} px below the bar`,
        ).toBeLessThanOrEqual(1);
        await page.keyboard.press('Escape');
      }
    }
    await context.close();
  });

test('each recipe card with controls of its own shows its charts whole', async ({ page }) => {
  test.slow();
  const several: Record<string, number> = { 'line-hit': 2, 'own-design': 3 };
  for (const [path, width] of [
    ['/examples/line', 1440],
    ['/examples/line', 641],
    ['/examples/line', 390],
    ['/examples/line', 320],
    ['/examples/bar', 1440],
    ['/examples/bar', 390],
    ['/examples', 1440],
    ['/examples', 390],
    ['/examples', 320],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    if (path !== '/examples/bar')
      for (const id of Object.keys(several))
        await expect(page.locator(`.cards .chart[data-scripted][data-id="${id}"]`)).toHaveCount(1);
    for (const card of await page.locator('.cards .chart[data-scripted]:visible').all()) {
      await card.scrollIntoViewIfNeeded();
      const id = (await card.getAttribute('data-id'))!;
      // A locator reaches into the shadow root of a custom element.
      const canvases = card.locator('canvas:visible');
      const faults = async () => {
        const edge = (await card.boundingBox())!;
        const boxes = await canvases.evaluateAll(cs =>
          cs.map(c => {
            const { x, y, width, height } = c.getBoundingClientRect();
            return { x, y, width, height };
          }),
        );
        const past = boxes.map(b =>
          Math.max(
            edge.x - b.x,
            edge.y - b.y,
            b.x + b.width - edge.x - edge.width,
            b.y + b.height - edge.y - edge.height,
          ),
        );
        return [
          boxes.length === (several[id] ?? (boxes.length || 1)) ? '' : `${boxes.length} charts`,
          ...past.map(px => (px > 1 ? `${px} px cut` : '')),
          ...boxes.map(b => (b.height > 40 ? '' : `${b.height} px high`)),
        ].filter(Boolean);
      };
      await expect.poll(faults, `${id} on ${path} at ${width}px`).toEqual([]);
    }
  }
});

test('the site search lists a chart page’s address, not the first tab’s own beside it', async ({ page }) => {
  for (const [address, indexed] of [
    ['bar', 1],
    ['bar-grouped', 0],
    ['funnel', 1],
  ] as const) {
    await page.goto(`/examples/${address}`);
    await expect(page.locator('[data-pagefind-body]'), address).toHaveCount(indexed);
  }
});
