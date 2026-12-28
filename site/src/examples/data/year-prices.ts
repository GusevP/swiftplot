import { seeded } from './seeded';

const DAY = 86_400_000;
const first = Date.UTC(2025, 11, 1);
const noise = seeded(5);
const cents = (v: number) => Math.round(v * 100) / 100;

let last = 100;
export const yearPrices = Array.from({ length: 365 }, (_, i) => new Date(first + i * DAY))
  .filter(day => day.getUTCDay() % 6 !== 0)
  .map(day => {
    const open = last;
    const close = cents(open + (noise() - 0.48) * 5);
    last = close;
    return {
      date: day.toISOString().slice(0, 10),
      open,
      high: cents(Math.max(open, close) + noise() * 2),
      low: cents(Math.min(open, close) - noise() * 2),
      close,
    };
  });
