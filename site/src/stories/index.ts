import { registry, type Example, type ScriptedExample } from '../examples/define';
import { fixtures } from '../examples/fixtures';
import { listed, unlisted } from '../examples/index';
import type { Framework } from '../scripts/preferences';
import climate from './weather/charts/climate';
import decades from './weather/charts/decades';
import downpours from './weather/charts/downpours';
import everyDay from './weather/charts/every-day';
import longView from './weather/charts/long-view';
import months from './weather/charts/months';
import warmNights from './weather/charts/warm-nights';
import yearOnYear from './weather/charts/year-on-year';
import { code as weatherCode } from './weather/scripted/code';
import { files as weatherFiles } from './weather/scripted/files';

/** A story's hand-written chart, `scripted/<name>/` of its story: it follows the page's theme, its snippets import each of `files` as `./<file>` and fetch each of `fetched`, a path under `site/public`. */
export type StoryScripted = ScriptedExample & {
  followsTheme: true;
  files: readonly string[];
  fetched?: readonly string[];
};

/** A chart of a story, `<story>-<name>`, and the example of the feature it shows. */
type StoryChart = { chart: Example | StoryScripted; feature: string };

type Sources = {
  files: Readonly<Record<string, () => unknown>>;
  code: Readonly<Record<string, Readonly<Record<Framework, string>>>>;
};

/** Each story's derived files and the code of its hand-written charts. */
const sources: Readonly<Record<string, Sources>> = { weather: { files: weatherFiles, code: weatherCode } };

/** The stories' charts, refused where an id starts with another story's name, meets another chart or example, or a feature names no listed example, and a hand-written one where its story has no code for it or derives no file it names. */
export function checked(
  stories: Readonly<Record<string, readonly StoryChart[]>>,
  from: Readonly<Record<string, Sources>> = sources,
): readonly (StoryChart & { story: string })[] {
  const all = Object.entries(stories).flatMap(([story, charts]) =>
    charts.map(c => {
      if (!c.chart.id.startsWith(`${story}-`))
        throw new Error(`story chart "${c.chart.id}": its id does not start with "${story}-"`);
      if (!listed.some(e => e.id === c.feature))
        throw new Error(`story chart "${c.chart.id}": its feature "${c.feature}" is not a listed example`);
      return { ...c, story };
    }),
  );
  registry([...listed, ...unlisted, ...fixtures, ...all.map(c => c.chart)]);
  for (const { chart, story } of all) {
    if (chart.kind !== 'scripted') continue;
    if (!from[story]?.code[chart.id])
      throw new Error(`story chart "${chart.id}": its story has no code for it`);
    const missing = chart.files.filter(f => !Object.hasOwn(from[story]!.files, f));
    if (missing.length)
      throw new Error(`story chart "${chart.id}": its story derives no ${missing.join(', ')}`);
  }
  return all;
}

const periods: StoryScripted = {
  kind: 'scripted',
  followsTheme: true,
  id: 'weather-periods',
  title: 'Two periods, one distribution',
  summary:
    "The share of Tokyo's days at each whole degree of their high, 1961-1990 against a period picked by a button or a brush.",
  group: 'Line',
  tags: ['compare'],
  notes: [],
  files: ['periods-years.json', 'periods-degrees.json'],
};

const heatWave: StoryScripted = {
  kind: 'scripted',
  followsTheme: true,
  id: 'weather-heat-wave',
  title: 'One heat wave, hour by hour',
  summary:
    "Every hour of Tokyo's temperature since 1940, opened on the seven months round its hottest week, with zoom and a loupe.",
  group: 'Line',
  tags: ['time', 'zoom'],
  notes: [],
  files: ['heat-wave.json'],
  fetched: ['/stories/weather/hours-v1.i16'],
};

const cities: StoryScripted = {
  kind: 'scripted',
  followsTheme: true,
  id: 'weather-cities',
  title: 'Five cities',
  summary:
    "Tokyo, Phoenix, Sydney, New York and London: each city's hot days a year in 1961-1990 and 1991-2020, sorted by the change.",
  group: 'Scatter',
  tags: ['compare'],
  notes: [],
  files: ['cities.json'],
};

const newest: StoryScripted = {
  kind: 'scripted',
  followsTheme: true,
  id: 'weather-newest',
  title: 'The newest days',
  summary:
    "The snapshot's last 60 days of Tokyo's daily mean over the range each date has had since 1940, and a button that adds the days since from Open-Meteo, dashed.",
  group: 'Line',
  tags: ['time'],
  notes: [],
  files: ['newest-days.json', 'newest-range.json'],
};

/** Every story chart, for pages, the data route and tests; the browser finds a chart by its file instead. */
export const storyCharts = checked({
  weather: [
    { chart: warmNights, feature: 'line-annotated' },
    { chart: longView, feature: 'line-annotated' },
    { chart: months, feature: 'heatmap-colours' },
    { chart: everyDay, feature: 'line-zoom' },
    { chart: periods, feature: 'line-brush' },
    { chart: heatWave, feature: 'line-loupe' },
    { chart: decades, feature: 'box-plot' },
    { chart: climate, feature: 'two-y-axes' },
    { chart: downpours, feature: 'line-log' },
    { chart: yearOnYear, feature: 'line-compare' },
    { chart: cities, feature: 'forest-plot' },
    { chart: newest, feature: 'line-dashed' },
  ],
});

/** The story charts that are example definitions, with rows of their own. */
export const storyExamples: readonly Example[] = storyCharts.flatMap(({ chart }) =>
  chart.kind === 'scripted' ? [] : [chart],
);

/** The hand-written story charts, each with its code and the value of every file it imports, derived once. */
export const storyScripted = storyCharts.flatMap(({ chart, story }) =>
  chart.kind === 'scripted'
    ? [
        {
          chart,
          code: sources[story]!.code[chart.id]!,
          files: chart.files.map(file => ({ file, value: sources[story]!.files[file]!() })),
        },
      ]
    : [],
);

export function storyChart(id: string): StoryChart {
  const found = storyCharts.find(c => c.chart.id === id);
  if (!found) throw new Error(`no story chart "${id}"`);
  return found;
}
