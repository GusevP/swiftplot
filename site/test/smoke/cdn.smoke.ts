import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectChartDrawn, watch } from './charts';

const cdn = new URL('../../../packages/core/dist/cdn/', import.meta.url);
const CHART = '<div id="chart" style="width: 600px; height: 300px"></div>';

async function open(page: Page, body: string) {
  await page.route('**/cdn/*', route => {
    const name = new URL(route.request().url()).pathname.slice('/cdn/'.length);
    return name === 'page.html'
      ? route.fulfill({ body: `<!doctype html><body>${body}</body>`, contentType: 'text/html' })
      : route.fulfill({ body: readFileSync(new URL(name, cdn), 'utf8'), contentType: 'text/javascript' });
  });
  const errors = watch(page);
  await page.goto('/cdn/page.html');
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
