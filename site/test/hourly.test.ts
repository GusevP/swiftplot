import { afterEach, expect, test } from 'vitest';
import { hourly, week } from '../src/examples/data/hourly';

const proto = Intl.Locale.prototype;
const own = ['getWeekInfo', 'weekInfo'].map(k => [k, Object.getOwnPropertyDescriptor(proto, k)] as const);
afterEach(() =>
  own.forEach(([k, d]) =>
    d ? Object.defineProperty(proto, k, d) : delete (proto as unknown as Record<string, unknown>)[k],
  ),
);

test("week() starts on the locale's first day, Sunday, Monday or Saturday", () => {
  expect(week('en-US')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  expect(week('en-GB')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  expect(week('ar-EG')).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
});

test('week() starts on Monday for a tag that is not one and where the engine has no week info', () => {
  expect(week('')[0]).toBe('Mon');
  expect(week('not a tag')[0]).toBe('Mon');
  for (const [k] of own) delete (proto as unknown as Record<string, unknown>)[k];
  expect(week('en-US')[0]).toBe('Mon');
});

test('week() reads weekInfo where the engine has it in place of getWeekInfo()', () => {
  delete (proto as unknown as Record<string, unknown>).getWeekInfo;
  Object.defineProperty(proto, 'weekInfo', { configurable: true, get: () => ({ firstDay: 7 }) });
  expect(week('en-GB')[0]).toBe('Sun');
});

test("the heatmap's hours run down the week from the site's lang, en: Sunday on top", () => {
  expect([...new Set(hourly.map(r => r.day))]).toEqual(week('en'));
  expect(week('en')[0]).toBe('Sun');
  expect(hourly).toHaveLength(7 * 24);
});
