import { a11y, area, dark, dashed, hover, light, line, plot, time } from 'swiftplot';
import days from './newest-days.json';
import range from './newest-range.json';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const last = days.at(-1)?.date ?? '';
const ranges = new Map(range.map(r => [r.day, r]));

/**
 * The archive's hours of temperature from `lastDate`, whose 15:00Z starts the first Tokyo day after it, to `today`.
 * @param {string} lastDate
 * @param {Date} today
 */
export const query = (lastDate, today) =>
  'https://archive-api.open-meteo.com/v1/archive?latitude=35.75&longitude=139.75' +
  `&start_date=${lastDate}&end_date=${today.toISOString().slice(0, 10)}&hourly=temperature_2m&models=era5&timezone=GMT`;

/**
 * The whole Tokyo days of an archive answer after `lastDate`, each with its mean: labels read as UTC, the first day
 * from 15:00Z of `lastDate`, and a day only with its 24 hours in a row and none null, so the days end before the first
 * missing hour. Throws on an answer without hourly temperatures, or for another grid cell or time zone.
 * @param {{ latitude?: unknown; longitude?: unknown; utc_offset_seconds?: unknown; hourly?: { time?: unknown; temperature_2m?: unknown } }} response
 * @param {string} lastDate
 */
export function newDays(response, lastDate) {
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

/**
 * The line under the chart once days are added.
 * @param {ReadonlyMap<string, number>} added
 */
const shown = added =>
  `${added.size} days after ${last}, to ${[...added.keys()].at(-1)}, dashed: ERA5's newest days can still be revised.`;

/** @param {readonly { date: string; mean: number }[]} rows */
function marks(rows) {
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

/** @type {import('swiftplot').TooltipOptions} */
const text = {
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

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const host = box.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('p'));
  row.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0 0';
  const button = row.appendChild(document.createElement('button'));
  button.type = 'button';
  button.textContent = 'Load the newest days from Open-Meteo';
  const status = row.appendChild(document.createElement('span'));
  status.setAttribute('role', 'status');

  /** @type {Map<string, number>} */
  const added = new Map();
  const rows = () => [...days, ...Array.from(added, ([date, mean]) => ({ date, mean }))];
  const chart = plot(host, {
    x: time({ label: '' }),
    y: { domain: 'nice', label: 'Daily mean (C)' },
    theme: theme(),
    marks: marks(rows()),
    height: 340,
    use,
  });
  const watch = new MutationObserver(() => chart.update({ theme: theme() }));
  watch.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  let gone = false;
  button.onclick = () => {
    button.disabled = true;
    fetchNew()
      .then(
        fresh => {
          if (gone) return;
          if (!fresh.length) {
            status.textContent = `The archive has no whole day after ${last} yet; the chart is as it was.`;
            return;
          }
          for (const { date, mean } of fresh) added.set(date, mean);
          chart.update({ marks: marks(rows()) });
          status.textContent = shown(added);
        },
        () => {
          if (!gone) status.textContent = 'The newest days did not load; the chart is as it was.';
        },
      )
      .finally(() => (button.disabled = false));
  };
  return {
    destroy() {
      gone = true;
      watch.disconnect();
      chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
