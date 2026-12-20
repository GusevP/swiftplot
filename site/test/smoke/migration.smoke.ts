import { expect, test } from '@playwright/test';
import { findExample } from '../../src/examples/index';
import { migrations } from '../../src/migrations/index';

for (const id of ['from-recharts', 'from-chartjs'])
  test(`${id} keeps its option tables and chart pairs readable at every width`, async ({ page }) => {
    for (const [width, side] of [
      [320, false],
      [390, false],
      [640, false],
      [641, false],
      [688, false],
      [689, false],
      [700, false],
      [1033, false],
      [1034, true],
      [1100, true],
      [1101, false],
      [1280, false],
      [1290, false],
      [1291, false],
      [1400, false],
      [1440, false],
      [1632, false],
      [1633, true],
      [1920, true],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/guides/${id}`);
      // React and Vue put a chart on one long line that scrolls at any width; the JS code sets the pane's width.
      await page.getByLabel('Framework').selectOption('js');
      const layout = await page.evaluate(() => {
        const doc = document.querySelector('.doc')!.getBoundingClientRect().right;
        const tables = [...document.querySelectorAll('table.options')];
        const split = tables.flatMap(t =>
          [...t.querySelectorAll('code')].flatMap(code =>
            [...code.childNodes].flatMap(node =>
              // A token may wrap after a hyphen, as prose does.
              [...(node.textContent ?? '').matchAll(/[^\s-]+-?/g)]
                .filter(m => {
                  const range = document.createRange();
                  range.setStart(node, m.index);
                  range.setEnd(node, m.index + m[0].length);
                  return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1;
                })
                .map(m => m[0]),
            ),
          ),
        );
        const pairs = [...document.querySelectorAll('.pair')].map(pair => {
          const [theirs, ours] = [...pair.children].map(c => c.getBoundingClientRect());
          const code = [...pair.querySelectorAll<HTMLElement>(':scope > :last-child pre')].filter(
            pre => pre.offsetParent,
          );
          return {
            side: ours.left >= theirs.right && ours.top < theirs.bottom,
            scroll: Math.max(...code.map(pre => pre.scrollWidth - pre.clientWidth)),
          };
        });
        return { overflow: tables.map(t => t.getBoundingClientRect().right - doc), split, pairs };
      });
      const at = `${width}px`;
      expect(layout.overflow, at).toHaveLength(3);
      for (const overflow of layout.overflow) expect(overflow, at).toBeLessThanOrEqual(0);
      expect(layout.split, at).toEqual([]);
      expect(
        layout.pairs.map(p => p.side),
        at,
      ).toEqual([side, side, side]);
      if (side) for (const pair of layout.pairs) expect(pair.scroll, at).toBe(0);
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

for (const m of migrations)
  test(`/guides/from-${m.id} shows the notes of each swiftplot example it draws`, async ({ page }) => {
    const notes = m.charts.flatMap(c => findExample(c.ours)!.notes);
    expect(notes.length).toBeGreaterThan(0);
    await page.goto(`/guides/from-${m.id}`);
    for (const note of notes) await expect(page.locator('.doc li', { hasText: note })).toBeVisible();
  });
