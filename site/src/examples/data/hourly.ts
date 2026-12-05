import { seeded } from './seeded';

const noise = seeded(21);

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type WeekInfo = { firstDay: number };

/** The days of the week from the locale's first day, or from Monday where the engine has no week info (Firefox) or the tag is not one. */
export function week(locale: string) {
  let first = 1;
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): WeekInfo; weekInfo?: WeekInfo };
    first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay ?? 1;
  } catch {}
  return [...WEEK.slice(first - 1), ...WEEK.slice(0, first - 1)];
}

const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

// In the locale of the site's pages, lang="en" in layouts/Base.astro, as hourly.json is built once for every reader.
export const hourly = week('en').flatMap(day =>
  hours.map((hour, h) => ({
    day,
    hour,
    requests: Math.round(
      (day === 'Sat' || day === 'Sun' ? 0.45 : 1) *
        (20 + 180 * Math.max(0, Math.sin((Math.PI * (h - 6)) / 16))) +
        noise() * 15,
    ),
  })),
);
