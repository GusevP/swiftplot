import { seeded } from './seeded';

const noise = seeded(57);
const offline = new Set([4, 5, 11]);
const rain = (base: number) => Math.max(0, Math.round((base + (noise() - 0.4) * 9) * 10) / 10);

export const stations = Array.from({ length: 14 }, (_, i) => ({
  day: i + 1,
  north: rain(6),
  south: rain(4),
  east: offline.has(i) ? null : rain(5),
}));
