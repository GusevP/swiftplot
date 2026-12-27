import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

/** The errors of a page: a console error, an uncaught one, a failed request, and any request to another origin. */
export const watch = (page: Page) => watching(page, []);

/** A request to another origin the test answers itself, matched on the whole URL. */
export type Answer = { url: RegExp; answer: (route: Route) => Promise<void> };

/** `watch`, with each answer routed from before the page opens: a request it matches is not an error, unless it fails, and any other request to another origin still is. */
export async function watchAnswering(page: Page, answers: readonly Answer[]) {
  if (page.url() !== 'about:blank') throw new Error('answers are declared before the page opens');
  for (const { url, answer } of answers) await page.route(url, answer);
  return watching(
    page,
    answers.map(a => a.url),
  );
}

const watching = (page: Page, answered: readonly RegExp[]) => {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  const origin = new URL(test.info().project.use.baseURL!).origin;
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin && !answered.some(a => a.test(url.href)))
      errors.push(`another origin: ${url}`);
  });
  return errors;
};

export const chartOf = (scope: Locator) => scope.locator('[data-example] .chart');
export const codeOf = (scope: Locator) => scope.locator('code[data-live]:visible').textContent();
/** One value of a choice drawn as a segment of radios. */
export const segment = (scope: Page | Locator, label: string, value: string) =>
  scope
    .getByRole('radiogroup', { name: label, exact: true })
    .getByRole('radio', { name: value, exact: true });
export const drawing = (chart: Locator) =>
  chart.locator('canvas').evaluateAll(cs => cs.map(c => (c as HTMLCanvasElement).toDataURL()).join());

export async function mountCharts(page: Page) {
  for (const chart of await page.locator('.chart:not(.members .chart), #million-chart, #first-draw').all()) {
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.locator('canvas').first()).toBeAttached();
  }
  await page.waitForLoadState('networkidle');
}

export const countWebgl = (page: Page) =>
  page.addInitScript(() => {
    const contexts: WebGLRenderingContext[] = [];
    let peak = 0;
    const live = () => contexts.filter(c => !c.isContextLost()).length;
    const get = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')!.value as (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const context = get.apply(this, args);
      if (
        String(args[0]).startsWith('webgl') &&
        context &&
        !contexts.includes(context as WebGLRenderingContext)
      ) {
        contexts.push(context as WebGLRenderingContext);
        peak = Math.max(peak, live());
      }
      return context;
    } as typeof HTMLCanvasElement.prototype.getContext;
    Object.assign(window, { liveWebgl: live, peakWebgl: () => peak });
  });

export const liveWebgl = (page: Page) =>
  page.evaluate(() => (window as unknown as { liveWebgl(): number }).liveWebgl());

export const peakWebgl = (page: Page) =>
  page.evaluate(() => (window as unknown as { peakWebgl(): number }).peakWebgl());

async function shot(page: Page, chart: Locator, scroll: boolean) {
  const mask = { mask: [chart.locator('span')], maskColor: '#808080' };
  if (scroll) return chart.screenshot(mask);
  const box = (await chart.boundingBox())!;
  const view = page.viewportSize()!;
  const x = Math.max(box.x, 0);
  const header = await page.evaluate(
    () => document.querySelector('header.bar')?.getBoundingClientRect().bottom ?? 0,
  );
  const y = Math.max(box.y, header);
  const width = Math.min(box.x + box.width, view.width) - x;
  const height = Math.min(box.y + box.height, view.height) - y;
  return page.screenshot({ ...mask, clip: { x, y, width, height } });
}

export const colouredPixels = async (page: Page, chart: Locator, scroll = true) => {
  const png = (await shot(page, chart, scroll)).toString('base64');
  return page.evaluate(async png => {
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
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (
        Math.max(data[i]!, data[i + 1]!, data[i + 2]!) - Math.min(data[i]!, data[i + 1]!, data[i + 2]!) >
        80
      )
        count++;
    return count;
  }, png);
};

/** With `scroll: false` it checks only the part of the chart already in the viewport, leaving the scroll where it is. */
export async function expectChartDrawn(page: Page, chart: Locator, { scroll = true } = {}) {
  if (scroll) await chart.scrollIntoViewIfNeeded();
  await expect.poll(() => colouredPixels(page, chart, scroll)).toBeGreaterThan(50);
}

/** The chart's screenshot once two in a row are the same, with the pointer moved off it. */
export async function settled(chart: Locator) {
  await chart.page().mouse.move(0, 0);
  // The dim of a focus waits 50 ms before it eases back over 150 ms, which two quick screenshots can both fall inside.
  await chart.page().waitForTimeout(250);
  let last = await chart.screenshot();
  await expect
    .poll(async () => {
      const now = await chart.screenshot();
      const same = now.equals(last);
      last = now;
      return same;
    })
    .toBe(true);
  return last;
}

/** `settled` with the chart scrolled clear of the top bar, so a control scrolled to in between does not change the screenshot. */
export async function settledInView(chart: Locator) {
  await chart.evaluate(el => el.scrollIntoView({ block: 'center' }));
  return settled(chart);
}

export const xTicks = (chart: Locator) =>
  chart.evaluate(el =>
    [...el.querySelectorAll<HTMLElement>('div')]
      .filter(d => /^translate\(-50%, 0(px)?\)$/.test(d.style.transform))
      .map(d => d.textContent),
  );

export const yTicks = (chart: Locator) =>
  chart.evaluate(el =>
    [...el.querySelectorAll<HTMLElement>('div')]
      .filter(d => /^translate\(-100%, -50%\)$/.test(d.style.transform))
      .map(d => d.textContent),
  );

export const span = (ticks: (string | null)[]) => {
  const values = ticks.map(t => Number(t?.replace(/,/g, '')));
  return Math.max(...values) - Math.min(...values);
};

export const days = (ticks: (string | null)[]) => {
  const day = (label: string | null | undefined) => Number(label?.replace('Nov ', ''));
  return day(ticks.at(-1)) - day(ticks[0]);
};

export const seriesPixels = (chart: Locator) =>
  chart.evaluate(el => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--c1').trim();
    const want = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const canvas = el.querySelector('canvas');
    if (!canvas) return '';
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const at: number[] = [];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] === 255 && want.every((v, c) => Math.abs(data[i + c]! - v) <= 8)) at.push(i / 4);
    return at.join();
  });

/** A press at `from` and a release at `to`, each a fraction of the element's width and height. */
export async function drag(page: Page, plot: Locator, from: [number, number], to: [number, number]) {
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 8 });
  await page.mouse.up();
}

export async function zoomIn(page: Page, chart: Locator) {
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -600);
  await page.keyboard.up('Control');
}

const shown = ':not([style*="visibility: hidden"]):not([style*="visibility: hidden"] > div)';
/** A YYYY-MM-DD day as a line's tooltip writes it with no locale, "Nov 2, 2026". */
export const inWords = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
/** The tooltip's box; one fading out, or in a loupe's layer fading out, is left out. */
export const tooltipOf = (chart: Locator) => chart.locator(`div[style*="z-index: 100"]${shown}`);
/** A loupe's box, left out as the tooltip's. */
export const loupeOf = (chart: Locator) => chart.locator(`div[style*="z-index: 99"]${shown}`);

export async function hover(page: Page, chart: Locator) {
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.move(box.x + box.width / 2 + 4, box.y + box.height / 3);
}

/** Counts the timers whose period is one of the live definitions' `every`; in dev, Vite's client also runs a timer, to ping its server. */
export const countIntervals = (page: Page, every: readonly number[] = [1000]) =>
  page.addInitScript(every => {
    const active = new Set<unknown>();
    const { setInterval: set, clearInterval: clear } = globalThis;
    globalThis.setInterval = ((...args: Parameters<typeof set>) => {
      const id = set(...args);
      if (every.includes(args[1] as number)) active.add(id);
      return id;
    }) as typeof set;
    globalThis.clearInterval = (id => {
      active.delete(id);
      clear(id);
    }) as typeof clear;
    Object.assign(window, { intervals: () => [...active].map(String) });
  }, every);

export const timers = (page: Page) =>
  page.evaluate(() => (window as unknown as { intervals(): string[] }).intervals());
