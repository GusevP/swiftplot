import root from '../../llms.txt?raw';
import { chartLabel, chartNames, referencePath, type ChartPage } from './examples/define';
import { listed } from './examples/index';
import { chartPageHref, chartPages } from './examples/pages';
import { featureNames, markNames } from './examples/tree';
import { api, intros, scalesIntro } from './reference/index';

export type Guide = { id: string; title: string; summary: string; llms?: string };

export function llms(site: URL, guides: readonly Guide[], stories: readonly Guide[]): string {
  const link = (label: string, path: string, line: string) => `- [${label}](${new URL(path, site)}): ${line}`;
  const section = (title: string, lines: string[]) => `## ${title}\n\n${lines.join('\n')}\n`;
  const example = (e: (typeof listed)[number]) => link(e.title, `/examples/${e.id}`, e.summary);
  const chartPage = (p: ChartPage) => {
    const same = listed.find(e => e.id === p.slug);
    const tabs = p.members.flatMap(m => m.tab ?? []).join(', ');
    return same
      ? example(same)
      : link(
          `${chartLabel(p.chart)} chart`,
          chartPageHref(p),
          `the chart's main page, a tab for each dataset: ${tabs}`,
        );
  };
  const slugs = new Set(chartPages.map(p => p.slug));
  return [
    root.slice(0, root.indexOf('\n## ')),
    section('Docs', [
      link(
        'Guide for AI coding assistants',
        '/llms-full.txt',
        'which API to pick, every prop of the easy charts, data shapes, errors and their fixes, React and Vue usage, the explicit API and every mark, mistakes to avoid',
      ),
      ...guides.map(g => link(g.title, `/guides/${g.id}`, g.llms ?? g.summary)),
    ]),
    section(
      'Stories',
      stories.map(s => link(s.title, `/stories/${s.id}`, s.llms ?? s.summary)),
    ),
    section('Reference', [
      ...chartNames.map(c => link(c, referencePath(c), intros[c])),
      link('plot', referencePath('plot'), api.plot!.intro),
      link('Scales and helpers', referencePath('scales'), scalesIntro),
      ...['toBlob', 'whenSettled', ...markNames, ...featureNames].map(n =>
        link(n, referencePath(n), api[n]!.intro),
      ),
      link('define', referencePath('define'), api.define!.intro),
    ]),
    section('Examples', [...chartPages.map(chartPage), ...listed.filter(e => !slugs.has(e.id)).map(example)]),
    section('Optional', [link('Changelog', '/changelog', 'what changed in each version')]),
  ].join('\n');
}
