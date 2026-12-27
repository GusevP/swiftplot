import { expect, test } from 'vitest';
import { code } from '../src/codegen/index';
import { changedLines, linesOf } from '../src/codegen/lines';
import { text, tokenize } from '../src/codegen/tokens';
import { examples } from '../src/examples/index';

const changed = (was: string, now: string) => {
  const lines = linesOf(tokenize(now));
  return [...changedLines(linesOf(tokenize(was)), lines)].map(i => text(lines[i]!));
};

test('the lines of a code put together again are that code', () => {
  for (const fw of ['js', 'react', 'vue'] as const)
    for (const e of examples.values()) {
      const tokens = code(fw, e, {}, {});
      expect(linesOf(tokens).map(text).join('\n')).toBe(text(tokens));
    }
  expect(linesOf([])).toEqual([[]]);
});

test('an added and an edited line are changed; a removed one, a blank one and the lines around are not', () => {
  expect(changed('a\nb', 'a\nb')).toEqual([]);
  expect(changed('a\nc', 'a\nb\nc')).toEqual(['b']);
  expect(changed('a\nb: 1\nc', 'a\nb: 2\nc')).toEqual(['b: 2']);
  expect(changed('a\nb\nc', 'a\nc')).toEqual([]);
  expect(changed('a\nb', 'a\n\nb')).toEqual([]);
  expect(changed('', 'a\nb')).toEqual(['a', 'b']);
  expect(changed('a', '')).toEqual([]);
});

test('a line that repeats one before it is changed once, and changes in two places are both found', () => {
  expect(changed('x: [\n],', 'x: [\n],\ny: [\n],')).toHaveLength(2);
  expect(changed('import a\n\nf({\n});', 'import a\nimport b\n\nf({\n  b,\n});')).toEqual([
    'import b',
    '  b,',
  ]);
});
