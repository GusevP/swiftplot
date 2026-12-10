import { expect, test } from 'vitest';
import { settle } from '../scripts/budget.mjs';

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
