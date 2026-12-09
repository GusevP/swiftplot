import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { migrations } from '../src/migrations/index';
import { COMMAND, HEADING, llmsSection, splice } from '../src/migrations/llms';
import type { Migration } from '../src/migrations/types';

const root = new URL('../../llms-full.txt', import.meta.url);

test(`the end of llms-full.txt, from "${HEADING}", is llmsSection(migrations)`, () => {
  const full = readFileSync(root, 'utf8');
  const expected = splice(full, llmsSection(migrations));
  if (process.env.MIGRATIONS_WRITE === '1' && full !== expected) writeFileSync(root, expected);
  expect(readFileSync(root, 'utf8') === expected, `llms-full.txt is stale: run ${COMMAND}`).toBe(true);
});

test('splice replaces the section up to the next heading, keeps what follows, and is stable', () => {
  const section = `${HEADING}\n\nnew\n`;
  const once = splice(`# t\n\n${HEADING}\n\nold\nmore\n`, section);
  expect(once).toBe(`# t\n\n${section}`);
  expect(splice(once, section)).toBe(once);
  const between = splice(`# t\n\n${HEADING}\n\nold\n\n## 9. Next\n\nkept\n`, section);
  expect(between).toBe(`# t\n\n${section}\n## 9. Next\n\nkept\n`);
  expect(splice(between, section)).toBe(between);
});

test('splice throws when no line is the heading, rather than appending a second section', () => {
  const section = `${HEADING}\n\nnew\n`;
  expect(() => splice('# t\n\n## 7. Testing\n\nend\n', section)).toThrow(`has no line "${HEADING}"`);
  expect(() => splice(`# t\n\nsee ${HEADING}\n`, section)).toThrow(`has no line "${HEADING}"`);
  expect(() => splice(`# t\n\n## 8. Migrating\n\nold\n`, section)).toThrow(`has no line "${HEADING}"`);
});

test('llmsSection writes "not yet", "not needed", an empty note and an escaped pipe, and no reshape where there is none', () => {
  const one: Migration = {
    ...migrations.find(m => m.id === 'recharts')!,
    charts: [{ id: 'line', title: 'A line', ours: 'migrate-line' }],
    options: [
      {
        chart: 'lineChart',
        rows: [
          { theirs: 'a | b', ours: null },
          { theirs: 'c', ours: false, note: 'x | y' },
          { theirs: 'd', ours: ['x', 'yAxis.format'] },
        ],
      },
    ],
    gaps: ['g'],
  };
  const text = llmsSection([one]);
  expect(text).toContain('| `a \\| b` | not yet |  |\n');
  expect(text).toContain('| `c` | not needed | x \\| y |\n');
  expect(text).toContain('| `d` | `x`, `yAxis.format` |  |\n');
  expect(text).not.toContain('into those rows');
  expect(text).not.toMatch(/colors[=:]/);
  expect(text).toContain("import { LineChart } from '@swiftplot/react';");
  expect(JSON.parse(/```json\n(.*)\n```/.exec(text)![1])).toEqual([
    { month: 'Jan', desktop: 186, mobile: 80 },
    { month: 'Feb', desktop: 305, mobile: 200 },
  ]);
  expect(text.endsWith('- g\n')).toBe(true);
});

test('the intro names only columns every table has, and every table heads its first column with the library', () => {
  const intro = llmsSection(migrations).split('\n\n')[1];
  const named = [...intro.matchAll(/"([^"]+)" column/g)].map(m => m[1]);
  expect(named).toEqual(['swiftplot', 'Note']);
  expect(intro).not.toMatch(/\b(left|right|middle|first|last) column/);
  for (const migration of migrations) {
    const headers = [...llmsSection([migration]).matchAll(/^\| (.+) \|\n\| --- \|/gm)];
    expect(headers).toHaveLength(migration.options.length);
    for (const [, header] of headers) expect(header.split(' | ')).toEqual([migration.name, ...named]);
  }
});

test('every json fence in llmsSection parses, and holds the first two rows', () => {
  const fences = [...llmsSection(migrations).matchAll(/```json\n([\s\S]*?)\n```/g)].map(m => m[1]);
  expect(fences.length).toBe(migrations.reduce((n, m) => n + m.charts.length, 0));
  for (const body of fences) expect(JSON.parse(body)).toHaveLength(2);
});

test('llmsSection writes plain JavaScript and the reshape for Chart.js, and refuses an id that is no example', () => {
  const chartjs = migrations.find(m => m.id === 'chartjs')!;
  const text = llmsSection([chartjs]);
  expect(text).toContain("import { lineChart } from 'swiftplot/charts';");
  expect(text).toContain(
    'The lines that turn the Chart.js data into those rows:\n\n```js\nconst rows = data.labels.map(',
  );
  expect(() =>
    llmsSection([{ ...chartjs, charts: [{ id: 'line', title: 'A line', ours: 'nope' }] }]),
  ).toThrow('the Chart.js migration draws "nope", which is not an easy example');
});
