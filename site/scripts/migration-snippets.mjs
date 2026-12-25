import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lockedVersion } from '../../scripts/check-tarballs.mjs';

export const COMMIT = 'f70ae85e8cc442e4af7f567e259a6ad211d65b88';
const MAIN = 'refs/remotes/origin/main';
const DIR = 'apps/bench/src/migration';
export const LIBRARIES = {
  chartjs: { package: 'chart.js', extension: 'ts' },
  recharts: { package: 'recharts', extension: 'tsx' },
};
export const CHARTS = ['area', 'line', 'stacked-bar'];
export const GENERATED = 'by node site/scripts/migration-snippets.mjs from chart-bench; do not edit';
const OUT = fileURLToPath(new URL('../src/migrations/theirs.json', import.meta.url));

export function snippets({ dir, commit }) {
  const git = args => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 256 << 20 });
  if (!existsSync(dir) || git(['rev-parse', '--git-dir']).status !== 0)
    throw new Error(`no chart-bench repository at ${dir}: clone gusevp/chart-bench there or set CHART_BENCH`);
  const onMain = git(['merge-base', '--is-ancestor', commit, MAIN]).status;
  if (onMain === 1) throw new Error(`${commit} is not on origin/main of ${dir}: push chart-bench main first`);
  if (onMain !== 0) throw new Error(`${dir} has no commit ${commit} or no origin/main: run git fetch there`);
  const show = path => {
    const out = git(['show', `${commit}:${path}`]);
    if (out.status !== 0 || !out.stdout.trim())
      throw new Error(`${path} is missing or empty at ${commit} in ${dir}`);
    return out.stdout;
  };
  const lockfile = show('pnpm-lock.yaml');
  return {
    generated: GENERATED,
    commit,
    libraries: Object.fromEntries(
      Object.entries(LIBRARIES).map(([id, { package: name, extension }]) => [
        id,
        {
          version: lockedVersion(lockfile, 'apps/bench', name),
          charts: Object.fromEntries(
            CHARTS.map(chart => {
              const path = `${DIR}/${id}/${chart}.${extension}`;
              return [chart, { path, code: show(path) }];
            }),
          ),
        },
      ]),
    ),
  };
}

export const written = out => JSON.stringify(out, null, 2) + '\n';

const librariesOnMain = dir => {
  try {
    return { now: snippets({ dir, commit: MAIN }).libraries };
  } catch (error) {
    return { why: error.message };
  }
};

/** What is wrong with `text`, the content of theirs.json: nothing, or a line for the file and one for the pin. */
export function problems({ dir, commit, text }) {
  const pinned = snippets({ dir, commit });
  const found = [];
  if (text !== written(pinned))
    found.push(
      `theirs.json is not what the script writes at ${commit} (edited by hand, or COMMIT moved without it): run node site/scripts/migration-snippets.mjs`,
    );
  const { now, why } = librariesOnMain(dir);
  const moved = Object.keys(LIBRARIES).filter(
    id => JSON.stringify(now?.[id]) !== JSON.stringify(pinned.libraries[id]),
  );
  if (moved.length)
    found.push(
      `chart-bench main has drifted from ${commit} (${why ?? `${moved.join(', ')} changed`}): move COMMIT, run node site/scripts/migration-snippets.mjs, check the rows and gaps in site/src/migrations/ against the release notes of a library whose version moved, then run pnpm --filter swiftplot-site migrations:llms`,
    );
  return found;
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const dir = resolve(
      process.env.CHART_BENCH || fileURLToPath(new URL('../../../chart-bench', import.meta.url)),
    );
    if (process.argv[2] === '--check') {
      const found = problems({ dir, commit: COMMIT, text: readFileSync(OUT, 'utf8') });
      if (found.length) throw new Error(found.join('\nmigration-snippets: '));
      console.log(`theirs.json is chart-bench ${COMMIT}, and its main has the same libraries`);
    } else {
      writeFileSync(OUT, written(snippets({ dir, commit: COMMIT })));
      console.log(`wrote ${OUT} from chart-bench ${COMMIT}`);
    }
  } catch (error) {
    console.error(`migration-snippets: ${error.message}`);
    process.exitCode = 1;
  }
}
