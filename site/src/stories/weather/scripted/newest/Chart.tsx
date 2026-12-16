import { useMemo, useState, useSyncExternalStore } from 'react';
import { Plot } from '@swiftplot/react';
import { a11y, area, dark, dashed, hover, light, line, time, type TooltipOptions } from 'swiftplot';
import days from './newest-days.json';
import range from './newest-range.json';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const last = days.at(-1)?.date ?? '';
const ranges = new Map(range.map(r => [r.day, r]));

/** The archive's hours of temperature from `lastDate`, whose 15:00Z starts the first Tokyo day after it, to `today`. */
const query = (lastDate: string, today: Date) =>
  'https://archive-api.open-meteo.com/v1/archive?latitude=35.75&longitude=139.75' +
  `&start_date=${lastDate}&end_date=${today.toISOString().slice(0, 10)}&hourly=temperature_2m&models=era5&timezone=GMT`;

type Answer = {
  latitude?: unknown;
  longitude?: unknown;
  utc_offset_seconds?: unknown;
  hourly?: { time?: unknown; temperature_2m?: unknown };
};

/**
 * The whole Tokyo days of an archive answer after `lastDate`, each with its mean: labels read as UTC, the first day
 * from 15:00Z of `lastDate`, and a day only with its 24 hours in a row and none null, so the days end before the first
 * missing hour. Throws on an answer without hourly temperatures, or for another grid cell or time zone.
 */
function newDays(response: Answer, lastDate: string) {
  const { time, temperature_2m: values } = response?.hourly ?? {};
  if (!Array.isArray(time) || !Array.isArray(values) || time.length !== values.length)
    throw new Error('the archive answered without hourly temperatures');
  if (response.latitude !== 35.75 || response.longitude !== 139.75 || response.utc_offset_seconds !== 0)
    throw new Error('the archive answered for another place or time zone');
  const first = Date.parse(`${lastDate}T15:00Z`);
  const from = time.findIndex(label => Date.parse(`${label}Z`) === first);
  if (from < 0) return [];
  const added = [];
  for (let i = from; i + 24 <= time.length; i += 24) {
    let sum = 0;
    for (let k = i; k < i + 24; k++) {
      const value = values[k];
      if (
        Date.parse(`${time[k]}Z`) !== first + (k - from) * HOUR ||
        typeof value !== 'number' ||
        !Number.isFinite(value)
      )
        return added;
      sum += Math.round(value * 10);
    }
    const date = new Date(first + (i - from + 9) * HOUR).toISOString().slice(0, 10);
    added.push({ date, mean: Math.round(sum / 24) / 10 });
  }
  return added;
}

/** The days after the snapshot from the archive; rejects on a failed request or an odd answer. */
const fetchNew = () =>
  fetch(query(last, new Date()))
    .then(response => {
      if (!response.ok) throw new Error(`the archive answered ${response.status}`);
      return response.json();
    })
    .then(body => newDays(body, last));

/** The line under the chart once days are added. */
const shown = (added: ReadonlyMap<string, number>) =>
  `${added.size} days after ${last}, to ${[...added.keys()].at(-1)}, dashed: ERA5's newest days can still be revised.`;

type Row = { date: string; mean: number };

function marks(rows: readonly Row[]) {
  const x = rows.map(r => Date.parse(r.date));
  const band = rows.map(r => ranges.get(r.date.slice(5)));
  return [
    area({
      x,
      y1: band.map(b => b?.low ?? NaN),
      y2: band.map(b => b?.high ?? NaN),
      color: 'light-dark(#94a3b8, #475569)',
      alpha: 0.4,
      label: 'Lowest to highest since 1940',
    }),
    line({
      x,
      y: rows.map(r => r.mean),
      color: 'var(--swiftplot-color-1, #0891b2)',
      label: 'Daily mean',
      dash: dashed([6, 6], { fromX: Date.parse(last) }),
    }),
  ];
}

const text: TooltipOptions = {
  mode: 'x',
  snap: x => Math.round(x / DAY) * DAY,
  title: x => new Date(x).toISOString().slice(0, 10),
  value: v => `${+v.toFixed(1)} C`,
  after: x =>
    [ranges.get(new Date(x).toISOString().slice(5, 10))].flatMap(r =>
      r
        ? [
            { label: 'Lowest since 1940', value: `${r.low} C` },
            { label: 'Highest since 1940', value: `${r.high} C` },
          ]
        : [],
    ),
};
const use = [hover(text), a11y(text)];

const html = document.documentElement;
const theme = () => (html.dataset.theme === 'dark' ? dark : light);
const x = time({ label: '' });
const y = { domain: 'nice', label: 'Daily mean (C)' } as const;
const watching = (change: () => void) => {
  const watch = new MutationObserver(change);
  watch.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  return () => watch.disconnect();
};

export function Chart() {
  const plotTheme = useSyncExternalStore(watching, theme);
  const [added, setAdded] = useState<ReadonlyMap<string, number>>(new Map());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const shownMarks = useMemo(
    () => marks([...days, ...Array.from(added, ([date, mean]) => ({ date, mean }))]),
    [added],
  );
  const load = () => {
    setBusy(true);
    fetchNew()
      .then(
        fresh => {
          if (!fresh.length) {
            setStatus(`The archive has no whole day after ${last} yet; the chart is as it was.`);
            return;
          }
          const next = new Map(added);
          for (const { date, mean } of fresh) next.set(date, mean);
          setAdded(next);
          setStatus(shown(next));
        },
        () => setStatus('The newest days did not load; the chart is as it was.'),
      )
      .finally(() => setBusy(false));
  };
  return (
    <div>
      <Plot x={x} y={y} theme={plotTheme} marks={shownMarks} height={340} use={use} />
      <p style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '8px 0 0' }}>
        <button type="button" disabled={busy} onClick={load}>
          Load the newest days from Open-Meteo
        </button>
        <span role="status">{status}</span>
      </p>
    </div>
  );
}
