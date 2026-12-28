import { expect, test, type Page } from '@playwright/test';
import { chartOf, settledInView, watch, xTicks } from './charts';

test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

const fingerOn = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
};

test('a swipe over a brushed chart scrolls the page, and a finger held still first selects and does not', async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto('/examples/line-brush');
  const chart = chartOf(page.locator('body')).first();
  await settledInView(chart);
  const touch = await fingerOn(page);
  const drag = async (held: number, dx: number, dy: number) => {
    const box = (await chart.boundingBox())!;
    const [x, y] = [box.x + box.width * 0.4, box.y + box.height * 0.5];
    await touch('touchStart', x, y);
    await page.waitForTimeout(held);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', x + (dx * i) / 10, y + (dy * i) / 10);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
  };
  const scrolled = () => page.evaluate(() => scrollY);
  const ticks = () => xTicks(chart);

  const [top, whole] = [await scrolled(), await ticks()];
  await drag(0, 4, -120);
  await expect.poll(scrolled).toBeGreaterThan(top + 50);
  expect(await ticks()).toEqual(whole);

  await settledInView(chart);
  const still = await scrolled();
  await drag(650, 90, -80);
  await expect.poll(async () => (await ticks())[0]).toMatch(/^Nov 1\d$/);
  expect(await scrolled()).toBe(still);
  expect(errors).toEqual([]);
});

test("a finger drags the navigator's window, and the page stays where it is", async ({ page }) => {
  const errors = watch(page);
  await page.goto('/examples/line-navigator');
  const chart = chartOf(page.locator('body')).first();
  await settledInView(chart);
  const touch = await fingerOn(page);
  const box = (await chart.getByRole('group', { name: 'Navigator' }).boundingBox())!;
  const ends = () => chart.getByRole('slider').evaluateAll(all => all.map(e => e.ariaValueText));
  const [was, top] = [await ends(), await page.evaluate(() => scrollY)];
  const [x, y] = [box.x + box.width * 0.93, box.y + box.height / 2];
  await touch('touchStart', x, y);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', x - i * 10, y);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd');
  await expect.poll(ends).not.toEqual(was);
  expect(await page.evaluate(() => scrollY)).toBe(top);
  expect(errors).toEqual([]);
});
