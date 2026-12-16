import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, days, snapshotEnd, type Hours } from '../src/stories/weather/days.ts';
import { CITY_PERIODS, cityCounts, type Daily } from '../src/stories/weather/derive.ts';

const TOKYO = { city: 'Tokyo', latitude: 35.75, longitude: 139.75 };
// The grid cells the archive answers for each city's centre, and each city's standard offset in hours.
const CITIES = [
  { city: 'Phoenix', latitude: 33.5, longitude: -112, offset: -7 },
  { city: 'Sydney', latitude: -33.75, longitude: 151, offset: 10 },
  { city: 'New York', latitude: 40.75, longitude: -74, offset: -5 },
  { city: 'London', latitude: 51.5, longitude: -0.25, offset: 0 },
];
const FIRST = 1940;
const PARTS = 4;
const PAUSE = 20_000;
const LIMIT_WAIT = 65_000;
const TRIES = 5;

const daily = fileURLToPath(new URL('../src/stories/weather/data/daily.json', import.meta.url));
const hourly = fileURLToPath(new URL('../public/stories/weather/hours-v1.i16', import.meta.url));
const cities = fileURLToPath(new URL('../src/stories/weather/data/cities.json', import.meta.url));

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const seconds = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;
let asked = false;

/** The archive's hours from midnight UTC of `start` to 23:00Z of `end`, checked whole; each request after the first waits `PAUSE`. */
async function get(
  place: { latitude: number; longitude: number },
  start: string,
  end: string,
): Promise<Hours> {
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&start_date=${start}&end_date=${end}&hourly=temperature_2m,precipitation&models=era5` +
    '&timezone=GMT&timeformat=unixtime';
  if (asked) await sleep(PAUSE);
  asked = true;
  console.log(`${start} to ${end}`);
  for (let tries = 1; ; tries++) {
    const res = await fetch(url, { headers: { 'user-agent': 'swiftplot-site weather snapshot' } });
    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      throw new Error(`weather: ${res.status} ${text.slice(0, 200)}`);
    }
    if (res.ok) {
      if (
        body.latitude !== place.latitude ||
        body.longitude !== place.longitude ||
        body.utc_offset_seconds !== 0
      )
        throw new Error(
          `weather: answered for ${body.latitude}, ${body.longitude}, offset ${body.utc_offset_seconds}`,
        );
      const part = {
        time: body.hourly.time,
        temperature: body.hourly.temperature_2m,
        rain: body.hourly.precipitation,
      };
      check(part, seconds(start), seconds(end) + 23 * 3600);
      return part;
    }
    if (tries >= TRIES || !/minutely/i.test(body.reason ?? ''))
      throw new Error(`weather: ${res.status} ${body.reason}`);
    console.log(`minute limit, waiting ${LIMIT_WAIT / 1000} s`);
    await sleep(LIMIT_WAIT);
  }
}

/** The hours from midnight UTC of `start` to 23:00Z of `end`, asked for in parts of `size` years. */
async function hoursOf(
  place: { latitude: number; longitude: number },
  start: string,
  end: string,
  size: number,
) {
  const [first, last] = [Number(start.slice(0, 4)), Number(end.slice(0, 4))];
  let all: Hours = { time: [], temperature: [], rain: [] };
  for (let from = first; from <= last; from += size) {
    const to = Math.min(from + size - 1, last);
    const part = await get(
      place,
      from === first ? start : `${from}-01-01`,
      to === last ? end : `${to}-12-31`,
    );
    all = {
      time: all.time.concat(part.time),
      temperature: all.temperature.concat(part.temperature),
      rain: all.rain.concat(part.rain),
    };
  }
  check(all, seconds(start), seconds(end) + 23 * 3600);
  return all;
}

// `node scripts/weather.ts cities && oxfmt src/stories/weather/data/cities.json` counts the cities again from the daily.json
// on disk, leaving the snapshot as it is.
if (process.argv[2] !== 'cities') {
  const end = snapshotEnd(new Date());
  const last = Number(end.slice(0, 4));
  const { hours, ...columns } = days(
    await hoursOf(TOKYO, `${FIRST}-01-01`, end, Math.ceil((last - FIRST + 1) / PARTS)),
  );
  const bytes = new DataView(new ArrayBuffer(hours.length * 2));
  hours.forEach((t, i) => bytes.setInt16(i * 2, t, true));
  mkdirSync(dirname(daily), { recursive: true });
  mkdirSync(dirname(hourly), { recursive: true });
  writeFileSync(daily, JSON.stringify({ id: 'tokyo-era5-daily-v1', ...columns }) + '\n');
  writeFileSync(hourly, new Uint8Array(bytes.buffer));
  console.log(`${columns.max.length} days, ${columns.start} to ${end}`);
}

// A day either side of the periods, so that every city's first and last local day in them is whole.
const [from, to] = [CITY_PERIODS[0][0], CITY_PERIODS.at(-1)![1]];
const counted = [{ city: TOKYO.city, ...cityCounts(JSON.parse(readFileSync(daily, 'utf8')) as Daily) }];
for (const { city, offset, ...place } of CITIES) {
  const d = days(await hoursOf(place, `${from - 1}-12-31`, `${to + 1}-01-01`, 21), { offset: offset * 3600 });
  counted.push({ city, ...cityCounts(d) });
}
writeFileSync(
  cities,
  JSON.stringify({ id: 'cities-era5-v1', periods: CITY_PERIODS, cities: counted }) + '\n',
);
console.log(counted);
