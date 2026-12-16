import { normal, seeded } from './seeded';

const first = Date.UTC(2026, 11, 1);
const STEP = 600_000;
const noise = normal(seeded(17));
const day = (t: number) => Math.max(0, Math.sin((Math.PI * (((t / 3_600_000) % 24) - 6)) / 16));

export const usage = Array.from({ length: 7 * 144 }, (_, i) => {
  const t = first + i * STEP;
  const weekend = new Date(t).getUTCDay() % 6 === 0 ? 0.6 : 1;
  const at = (base: number, swing: number, spread: number) =>
    Math.round(Math.max(0, base + swing * weekend * day(t) + spread * noise()) * 1000) / 1000;
  return {
    time: new Date(t).toISOString().replace('.000', ''),
    api: at(0.8, 1.1, 0.12),
    web: at(0.5, 0.7, 0.08),
    jobs: at(0.3, 0.2, 0.15),
  };
});
