import { expect, test } from '@playwright/test';

test("the Recharts code stays visible under every framework setting, beside swiftplot's in that framework", async ({
  page,
}) => {
  await page.goto('/guides/from-recharts');
  const theirs = page.locator('.doc .snip', { hasText: "from 'recharts'" });
  await expect(theirs).toHaveCount(3);
  for (const snip of await theirs.all()) await expect(snip).not.toHaveAttribute('data-for');
  for (const fw of ['react', 'vue', 'js']) {
    await page.getByLabel('Framework').selectOption(fw);
    await expect(page.locator(`.doc code[data-live="${fw}"]:visible`)).toHaveCount(3);
    await expect(theirs.filter({ visible: true })).toHaveCount(3);
  }
});
