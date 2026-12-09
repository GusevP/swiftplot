import { expect, test } from '@playwright/test';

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
