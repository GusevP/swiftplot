import { afterEach, expect, test } from 'vitest';
import { byWeek, hourly, week } from '../src/examples/data/hourly';
import type { Rows } from '../src/examples/tree';

const proto = Intl.Locale.prototype;
const own = ['getWeekInfo', 'weekInfo'].map(k => [k, Object.getOwnPropertyDescriptor(proto, k)] as const);
afterEach(() =>
  own.forEach(([k, d]) =>
    d ? Object.defineProperty(proto, k, d) : delete (proto as unknown as Record<string, unknown>)[k],
  ),
);
const removeWeekInfo = () => {
  for (const [k] of own) delete (proto as unknown as Record<string, unknown>)[k];
};

const FIRST = {
  'en-US': 'Sun',
  en: 'Sun',
  'en-GB': 'Mon',
  ru: 'Mon',
  'zh-CN': 'Mon',
  zh: 'Mon',
  'he-IL': 'Sun',
  'ar-EG': 'Sat',
  'en-US-u-fw-mon': 'Mon',
  'en-GB-u-fw-sun': 'Sun',
  'ar-EG-u-ca-islamic-fw-mon': 'Mon',
  'en-US-u-fw-xyz': 'Sun',
  '': 'Mon',
  'not a tag': 'Mon',
};
const firsts = () => Object.keys(FIRST).map(t => week(t)[0]);

test("week() starts on the locale's -u-fw- day, else its region's first day, with or without the engine's week info", () => {
  expect(firsts()).toEqual(Object.values(FIRST));
  expect(week('en-US')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  expect(week('ar-EG')).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  removeWeekInfo();
  expect(new Intl.Locale('en-US')).not.toHaveProperty('getWeekInfo');
  expect(firsts()).toEqual(Object.values(FIRST));
});

test('week() reads weekInfo where the engine has it in place of getWeekInfo()', () => {
  delete (proto as unknown as Record<string, unknown>).getWeekInfo;
  Object.defineProperty(proto, 'weekInfo', { configurable: true, get: () => ({ firstDay: 7 }) });
  expect(week('en-GB')[0]).toBe('Sun');
});

const days = (rows: Rows) => [...new Set(rows.map(r => r.day))];
const key = (r: Rows[number]) => [r.day, r.hour, r.requests].join(' ');
// The printed code's byWeek, run as the reader's copy runs it.
const printed = (
  (await import(
    /* @vite-ignore */ `data:text/javascript,export default ${encodeURIComponent(byWeek.source)}`
  )) as {
    default: (rows: Rows, locale: string) => Rows;
  }
).default;
const tags = Object.keys(FIRST).filter(t => t && t !== 'not a tag');

test('hourly, as hourly.json, starts on Monday; byWeek and its printed code move whole days and keep each value', () => {
  expect(days(hourly)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  expect(hourly).toHaveLength(7 * 24);
  const check = () => {
    for (const locale of tags) {
      const [drawn, code] = [byWeek.impl(hourly, locale), printed(hourly, locale)];
      expect([locale, days(drawn)]).toEqual([locale, week(locale)]);
      expect(code, locale).toEqual(drawn);
      expect(drawn.map(key).sort()).toEqual(hourly.map(key).sort());
      expect(drawn.slice(0, 24).map(r => r.hour)).toEqual(hourly.slice(0, 24).map(r => r.hour));
    }
  };
  check();
  removeWeekInfo();
  check();
  expect([byWeek.impl([], 'en-US'), printed([], 'en-US')]).toEqual([[], []]);
});
