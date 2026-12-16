import { lineChart } from 'swiftplot/charts';
import 'swiftplot/loupe';
import wave from './heat-wave.json';

const DAY = 86_400_000;
/** x is days since 1970-01-01 on Tokyo's clock, so the axis' round steps of a day or more fall on Tokyo midnights. */
const first = Date.parse(wave.start) / DAY;
const last = first + wave.days - 1 / 24;
const from = Date.parse(wave.from) / DAY;
const to = Date.parse(wave.to) / DAY + 1;
const width = Math.min(210, last - first);
const left = Math.min(Math.max((from + to - width) / 2, first), last - width);
/** @type {[number, number]} */
const week = [left, left + width];
/** @type {[number, number]} */
const every = [first, last];
/**
 * Whether a window shows every hour, as a double-click, a zoom out or the button leaves it.
 * @param {readonly [number, number]} x
 */
const whole = ([a, b]) => b - a > last - first - 1 / 24;

/**
 * The hours of `days` whole Tokyo days from little-endian 16-bit tenths of a degree: each hour's time in days and its
 * temperature.
 * @param {ArrayBuffer} buffer
 * @param {number} days
 */
export function decode(buffer, days) {
  if (buffer.byteLength !== days * 48)
    throw new Error(`the hourly file holds ${buffer.byteLength} bytes, not the ${days * 48} of ${days} days`);
  const bytes = new DataView(buffer);
  const time = new Float64Array(days * 24);
  const temperature = new Float32Array(days * 24);
  for (let i = 0; i < time.length; i++) {
    time[i] = first + i / 24;
    temperature[i] = bytes.getInt16(2 * i, true) / 10;
  }
  return { time, temperature };
}

/** @type {Promise<ReturnType<typeof decode>> | undefined} */
let hours;
/** The decoded hours, fetched once; a failure is forgotten, so the next call asks again. */
export function load() {
  hours ??= fetch('/stories/weather/hours-v1.i16')
    .then(response => {
      if (!response.ok) throw new Error(`the hourly file: ${response.status}`);
      return response.arrayBuffer();
    })
    .then(buffer => decode(buffer, wave.days))
    .catch(error => {
      hours = undefined;
      throw error;
    });
  return hours;
}

/** @param {number} t */
const tokyo = t => new Date(Math.round(t * DAY)).toISOString();
/** @param {number} t */
export const date = t => tokyo(t).slice(0, 10);
/** @param {number} t */
export const hour = t => `${date(t)} ${tokyo(t).slice(11, 16)}`;
/** @param {number} t */
export const tick = t => (Math.round(t * DAY) % DAY ? hour(t) : date(t));

/**
 * The hour nearest t, held to the file's, so the tooltip and the loupe read a whole hour's own value.
 * @param {number} t
 */
const atHour = t => first + Math.min(Math.max(Math.round((t - first) * 24), 0), wave.days * 24 - 1) / 24;

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  /** @type {{ destroy(): void } | undefined} */
  let chart;
  let gone = false;
  const show = () => {
    box.replaceChildren();
    load().then(
      ({ time, temperature }) => {
        if (gone) return;
        const row = box.appendChild(document.createElement('p'));
        row.style.margin = '0 0 8px';
        const button = row.appendChild(document.createElement('button'));
        button.type = 'button';
        const host = box.appendChild(document.createElement('div'));
        host.style.cssText = 'flex: 1; min-height: 0';
        /** @type {[number, number]} */
        let shown = week;
        const label = () => (button.textContent = whole(shown) ? 'Back to the heat wave' : 'Show every hour');
        label();
        const drawn = lineChart(host, {
          data: { time, temperature },
          x: 'time',
          y: [{ field: 'temperature', label: 'Temperature' }],
          zoom: { min: 0.25 },
          tooltip: { snap: atHour },
          loupe: { size: [240, 200] },
          view: { x: shown },
          onViewChange(view) {
            shown = view.x;
            drawn.update({ view });
            label();
          },
          zones: [{ x: [from, to], text: 'The hottest week' }],
          xAxis: { label: '', domain: 'data', format: tick, valueFormat: hour },
          yAxis: { label: 'Temperature (C)', format: { maximumFractionDigits: 1 }, fit: 'window' },
        });
        chart = drawn;
        button.onclick = () => {
          shown = whole(shown) ? week : every;
          drawn.update({ view: { x: shown } });
          label();
        };
      },
      () => {
        if (gone) return;
        const note = box.appendChild(document.createElement('p'));
        note.textContent = 'The hourly file did not load. ';
        const retry = note.appendChild(document.createElement('button'));
        retry.type = 'button';
        retry.textContent = 'Try again';
        retry.onclick = show;
      },
    );
  };
  show();
  return {
    destroy() {
      gone = true;
      chart?.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
