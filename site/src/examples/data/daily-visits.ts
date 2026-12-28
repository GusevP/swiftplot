import { seeded } from './seeded';

const DAY = 86_400_000;
const first = Date.UTC(2024, 11, 1);
const noise = seeded(31);

export const dailyVisits = Array.from({ length: 730 }, (_, i) => {
  const t = first + i * DAY;
  const weekend = new Date(t).getUTCDay() % 6 === 0 ? 0.7 : 1;
  const season = 1 + 0.25 * Math.sin((2 * Math.PI * (i - 60)) / 365);
  const at = (base: number, growth: number) =>
    Math.round((base + growth * i) * season * weekend * (0.9 + 0.2 * noise()));
  return { date: new Date(t).toISOString().slice(0, 10), web: at(900, 0.6), app: at(300, 1.4) };
});
