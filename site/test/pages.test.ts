import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { code, defaults } from '../src/codegen/index';
import { text } from '../src/codegen/tokens';
import { checkPages } from '../src/examples/check-pages';
import {
  checkedStates,
  chosen,
  compose,
  example,
  fromQuery,
  resolve,
  sharedKeys,
  switchKey,
  type ChartPage,
  type Composed,
  type EasyExample,
  type Example,
  type Member,
  type Switch,
} from '../src/examples/define';
import { examples, listed } from '../src/examples/index';
import { chartPages, composed, loneRecipes } from '../src/examples/pages';
import { call, fn, omit } from '../src/examples/tree';
import { reference } from '../src/reference/index';

vi.stubGlobal('document', { documentElement: {} });

const easy = (id: string) => examples.get(id) as EasyExample;
const boolean = (prop: string, value: boolean, puts?: { on: unknown; off: unknown }): Switch => ({
  prop,
  label: prop,
  kind: 'boolean',
  value,
  ...(puts && { puts }),
});
const page = (chart: ChartPage['chart'], members: readonly Member[], ...switches: (Switch | string)[]) =>
  ({
    slug: 'test-page',
    chart,
    members,
    groups: [{ label: 'All', switches }],
    recipes: [],
  }) satisfies ChartPage;

const bars = page(
  'barChart',
  [
    { id: 'bar-grouped', tab: 'Groups' },
    { id: 'bar-horizontal', under: 'bar-grouped' },
    { id: 'bar-labels', tab: 'Labels' },
    { id: 'bar-rotated', tab: 'Names' },
    { id: 'bar-grouped-stacked', tab: 'Stacks', unavailable: { stack: 'Always stacked here' } },
  ],
  boolean('stack', false),
  boolean('horizontal', false),
  boolean('text', false),
  boolean('grid', true, { on: omit, off: false }),
  'maxBarWidth',
);
const pies = page(
  'pieChart',
  [
    { id: 'pie-donut', tab: 'Donut' },
    { id: 'pie-sweep', under: 'pie-donut' },
  ],
  {
    prop: 'inner',
    label: 'Hole',
    kind: 'choice',
    values: ['none', '0.6'],
    value: 'none',
    puts: { none: omit, '0.6': 0.6 },
  },
);

const valueOf = (e: EasyExample, key: string) => e.switches.find(s => switchKey(s) === key)?.value;
const definitionOf = (on: ChartPage, id: string) => compose(on, easy(id)).definition;

const sameCode = (own: EasyExample, shown: Example) => {
  const known = defaults(reference[own.chart]);
  for (const fw of ['js', 'react', 'vue'] as const)
    for (const state of checkedStates(own.switches))
      expect(text(code(fw, shown, state, known)), `${own.id} ${fw} ${JSON.stringify(state)}`).toBe(
        text(code(fw, own, state, known)),
      );
};

describe('compose()', () => {
  test('adds the shared switches after the own ones, which win on the same key', () => {
    const own = easy('bar-grouped');
    const { definition } = compose(bars, own);
    expect(definition.switches.map(switchKey)).toEqual([
      ...own.switches.map(switchKey),
      'horizontal',
      'grid',
    ]);
    expect(definition.switches.slice(0, own.switches.length)).toEqual(own.switches);
    expect(resolve(definition, { horizontal: true, grid: false })).toMatchObject({
      horizontal: true,
      grid: false,
    });
  });

  test('a shared switch starts at the value whose put the props already hold, else at its own', () => {
    expect(valueOf(definitionOf(bars, 'bar-horizontal'), 'horizontal')).toBe(true);
    expect(valueOf(definitionOf(bars, 'bar-labels'), 'text')).toBe(true);
    expect(valueOf(definitionOf(pies, 'pie-sweep'), 'inner')).toBe('0.6');
    expect(valueOf(definitionOf(bars, 'bar-rotated'), 'horizontal')).toBe(false);
    expect(bars.groups[0]!.switches[1]).toMatchObject({ prop: 'horizontal', value: false });
  });

  test('the switch turns the prop it starts from off', () => {
    expect(resolve(definitionOf(bars, 'bar-horizontal'), { horizontal: false }).horizontal).toBe(false);
    expect(resolve(definitionOf(pies, 'pie-sweep'), { inner: 'none' })).not.toHaveProperty('inner');
  });

  test('the code in every state of the own switches is as without the page', () => {
    for (const on of [bars, pies]) for (const { id } of on.members) sameCode(easy(id), definitionOf(on, id));
  });

  test('an unavailable switch is a control with its reason, and no query or state reaches it', () => {
    const { definition, groups } = compose(bars, easy('bar-grouped-stacked'));
    const [stack] = groups[0]!.controls;
    expect(stack).toMatchObject({
      switch: { prop: 'stack', value: true },
      unavailable: 'Always stacked here',
    });
    expect(definition.switches.map(switchKey)).not.toContain('stack');
    expect(fromQuery(definition, new URLSearchParams('stack=false&text=true'))).toEqual({ text: true });
    expect(resolve(definition, { stack: false }).stack).toBe(true);
  });

  test('an unavailable switch no prop fixes is off, and puts nothing in the props', () => {
    const legend = boolean('legend', true);
    const shown = (props: Record<string, unknown>, s: Switch = legend) => {
      const on = page(
        'barChart',
        [{ id: 'bar-rotated', tab: 'Names', unavailable: { [switchKey(s)]: 'One series' } }],
        s,
      );
      const { definition, groups } = compose(on, { ...easy('bar-rotated'), props, switches: [] });
      expect(resolve(definition, {})).toEqual({ data: expect.anything(), ...props });
      return groups[0]!.controls[0]!.switch.value;
    };
    expect(shown({})).toBe(false);
    expect(shown({ legend: true })).toBe(true);
    expect(shown({ legend: false })).toBe(false);
    expect(shown({}, boolean('grid', true, { on: omit, off: false }))).toBe(false);
    expect(
      shown({}, { prop: 'curve', label: 'Curve', kind: 'choice', values: ['linear', 'step'], value: 'step' }),
    ).toBe('step');
  });

  test("a group names a member's own switch by key, and what none names is the rest", () => {
    const { groups, rest } = compose(bars, easy('bar-grouped'));
    expect(groups[0]!.controls.map(c => switchKey(c.switch))).toEqual([
      'stack',
      'horizontal',
      'text',
      'grid',
      'maxBarWidth',
    ]);
    expect(rest.map(switchKey)).toEqual(['legend', 'color']);
    const labels = compose(bars, easy('bar-labels'));
    expect(labels.groups[0]!.controls.map(c => switchKey(c.switch))).not.toContain('maxBarWidth');
    const only = { ...bars, groups: [{ label: 'Own', switches: ['maxBarWidth'] }] };
    expect(compose(only, easy('bar-labels')).groups).toEqual([]);
  });

  const { switches: _, ...bare } = easy('bar-rotated');
  const starting = (props: Record<string, unknown>, s: Switch) =>
    valueOf(
      compose(page('barChart', [{ id: bare.id, tab: 'Names' }], s), { ...bare, props, switches: [] })
        .definition,
      switchKey(s),
    );

  test('the start is found at a nested target, and for a node', () => {
    const rotate = boolean('xAxis.rotate', false, { on: -45, off: omit });
    expect(starting({ xAxis: { rotate: -45 } }, rotate)).toBe(true);
    expect(starting({ xAxis: { label: '' } }, rotate)).toBe(false);
    expect(() => starting({ xAxis: { rotate: 0 } }, rotate)).toThrow(/shared switch "xAxis.rotate"/);
    const fill = boolean('fill', false, { on: call('gradient', [0.4, 0]), off: omit });
    expect(starting({ fill: call('gradient', [0.4, 0]) }, fill)).toBe(true);
    expect(() =>
      starting({ color: fn('a', () => 1) }, boolean('color', false, { on: 1, off: omit })),
    ).toThrow(/mark it unavailable/);
  });

  test('a switch with sets starts where all of its targets agree', () => {
    const both: Switch = {
      id: 'both',
      label: 'Both',
      kind: 'boolean',
      value: false,
      sets: {
        on: [
          { prop: 'grid', value: false },
          { prop: 'yAxis', value: false },
        ],
        off: [],
      },
    };
    expect(starting({}, both)).toBe(false);
    expect(starting({ grid: false, yAxis: false }, both)).toBe(true);
    const back = [
      { prop: 'grid', value: omit },
      { prop: 'yAxis', value: omit },
    ];
    const reset: Switch = { ...both, sets: { ...both.sets, off: back } };
    expect(starting({ grid: false, yAxis: false }, reset)).toBe(true);
    expect(() => starting({ grid: false }, reset)).toThrow(/shared switch "both"/);
  });

  test('a value that puts nothing is the start where no other gives what the props hold', () => {
    const second: Switch = {
      id: 'second',
      label: 'Second axis',
      kind: 'boolean',
      value: false,
      sets: {
        on: [],
        off: [
          { prop: 'y2Bars', value: omit },
          { prop: 'y2Axis', value: omit },
        ],
      },
    };
    expect(starting({ y2Bars: 'rain' }, second)).toBe(true);
    expect(starting({}, second)).toBe(false);
    const steps: Switch = {
      id: 'steps',
      label: 'Steps',
      kind: 'choice',
      values: ['as is', 'grid', 'both'],
      value: 'as is',
      sets: {
        'as is': [],
        grid: [{ prop: 'grid', value: false }],
        both: [
          { prop: 'grid', value: false },
          { prop: 'yAxis', value: false },
        ],
      },
    };
    expect(starting({ grid: false, yAxis: false }, steps)).toBe('both');
    expect(starting({ grid: false }, steps)).toBe('grid');
    expect(starting({ yAxis: false }, steps)).toBe('as is');
  });

  test('the start is what the puts give: a function of the value there, or several on one target', () => {
    const always = boolean('horizontal', false, { on: () => true, off: omit });
    expect(starting({ horizontal: true }, always)).toBe(true);
    expect(() => starting({ horizontal: false }, always)).toThrow(/shared switch "horizontal"/);
    const without = (key: string) => (was: unknown) =>
      Object.fromEntries(Object.entries(was as object).filter(([k]) => k !== key));
    const loupe: Switch = {
      id: 'loupe',
      label: 'Loupe',
      kind: 'boolean',
      value: false,
      sets: { on: [], off: [{ prop: 'parts', value: without('lens') }] },
    };
    expect(starting({ parts: { lens: 1, ring: 2 } }, loupe)).toBe(true);
    expect(starting({ parts: { ring: 2 } }, loupe)).toBe(false);
    const twice: Switch = {
      ...loupe,
      sets: {
        on: [
          { prop: 'width', value: 1 },
          { prop: 'width', value: (was: unknown) => (was as number) + 1 },
        ],
        off: [{ prop: 'width', value: omit }],
      },
    };
    expect(starting({ width: 2 }, twice)).toBe(true);
    expect(() => starting({ width: 1 }, twice)).toThrow(/shared switch "loupe"/);
  });

  test('a switch whose puts cannot go into the props is a control where it is unavailable', () => {
    const reversed: Switch = {
      id: 'reversed',
      label: 'Reversed',
      kind: 'boolean',
      value: false,
      sets: {
        on: [
          { prop: 'grid', value: false },
          { prop: 'yAxis.reverse', value: true },
        ],
        off: [
          { prop: 'grid', value: omit },
          { prop: 'yAxis.reverse', value: false },
        ],
      },
    };
    const props = { grid: false, yAxis: false };
    expect(() => starting(props, reversed)).toThrow(/mark it unavailable/);
    const { groups } = compose(
      page('barChart', [{ id: bare.id, tab: 'Names', unavailable: { reversed: 'No axis' } }], reversed),
      { ...bare, props, switches: [] },
    );
    expect(groups[0]!.controls).toEqual([{ switch: reversed, unavailable: 'No axis' }]);
  });
});

describe('checkPages()', () => {
  const some = (...ids: string[]) => ids.map(id => listed.find(e => e.id === id)!);
  const members = bars.members;
  const all = some(...members.map(m => m.id));
  const check = (over: Partial<ChartPage>, more: string[] = [], others: { id: string }[] = []) =>
    checkPages([{ ...bars, ...over }], [], [...all, ...some(...more)], others);
  const change = (id: string, over: object) =>
    members.map(m => (m.id === id ? ({ ...m, ...over } as Member) : m));

  test('takes a page that holds, its slug the id of its own first tab too', () => {
    expect(() => check({})).not.toThrow();
    expect(() => check({ slug: 'bar-grouped' })).not.toThrow();
  });

  test('a slug that is another id, listed or not, or another page’s', () => {
    expect(() => check({ slug: 'bar-labels' })).toThrow(/"bar-labels": its slug is the id of an example/);
    expect(() => check({ slug: 'click-pin', recipes: ['click-pin'] }, ['click-pin'])).toThrow(/its slug is/);
    expect(() => check({ slug: 'test-x' }, [], [{ id: 'test-x' }])).toThrow(/its slug is/);
    expect(() => checkPages([bars, bars], [], all)).toThrow(/another page has its slug/);
  });

  test('an id with two places, none, or no listed example', () => {
    const again = page('barChart', [{ id: 'bar-labels', tab: 'Labels' }]);
    expect(() => checkPages([bars, { ...again, slug: 'again' }], [], all)).toThrow(
      /"bar-labels" has two places/,
    );
    expect(() => check({ recipes: ['bar-labels'] })).toThrow(/"bar-labels" has two places/);
    expect(() => check({}, ['bar-empty'])).toThrow(/"bar-empty" is on no chart page/);
    expect(() => check({ recipes: ['bar-gone'] })).toThrow(/"bar-gone" .* not a listed example/);
    expect(() => checkPages([bars], ['bar-gone'], all)).toThrow(/"bar-gone" .* not a listed example/);
  });

  test('a page that opens on no tab', () => {
    expect(() => check({ members: [] })).toThrow(/first member is not a tab/);
    expect(() => check({ members: change('bar-grouped', { tab: undefined, under: 'bar-labels' }) })).toThrow(
      /first member is not a tab/,
    );
  });

  test('a member under no tab of the page, or under one with another data file', () => {
    expect(() => check({ members: change('bar-horizontal', { under: 'bar-empty' }) })).toThrow(
      /under "bar-empty", which is not one of its tabs/,
    );
    expect(() =>
      check({ members: change('bar-labels', { tab: undefined, under: 'bar-horizontal' }) }),
    ).toThrow(/under "bar-horizontal", which is not one of its tabs/);
    expect(() => check({ members: change('bar-horizontal', { under: 'bar-labels' }) })).toThrow(
      /reads sales\.json, and its tab "bar-labels" revenue\.json/,
    );
  });

  test('a member of another chart, or written by hand', () => {
    for (const id of ['line-zoom', 'plot-last-dot', 'bar-new-data'])
      expect(() => check({ members: [...members, { id, tab: 'Other' }] }, [id])).toThrow(
        new RegExp(`"${id}" is not a barChart example`),
      );
  });

  test('an unavailable switch that is not shared, is its own, has no reason, or is so on every member', () => {
    const without = (id: string, unavailable: Record<string, string>) => () =>
      check({ members: change(id, { unavailable }) });
    expect(without('bar-labels', { zoom: 'No' })).toThrow(/"zoom" unavailable, which is no shared switch/);
    expect(without('bar-labels', { maxBarWidth: 'No' })).toThrow(/which is no shared switch/);
    expect(without('bar-labels', { stack: 'No' })).toThrow(/"stack" unavailable and a switch of its own/);
    expect(without('bar-labels', { horizontal: ' ' })).toThrow(/no reason for "horizontal"/);
    expect(() =>
      check({
        members: members.map(m => ({ ...m, unavailable: { ...m.unavailable, zoom: 'No' } })),
        groups: [...bars.groups, { label: 'Pointer', switches: [boolean('zoom', false)] }],
      }),
    ).toThrow(/no member has the switch "zoom"/);
  });

  test('a switch in two groups, or a key no member has', () => {
    const more = (s: Switch | string) => () =>
      check({ groups: [...bars.groups, { label: 'More', switches: [s] }] });
    expect(more('stack')).toThrow(/hold the switch "stack" twice/);
    expect(more('nothing')).toThrow(/no member has the switch "nothing"/);
  });

  test('a prop no value of a shared switch gives, unless it is unavailable', () => {
    const cap: Switch = boolean('stack', false, { on: 'all', off: omit });
    const groups = [{ label: 'All', switches: [cap, 'maxBarWidth'] }];
    const open = change('bar-grouped-stacked', { unavailable: undefined });
    expect(() => check({ groups, members: open })).toThrow(/"bar-grouped-stacked".*shared switch "stack"/);
  });

  test('a shared switch into a prop that is not an object', () => {
    const own = example({ ...easy('bar-rotated'), props: { yAxis: false }, switches: [] });
    const nested = page('barChart', [{ id: own.id, tab: 'Names' }], boolean('yAxis.reverse', false));
    expect(() => checkPages([nested], [], [own])).toThrow(/"yAxis.reverse" goes into a value that is not/);
  });
});

describe('what a tab takes over', () => {
  const keys = (from: string, to: string) => sharedKeys(composed(easy(from)), composed(easy(to)));

  test('a switch both have, of one kind and with the same values in any order', () => {
    expect(keys('bar-grouped', 'bar-from-rows')).toEqual([
      'text',
      'maxBarWidth',
      'horizontal',
      'grid',
      'xAxis.rotate',
      'tooltip',
    ]);
    expect(keys('line-zoom', 'line-gaps')).toEqual([
      'zoom',
      'curve',
      'lineWidth',
      'points',
      'fill',
      'grid',
      'crosshair',
    ]);
    expect(keys('pie-donut', 'pie-sweep')).toEqual(['inner', 'text', 'sweep', 'legend', 'tooltip']);
  });

  test('Fill both ways between a lone line, which has it by default, and several, which have not', () => {
    const carried = (from: string, to: string, query: string, now: Record<string, unknown> = {}) => {
      const [here, there] = [composed(easy(from)), composed(easy(to))];
      const given = fromQuery(here.definition, new URLSearchParams(query));
      const start = Object.fromEntries(here.definition.switches.map(s => [switchKey(s), s.value]));
      const picked = chosen(here.definition, given, { ...start, ...given, ...now });
      const kept = Object.entries(picked).filter(([key]) => sharedKeys(here, there).includes(key));
      return resolve(there.definition as EasyExample, Object.fromEntries(kept));
    };
    for (const lone of ['line-gaps', 'line-log', 'running-total'])
      for (const several of ['line-zoom', 'line-from-rows', 'line-long-data']) {
        expect(carried(several, lone, 'fill=false').fill, `${several} to ${lone}`).toBe(false);
        expect(carried(several, lone, '', { fill: true })).not.toHaveProperty('fill');
        expect(carried(lone, several, 'fill=true').fill, `${lone} to ${several}`).toBe(true);
        expect(carried(lone, several, 'fill=true', { fill: false })).not.toHaveProperty('fill');
        expect(keys(lone, several)).toContain('fill');
      }
  });

  test('not a gradient fill for a plain one', () => {
    for (const id of ['line-zoom', 'line-gaps']) {
      expect(keys('line-annotated', id)).not.toContain('fill');
      expect(keys(id, 'line-annotated')).not.toContain('fill');
    }
  });

  test('not one of another kind or with other values', () => {
    expect(keys('bar-grouped', 'bar-labels')).toEqual(['stack', 'text', 'legend', 'maxBarWidth', 'grid']);
    expect(keys('bar-labels', 'bar-rotated')).not.toContain('xAxis.rotate');
  });

  test('not one that is unavailable on either side', () => {
    expect(keys('bar-grouped', 'bar-grouped-stacked')).not.toContain('stack');
    expect(keys('bar-grouped-stacked', 'bar-grouped')).not.toContain('stack');
  });

  test('not one that puts something else there: a target line is not a zero line', () => {
    expect(keys('bar-time-target', 'bar-negative')).not.toContain('rules');
  });

  test('of the state, only what the address gave and what has left its start', () => {
    const { definition } = composed(easy('bar-from-rows'));
    const start = Object.fromEntries(definition.switches.map(s => [switchKey(s), s.value]));
    expect(chosen(definition, {}, start)).toEqual({});
    expect(chosen(definition, {}, { ...start, grid: false })).toEqual({ grid: false });
    expect(chosen(definition, { text: start.text }, start)).toEqual({ text: start.text });
  });
});

describe('the chart pages of the site', () => {
  test('sixteen pages of 42 examples, and 47 recipes, make the 89 listed', () => {
    const members = chartPages.flatMap(p => p.members.map(m => m.id));
    const recipes = [...chartPages.flatMap(p => p.recipes), ...loneRecipes];
    expect([chartPages.length, members.length, recipes.length]).toEqual([16, 42, 47]);
    expect([...members, ...recipes].sort()).toEqual(listed.map(e => e.id).sort());
    expect(new Set(chartPages.map(p => p.chart)).size).toBe(16);
  });

  test('each member keeps its code in every state of its own switches', () => {
    for (const { id } of chartPages.flatMap(p => p.members))
      sameCode(easy(id), composed(easy(id)).definition);
  });

  test('Legend is off where one series has none, and stays out of the props', () => {
    const lone = chartPages.flatMap(p => p.members).filter(m => m.unavailable?.legend);
    expect(lone.map(m => m.id)).toEqual(
      expect.arrayContaining(['line-gaps', 'area-curves', 'bar-negative', 'bubbles', 'scatter-large']),
    );
    for (const { id } of lone) {
      const { definition, groups } = composed(easy(id)) as Composed<EasyExample>;
      const legend = groups.flatMap(g => g.controls).find(c => switchKey(c.switch) === 'legend')!;
      expect(legend.switch.value, id).toBe(false);
      expect(resolve(definition, {}), id).not.toHaveProperty('legend');
    }
  });

  test('a recipe is its own definition, with its switches in no group', () => {
    const recipe = examples.get('plot-last-dot')!;
    expect(composed(recipe)).toEqual({ definition: recipe, groups: [], rest: recipe.switches });
    expect(composed(recipe).definition).toBe(recipe);
  });

  test('the browser loads the pages without an example or its data, and never as an example', async () => {
    const source = readFileSync(new URL('../src/examples/pages.ts', import.meta.url), 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map(([, from]) => from);
    expect(imports.length).toBeGreaterThan(0);
    expect(['./define', './tree', '../codegen/index']).toEqual(expect.arrayContaining(imports));
    const { load } = await import('../src/charts/mount');
    for (const id of ['pages', 'check-pages']) await expect(load(id)).rejects.toThrow(/no example module/);
  });
});
