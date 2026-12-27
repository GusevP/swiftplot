import { expect, test } from 'vitest';
import { firstRows } from '../src/components/rows';

const rows = (n: number) => ({ file: 'a.json', rows: Array.from({ length: n }, (_, i) => ({ i })) });
const last = (text: string) => text.split('\n').at(-1);

test('up to twelve rows are shown whole, and past that the rest are counted', () => {
  expect(firstRows(rows(0))).toBe('[]');
  expect(firstRows(rows(2))).toBe('[\n{"i":0},\n{"i":1}\n]');
  for (const n of [0, 1, 4, 12]) expect(JSON.parse(firstRows(rows(n)))).toEqual(rows(n).rows);
  expect(last(firstRows(rows(13)))).toBe('… 1 more row');
  expect(last(firstRows(rows(40_000)))).toBe('… 39,988 more rows');
});

test('JSON is cut by its lines', () => {
  const json = (n: number) =>
    firstRows({ kind: 'json', file: 'a.json', value: Array.from({ length: n }, (_, i) => i) });
  expect(json(22).split('\n')).toHaveLength(24);
  expect(last(json(22))).toBe(']');
  expect(last(json(23))).toBe('… 1 more line');
  expect(json(30).split('\n')).toHaveLength(25);
});
