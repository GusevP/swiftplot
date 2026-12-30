import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, test } from 'vitest';
import {
  CHARTS,
  COMMIT,
  GENERATED,
  LIBRARIES,
  problems,
  snippets,
  written,
} from '../scripts/migration-snippets.mjs';
import type { ChartName } from '../src/examples/define';
import { findExample as lookup } from '../src/examples/index';
import { contents } from '../src/examples/tree';
import { migrations } from '../src/migrations/index';
import { prose } from '../src/migrations/prose';
import type { MigrationChartId, Theirs } from '../src/migrations/types';
import theirsJson from '../src/migrations/theirs.json';
import { reference } from '../src/reference/index';
import { assign } from '../../packages/core/src/charts/fields';
import { source } from '../../packages/core/src/charts/source';

const theirs: Theirs = theirsJson;

describe('theirs.json', () => {
  test('is generated from the pinned chart-bench commit', () => {
    expect(theirs.generated).toBe(GENERATED);
    expect(theirs.commit).toBe(COMMIT);
    expect(theirs.commit).toMatch(/^[0-9a-f]{40}$/);
  });

  test('holds a version and the three charts, each with a path and code, for both libraries', () => {
    expect(Object.keys(theirs.libraries)).toEqual(['chartjs', 'recharts']);
    for (const [id, library] of Object.entries(theirs.libraries)) {
      expect(library.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(Object.keys(library.charts)).toEqual(['area', 'line', 'stacked-bar']);
      for (const [chart, { path, code }] of Object.entries(library.charts)) {
        expect(path).toMatch(new RegExp(`^apps/bench/src/migration/${id}/${chart}\\.tsx?$`));
        expect(code.trim()).not.toBe('');
      }
    }
  });
});

describe('the swiftplot examples the pairs draw', () => {
  const literal = (code: string, value: unknown) =>
    new RegExp(`(?<![\\w#.])${String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.])`).test(code);

  test.each(CHARTS as MigrationChartId[])(
    'migrate-%s is found as GuideExample finds it, and draws the rows of both snippets',
    chart => {
      const id = `migrate-${chart}`;
      const definition = lookup(id);
      expect(definition?.id).toBe(id);
      const rows = contents(definition!.data) as Record<string, unknown>[];
      expect(rows).toHaveLength(8);
      for (const library of Object.values(theirs.libraries)) {
        const { code } = library.charts[chart];
        const missing = rows.flatMap(row => Object.values(row)).filter(v => !literal(code, v));
        expect(missing).toEqual([]);
      }
    },
  );

  test('a value matches only as a whole literal', () => {
    expect(literal("x: '#f97316', y: 1.73", 73)).toBe(false);
    expect(literal('[186, 73, 209]', 73)).toBe(true);
    expect(literal("{ date: '2026-01-05' }", '2026-01-05')).toBe(true);
  });
});

describe('migration-snippets.mjs', () => {
  const dirs: string[] = [];
  const tempDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'swiftplot-migration-'));
    dirs.push(dir);
    return dir;
  };
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  const git = (dir: string, ...args: string[]) => {
    const out = spawnSync(
      'git',
      ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args],
      { encoding: 'utf8' },
    );
    if (out.status !== 0) throw new Error(out.stderr);
    return out.stdout.trim();
  };
  const lockfile = Object.entries({ 'chart.js': '4.6.1', recharts: '3.10.1(react@19.3.1)' })
    .map(([name, version]) => `      ${name}:\n        specifier: ^1.0.0\n        version: ${version}\n`)
    .join('');
  const files = (): Record<string, string> => ({
    'pnpm-lock.yaml': `importers:\n\n  apps/bench:\n    dependencies:\n${lockfile}\n  other:\n`,
    ...Object.fromEntries(
      Object.entries(LIBRARIES).flatMap(([id, { extension }]) =>
        CHARTS.map(chart => [`apps/bench/src/migration/${id}/${chart}.${extension}`, `// ${id} ${chart}\n`]),
      ),
    ),
  });
  const commit = (dir: string, content: Record<string, string>) => {
    for (const [path, text] of Object.entries(content)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'snippets');
    return git(dir, 'rev-parse', 'HEAD');
  };
  const repo = () => {
    const dir = tempDir();
    git(dir, 'init', '-q');
    return dir;
  };

  test('reads every snippet and the locked versions at a commit on origin/main', () => {
    const dir = repo();
    const sha = commit(dir, files());
    git(dir, 'update-ref', 'refs/remotes/origin/main', sha);
    const out = snippets({ dir, commit: sha });
    expect(out.commit).toBe(sha);
    expect(out.libraries.chartjs.version).toBe('4.6.1');
    expect(out.libraries.recharts.version).toBe('3.10.1');
    expect(out.libraries.recharts.charts['stacked-bar']).toEqual({
      path: 'apps/bench/src/migration/recharts/stacked-bar.tsx',
      code: '// recharts stacked-bar\n',
    });
    expect(JSON.stringify(snippets({ dir, commit: sha }))).toBe(JSON.stringify(out));
  });

  test('names CHART_BENCH when the directory is missing or not a repository', () => {
    const plain = tempDir();
    for (const dir of [join(plain, 'absent'), plain])
      expect(() => snippets({ dir, commit: COMMIT })).toThrow(`no chart-bench repository at ${dir}`);
  });

  test('refuses a commit that is not on origin/main, and an unknown commit or no origin/main', () => {
    const dir = repo();
    const first = commit(dir, files());
    expect(() => snippets({ dir, commit: first })).toThrow('or no origin/main');
    git(dir, 'update-ref', 'refs/remotes/origin/main', first);
    const second = commit(dir, { 'apps/bench/src/migration/chartjs/line.ts': '// changed\n' });
    expect(() => snippets({ dir, commit: second })).toThrow(`${second} is not on origin/main`);
    expect(() => snippets({ dir, commit: COMMIT })).toThrow(`has no commit ${COMMIT}`);
  });

  test('refuses a snippet that is empty or absent at the commit', () => {
    const path = 'apps/bench/src/migration/chartjs/area.ts';
    const absent = files();
    delete absent[path];
    for (const content of [{ ...files(), [path]: '' }, absent]) {
      const dir = repo();
      const sha = commit(dir, content);
      git(dir, 'update-ref', 'refs/remotes/origin/main', sha);
      expect(() => snippets({ dir, commit: sha })).toThrow(`${path} is missing or empty at ${sha}`);
    }
  });

  describe('problems()', () => {
    const line = 'apps/bench/src/migration/chartjs/line.ts';
    const pinned = () => {
      const dir = repo();
      const pin = commit(dir, files());
      git(dir, 'update-ref', 'refs/remotes/origin/main', pin);
      return { dir, pin, text: written(snippets({ dir, commit: pin })) };
    };
    const later = (dir: string, content: Record<string, string>) => {
      const sha = commit(dir, content);
      git(dir, 'update-ref', 'refs/remotes/origin/main', sha);
      return sha;
    };
    const FILE = 'theirs.json is not what the script writes';
    const DRIFT = 'chart-bench main has drifted';

    test(
      'finds none at the pin, nor after a later commit on main with the same libraries',
      { timeout: 60_000 },
      () => {
        const { dir, pin, text } = pinned();
        expect(problems({ dir, commit: pin, text })).toEqual([]);
        const lockfile = `${files()['pnpm-lock.yaml']}    dependencies:\n      chart.js:\n        specifier: ^3.0.0\n        version: 3.9.1\n`;
        later(dir, { 'README.md': 'new\n', 'pnpm-lock.yaml': lockfile });
        expect(problems({ dir, commit: pin, text })).toEqual([]);
      },
    );

    test('names the file for a hand edit, and for a pin moved without it', () => {
      const { dir, pin, text } = pinned();
      for (const edited of [text.replace('// chartjs line', '// chartjs  line'), text.trimEnd(), ''])
        expect(problems({ dir, commit: pin, text: edited })).toEqual([expect.stringContaining(FILE)]);
      const next = later(dir, { 'README.md': 'new\n' });
      expect(problems({ dir, commit: next, text })).toEqual([expect.stringContaining(FILE)]);
    });

    test('names the drift for code or a version changed on main', () => {
      const changes = {
        chartjs: { [line]: '// changed\n' },
        recharts: { 'pnpm-lock.yaml': files()['pnpm-lock.yaml']!.replace('3.10.1', '3.11.3') },
      };
      for (const [id, change] of Object.entries(changes)) {
        const { dir, pin, text } = pinned();
        later(dir, change);
        expect(problems({ dir, commit: pin, text })).toEqual([expect.stringContaining(DRIFT)]);
        expect(problems({ dir, commit: pin, text })[0]).toContain(`(${id} changed)`);
      }
    });

    test('names the drift for a snippet emptied on main, and both where the file is wrong too', () => {
      const { dir, pin, text } = pinned();
      later(dir, { [line]: '' });
      const drift = expect.stringMatching(new RegExp(`^${DRIFT}.*${line} is missing or empty`));
      expect(problems({ dir, commit: pin, text })).toEqual([drift]);
      expect(problems({ dir, commit: pin, text: '' })).toEqual([expect.stringContaining(FILE), drift]);
    });

    test('still refuses a pin that is not on origin/main', () => {
      const { dir, text } = pinned();
      const local = commit(dir, { [line]: '// local\n' });
      expect(() => problems({ dir, commit: local, text })).toThrow(`${local} is not on origin/main`);
    });
  });

  test.each([{ args: [] }, { args: ['--check'] }])(
    'run with a bad CHART_BENCH, exits 1 with the message and leaves theirs.json alone ($args)',
    ({ args }) => {
      const before = readFileSync(new URL('../src/migrations/theirs.json', import.meta.url), 'utf8');
      const dir = join(tempDir(), 'absent');
      const out = spawnSync(
        process.execPath,
        [fileURLToPath(new URL('../scripts/migration-snippets.mjs', import.meta.url)), ...args],
        {
          encoding: 'utf8',
          env: { ...process.env, CHART_BENCH: dir },
        },
      );
      expect(out.status).toBe(1);
      expect(out.stderr).toContain(`migration-snippets: no chart-bench repository at ${dir}`);
      expect(readFileSync(new URL('../src/migrations/theirs.json', import.meta.url), 'utf8')).toBe(before);
    },
  );
});

describe('the migration data', () => {
  const guides = new URL('../src/content/guides/', import.meta.url);
  const mdx = (id: string) => readFileSync(new URL(`from-${id}.mdx`, guides), 'utf8');

  test('a data file for every from-*.mdx page, and a page for every data file', () => {
    const pages = readdirSync(guides)
      .filter(f => /^from-.+\.mdx$/.test(f))
      .map(f => f.slice('from-'.length, -'.mdx'.length));
    expect(pages.toSorted()).toEqual(migrations.map(m => m.id).toSorted());
  });

  test.each(migrations)(
    '$id: each chart has its own h2 and component on the page, and draws an example',
    m => {
      expect(m.charts.map(c => c.id).toSorted()).toEqual(CHARTS);
      for (const chart of m.charts) {
        expect(mdx(m.id)).toContain(
          `\n## ${chart.title}\n\n<MigrationChart migration={${m.id}} chart="${chart.id}" />\n`,
        );
        expect(lookup(chart.ours)?.id, chart.ours).toBe(chart.ours);
      }
    },
  );

  /** A path the reference of the chart does not have: the whole path where its first segment has entries of its own, as the axes do, else the first segment. */
  const unresolved = (chart: ChartName, paths: string[]) => {
    const names = reference[chart].map(e => e.name);
    return paths.filter(path => {
      const head = path.split('.')[0]!;
      return !names.includes(names.some(n => n.startsWith(`${head}.`)) ? path : head);
    });
  };

  test.each(migrations)(
    '$id: every swiftplot prop of the option table is in the reference of its chart',
    m => {
      for (const { chart, rows } of m.options)
        expect(
          unresolved(
            chart,
            rows.flatMap(row => row.ours || []),
          ),
          chart,
        ).toEqual([]);
    },
  );

  test.each(migrations)(
    '$id: no empty mapping, a reason for every "not needed", and no stray backtick',
    m => {
      for (const { rows } of m.options)
        for (const row of rows) {
          expect(row.ours, row.theirs).not.toEqual([]);
          if (row.ours === false) expect(row.note, row.theirs).toBeTruthy();
        }
      const texts = [m.intro, ...m.gaps, ...m.options.flatMap(o => o.rows.flatMap(r => r.note ?? []))];
      for (const text of texts)
        expect(
          prose(text).filter(p => !p.code && p.text.includes('`')),
          text,
        ).toEqual([]);
    },
  );

  test.each(CHARTS as MigrationChartId[])(
    "chartjs: the reshape of %s turns the snippet's labels and datasets into the rows swiftplot draws",
    chart => {
      const pair = migrations.find(m => m.id === 'chartjs')!.charts.find(c => c.id === chart)!;
      expect(pair.reshape).toBeTruthy();
      let config: { data?: unknown } = {};
      const Chart = function (_canvas: unknown, c: typeof config) {
        config = c;
      };
      const body = theirs.libraries.chartjs.charts[chart].code
        .replace(/^(import|Chart\.register)[\s\S]*?;$/gm, '')
        .replace("querySelector('canvas')!", "querySelector('canvas')");
      runInNewContext(body, { Chart, document: { querySelector: () => null } });
      expect(config.data).toBeDefined();
      const rows: unknown = runInNewContext(`${pair.reshape}\nrows`, { data: config.data });
      expect(rows).toEqual(contents(lookup(pair.ours)!.data));
    },
  );

  test('a path resolves by its first segment, or whole where that segment has entries of its own', () => {
    expect(unresolved('barChart', ['stack', 'yAxis.format', 'legend.toggle', 'xAxis'])).toEqual([]);
    expect(unresolved('barChart', ['yAxis.scale', 'curve', 'nope.toggle', ''])).toEqual([
      'yAxis.scale',
      'curve',
      'nope.toggle',
      '',
    ]);
  });
});

describe('what a literal port must be told', () => {
  const page = (id: string) => migrations.find(m => m.id === id)!;
  const row = (id: string, chart: string, theirs: string) =>
    page(id)
      .options.find(o => o.chart === chart)!
      .rows.find(r => r.theirs === theirs)!;

  test('rows with a text field the chart does not name throw, and both pages say so', () => {
    const rows = [{ month: 'Jan', desktop: 186, mobile: 80, id: 'a1' }];
    expect(() => assign(source(rows), { x: 'month', y: ['desktop', 'mobile'] }, 'xy', 'lineChart')).toThrow(
      '"id" is text',
    );
    expect(page('recharts').intro).toContain('has to be left out of the rows');
    expect(row('chartjs', 'lineChart', 'parsing').note).toContain('has to be left out of the rows');
  });

  test('Chart.js: a millisecond timestamp needs a Date for a time axis, and datasets with their own x are reshaped', () => {
    const ms = Date.UTC(2026, 0, 5);
    expect(assign(source([{ t: ms, v: 1 }]), { x: 't', y: 'v' }, 'xy', 'lineChart').x.kind).toBe('number');
    expect(assign(source([{ t: new Date(ms), v: 1 }]), { x: 't', y: 'v' }, 'xy', 'lineChart').x.kind).toBe(
      'time',
    );
    expect(row('chartjs', 'lineChart', "scales.x.type: 'time'").note).toContain('turn each into a `Date`');

    const datasets = [
      {
        label: 'a',
        data: [
          { x: 1, y: 3 },
          { x: 2, y: 4 },
        ],
      },
      { label: 'b', data: [{ x: 1.5, y: 5 }] },
    ];
    const long = datasets.flatMap(d => d.data.map(point => ({ ...point, series: d.label })));
    const joined = assign(source(long), { x: 'x', y: 'y', series: 'series' }, 'xy', 'lineChart');
    expect(joined.ys.map(s => s.name)).toEqual(['a', 'b']);
    const merged = assign(
      source([
        { x: 1, a: 3 },
        { x: 1.5, b: 5 },
        { x: 2, a: 4 },
      ]),
      { x: 'x', y: ['a', 'b'] },
      'xy',
      'lineChart',
    );
    expect(merged.ys.map(s => s.name)).toEqual(['a', 'b']);
    const note = row('chartjs', 'lineChart', 'parsing').note;
    expect(note).toContain(
      "`{ ...point, series: dataset.label }` for every point of every dataset with `series: 'series'`",
    );
    expect(note).toContain('leaves a gap');

    const same = datasets.map(d => ({ ...d, label: 'Sales' }));
    const byLabel = same.flatMap(d => d.data.map(point => ({ ...point, series: d.label })));
    expect(assign(source(byLabel), { x: 'x', y: 'y', series: 'series' }, 'xy', 'lineChart').ys).toHaveLength(
      1,
    );
    const unlabelled = [datasets[0], { data: datasets[1].data }].flatMap(d =>
      d.data.map(point => ({ ...point, series: (d as { label?: string }).label })),
    );
    expect(
      assign(source(unlabelled), { x: 'x', y: 'y', series: 'series' }, 'xy', 'lineChart').ys.map(s => s.name),
    ).toEqual(['a']);
    const byIndex = same.flatMap((d, i) => d.data.map(point => ({ ...point, series: String(i) })));
    expect(
      assign(source(byIndex), { x: 'x', y: 'y', series: 'series' }, 'xy', 'lineChart').ys.map(s => s.name),
    ).toEqual(['0', '1']);
    expect(note).toContain('name each dataset by its index, `String(i)`');
  });

  test('a dash per series maps to dashes, and margin warns that it holds the labels', () => {
    expect(row('recharts', 'lineChart', '<Line strokeDasharray>').ours).toEqual(['dash', 'dashes']);
    expect(row('chartjs', 'lineChart', 'datasets[].borderDash').ours).toEqual(['dash', 'dashes']);
    expect(row('recharts', 'lineChart', '<LineChart margin>').note).toContain('holds the axis labels');
    expect(row('chartjs', 'lineChart', 'layout.padding').note).toContain('holds the axis labels');
  });

  test('Recharts: the zero of its y axis, its shared bar tooltip and reversed axes are named', () => {
    const domain = row('recharts', 'lineChart', '<YAxis domain>').note!;
    expect(domain).toContain("`[0, 'nice']` keeps the zero when no value is below zero");
    expect(domain).toContain('With any value below zero leave `domain` out');
    expect(row('recharts', 'barChart', '<Tooltip />').ours).toEqual(['tooltip']);
    expect(row('recharts', 'barChart', '<Tooltip />').note).toMatch(/^On by default\. /);
    expect(row('recharts', 'barChart', '<Tooltip />').note).toContain('lists every bar of the category');
    expect(page('recharts').gaps.join('\n')).toContain('(`reversed`)');
  });

  test("Chart.js: rotation flips its sign, a unit outside swiftplot's is left out, a nested key is a function", () => {
    expect(row('chartjs', 'lineChart', 'scales.x.ticks.minRotation').note).toContain(
      '`minRotation: 45` is `rotate: -45`',
    );
    expect(row('chartjs', 'lineChart', 'scales.x.time.unit').note).toContain(
      "leave it out for `'week'` and `'quarter'`",
    );
    expect(row('chartjs', 'lineChart', 'parsing').note).toContain(
      "{ field: (row) => row.metrics?.sales, label: 'Sales' }",
    );
    expect(row('recharts', 'lineChart', '<Line dataKey>').note).toContain(
      "{ field: (row) => row.sales?.eu, label: 'sales.eu' }",
    );
  });

  test('per-series styles are a gap of the easy charts only, with plot() named', () => {
    for (const id of ['recharts', 'chartjs'])
      expect(page(id).gaps.find(g => g.includes('for the whole chart'))).toContain(
        'the explicit API, `plot()`, sets them per mark',
      );
  });

  test('Chart.js: plain JavaScript needs a height, the wrappers fall back to 300 px', () => {
    expect(row('chartjs', 'lineChart', 'maintainAspectRatio').note).toMatch(
      /plain JavaScript.*draws nothing/,
    );
  });
});
