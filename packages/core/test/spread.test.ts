import { expect, test } from 'vitest';

import { spread } from '../src/spread.js';

const apart = (at: number[], fixed?: [number, number]) => spread(at, 10, 0, 100, fixed);

test('spread() leaves names that do not overlap where they are', () => {
  expect(apart([])).toEqual([]);
  expect(apart([40])).toEqual([40]);
  expect(apart([70, 20])).toEqual([70, 20]);
  expect(apart([40, 30])).toEqual([40, 30]);
});

test('spread() centres names that touch on their mean, in the order of their heights and then of the list', () => {
  expect(apart([50, 50])).toEqual([45, 55]);
  expect(apart([54, 50])).toEqual([57, 47]);
  expect(apart([80, 50, 50])).toEqual([80, 45, 55]);
  expect(apart([50, 50, 50])).toEqual([40, 50, 60]);
});

test('spread() merges two groups that touch', () => {
  expect(apart([40, 40, 52, 52])).toEqual([31, 41, 51, 61]);
});

test('spread() holds names inside the bounds, and groups that touch only once held there', () => {
  expect(apart([0])).toEqual([5]);
  expect(apart([100])).toEqual([95]);
  expect(apart([0, 50, 100])).toEqual([5, 50, 95]);
  expect(apart([-400, 50, 900])).toEqual([5, 50, 95]);
  expect(apart([0, 0, 22, 22])).toEqual([5, 15, 25, 35]);
  expect(apart([78, 78, 100, 100])).toEqual([65, 75, 85, 95]);
  expect(spread([30, 90], 10, 40, 80)).toEqual([45, 75]);
});

test('spread() puts names at Infinity after the rest, in the order of the list', () => {
  expect(apart([Infinity, 100, 20, Infinity])).toEqual([85, 75, 20, 95]);
});

test('spread() fills a room that is exactly full', () => {
  const full = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95];
  expect(apart(Array(10).fill(50))).toEqual(full);
  expect(apart(Array(10).fill(0))).toEqual(full);
  expect(apart(Array(10).fill(50), [3, 90])).toEqual(full);
  spread(Array(7).fill(60), 16.1, 10.3, 10.3 + 7 * 16.1).forEach((v, i) =>
    expect(v).toBeCloseTo(10.3 + 16.1 * (i + 0.5), 9),
  );
});

test('spread() holds the fixed name and spreads the others above and below it', () => {
  expect(apart([20, 50, 50, 90], [1, 70])).toEqual([20, 70, 80, 90]);
  expect(apart([50, 50], [1, 80])).toEqual([50, 80]);
  expect(apart([50, 50, 50], [0, 5])).toEqual([5, 45, 55]);
  expect(apart([50, 50, 50], [2, 95])).toEqual([45, 55, 95]);
});

test('spread() moves no name when one is fixed where it stands, though that is past the height of its neighbour', () => {
  const at = [50, 50, 60, 60, 60];
  const placed = [36, 46, 56, 66, 76];
  expect(apart(at)).toEqual(placed);
  placed.forEach((middle, i) => expect(apart(at, [i, middle])).toEqual(placed));
});

test('spread() moves the fixed name only as far as the others need', () => {
  expect(apart([50, 50, 50], [2, 5])).toEqual([5, 15, 25]);
  expect(apart([50, 50, 50], [0, 95])).toEqual([75, 85, 95]);
  expect(apart([50], [0, -20])).toEqual([5]);
});
