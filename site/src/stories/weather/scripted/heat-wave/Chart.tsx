import { useEffect, useState } from 'react';
import { LineChart } from '@swiftplot/react';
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
const week: [number, number] = [left, left + width];
const every: [number, number] = [first, last];
/** Whether a window shows every hour, as a double-click, a zoom out or the button leaves it. */
const whole = ([a, b]: readonly [number, number]) => b - a > last - first - 1 / 24;

/** The hours of `days` whole Tokyo days from little-endian 16-bit tenths of a degree: each hour's time in days and its temperature. */
function decode(buffer: ArrayBuffer, days: number) {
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
type Hours = ReturnType<typeof decode>;

let hours: Promise<Hours> | undefined;
/** The decoded hours, fetched once; a failure is forgotten, so the next call asks again. */
function load() {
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

const tokyo = (t: number) => new Date(Math.round(t * DAY)).toISOString();
const date = (t: number) => tokyo(t).slice(0, 10);
const hour = (t: number) => `${date(t)} ${tokyo(t).slice(11, 16)}`;
const tick = (t: number) => (Math.round(t * DAY) % DAY ? hour(t) : date(t));
/** The hour nearest t, held to the file's, so the tooltip and the loupe read a whole hour's own value. */
const atHour = (t: number) =>
  first + Math.min(Math.max(Math.round((t - first) * 24), 0), wave.days * 24 - 1) / 24;

const y = [{ field: 'temperature', label: 'Temperature' }] as const;
const zoom = { min: 0.25 };
const tooltip = { snap: atHour };
const loupe = { size: [240, 200] } as const;
const zones = [{ x: [from, to] as const, text: 'The hottest week' }];
const xAxis = { label: '', domain: 'data', format: tick, valueFormat: hour } as const;
const yAxis = { label: 'Temperature (C)', format: { maximumFractionDigits: 1 }, fit: 'window' as const };

export function Chart() {
  const [data, setData] = useState<Hours>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [view, setView] = useState<{ x: [number, number] }>({ x: week });
  useEffect(() => {
    let live = true;
    setFailed(false);
    load().then(
      h => live && setData(h),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [tries]);
  if (failed)
    return (
      <p>
        The hourly file did not load.{' '}
        <button type="button" onClick={() => setTries(n => n + 1)}>
          Try again
        </button>
      </p>
    );
  if (!data) return null;
  return (
    <>
      <p style={{ margin: '0 0 8px' }}>
        <button type="button" onClick={() => setView({ x: whole(view.x) ? week : every })}>
          {whole(view.x) ? 'Back to the heat wave' : 'Show every hour'}
        </button>
      </p>
      <LineChart
        data={data}
        x="time"
        y={y}
        zoom={zoom}
        tooltip={tooltip}
        loupe={loupe}
        view={view}
        onViewChange={setView}
        zones={zones}
        xAxis={xAxis}
        yAxis={yAxis}
        height={420}
      />
    </>
  );
}
