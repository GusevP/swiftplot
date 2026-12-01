// @vitest-environment jsdom
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { generateText } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import Ajv2020 from 'ajv/dist/2020';
import { act, createElement as h, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import schema from '../../packages/core/schema.json';
import { ChartPart, showChart } from './recipes/ai-sdk';
import { catalog, registry } from './recipes/json-render';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const recipes = { 'json-render': 'json-render.tsx', 'ai-sdk': 'ai-sdk.tsx' };
const kinds = { LineChart: 'line', AreaChart: 'area', BarChart: 'bar', PieChart: 'pie' } as const;
type Json = { [key: string]: unknown };
const defs = schema.$defs as Record<string, Json>;
const validate = new Ajv2020().compile(schema);

const rows = [
  { month: 'January', sales: 120 },
  { month: 'February', sales: 180 },
];
const examples: Record<keyof typeof kinds, { valid: Json; invalid: Json }> = {
  LineChart: {
    valid: { data: rows, x: 'month', y: 'sales', curve: 'smooth' },
    invalid: { data: rows, curve: 'wavy' },
  },
  AreaChart: {
    valid: { data: rows, x: 'month', y: ['sales'], stack: true },
    invalid: { data: rows, stack: 'yes' },
  },
  BarChart: {
    valid: { data: rows, x: 'month', y: 'sales', height: 240 },
    invalid: { data: rows, colour: 'red' },
  },
  PieChart: { valid: { data: rows, label: 'month', value: 'sales' }, invalid: { label: 'month' } },
};

const zodOf = (name: keyof typeof kinds) => catalog.data.components[name].props;

/** Every `properties` object of a $defs entry: its own and those of its anyOf branches. */
function propertySets(def: Json): Json[] {
  const branches = (def.anyOf ?? []) as Json[];
  return [def, ...branches].flatMap(d => (d.properties ? [d.properties as Json] : []));
}

function enums(node: unknown): unknown[] {
  if (!node || typeof node !== 'object') return [];
  const own = Array.isArray((node as Json).enum) ? ((node as Json).enum as unknown[]) : [];
  return [...own, ...Object.values(node).flatMap(enums)];
}

function render(element: ReactElement) {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  act(() => root.render(element));
  return { el, unmount: () => act(() => root.unmount()) };
}

test(
  'each guide shows its recipe file as it is, and the recipes type-check against the pinned versions',
  { timeout: 120_000 },
  () => {
    for (const [guide, file] of Object.entries(recipes)) {
      const mdx = readFileSync(join(import.meta.dirname, `../src/content/guides/${guide}.mdx`), 'utf8');
      const fences = [...mdx.matchAll(/^```tsx\n([\s\S]*?)^```$/gm)].map(([, source]) => source);
      expect(fences, guide).toContain(readFileSync(join(import.meta.dirname, 'recipes', file), 'utf8'));
    }

    const root = join(import.meta.dirname, '../.recipes-check/');
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    writeFileSync(
      `${root}control.ts`,
      "import { catalog } from '../test/recipes/json-render';\nimport { showChart } from '../test/recipes/ai-sdk';\ncatalog.nope;\nshowChart.nope;\n",
    );
    writeFileSync(
      `${root}tsconfig.json`,
      JSON.stringify({
        extends: '../../tsconfig.base.json',
        compilerOptions: {
          jsx: 'react-jsx',
          resolveJsonModule: true,
          paths: {
            'swiftplot/element': ['../../packages/core/src/element/index.ts'],
            'swiftplot/schema.json': ['../../packages/core/schema.json'],
            '@swiftplot/react': ['../../packages/react/src/index.ts'],
          },
        },
        include: ['control.ts', ...Object.values(recipes).map(file => `../test/recipes/${file}`)],
      }),
    );
    const run = spawnSync(
      process.execPath,
      [createRequire(import.meta.url).resolve('typescript/bin/tsc'), '-p', root, '--pretty', 'false'],
      {
        encoding: 'utf8',
      },
    );
    const output = run.stdout + run.stderr;
    const errors = [...output.matchAll(/^(.+?)\((\d+),\d+\): error TS\d+/gm)].map(
      ([, file, line]) => `${file}:${line}`,
    );
    expect(errors, output).toEqual(['.recipes-check/control.ts:3', '.recipes-check/control.ts:4']);
  },
);

describe('the json-render entries', () => {
  test.each(Object.entries(kinds))(
    '%s takes only props of $defs/%s, with enum values it has',
    (name, kind) => {
      const props = z.toJSONSchema(zodOf(name as keyof typeof kinds)) as Json;
      const sets = propertySets(defs[kind]!);
      for (const [prop, shape] of Object.entries(props.properties as Json)) {
        const owned = sets.filter(s => prop in s).map(s => s[prop]);
        expect(owned, prop).not.toEqual([]);
        const allowed = new Set(owned.flatMap(enums));
        for (const value of enums(shape)) expect(allowed, `${prop}: ${String(value)}`).toContain(value);
      }
      const required = (props.required ?? []) as string[];
      for (const prop of (defs[kind]!.required ?? []) as string[]) expect(required).toContain(prop);
    },
  );

  test.each(Object.entries(kinds))(
    '%s: a valid example is a %s chart, an invalid one is rejected',
    (name, kind) => {
      const { valid, invalid } = examples[name as keyof typeof kinds];
      const props = zodOf(name as keyof typeof kinds);
      const spec = { chart: kind, props: props.parse(valid) };
      expect(validate(spec), JSON.stringify(validate.errors)).toBe(true);
      expect(props.safeParse(invalid).success).toBe(false);
    },
  );
});

test('the json-render registry draws a chart of the spec it is given', () => {
  const spec = {
    root: 'chart',
    elements: { chart: { type: 'BarChart', props: { ...examples.BarChart.valid }, children: [] } },
  };
  const r = render(h(JSONUIProvider, { registry, children: h(Renderer, { spec, registry }) }));
  expect(r.el.textContent).toContain('January');
  r.unmount();
});

test('the AI SDK message part draws the chart of the tool output', () => {
  const spec = { chart: 'bar', props: { data: rows, x: 'month', y: 'sales', width: 300, height: 200 } };
  const r = render(
    h(ChartPart, {
      part: { toolCallId: '1', state: 'output-available', input: spec, output: spec },
    }),
  );
  expect(r.el.textContent).toContain('February');
  r.unmount();
});

describe('the AI SDK tool', () => {
  const call = async (input: unknown) => {
    const model = new MockLanguageModelV4({
      doGenerate: {
        content: [
          { type: 'tool-call', toolCallId: '1', toolName: 'showChart', input: JSON.stringify(input) },
        ],
        finishReason: { unified: 'tool-calls', raw: undefined },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      },
    });
    const result = await generateText({ model, prompt: 'chart it', tools: { showChart } });
    return result.steps[0]!.content;
  };

  test('runs on a valid spec, handing it back as its output', async () => {
    const spec = { chart: 'line', props: { data: rows, x: 'month', y: 'sales' } };
    expect(await call(spec)).toContainEqual(expect.objectContaining({ type: 'tool-result', output: spec }));
  });

  test('rejects a spec with a prop the chart does not have, naming it', async () => {
    const content = await call({ chart: 'line', props: { data: rows, colour: 'red' } });
    const error = content.find(part => part.type === 'tool-error');
    expect(String(error && error.error)).toContain('colour');
    expect(content.some(part => part.type === 'tool-result')).toBe(false);
  });
});
