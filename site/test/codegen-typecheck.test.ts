import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { code, defaults, signature } from '../src/codegen/index';
import { text } from '../src/codegen/tokens';
import {
  chartNames,
  checkedStates,
  example,
  type EasyExample,
  type Example,
  type State,
} from '../src/examples/define';
import { examples, scripted, unlisted } from '../src/examples/index';
import { scriptedCode } from '../src/examples/scripted/code';
import { chartPages, composed } from '../src/examples/pages';
import { contents } from '../src/examples/tree';
import { reference } from '../src/reference/index';
import { storyExamples, storyScripted } from '../src/stories/index';
import type { Framework } from '../src/scripts/preferences';
import { definitions } from './plot-definitions';

const root = fileURLToPath(new URL('../.codegen-check/', import.meta.url));
const guide = readFileSync(new URL('../src/content/guides/getting-started.mdx', import.meta.url), 'utf8');
const bin = createRequire(import.meta.url);
const extensions: Record<Framework, string> = { js: '.js', react: '.react.tsx', vue: '.vue' };

const paths = {
  swiftplot: ['../../packages/core/src/index.ts'],
  'swiftplot/charts': ['../../packages/core/src/charts/index.ts'],
  'swiftplot/element': ['../../packages/core/src/element/index.ts'],
  'swiftplot/element/all': ['../../packages/core/src/element/all.ts'],
  'swiftplot/geometry': ['../../packages/core/src/geometry.ts'],
  'swiftplot/loupe': ['../../packages/core/src/loupe.ts'],
  'swiftplot/navigator': ['../../packages/core/src/navigator.ts'],
  'swiftplot/notes': ['../../packages/core/src/notes.ts'],
  'swiftplot/sync': ['../../packages/core/src/syncing.ts'],
  'swiftplot/text': ['../../packages/core/src/endText.ts'],
  '@swiftplot/react': ['../../packages/react/src/index.ts'],
  '@swiftplot/vue': ['../../packages/vue/src/index.ts'],
  '@swiftplot/react/bare': ['../../packages/react/src/bare.ts'],
  '@swiftplot/vue/bare': ['../../packages/vue/src/bare.ts'],
};

const written = new Map<string, string>();
function put(name: string, source: string) {
  expect(written.get(name) ?? source, `two definitions write different ${name}`).toBe(source);
  written.set(name, source);
  writeFileSync(`${root}${name}`, source);
}

function write(definition: Example, name: string, state: State): string[] {
  put(definition.data.file, JSON.stringify(contents(definition.data)));
  const shown = definition.kind === 'plot' ? {} : defaults(reference[definition.chart]);
  return (Object.entries(extensions) as [Framework, string][]).map(([fw, extension]) => {
    const source = text(code(fw, definition, state, shown));
    put(`${name}${extension}`, source);
    return source;
  });
}

/** Writes a hand-written story chart's three files into a directory of their own with only the files it names, so a file it imports without naming does not resolve. */
function stage(
  id: string,
  files: readonly { file: string; value: unknown }[],
  code: Record<Framework, string>,
) {
  mkdirSync(`${root}story--${id}`);
  for (const { file, value } of files) put(`story--${id}/${file}`, JSON.stringify(value));
  for (const [fw, extension] of Object.entries(extensions) as [Framework, string][])
    put(`story--${id}/chart${extension}`, code[fw]);
}

function check(script: string, project: string) {
  const run = spawnSync(process.execPath, [bin.resolve(script), '-p', project, '--pretty', 'false'], {
    cwd: root,
    encoding: 'utf8',
  });
  const output = run.stdout + run.stderr;
  expect({ error: run.error, signal: run.signal, status: run.status }, output).toEqual({
    error: undefined,
    signal: null,
    status: 2,
  });
  const errors = [...output.matchAll(/^(?:(.+?)\((\d+,\d+)\): )?.*\berror TS\d+.*$/gm)];
  return { output, at: errors.map(([line, file, at]) => (file ? `${file}:${at}` : line)) };
}

test(
  'every example and story chart snippet typechecks in every checked state, and a wrong prop, or a story file imported but not named, is reported where it is',
  { timeout: 120_000 },
  () => {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    for (const e of [...examples.values(), ...unlisted, ...definitions, ...storyExamples])
      checkedStates(e.switches).forEach((state, i) => write(e, `${e.id}--${i}`, state));
    for (const { id } of chartPages.flatMap(p => p.members)) {
      const { definition } = composed(examples.get(id)!);
      checkedStates(definition.switches).forEach((state, i) => write(definition, `${id}--page-${i}`, state));
    }
    for (const s of scripted)
      for (const [fw, extension] of Object.entries(extensions) as [Framework, string][])
        put(`scripted--${s.id}${extension}`, scriptedCode[s.id]![fw]);
    for (const { chart, files, code } of storyScripted) stage(chart.id, files, code);
    const importing = (imports: string) => ({
      js: `${imports}\nexport const all = [...named, ...rows];\n`,
      react: `${imports}\nexport const Chart = () => <p>{[...named, ...rows].length}</p>;\n`,
      vue: `<script setup lang="ts">\n${imports}</script>\n\n<template>{{ [...named, ...rows] }}</template>\n`,
    });
    stage(
      'control-other',
      [{ file: 'other-story.json', value: [2] }],
      importing("import named from './other-story.json';\nconst rows = named;\n"),
    );
    stage(
      'control',
      [{ file: 'control-story.json', value: [1] }],
      importing('import named from \'./control-story.json\';\nimport rows from "./other-story.json";\n'),
    );
    const unnamedAt = (fw: Framework) => {
      const lines = written.get(`story--control/chart${extensions[fw]}`)!.split('\n');
      const line = lines.findIndex(l => l.includes('other-story'));
      return `story--control/chart${extensions[fw]}:${line + 1},${lines[line]!.indexOf('"./other-story') + 1}`;
    };
    for (const chart of [...chartNames, 'plot'] as const)
      put(`signature--${chart}.vue`, text(signature('vue', chart)));
    put('rows.json', JSON.stringify([{ name: 'a', day: '2026-11-01', value: 1 }]));
    const fences = [...guide.matchAll(/^```(js|tsx|vue)\n([\s\S]*?)^```$/gm)];
    expect(fences.map(([, lang]) => lang)).toEqual(['js', 'tsx', 'vue']);
    for (const [, lang, source] of fences) put(`guide--getting-started.${lang}`, source!);
    const overlays = readFileSync(
      new URL('../src/content/guides/react-and-vue.mdx', import.meta.url),
      'utf8',
    );
    const cards = [...overlays.matchAll(/^```(tsx|vue)\n([\s\S]*?)^```$/gm)].filter(([, , source]) =>
      source!.includes('beside('),
    );
    expect(cards.map(([, lang]) => lang)).toEqual(['tsx', 'vue']);
    for (const [, lang, source] of cards) put(`guide--react-and-vue.${lang}`, source!);
    const lineZoom = examples.get('line-zoom')!;
    const control = write(
      example({ ...(lineZoom as EasyExample), id: 'control', props: { curve: 'wavy' }, switches: [] }),
      'control',
      {},
    );
    const [js, react, vue] = control.map(source => {
      const lines = source.split('\n');
      const line = lines.findIndex(l => l.includes('wavy'));
      return `${line + 1},${lines[line]!.indexOf('curve') + 1}`;
    });

    const base = { extends: '../../tsconfig.base.json', compilerOptions: { paths, resolveJsonModule: true } };
    writeFileSync(
      `${root}tsconfig.json`,
      JSON.stringify({
        ...base,
        compilerOptions: { ...base.compilerOptions, allowJs: true, checkJs: true, jsx: 'react-jsx' },
        include: ['*.js', '*.tsx', 'story--*/*.js', 'story--*/*.tsx'],
      }),
    );
    writeFileSync(
      `${root}tsconfig.vue.json`,
      JSON.stringify({ ...base, include: ['*.vue', 'story--*/*.vue'] }),
    );

    const scripts = check('typescript/bin/tsc', 'tsconfig.json');
    expect(scripts.at, scripts.output).toEqual([
      `control.js:${js}`,
      `control.react.tsx:${react}`,
      unnamedAt('js'),
      unnamedAt('react'),
    ]);
    const templates = check('vue-tsc/bin/vue-tsc.js', 'tsconfig.vue.json');
    expect(templates.at, templates.output).toEqual([`control.vue:${vue}`, unnamedAt('vue')]);
  },
);
