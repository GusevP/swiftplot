import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020';
import ts from 'typescript';
import { describe, expect, test } from 'vitest';
import type { Kinds } from '../../packages/core/src/charts/build';
import fixtures from '../../packages/core/test/schema-fixtures.json';
import { allowlist, coreSources, generate, out } from '../scripts/schema';
import { coreProgram } from '../src/reference/extract';

const files = coreSources();
const list = readFileSync(allowlist, 'utf8');
const committed = JSON.parse(readFileSync(out, 'utf8'));
const kinds: Record<keyof Kinds<never>, true> = {
  line: true,
  area: true,
  bar: true,
  scatter: true,
  pie: true,
  funnel: true,
  radialBar: true,
  radar: true,
  heatmap: true,
  histogram: true,
  boxPlot: true,
  candlestick: true,
  combo: true,
  sankey: true,
  treemap: true,
  sunburst: true,
};
const NUMBERS = ['line', 'area', 'bar', 'scatter', 'combo'];
const LOUPED = ['line', 'area', 'bar', 'scatter', 'heatmap', 'histogram', 'boxPlot', 'candlestick', 'combo'];
const validate = new Ajv2020({ strict: true }).compile(committed);
const at = (path: string) => path.split('/').reduce((o, k) => o?.[k], committed);

describe('schema.json', () => {
  test('is what the generator makes of the prop types and the allowlist now', { timeout: 60_000 }, () => {
    expect(committed).toEqual(generate(files, list));
  });

  test('is a valid draft 2020-12 schema with a definition per kind of Kinds', () => {
    expect(committed.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(new Ajv2020().validateSchema(committed)).toBe(true);
    expect(Object.keys(committed.$defs).sort()).toEqual(Object.keys(kinds).sort());
  });

  test('holds the props added in 0.6', () => {
    expect(at('$defs/pie/properties/center/anyOf')).toEqual([
      { type: 'string' },
      expect.objectContaining({
        type: 'object',
        anyOf: [
          expect.objectContaining({ required: ['value'] }),
          expect.objectContaining({ required: ['caption'] }),
        ],
      }),
    ]);
    expect(at('$defs/bar/properties/empty')).toMatchObject({ type: 'string' });
    expect(at('$defs/combo/properties/y2Axis/properties/align')).toMatchObject({ const: 'zero' });
    expect(at('$defs/line/properties/yAxis/anyOf/1/properties/domain/anyOf')).toContainEqual({
      type: 'array',
      prefixItems: [{ type: 'number' }, { enum: expect.arrayContaining(['nice', 'data']) }],
      minItems: 2,
      items: false,
    });
    expect(Object.keys(at('$defs/line/properties/zoom/anyOf/1/properties'))).toEqual(
      expect.arrayContaining(['min', 'max']),
    );
  });

  test('takes the axis of the grid lines from 0.9', () => {
    for (const kind of ['line', 'bar', 'heatmap', 'boxPlot'])
      expect(at(`$defs/${kind}/properties/grid/anyOf`)).toEqual([
        { enum: ['x', 'y', 'both'] },
        { type: 'boolean' },
      ]);
  });

  test("takes a pie's outline from 0.9", () => {
    expect(at('$defs/pie/properties/stroke')).toMatchObject({ type: 'string' });
    expect(at('$defs/pie/properties/strokeWidth')).toMatchObject({ type: 'number' });
    expect(at('$defs/funnel/properties')).not.toHaveProperty('stroke');
  });

  test('takes colours, dashes and glyphs per series from 0.9', () => {
    const byId = { type: 'object', additionalProperties: { type: 'string' } };
    for (const kind of ['line', 'combo', 'scatter', 'pie', 'radar', 'sankey', 'treemap'])
      expect(at(`$defs/${kind}/properties/colors/anyOf`)).toEqual([
        { type: 'string', pattern: '\\S' },
        expect.objectContaining({ type: 'array' }),
        expect.objectContaining(byId),
      ]);
    for (const kind of ['heatmap', 'histogram', 'boxPlot', 'candlestick'])
      expect(at(`$defs/${kind}/properties/colors/anyOf`)).toEqual([
        { type: 'string', pattern: '\\S' },
        expect.objectContaining({ type: 'array' }),
      ]);
    for (const kind of ['line', 'combo'])
      expect(Object.keys(at(`$defs/${kind}/properties`))).toEqual(
        expect.arrayContaining(['dash', 'dashes', 'dashFrom']),
      );
    expect(at('$defs/area/properties')).not.toHaveProperty('dash');
    expect(at('$defs/scatter/properties/shapes/anyOf/0/items')).toEqual({
      enum: ['circle', 'square', 'triangle', 'star', 'star4'],
    });
  });

  test('takes a colour per bar and per part as a field name on bar, pie, funnel and radial bars only', () => {
    const colorOf = (kind: string) =>
      (at(`$defs/${kind}/anyOf`) as { properties: Record<string, unknown> }[]).map(s => s.properties.color);
    // Rows and columns name a field; numbers and pairs have none.
    for (const kind of ['bar', 'pie', 'funnel', 'radialBar'])
      expect(colorOf(kind)).toEqual([
        expect.objectContaining({ type: 'string' }),
        expect.objectContaining({ type: 'string' }),
        undefined,
        undefined,
      ]);
    for (const kind of ['line', 'area', 'scatter', 'combo']) {
      expect(at(`$defs/${kind}/properties`)).not.toHaveProperty('color');
      expect(colorOf(kind).filter(Boolean)).toEqual([]);
    }
  });

  test('holds the props added in 0.8', () => {
    expect(at('$defs/line/properties/yAxis/anyOf/0')).toEqual({ const: false });
    expect(at('$defs/heatmap/properties/xAxis/anyOf/0')).toEqual({ const: false });
    expect(at('$defs/heatmap/properties/grid')).toMatchObject({
      anyOf: expect.arrayContaining([{ type: 'boolean' }]),
    });
    expect(at('$defs/pie/properties')).not.toHaveProperty('grid');
    expect(at('$defs/bar/properties/text/anyOf/0')).toMatchObject({ type: 'boolean' });
    expect(at('$defs/combo/properties')).not.toHaveProperty('text');
    expect(at('$defs/bar/properties/horizontal')).toMatchObject({ type: 'boolean' });
    expect(at('$defs/combo/properties')).not.toHaveProperty('horizontal');
  });

  test('the generator throws for an allowlisted prop a kind does not have', () => {
    expect(() => generate(files, `${list}nope line\n`)).toThrow('schema: line has no nope');
    expect(() => generate(files, `${list}x donut\n`)).toThrow('schema: x: no kind donut');
  });

  test('the generator throws for a prop whose required part has no JSON form', () => {
    expect(() => generate(files, `${list}color heatmap\n`)).toThrow(
      'schema: heatmap.color.table is required and has no JSON form',
    );
  });

  test('the generator leaves out what has no JSON form: accessors, callbacks, dates, typed arrays', () => {
    expect(() => generate(files, `${list}onClick line\n`)).toThrow('schema: line.onClick has no JSON form');
    expect(at('$defs/line/anyOf/0/properties/x')).toMatchObject({ type: 'string' });
    expect(at('$defs/line/properties/yAxis/anyOf/1/properties/format')).toMatchObject({ type: 'object' });
    expect(at('$defs/bar/properties/text/anyOf/1/properties/format')).toMatchObject({ type: 'object' });
    expect(at('$defs/line/properties/zones/items/anyOf/0/properties/x/prefixItems/0')).toEqual({
      anyOf: [{ type: 'string' }, { type: 'number' }],
    });
  });
});

test("a loupe's place lists its five names on every kind, and refuses a function's text", () => {
  const places = ['beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
  for (const chart of LOUPED) {
    const { props } = fixtures.valid.find(f => f.chart === chart)!;
    const takes = (place: string) => validate({ chart, props: { ...props, loupe: { place } } });
    expect([...places, 'at => null'].filter(takes), chart).toEqual(places);
  }
});

describe('the fixtures', () => {
  test.each([
    ['crosshair', ['line', 'area', 'combo'], { crosshair: false }],
    ['hoverColor', ['bar', 'combo'], { hoverColor: 'red' }],
    ['reach', Object.keys(kinds), { reach: 40 }],
    [
      'font',
      Object.keys(kinds),
      { font: { weight: 700, tick: { size: 10 }, dataLabel: { style: 'italic' } } },
    ],
    ['loupe', LOUPED, { loupe: true }],
    [
      'loupe with every option JSON can give',
      LOUPED,
      { loupe: { zoom: 4, size: [240, 200], place: 'top-left', parts: ['line', 'dot', 'caption'] } },
    ],
    ['text at the ends', ['line', 'area'], { text: { show: ['value', 'name'] } }],
    [
      'sync',
      ['line', 'area', 'bar', 'scatter', 'heatmap', 'histogram', 'boxPlot', 'candlestick', 'combo'],
      { sync: 'a' },
    ],
    [
      'sync as { key, view }',
      ['line', 'area', 'bar', 'scatter', 'heatmap', 'histogram', 'boxPlot', 'candlestick', 'combo'],
      { sync: { key: 'a', view: true } },
    ],
    ...(['integer', 'maxTicks'] as const).flatMap(option => {
      const axis = { [option]: option === 'integer' ? true : 5 };
      return [
        [`xAxis.${option}`, [...NUMBERS, 'histogram', 'candlestick'], { xAxis: axis }],
        [`yAxis.${option}`, [...NUMBERS, 'histogram', 'boxPlot', 'candlestick'], { yAxis: axis }],
        [`y2Axis.${option}`, NUMBERS, { y2Axis: axis }],
      ] as [string, string[], object][];
    }),
  ] as [string, string[], object][])(
    '%s is taken by the kinds that draw it and refused on the rest',
    (_, takers, extra) => {
      const taken = Object.keys(kinds).filter(kind => {
        const { props } = fixtures.valid.find(f => f.chart === kind)!;
        return validate({ chart: kind, props: { ...props, ...extra } });
      });
      expect(taken.sort()).toEqual([...takers].sort());
    },
  );

  test.each(fixtures.valid.map(f => [`${f.chart} ${JSON.stringify(f.props).slice(0, 60)}`, f]))(
    'validate: %s',
    (_, f) => {
      expect(validate(f), JSON.stringify(validate.errors)).toBe(true);
    },
  );

  test.each(Object.entries(fixtures.invalid))('reject %s', (_, f) => {
    expect(validate(f)).toBe(false);
  });

  test.each(fixtures.limits.valid.map(f => [JSON.stringify(f.props).slice(0, 80), f]))(
    'validate at the limits the charts take: %s',
    (_, f) => {
      expect(validate(f), JSON.stringify(validate.errors)).toBe(true);
    },
  );

  test.each(Object.entries(fixtures.limits.invalid))('reject what the charts throw for: %s', (_, f) => {
    expect(validate(f)).toBe(false);
  });

  test('type-check as the props of their kind, and the invalid ones do not', { timeout: 60_000 }, () => {
    const calls = (list: readonly unknown[]) =>
      list.map(f => {
        const { chart, props } = f as { chart: string; props: unknown };
        return `chart(${JSON.stringify(chart)})(${JSON.stringify(props)});`;
      });
    const valid = calls(fixtures.valid);
    const invalid = calls(Object.values(fixtures.invalid));
    const entry = [
      "import type { Kinds } from './charts/build.js';",
      "import type { Input } from './charts/types.js';",
      'declare function chart<K extends keyof Kinds<never>>(kind: K): <D extends Input | undefined = undefined>(props: Kinds<D>[K]) => void;',
      ...valid,
      ...invalid,
    ].join('\n');
    const program = coreProgram({ ...files, 'fixtures.ts': entry }, ['fixtures.ts']);
    const file = program.getSourceFile('/core/fixtures.ts')!;
    const lines = ts
      .getPreEmitDiagnostics(program, file)
      .map(d => file.getLineAndCharacterOfPosition(d.start!).line - 3);
    expect([...new Set(lines)]).toEqual(invalid.map((_, i) => valid.length + i));
  });
});
