import { describe, expect, test } from 'vitest';
import { prose } from '../src/migrations/prose';

describe('prose', () => {
  test('splits backtick spans into code parts between text parts', () => {
    expect(prose('Set `stackId` on each `<Bar>`.')).toEqual([
      { code: false, text: 'Set ' },
      { code: true, text: 'stackId' },
      { code: false, text: ' on each ' },
      { code: true, text: '<Bar>' },
      { code: false, text: '.' },
    ]);
  });

  test('a span at either end leaves no empty text part', () => {
    expect(prose('`a` and `b`')).toEqual([
      { code: true, text: 'a' },
      { code: false, text: ' and ' },
      { code: true, text: 'b' },
    ]);
  });

  test('text with no backticks is one text part, and an empty string no part', () => {
    expect(prose('No zoom.')).toEqual([{ code: false, text: 'No zoom.' }]);
    expect(prose('')).toEqual([]);
  });

  test('an unclosed backtick and an empty pair stay literal text', () => {
    expect(prose('a `b')).toEqual([{ code: false, text: 'a `b' }]);
    expect(prose('a `` b')).toEqual([{ code: false, text: 'a `` b' }]);
    expect(prose('`a` `b')).toEqual([
      { code: true, text: 'a' },
      { code: false, text: ' `b' },
    ]);
  });

  test('an empty pair before a span stays text and the span after it is still code', () => {
    expect(prose('a `` then `stackId`')).toEqual([
      { code: false, text: 'a `` then ' },
      { code: true, text: 'stackId' },
    ]);
    expect(prose('```')).toEqual([{ code: false, text: '```' }]);
    expect(prose('```a`')).toEqual([
      { code: false, text: '``' },
      { code: true, text: 'a' },
    ]);
  });
});
