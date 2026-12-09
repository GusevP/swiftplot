import { expect, test } from '@playwright/test';

for (const id of ['from-recharts', 'from-chartjs'])
  test(`${id} sets the pairs side by side on a laptop and fits every option table on a phone`, async ({
    page,
  }) => {
    for (const [width, columns] of [
      [390, 1],
      [1280, 2],
      [1400, 2],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/guides/${id}`);
      const layout = await page.evaluate(() => {
        const doc = document.querySelector('.doc')!.getBoundingClientRect().right;
        const pair = document.querySelector('.pair')!;
        return {
          columns: getComputedStyle(pair).gridTemplateColumns.split(' ').length,
          overflow: [...document.querySelectorAll('table.options')].map(
            t => t.getBoundingClientRect().right - doc,
          ),
        };
      });
      expect(layout.columns, `${width}px`).toBe(columns);
      for (const overflow of layout.overflow) expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
    }
  });

for (const [id, name, from, reshapes] of [
  ['from-recharts', 'Recharts', "from 'recharts'", 0],
  ['from-chartjs', 'Chart.js', "from 'chart.js'", 3],
] as const)
  test(`the ${name} code stays visible under every framework setting, beside swiftplot's in that framework`, async ({
    page,
  }) => {
    await page.goto(`/guides/${id}`);
    const theirs = page.locator('.doc .snip', { hasText: from });
    const reshape = page.locator('.doc .snip', {
      has: page.locator('header', { hasText: 'Reshaping the data' }),
    });
    await expect(theirs).toHaveCount(3);
    await expect(reshape).toHaveCount(reshapes);
    for (const snip of [...(await theirs.all()), ...(await reshape.all())])
      await expect(snip).not.toHaveAttribute('data-for');
    for (const fw of ['react', 'vue', 'js']) {
      await page.getByLabel('Framework').selectOption(fw);
      await expect(page.locator(`.doc code[data-live="${fw}"]:visible`)).toHaveCount(3);
      await expect(
        page.locator(`.doc .snip[data-for="${fw}"]:visible:has(code[data-live]) header span`),
      ).toHaveText(Array(3).fill(/^swiftplot · /));
      await expect(theirs.filter({ visible: true })).toHaveCount(3);
      await expect(reshape.filter({ visible: true })).toHaveCount(reshapes);
    }
  });
