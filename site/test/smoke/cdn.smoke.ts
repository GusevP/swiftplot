import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { drawing, expectChartDrawn, watch } from './charts';

const built = new URL('../../../packages/core/dist/', import.meta.url);
const CHART = '<div id="chart" style="width: 600px; height: 300px"></div>';

async function open(page: Page, body: string) {
  await page.route('**/core/**', route => {
    const name = new URL(route.request().url()).pathname.slice('/core/'.length);
    return name === 'cdn/page.html'
      ? route.fulfill({ body: `<!doctype html><body>${body}</body>`, contentType: 'text/html' })
      : route.fulfill({ body: readFileSync(new URL(name, built), 'utf8'), contentType: 'text/javascript' });
  });
  const errors = watch(page);
  await page.goto('/core/cdn/page.html');
  return errors;
}

test('the global file draws a lineChart and a <swift-plot> on a page with no bundler', async ({ page }) => {
  const errors = await open(
    page,
    `<script src="swiftplot.charts.global.js"></script>
${CHART}
<swift-plot spec='{"chart":"bar","props":{"data":[{"day":"Mon","orders":12},{"day":"Tue","orders":19}]}}'></swift-plot>
<script>
  swiftplot.lineChart(document.getElementById('chart'), {
    data: [{ day: '2026-11-01', visits: 120 }, { day: '2026-11-02', visits: 180 }],
    animate: false,
  });
</script>`,
  );
  await expectChartDrawn(page, page.locator('#chart'));
  await expectChartDrawn(page, page.locator('swift-plot'));
  expect(errors).toEqual([]);
});

test('the small file gives plot and line to a module on a page with no bundler', async ({ page }) => {
  const errors = await open(
    page,
    `${CHART}
<script type="module">
  import { line, plot } from './swiftplot.js';
  plot(document.getElementById('chart'), { marks: [line({ x: [0, 1, 2], y: [1, 3, 2], color: '#e15759', width: 3 })] });
</script>`,
  );
  await expectChartDrawn(page, page.locator('#chart'));
  expect(errors).toEqual([]);
});

for (const [how, module, brings, draw] of [
  [
    "linked('smoke') in plot()",
    '../index.js',
    '',
    `(s, el) => s.plot(el, {
  x: s.time({ label: '' }),
  marks: [s.line({ x: [0, 864e6], y: [1, 2], color: '#e15759', width: 3 })],
  use: [s.linked('smoke'), s.crosshair()],
})`,
  ],
  [
    "sync: 'a' on a lineChart",
    '../charts/index.js',
    "import '../syncing.js';",
    `(s, el) => s.lineChart(el, {
  data: [{ d: '2026-01-01', v: 1 }, { d: '2026-01-06', v: 3 }, { d: '2026-01-11', v: 2 }],
  x: 'd',
  y: 'v',
  animate: false,
  sync: 'a',
})`,
  ],
] as const)
  test(`the global file and the module build on one page share a pointer through one string: ${how}`, async ({
    page,
  }) => {
    const errors = await open(
      page,
      `<div id="a" style="width: 600px; height: 200px"></div>
<div id="b" style="width: 600px; height: 200px"></div>
<script src="swiftplot.charts.global.js"></script>
<script>(${draw})(swiftplot, document.getElementById('a'));</script>
<script type="module">
  import * as s from '${module}';
  ${brings}
  (${draw})(s, document.getElementById('b'));
</script>`,
    );
    const [a, b] = [page.locator('#a'), page.locator('#b')];
    await expectChartDrawn(page, a);
    await expectChartDrawn(page, b);
    const cross = (chart: typeof a) =>
      chart.evaluate(el =>
        [...el.firstElementChild!.children].some(
          e =>
            (e as HTMLElement).style.borderLeftStyle === 'dashed' &&
            (e as HTMLElement).style.display !== 'none',
        ),
      );
    const box = (await a.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => cross(b)).toBe(true);
    expect(
      await page.evaluate(
        () => (globalThis as Record<symbol, Map<string, unknown>>)[Symbol.for('swiftplot.sync.1')]!.size,
      ),
    ).toBe(1);
    await page.mouse.move(0, box.y + box.height + 250);
    await expect.poll(() => cross(b)).toBe(false);
    expect(errors).toEqual([]);
  });

test.describe(() => {
  test.use({ deviceScaleFactor: 1 });

  test('the global file draws the same lineChart as the module build, pixel for pixel', async ({ page }) => {
    const props = `{
  data: [[120, 60], [180, 90], [150, 140]].map(([visits, signups], i) => ({ day: '2026-11-0' + (i + 1), visits, signups })),
  animate: false,
}`;
    const drawn = async (script: string) => {
      const errors = await open(page, `${CHART}\n${script}`);
      const chart = page.locator('#chart');
      await expectChartDrawn(page, chart);
      expect(errors).toEqual([]);
      const isGlobal = await page.evaluate(() => 'swiftplot' in window);
      return { isGlobal, canvas: await drawing(chart), shot: await chart.screenshot() };
    };
    const global = await drawn(
      `<script src="swiftplot.charts.global.js"></script>
<script>swiftplot.lineChart(document.getElementById('chart'), ${props});</script>`,
    );
    const module = await drawn(
      `<script type="module">
  import { lineChart } from '../charts/index.js';
  lineChart(document.getElementById('chart'), ${props});
</script>`,
    );
    expect([global.isGlobal, module.isGlobal]).toEqual([true, false]);
    expect(module.canvas === global.canvas).toBe(true);
    expect(module.shot.equals(global.shot)).toBe(true);
  });
});
