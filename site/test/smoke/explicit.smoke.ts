import { expect, test } from '@playwright/test';
import {
  checkedStates,
  exampleHref,
  switchKey,
  targetsOf,
  type PlotSwitch,
  type Switch,
} from '../../src/examples/define';
import { examples } from '../../src/examples/index';
import { composed } from '../../src/examples/pages';
import { countIntervals, expectChartDrawn, settledInView, timers, watch } from './charts';

const chart = '[data-example] .chart';
const code = '[data-scope] code[data-live]:visible';
// The brushed axes show only once a drag is made, which the brush tests in plot.smoke.ts do.
// A live chart never settles; its own test in plot.smoke.ts checks that it moves.
// A tooltip, a crosshair, a loupe, hoverColor, reach and hit show only on hover, and zoom changes nothing until a gesture is made.
const still = (id: string, key: string) =>
  key === 'tooltip' ||
  key === 'crosshair' ||
  key.startsWith('tooltip.') ||
  key.startsWith('loupe.') ||
  key === 'hoverColor' ||
  key === 'reach' ||
  key === 'hit' ||
  key.endsWith('.hit') ||
  (id === 'plot-last-dot' && key === 'tip') ||
  (id === 'line-brush' && key === 'axes') ||
  key === 'zoom';
const quiet = (id: string, s: Switch | PlotSwitch) =>
  still(id, switchKey(s)) || (s.sets !== undefined && targetsOf(s).every(t => still(id, t)));

test('a switch that changes only what answers the pointer need not redraw the chart', () => {
  const exempt = examples.get('combo-lines-answer')!.switches.filter(s => quiet('combo-lines-answer', s));
  expect(exempt.map(switchKey)).toContain('y2Bars.hit');
  expect(['hit', 'whit', 'hit.x'].map(key => still('', key))).toEqual([true, false, false]);
});

const definitions = [...examples.values()].map(e => composed(e).definition);
/** The first example of each chart, those of plot(), and those whose props give colours of their own. */
const themed = definitions.filter(
  (e, i) =>
    e.kind === 'plot' ||
    definitions.findIndex(o => o.kind !== 'plot' && o.chart === e.chart) === i ||
    ['bar-colours', 'heatmap-colours', 'zone-hatched'].includes(e.id),
);

for (const e of themed) {
  const live = e.kind === 'plot' ? e.tree.live : e.live;

  test(`/examples/${e.id} draws in both themes with no error`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/examples/${e.id}`);
    await expectChartDrawn(page, page.locator(chart));
    const light = live ? undefined : await settledInView(page.locator(chart));
    await page.getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    if (light)
      await expect.poll(async () => (await settledInView(page.locator(chart))).equals(light)).toBe(false);
    await expectChartDrawn(page, page.locator(chart));
    expect(errors).toEqual([]);
  });
}

for (const e of definitions) {
  const live = e.kind === 'plot' ? e.tree.live : e.live;

  test(`each switch on /examples/${e.id} changes the chart and the code`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/examples/${e.id}`);
    await expectChartDrawn(page, page.locator(chart));
    let shown: Buffer | undefined;
    for (const s of e.switches) {
      const before = {
        chart: live ? undefined : (shown ?? (await settledInView(page.locator(chart)))),
        code: await page.locator(code).textContent(),
      };
      shown = undefined;
      const control = page.locator(`[data-scope] form [name="${switchKey(s)}"]`);
      const other = s.kind === 'choice' ? s.values.find(v => v !== s.value)! : '';
      if (s.kind === 'boolean') await control.setChecked(!s.value);
      else if (s.values.length > 3) await control.selectOption(other);
      else await control.and(page.locator(`[value="${other}"]`)).check();
      await expect.poll(() => page.locator(code).textContent(), s.label).not.toEqual(before.code);
      if (before.chart && !quiet(e.id, s)) {
        shown = await settledInView(page.locator(chart));
        expect(shown.equals(before.chart), s.label).toBe(false);
      }
    }
    expect(errors).toEqual([]);
  });

  test(`every checked switch state of /examples/${e.id} mounts with no error`, async ({ page }) => {
    const errors = watch(page);
    for (const state of checkedStates(e.switches)) {
      await page.goto(exampleHref(e.id, state));
      await expectChartDrawn(page, page.locator(chart));
    }
    expect(errors).toEqual([]);
  });
}

const lives = [...examples.values()].flatMap(e => {
  const live = e.kind === 'plot' ? e.tree.live : e.live;
  return live ? [{ id: e.id, every: live.every }] : [];
});

test('each live card on /examples stops its timer once it leaves the viewport, and runs one when it comes back', async ({
  page,
}) => {
  const errors = watch(page);
  await countIntervals(
    page,
    lives.map(l => l.every),
  );
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/examples');
  const bottom = () => page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  for (const { id } of lives) {
    const card = page.locator(`.chart[data-id="${id}"]`);
    await bottom();
    await expect(card.locator('canvas')).toHaveCount(0);
    expect(await timers(page), id).toEqual([]);
    await expectChartDrawn(page, card);
    await expect.poll(() => timers(page), id).toHaveLength(1);
    await bottom();
    await expect(card.locator('canvas')).toHaveCount(0);
    expect(await timers(page), id).toEqual([]);
  }
  expect(errors).toEqual([]);
});
