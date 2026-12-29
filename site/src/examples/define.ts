import { equal, plain } from 'swiftplot/charts';
import {
  checkIds,
  contents,
  evaluate,
  evaluateProps,
  isNode,
  omit,
  put,
  setIn,
  type Data,
  type Rows,
  type Slots,
  type Tree,
} from './tree';

export const chartNames = [
  'lineChart',
  'areaChart',
  'barChart',
  'scatterChart',
  'pieChart',
  'funnelChart',
  'radialBarChart',
  'radarChart',
  'heatmapChart',
  'histogramChart',
  'boxPlotChart',
  'candlestickChart',
  'sankeyChart',
  'treemapChart',
  'sunburstChart',
  'comboChart',
] as const;
export type ChartName = (typeof chartNames)[number];

export const referencePath = (name: string) =>
  `/reference/${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`;

/** A chart's name in the site's navigation: `boxPlotChart` is "Box plot". */
export const chartLabel = (chart: ChartName) => {
  const words = chart.replace(/Chart$/, '').replace(/[A-Z]/g, c => ` ${c.toLowerCase()}`);
  return words[0]!.toUpperCase() + words.slice(1);
};

export const tagLabels: Readonly<Record<string, string>> = {
  time: 'Change over time',
  compare: 'Compare categories',
  stack: 'Stacked',
  rows: 'From rows',
  zoom: 'Zoom',
  large: 'Large data',
  share: 'Part of a whole',
  click: 'Clicks and the pointer',
  gradient: 'Gradients',
};

type OneTarget =
  | { kind: 'boolean'; value: boolean; puts?: { on: unknown; off: unknown } }
  | { kind: 'choice'; values: readonly string[]; value: string; puts?: Readonly<Record<string, unknown>> };

/** What an easy switch gives its prop for each UI value: a literal, a node, `omit` or a function of the value already there; the UI value itself when left out. Or, with `sets` in place of a prop, the puts each UI value makes. */
export type Switch =
  | ({ prop: string; label: string; sets?: never } & OneTarget)
  | ({ id: string; label: string; prop?: never } & Several<{ prop: string; value: unknown }>);

/** `text` of a line or an area chart. */
export const endsSwitch: Switch = {
  prop: 'text',
  label: 'At the ends',
  kind: 'choice',
  values: ['name and value', 'name', 'value', 'nothing'],
  value: 'name and value',
  puts: { 'name and value': true, name: 'name', value: 'value', nothing: omit },
};

export type Put = { target: string; value: unknown };

/** What a plot switch puts at its target for each UI value: a literal, a node or `omit`; the UI value itself when left out. Or, with `sets` in place of a target, the puts each UI value makes. */
export type PlotSwitch = { id: string; label: string } & (
  | ({ target: string; sets?: never } & OneTarget)
  | ({ target?: never } & Several<Put>)
);

type Several<P> =
  | { kind: 'boolean'; value: boolean; sets: { on: readonly P[]; off: readonly P[] } }
  | {
      kind: 'choice';
      values: readonly string[];
      value: string;
      sets: Readonly<Record<string, readonly P[]>>;
    };

type Kinds<V> =
  | ({ kind: 'boolean'; value: boolean } & (boolean extends V
      ? { puts?: { on: V; off: V } }
      : { puts: { on: V; off: V } }))
  | { kind: 'choice'; values: readonly string[]; value: string; puts: Readonly<Record<string, V>> }
  | {
      kind: 'choice';
      values: readonly (unknown extends V ? string : Extract<V, string>)[];
      value: unknown extends V ? string : Extract<V, string>;
      puts?: undefined;
    };
type Typed<S> = S extends { target: infer P; value: infer V }
  ? { id: string; label: string; target: P; sets?: never } & Kinds<V>
  : never;
/** A plot switch checked against the tree: its target exists in the core options and it puts values they take. */
export type SwitchFor<T extends Tree> = string extends T['marks'][number]['id']
  ? PlotSwitch & {
      tree: 'declare the tree with `satisfies Tree`, not a `Tree` annotation, so its switches are checked';
    }
  : Typed<Slots<T>> | ({ id: string; label: string; target?: never } & Several<Slots<T>>);

type Page = {
  id: string;
  title: string;
  summary: string;
  tags: readonly string[];
  notes: readonly string[];
  /** Listed examples the notes end on, by id, each naming this one back. */
  see?: readonly string[];
};

export type EasyExample = Page & {
  kind?: 'easy';
  chart: ChartName;
  data: Data;
  props: Record<string, unknown>;
  live?: Tree['live'];
  /** App code that orders the file's rows by the chart's `locale`, which the props must set: the code calls `name` on them. */
  reorder?: { name: string; by: { source: string; impl: (rows: Rows, locale: string) => Rows } };
  /** Leaves `colors` to the chart, for one with more categories than the site has colours. */
  palette?: true;
  switches: readonly Switch[];
};

export type PlotExample = Page & {
  kind: 'plot';
  tree: Tree;
  data: Data;
  switches: readonly PlotSwitch[];
};

export type Example = EasyExample | PlotExample;

/** An example written by hand, where state and handlers need it: the page shows each of its files as it is and runs chart.js. */
export type ScriptedExample = Page & {
  kind: 'scripted';
  /** Its charts follow the page's theme by themselves, so a theme switch keeps the mount and the state it holds. */
  followsTheme?: true;
  /** A guide the notes end on, as a link. */
  guide?: { href: string; label: string };
};

export type State = Record<string, unknown>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const switchKey = (s: Switch | PlotSwitch) =>
  'prop' in s && s.prop !== undefined ? s.prop : (s as { id: string }).id;

/** The puts a switch makes at the UI value `value`: an easy switch's target is its prop. */
export function putsOf(s: Switch | PlotSwitch, value: unknown): readonly Put[] {
  const key = typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value);
  if (s.sets) {
    const sets: Readonly<Record<string, readonly (Put | { prop: string; value: unknown })[]>> = s.sets;
    if (!Object.hasOwn(sets, key)) return [];
    return sets[key]!.map(p => ('prop' in p ? { target: p.prop, value: p.value } : p));
  }
  const puts: Readonly<Record<string, unknown>> | undefined = s.puts;
  const target = 'prop' in s ? s.prop : s.target;
  return [{ target, value: puts && Object.hasOwn(puts, key) ? puts[key] : value }];
}

export const targetsOf = (s: Switch | PlotSwitch): string[] =>
  s.sets
    ? Object.values(s.sets)
        .flat()
        .map(p => ('prop' in p ? p.prop : p.target))
    : ['prop' in s ? s.prop : s.target];

const settings = (s: Switch | PlotSwitch): unknown[] =>
  s.kind === 'boolean' ? [s.value, !s.value] : [s.value, ...s.values.filter(v => v !== s.value)];

/** The switch states the site checks: every combination of up to four switches, else each other value alone and all flipped. */
export function checkedStates(switches: readonly (Switch | PlotSwitch)[]): State[] {
  if (switches.length <= 4)
    return switches.reduce<State[]>(
      (states, s) => states.flatMap(state => settings(s).map(v => ({ ...state, [switchKey(s)]: v }))),
      [{}],
    );
  const others = switches.map(s =>
    settings(s)
      .slice(1)
      .map(v => [switchKey(s), v] as const),
  );
  return [
    {},
    ...others.flat().map(([k, v]) => ({ [k]: v })),
    Object.fromEntries(others.flatMap(o => o.slice(0, 1))),
  ];
}

const isJson = (v: unknown): boolean =>
  v === null ||
  typeof v === 'string' ||
  typeof v === 'boolean' ||
  (typeof v === 'number' && Number.isFinite(v)) ||
  (plain(v) && (!Array.isArray(v) || Object.keys(v).length === v.length) && Object.values(v).every(isJson));

export function example(input: EasyExample): EasyExample;
export function example<T extends Tree>(
  input: Omit<PlotExample, 'tree' | 'switches'> & { tree: T; switches: readonly NoInfer<SwitchFor<T>>[] },
): PlotExample;
export function example(input: Example): Example {
  const fail = (problem: string): never => {
    throw new Error(`example "${input.id}": ${problem}`);
  };
  if (!SLUG.test(input.id)) fail('the id is not a URL slug');
  for (const tag of input.tags) {
    if (!SLUG.test(tag)) fail(`the tag "${tag}" is not a URL slug`);
    if (!Object.hasOwn(tagLabels, tag)) fail(`the tag "${tag}" has no label in tagLabels`);
  }
  if (input.kind !== 'plot' && !(chartNames as readonly string[]).includes(input.chart))
    fail(`"${input.chart}" is not one of ${chartNames.join(', ')}`);
  const seen = new Set<string>();
  for (const s of input.switches) {
    const key = switchKey(s);
    if (seen.has(key)) fail(`duplicate switch "${key}"`);
    seen.add(key);
    for (const one of ['target', 'prop'])
      if (s[one as keyof typeof s] !== undefined && s.sets)
        fail(`switch "${key}" has both a ${one} and sets`);
    if (s.kind === 'choice' && !s.values.includes(s.value))
      fail(`switch "${key}" starts at "${s.value}", which is not among ${JSON.stringify(s.values)}`);
    const byValue = s.kind !== 'choice' ? undefined : s.sets ? s.sets : s.puts;
    if (s.kind === 'choice' && byValue) {
      for (const v of Object.keys(byValue))
        if (!s.values.includes(v))
          fail(`switch "${key}" puts a value for "${v}", which is not among its values`);
      for (const v of s.values)
        if (!Object.hasOwn(byValue, v)) fail(`switch "${key}" puts nothing for its value "${v}"`);
    }
  }
  if (input.data.kind === 'json') {
    if (!isJson(input.data.value)) fail(`the data in ${input.data.file} holds a value JSON cannot carry`);
    if (input.kind === 'plot' ? input.tree.live : input.live) fail('a live block steps rows, not JSON data');
  }
  const duplicate = input.kind === 'plot' && checkIds(input.tree);
  if (duplicate) fail(duplicate);
  for (const state of checkedStates(input.switches)) {
    const resolved = <T>(make: () => T): T => {
      try {
        return make();
      } catch (error) {
        return fail(`in ${JSON.stringify(state)}, ${(error as Error).message}`);
      }
    };
    if (input.kind === 'plot') {
      const tree = resolved(() => resolve(input, state));
      const problem = checkIds(tree);
      if (problem) fail(`in ${JSON.stringify(state)}, ${problem}`);
      evaluate(tree, input.data, input.id);
    } else {
      const { data, ...props } = resolved(() => resolve(input, state));
      evaluateProps(props, input.data, input.id);
      const own = data === contents(input.data) && input.data.kind !== 'json' && !input.live;
      if (input.reorder && (typeof props.locale !== 'string' || !own))
        fail(`in ${JSON.stringify(state)}, reorder needs a locale and the file's rows, which do not step`);
    }
  }
  return input;
}

export function registry<T extends { id: string }>(examples: readonly T[]): ReadonlyMap<string, T> {
  const byId = new Map<string, T>();
  for (const e of examples) {
    if (byId.has(e.id)) throw new Error(`duplicate example id "${e.id}"`);
    byId.set(e.id, e);
  }
  return byId;
}

export function resolve(definition: EasyExample, state: State): Record<string, unknown>;
export function resolve(definition: PlotExample, state: State): Tree;
export function resolve(definition: Example, state: State): Record<string, unknown> | Tree {
  const puts = definition.switches.flatMap((s: Switch | PlotSwitch) => {
    const key = switchKey(s);
    return putsOf(s, Object.hasOwn(state, key) ? state[key] : s.value);
  });
  if (definition.kind === 'plot')
    return puts.reduce((tree, p) => put(tree, p.target, p.value), definition.tree);
  return withPuts({ data: contents(definition.data), ...definition.props }, puts);
}

const withPuts = (props: Record<string, unknown>, puts: readonly Put[]) =>
  puts.reduce((at, p) => setIn(at, p.target.split('.'), p.value, p.target), props);

/** One of a chart page's datasets: a tab of its own, or an example the tab `under` stands for. `unavailable` gives the reason for each shared switch that does not fit it. */
export type Member = { id: string; unavailable?: Readonly<Record<string, string>> } & (
  | { tab: string; under?: never }
  | { under: string; tab?: never }
);

/** A chart's main page: its first member is the tab it opens on. A group lists the switches every member shares, and by key those a member has of its own. */
export type ChartPage = {
  slug: string;
  chart: ChartName;
  members: readonly Member[];
  groups: readonly { label: string; switches: readonly (Switch | string)[] }[];
  /** The listed examples that link back to this page. */
  recipes: readonly string[];
};

export type Control = { switch: Switch | PlotSwitch; unavailable?: string };
/** An example as its page shows it: the definition to draw and print, its controls by group, and its own switches that no group names. */
export type Composed<E extends Example = Example> = {
  definition: E;
  groups: readonly { label: string; controls: readonly Control[] }[];
  rest: E['switches'];
};

const heldAt = (props: Record<string, unknown>, target: string) =>
  target
    .split('.')
    .reduce<unknown>((v, key) => (plain(v) && !Array.isArray(v) && !isNode(v) ? v[key] : undefined), props);

/** The UI value whose puts leave `props` as they are at the targets of `s`, the one that puts the most of what they hold first: `bare` where they hold nothing there, undefined where no value does. */
function startOf(s: Switch, props: Record<string, unknown>, bare: unknown): unknown {
  const targets = [...new Set(targetsOf(s))];
  const held = targets.filter(target => heldAt(props, target) !== undefined);
  if (!held.length) return bare;
  const keeps = (puts: readonly Put[]) => {
    try {
      const now = withPuts(props, puts);
      return targets.every(target => equal(heldAt(now, target), heldAt(props, target)));
    } catch {
      return false;
    }
  };
  const [best] = settings(s)
    .map(value => ({ value, puts: putsOf(s, value) }))
    .filter(({ puts }) => keeps(puts))
    .map(({ value, puts }) => ({ value, given: held.filter(t => puts.some(p => p.target === t)).length }))
    .sort((x, y) => y.given - x.given);
  return best?.value;
}

/** A member with its page's shared switches after its own, which win on the same key. An unavailable one is a control only, so no state or query reaches it, and a toggle is off unless the props fix it. */
export function compose(page: ChartPage, own: EasyExample): Composed<EasyExample> {
  const { unavailable = {} } = page.members.find(m => m.id === own.id)!;
  const left = new Map(own.switches.map(s => [switchKey(s), s]));
  const shared: Switch[] = [];
  const control = (s: Switch | string): Control[] => {
    const key = typeof s === 'string' ? s : switchKey(s);
    const mine = left.get(key);
    if (mine) {
      left.delete(key);
      return [{ switch: mine }];
    }
    if (typeof s === 'string') return [];
    const barred = Object.hasOwn(unavailable, key);
    const start = startOf(s, own.props, barred && s.kind === 'boolean' ? false : s.value);
    const started = { ...s, value: start ?? s.value } as Switch;
    if (barred) return [{ switch: started, unavailable: unavailable[key]! }];
    if (start === undefined)
      throw new Error(
        `example "${own.id}": its props hold what no value of the shared switch "${key}" gives: mark it unavailable`,
      );
    shared.push(started);
    return [{ switch: started }];
  };
  const groups = page.groups
    .map(g => ({ label: g.label, controls: g.switches.flatMap(control) }))
    .filter(g => g.controls.length);
  return {
    definition: { ...own, switches: [...own.switches, ...shared] },
    groups,
    rest: [...left.values()],
  };
}

export function fromQuery(definition: Example, query: URLSearchParams): State {
  return Object.fromEntries(
    definition.switches.flatMap((s): [string, unknown][] => {
      const key = switchKey(s);
      const raw = query.get(key);
      if (s.kind === 'boolean') return raw === 'true' || raw === 'false' ? [[key, raw === 'true']] : [];
      return raw !== null && s.values.includes(raw) ? [[key, raw]] : [];
    }),
  );
}

/** What a switch puts for each UI value, `omit` as the UI value it stands for: `{ on: omit, off: false }` and `{ on: true, off: omit }` are one switch over two defaults. */
const meant = (s: Switch | PlotSwitch) =>
  s.sets || !s.puts
    ? undefined
    : Object.fromEntries(
        Object.entries(s.puts).map(([key, value]) => [
          key,
          value !== omit ? value : s.kind === 'boolean' ? key === 'on' : key,
        ]),
      );

/** The switches whose value means the same in both examples: of one kind, with the same values, which put the same where both say what they put. */
export function sharedKeys(from: Composed, to: Composed): string[] {
  const theirs = new Map(to.definition.switches.map(s => [switchKey(s), s]));
  return from.definition.switches.flatMap((mine): string[] => {
    const key = switchKey(mine);
    const other = theirs.get(key);
    if (!other || mine.kind !== other.kind) return [];
    if (mine.kind === 'choice' && other.kind === 'choice')
      if (!equal(mine.values.toSorted(), other.values.toSorted())) return [];
    const [puts, theirPuts] = [meant(mine), meant(other)];
    return puts && theirPuts && !equal(puts, theirPuts) ? [] : [key];
  });
}

/** The part of the state `now` a reader chose: what the address gave, and what has left its start. */
export const chosen = (definition: Example, given: State, now: State): State =>
  Object.fromEntries(
    definition.switches
      .map(s => [switchKey(s), s.value] as const)
      .filter(([key, start]) => Object.hasOwn(given, key) || now[key] !== start)
      .map(([key]) => [key, now[key]]),
  );

export function exampleHref(id: string, state: State = {}): string {
  const query = new URLSearchParams(Object.entries(state).map(([k, v]) => [k, String(v)])).toString();
  return `/examples/${id}${query && `?${query}`}`;
}
