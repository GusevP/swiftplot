import { fn, type Rows } from '../tree';
import { seeded } from './seeded';

const noise = seeded(21);

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type WeekInfo = { firstDay: number };

// CLDR 48's regions whose week starts on Sunday or Saturday, for engines with no week info (Firefox).
const SUNDAY =
  'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW';
const SATURDAY = 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY';
// The -fw- key of the tag's -u- extension, such as en-US-u-fw-mon.
const FW = /-u(?:-\w{2,8})*?-fw-(mon|tue|wed|thu|fri|sat|sun)\b/;

/**
 * The days of the week from the locale's first day: the tag's -u-fw- key, else the engine's week info, else the
 * region's in CLDR, else Monday, as for a tag that is not one.
 */
export function week(locale: string) {
  let first = 1;
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): WeekInfo; weekInfo?: WeekInfo };
    const fw = FW.exec(l.toString())?.[1];
    const region = l.maximize().region ?? '';
    first = fw
      ? WEEK.findIndex(d => d.toLowerCase() === fw) + 1
      : ((l.getWeekInfo?.() ?? l.weekInfo)?.firstDay ??
        (SUNDAY.split(' ').includes(region) ? 7 : SATURDAY.split(' ').includes(region) ? 6 : 1));
  } catch {}
  return [...WEEK.slice(first - 1), ...WEEK.slice(0, first - 1)];
}

/** The rows of each day together, from the first day of the week in the chart's locale: the code shows `source`. */
export const byWeek = fn(
  `(rows, locale) => {
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const tag = new Intl.Locale(locale);
  const region = tag.maximize().region ?? '';
  const fw = ${FW}.exec(tag.toString())?.[1];
  const first = fw
    ? days.indexOf(fw)
    : '${SUNDAY}'.split(' ').includes(region)
      ? 6
      : '${SATURDAY}'.split(' ').includes(region)
        ? 5
        : 0;
  const order = [...days.slice(first), ...days.slice(0, first)];
  return [...rows].sort((a, b) => order.indexOf(a.day.toLowerCase()) - order.indexOf(b.day.toLowerCase()));
}`,
  (rows: Rows, locale: string): Rows => week(locale).flatMap(day => rows.filter(r => r.day === day)),
);

const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

export const hourly = WEEK.flatMap(day =>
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
