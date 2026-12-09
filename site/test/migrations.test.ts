import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { CHARTS, COMMIT, GENERATED, LIBRARIES, snippets } from '../scripts/migration-snippets.mjs';
import { examples, unlisted } from '../src/examples/index';
import { contents } from '../src/examples/tree';
import type { MigrationChartId, Theirs } from '../src/migrations/types';
import theirsJson from '../src/migrations/theirs.json';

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
    async chart => {
      const id = `migrate-${chart}`;
      const definition = examples.get(id) ?? unlisted.find(e => e.id === id);
      expect(definition?.id).toBe(id);
      expect((await import(`../src/examples/${id}.ts`)).default).toBe(definition);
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

  test('run with a bad CHART_BENCH, exits 1 with the message and leaves theirs.json alone', () => {
    const before = readFileSync(new URL('../src/migrations/theirs.json', import.meta.url), 'utf8');
    const dir = join(tempDir(), 'absent');
    const out = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../scripts/migration-snippets.mjs', import.meta.url))],
      {
        encoding: 'utf8',
        env: { ...process.env, CHART_BENCH: dir },
      },
    );
    expect(out.status).toBe(1);
    expect(out.stderr).toContain(`migration-snippets: no chart-bench repository at ${dir}`);
    expect(readFileSync(new URL('../src/migrations/theirs.json', import.meta.url), 'utf8')).toBe(before);
  });
});
