import {
  compose,
  example,
  registry,
  switchKey,
  type ChartPage,
  type Example,
  type ScriptedExample,
} from './define';
import { fixtures } from './fixtures';
import { listed, unlisted } from './index';
import { chartPages, loneRecipes } from './pages';

/** Refuses chart pages that do not hold together, or that leave out a listed example or show it twice. `others` are the examples no list shows, whose ids a page's address cannot be either. */
export function checkPages(
  pages: readonly ChartPage[],
  lone: readonly string[],
  all: readonly (Example | ScriptedExample)[],
  others: readonly { id: string }[] = [],
) {
  const byId = registry(all);
  const taken = new Set([...byId.keys(), ...others.map(e => e.id)]);
  const slugs = new Set<string>();
  const placed = new Set<string>();
  const place = (id: string) => {
    if (!byId.has(id)) throw new Error(`"${id}" has a place on the chart pages and is not a listed example`);
    if (placed.has(id)) throw new Error(`example "${id}" has two places on the chart pages`);
    placed.add(id);
  };
  for (const page of pages) {
    const fail = (problem: string): never => {
      throw new Error(`chart page "${page.slug}": ${problem}`);
    };
    const [first] = page.members;
    if (first?.tab === undefined) fail('its first member is not a tab');
    if (slugs.has(page.slug)) fail('another page has its slug');
    if (taken.has(page.slug) && page.slug !== first!.id)
      fail('its slug is the id of an example that is not its first tab');
    slugs.add(page.slug);

    const keys = page.groups.flatMap(g => g.switches).map(s => (typeof s === 'string' ? s : switchKey(s)));
    const twice = keys.find((key, i) => keys.indexOf(key) !== i);
    if (twice !== undefined) fail(`its groups hold the switch "${twice}" twice`);
    const shared = new Set(
      page.groups.flatMap(g => g.switches.flatMap(s => (typeof s === 'string' ? [] : [switchKey(s)]))),
    );
    const available = new Set<string>();
    for (const member of page.members) {
      place(member.id);
      const own = byId.get(member.id)!;
      if (own.kind === 'plot' || own.kind === 'scripted' || own.chart !== page.chart)
        return fail(`"${own.id}" is not a ${page.chart} example`);
      if (member.under !== undefined) {
        const tab = page.members.find(m => m.id === member.under && m.tab !== undefined);
        const host = tab && byId.get(tab.id);
        if (!host || host.kind === 'scripted')
          return fail(`"${own.id}" is under "${member.under}", which is not one of its tabs`);
        if (host.data.file !== own.data.file)
          fail(`"${own.id}" reads ${own.data.file}, and its tab "${host.id}" ${host.data.file}`);
      }
      for (const [key, reason] of Object.entries(member.unavailable ?? {})) {
        if (!shared.has(key)) fail(`"${own.id}" has "${key}" unavailable, which is no shared switch`);
        if (own.switches.some(s => switchKey(s) === key))
          fail(`"${own.id}" has "${key}" unavailable and a switch of its own for it`);
        if (!reason.trim()) fail(`"${own.id}" gives no reason for "${key}" being unavailable`);
      }
      for (const s of example(compose(page, own).definition).switches) available.add(switchKey(s));
    }
    const dead = keys.find(key => !available.has(key));
    if (dead !== undefined) fail(`no member has the switch "${dead}"`);
    page.recipes.forEach(place);
  }
  lone.forEach(place);
  for (const id of byId.keys())
    if (!placed.has(id)) throw new Error(`example "${id}" is on no chart page and not among the recipes`);
}

checkPages(chartPages, loneRecipes, listed, [...unlisted, ...fixtures]);
