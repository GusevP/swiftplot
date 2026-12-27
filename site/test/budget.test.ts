import { readFileSync } from 'node:fs';
import * as charts from 'swiftplot/charts';
import { expect, test } from 'vitest';
import { ruleOf, settle } from '../scripts/budget.mjs';
import budget from '../scripts/size/budget.json';
import { referencePath } from '../src/examples/define';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('an entry at its budget passes, one a byte over fails, and one with no budget is only measured', () => {
  expect(settle({ 'plot-line': 10, other: 99 }, { 'plot-line': 10 })).toEqual({
    over: [],
    next: { 'plot-line': 10 },
  });
  expect(settle({ 'plot-line': 10, cdn: 21 }, { 'plot-line': 10, cdn: 20 }).over).toEqual(['cdn']);
});

test('an entry under its budget lowers that budget and keeps the others', () => {
  expect(settle({ 'plot-line': 9, cdn: 20 }, { 'plot-line': 10, cdn: 20 }).next).toEqual({
    'plot-line': 9,
    cdn: 20,
  });
});

test('a budget for nothing measured, one that is not whole and a missing plot-line budget throw', () => {
  expect(() => settle({ 'plot-line': 9 }, { 'plot-line': 10, cdn: 20 })).toThrow('cdn is not an entry');
  expect(() => settle({ 'plot-line': 9 }, { 'plot-line': 9.5 })).toThrow('plot-line must be a whole number');
  expect(() => settle({ 'plot-line': 9 }, {})).toThrow('plot-line has no budget');
});

test('every chart swiftplot/charts exports has a budget, measured on an entry that imports it alone', () => {
  const names = Object.keys(charts).filter(name => name.endsWith('Chart'));
  expect(names).toContain('lineChart');
  for (const name of names) {
    const entry = referencePath(name).split('/').pop()!;
    expect(budget, name).toHaveProperty(entry);
    expect(read(`../scripts/size/${entry}.js`), name).toContain(
      `import { ${name} } from 'swiftplot/charts';`,
    );
  }
  expect(budget).toHaveProperty('line-bar-charts');
  expect(budget).toHaveProperty('all-charts');
});

test('only plot-line over its budget names the rule that needs the owner, and both rules are in CONTRIBUTING.md', () => {
  expect(ruleOf('plot-line')).toBe('The size of plot-line');
  for (const entry of Object.keys(budget).filter(e => e !== 'plot-line'))
    expect(ruleOf(entry), entry).toBe('The size of a chart');
  const contributing = read('../../CONTRIBUTING.md');
  for (const entry of ['plot-line', 'line-chart']) expect(contributing).toContain(`\n## ${ruleOf(entry)}\n`);
});
