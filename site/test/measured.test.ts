import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import budget from '../scripts/size/budget.json';
import sizes from '../scripts/size/sizes.json';
import schema from '../../packages/core/schema.json';
import { firstDraw, pan } from '../src/data/measured';

const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
const measured = readme.slice(readme.indexOf('## Measured'), readme.indexOf('## Licence'));

const tableAfter = (intro: string) => {
  const lines = measured.slice(measured.indexOf(intro)).split('\n');
  const start = lines.findIndex(line => line.startsWith('|'));
  const end = lines.findIndex((line, i) => i > start && !line.startsWith('|'));
  const [head, , ...rows] = lines.slice(start, end).map(r =>
    r
      .split('|')
      .slice(1, -1)
      .map(c => c.trim()),
  );
  return {
    intro: lines[0]!,
    rows,
    cell: (row: string, column: string) => rows.find(r => r[0] === row)?.[head!.indexOf(column)],
  };
};

test('the pan step is the README figure for a million-point line at its whole domain', () => {
  const table = tableAfter('Script time of one pan step');
  expect(table.intro).toContain(pan.date);
  expect(table.cell(pan.row, pan.points)).toBe(String(pan.ms));
});

test("each first draw is the README's script time for swiftplot", () => {
  const table = tableAfter("Time until the chart's own code has finished");
  expect(measured.slice(0, measured.indexOf("Time until the chart's own code"))).toContain(firstDraw.date);
  for (const c of firstDraw.cases) expect(table.cell(c.row, 'swiftplot'), c.row).toBe(c.ms.toFixed(1));
});

test('a wrapper with one chart imported is closer to that chart alone than to every chart', () => {
  const bound = (sizes['line-chart'] + sizes['all-charts']) / 2;
  expect(sizes['react-line-chart']).toBeLessThan(bound);
  expect(sizes['vue-line-chart']).toBeLessThan(bound);
});

test('the two size tables are sizes.json, one row per entry, the budgeted charts in their own', () => {
  const rest = tableAfter('Gzip size of the minified bundle');
  const charts = tableAfter('The charts of `swiftplot/charts`');
  expect(rest.rows.length + charts.rows.length).toBe(Object.keys(sizes).length);
  for (const [entry, kb] of Object.entries(sizes)) {
    const table = entry in budget && entry !== 'plot-line' && !entry.startsWith('cdn/') ? charts : rest;
    expect(table.cell(entry, 'KB'), entry).toBe(kb.toFixed(1));
  }
});

// The core's build writes dist/schema.json as this, and these tests run without a build.
test('the guides and the MCP example give the size of the published schema.json, to 10 KB', () => {
  const kb = Buffer.byteLength(JSON.stringify(schema)) / 1024;
  for (const path of [
    'site/src/content/guides/ai-sdk.mdx',
    'site/src/content/guides/mcp-apps.mdx',
    'examples/mcp-app/README.md',
  ]) {
    const text = readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
    expect(text.match(/about \d+ KB/g), path).toEqual([`about ${Math.round(kb / 10) * 10} KB`]);
  }
});
