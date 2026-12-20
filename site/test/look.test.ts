// @vitest-environment jsdom
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { LineChart } from '@swiftplot/react';
import { act, createElement as h, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { light, whenSettled } from 'swiftplot';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import schema from '../../packages/core/schema.json';
import { chartNames, type ChartName } from '../src/examples/define';
import { coreFiles, reference } from '../src/reference/index';
import { Tile } from './recipes/tile';

// The marks read Path2D once, as they load: a path that keeps its calls puts each curve in the log.
vi.hoisted(() => {
  class Path {
    ops: unknown[] = [];
    toJSON() {
      return this.ops;
    }
  }
  for (const name of ['moveTo', 'lineTo', 'bezierCurveTo', 'arc', 'rect', 'roundRect', 'closePath'])
    Object.defineProperty(Path.prototype, name, {
      value(this: Path, ...args: unknown[]) {
        this.ops.push([name, ...args]);
      },
    });
  Object.assign(globalThis, { Path2D: Path });
});
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const full = readFileSync(join(import.meta.dirname, '../../llms-full.txt'), 'utf8');
const section = full.split('\n### Changing the look\n')[1]!.split('\n### ')[0]!;
const rows = section
  .split('\n')
  .filter(l => l.startsWith('| ') && !l.startsWith('| Part |'))
  .map(l => l.slice(2, -2).split(' | '));
const ticked = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map(m => m[1]!);

type Json = { [key: string]: unknown };
const defs = schema.$defs as Record<string, Json>;
const jsonProps = (chart: ChartName) => {
  const def = defs[chart.replace(/Chart$/, '')]!;
  return new Set(
    [def, ...((def.anyOf ?? []) as Json[])].flatMap(d => Object.keys((d.properties ?? {}) as Json)),
  );
};
// Not in the schema on purpose: a colour scale and callbacks have no JSON form.
const notJson: Record<string, readonly ChartName[]> = { color: ['heatmapChart'], onHover: chartNames };

test('the default look guide has each of its headings once', () => {
  const guide = readFileSync(join(import.meta.dirname, '../src/content/guides/default-look.mdx'), 'utf8');
  const headings = [...guide.matchAll(/^## (.+)$/gm)].map(m => m[1]!);
  expect(headings.length).toBeGreaterThan(5);
  expect(headings).toEqual([...new Set(headings)]);
});

describe('"Changing the look" in llms-full.txt', () => {
  test('names each prop on charts that have it: in the schema, or on purpose only in the TypeScript props', () => {
    expect(rows.length).toBeGreaterThan(15);
    for (const [part, given, , , on] of rows) {
      const charts = on === 'every chart' ? chartNames : (ticked(on!) as ChartName[]);
      expect(charts.length, part).toBeGreaterThan(0);
      for (const chart of charts) expect(chartNames, part).toContain(chart);
      const props = ticked(given!).filter(t => !t.startsWith('--'));
      expect(props.length, part).toBeGreaterThan(0);
      for (const prop of props) {
        expect(prop, part).toMatch(/^[a-zA-Z0-9]+$/);
        for (const chart of charts) {
          expect(
            reference[chart].map(e => e.name),
            `${chart}.${prop}`,
          ).toContain(prop);
          expect(jsonProps(chart).has(prop), `${chart}.${prop} in the schema`).toBe(
            !notJson[prop]?.includes(chart),
          );
        }
      }
    }
  });

  test('gives the default each prop documents', () => {
    for (const [part, given, left, , on] of rows) {
      const props = ticked(given!).filter(t => !t.startsWith('--'));
      const chart = (on === 'every chart' ? chartNames[0] : ticked(on!)[0]) as ChartName;
      const documented = reference[chart].find(e => e.name === props[0])?.default;
      if (props.length === 1 && left!.startsWith('`') && documented)
        expect(ticked(left!)[0], part).toBe(documented);
    }
  });

  test('names only CSS variables the core reads, and all of the theme and the fonts', () => {
    const expand = (name: string): string[] => {
      const m = /\{([^{}]*)\}/.exec(name);
      return m
        ? m[1]!
            .split(',')
            .flatMap(alt => expand(name.slice(0, m.index) + alt + name.slice(m.index + m[0].length)))
        : [name];
    };
    const prefixes = [
      '',
      ...[
        ...coreFiles['features/fonts.ts']!.split('const VARIABLE')[1]!
          .split('};')[0]!
          .matchAll(/'([a-z-]+)'/g),
      ].map(m => m[1]!),
    ];
    const read = new Set([
      ...Object.keys(light).map(k => `--swiftplot-${k}`),
      ...Array.from({ length: 8 }, (_, i) => `--swiftplot-color-${i + 1}`),
      ...prefixes.flatMap(p => ['weight', 'size', 'style'].map(s => `--swiftplot-${p}font-${s}`)),
      ...Object.values(coreFiles).flatMap(t =>
        [...t.matchAll(/var\((--swiftplot-[a-z-]+)/g)].map(m => m[1]!),
      ),
    ]);
    const named = rows.flatMap(([, given]) =>
      ticked(given!)
        .filter(t => t.startsWith('--'))
        .flatMap(expand),
    );
    for (const name of named) expect(read, name).toContain(name);
    for (const name of read) if (!/^--swiftplot-color-[2-7]$/.test(name)) expect(named, name).toContain(name);
  });

  test("holds the example's three designs as it writes them", () => {
    const page = readFileSync(
      join(import.meta.dirname, '../src/examples/scripted/own-design/chart.js'),
      'utf8',
    );
    const literal = (text: string, from: number) => {
      let depth = 0;
      for (let i = text.indexOf('{', from); ; i++) {
        depth += text[i] === '{' ? 1 : text[i] === '}' ? -1 : 0;
        if (!depth) return text.slice(text.indexOf('{', from), i + 1).replace(/\s+/g, ' ');
      }
    };
    const blocks = [...section.matchAll(/^```ts\n([\s\S]*?)^```$/gm)].map(m => m[1]!);
    expect(blocks).toHaveLength(3);
    ['0.18', 'Tile', 'Night'].forEach((name, i) => {
      const block = blocks[i]!;
      expect(literal(block, block.indexOf('const design = ')), name).toBe(
        literal(page, page.indexOf(`\n  ${name}: {`)),
      );
    });
  });

  test('has code blocks that type-check against the source', { timeout: 120_000 }, () => {
    const root = join(import.meta.dirname, '../.look-check/');
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    const blocks = [...section.matchAll(/^```ts\n([\s\S]*?)^```$/gm)].map(m => m[1]!);
    blocks.forEach((block, i) => writeFileSync(`${root}block-${i}.ts`, block));
    const takes = rows.find(([part]) => part === "The tooltip's text")![3]!;
    expect(takes).toContain(
      '`{ title, value }` on line, area, combo and upright bars, `{ text }` elsewhere, functions',
    );
    const byX = new Set<ChartName>(['lineChart', 'areaChart', 'comboChart', 'barChart']);
    writeFileSync(
      `${root}tooltip.ts`,
      [
        "import * as C from 'swiftplot/charts';",
        'type Tip<K extends keyof typeof C> = Parameters<(typeof C)[K]>[1] extends infer P ? P extends { tooltip?: infer T } ? Exclude<T, boolean | undefined> : never : never;',
        ...chartNames.map(chart =>
          byX.has(chart)
            ? `export const ${chart}: Tip<'${chart}'> = { title: (x: number) => String(x), value: (y: number) => String(y) };`
            : `export const ${chart}: Tip<'${chart}'> = { text: (label: string, x: number, y: number) => \`\${label} \${x} \${y}\` };`,
        ),
        "export const nearestTakesNoTitle: Tip<'pieChart'> = { title: (x: number) => String(x) };",
      ].join('\n'),
    );
    writeFileSync(
      `${root}control.ts`,
      "import { lineChart } from 'swiftplot/charts';\nlineChart(document.body, { data: [1, 2], curve: 'wavy' });\n",
    );
    writeFileSync(
      `${root}tsconfig.json`,
      JSON.stringify({
        extends: '../../tsconfig.base.json',
        compilerOptions: {
          paths: {
            swiftplot: ['../../packages/core/src/index.ts'],
            'swiftplot/charts': ['../../packages/core/src/charts/index.ts'],
          },
        },
        include: ['*.ts'],
      }),
    );
    const run = spawnSync(
      process.execPath,
      [createRequire(import.meta.url).resolve('typescript/bin/tsc'), '-p', root, '--pretty', 'false'],
      { encoding: 'utf8' },
    );
    const output = run.stdout + run.stderr;
    const errors = [...output.matchAll(/^(.+?)\((\d+),\d+\): error TS\d+/gm)].map(
      ([, f, line]) => `${f}:${line}`,
    );
    expect(errors, output).toEqual([
      '.look-check/control.ts:2',
      `.look-check/tooltip.ts:${chartNames.length + 3}`,
    ]);
  });
});

const log: string[] = [];
const drawable = () => {
  beforeEach(() => {
    log.length = 0;
    vi.stubGlobal('CanvasRenderingContext2D', class {});
    const context = (canvas: HTMLCanvasElement) =>
      new Proxy(
        {},
        {
          get: (_, k) =>
            k === 'canvas'
              ? canvas
              : k === 'measureText'
                ? (s: string) => ({
                    width: s.length * 6,
                    actualBoundingBoxAscent: 9,
                    actualBoundingBoxDescent: 3,
                  })
                : (...args: unknown[]) => void log.push(String(k) + JSON.stringify(args)),
          set: (_, k, v) => {
            log.push(`${String(k)}=${String(v)}`);
            return true;
          },
        },
      );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return context(this);
    } as never);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(120);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(32);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });
};

describe('the code blocks of "Changing the look"', () => {
  drawable();
  const blocks = [...section.matchAll(/^```ts\n([\s\S]*?)^```$/gm)].map(m => m[1]!);
  const dir = join(import.meta.dirname, '../.look-check/run/');
  const run = async (name: string, block: string) => {
    mkdirSync(dir, { recursive: true });
    const hosts = [...block.matchAll(/getElementById\('([^']+)'\)/g)].map(m => m[1]!);
    for (const id of new Set(hosts)) document.body.appendChild(document.createElement('div')).id = id;
    writeFileSync(`${dir}${name}.ts`, block);
    await import(/* @vite-ignore */ `${dir}${name}.ts`);
    return [...new Set(hosts)].map(id => document.getElementById(id)!);
  };

  test('builds the charts of each design in the hosts it names', async () => {
    expect(blocks).toHaveLength(3);
    for (const [i, block] of blocks.entries()) {
      const hosts = await run(`block-${i}`, block);
      expect(hosts.length, block).toBeGreaterThan(0);
      for (const host of hosts) {
        expect(host.querySelector('canvas'), `${host.id} in block ${i}`).not.toBeNull();
        await whenSettled(host);
      }
      document.body.replaceChildren();
    }
  });

  test('puts the dark design on its surface, as the example does', async () => {
    const hosts = await run('dark', blocks[2]!);
    for (const host of hosts) expect(host.style.background, host.id).toBe('rgb(13, 17, 23)');
  });

  test('throws where a block passes a prop its chart refuses', async () => {
    await expect(run('control', blocks[0]!.replace('radius: 0', 'radius: -1'))).rejects.toThrow(
      'radius takes 0 or more',
    );
  });
});

describe('the tile recipe of the dashboard guide', () => {
  drawable();

  const days = Array.from({ length: 30 }, (_, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    orders: 40 + ((i * 7) % 13),
  }));
  const draw = async (element: ReactElement) => {
    const el = document.body.appendChild(document.createElement('div'));
    const root = createRoot(el);
    act(() => root.render(element));
    await whenSettled(el.querySelector<HTMLElement>('.tile-chart')!);
    const curved = (call: string) => log.some(l => l.startsWith(`${call}[`) && l.includes('bezierCurveTo'));
    const picture = {
      ticks: [...el.querySelectorAll('.tile-chart div[aria-hidden] > div')].map(d => d.textContent).join(''),
      smooth: curved('stroke'),
      width: log.filter(l => l.startsWith('lineWidth=')).at(-1),
      tint: curved('fill'),
    };
    act(() => root.unmount());
    return picture;
  };

  test('draws no axis, and a smooth 2 px line with a tint under it', async () => {
    expect(await draw(h(Tile, { title: 'Paid orders', days }))).toEqual({
      ticks: '',
      smooth: true,
      width: 'lineWidth=2',
      tint: true,
    });
  });

  test('the same chart without sparkline has its ticks, and with fill={false} no tint', async () => {
    const Chart = LineChart<(typeof days)[number][]>;
    const plain = { className: 'tile-chart', data: days, x: 'date', y: 'orders' } as const;
    expect((await draw(h(Chart, plain))).ticks).not.toBe('');
    expect((await draw(h(Chart, { ...plain, sparkline: true, fill: false }))).tint).toBe(false);
  });
});
