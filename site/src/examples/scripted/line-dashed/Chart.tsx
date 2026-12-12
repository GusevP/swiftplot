import { useState } from 'react';
import { LineChart } from '@swiftplot/react';

const names = ['api', 'web', 'jobs'];
const days = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 1 + i)),
  api: Math.round(120 + i * 3 + 30 * Math.sin(i / 3)),
  web: Math.round(80 + i * 1.5 + 18 * Math.cos(i / 4)),
  jobs: Math.round(40 + 12 * Math.sin(i / 2) + i),
}));
const today = new Date(Date.UTC(2026, 10, 20));
const dashes = { web: [8, 4], jobs: [0, 6] };

export function Chart() {
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string[]>([]);
  const toggle = (name: string) =>
    setPinned(pinned.includes(name) ? pinned.filter(n => n !== name) : [...pinned, name]);
  const focused = pinned.length ? { ids: pinned, pin: true } : hovered;
  return (
    <>
      <p style={{ display: 'flex', gap: 8 }}>
        {names.map(name => (
          <button
            key={name}
            type="button"
            aria-pressed={pinned.includes(name)}
            onClick={() => toggle(name)}
            onPointerEnter={() => setHovered(name)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(name)}
            onBlur={() => setHovered(null)}
          >
            {name}
          </button>
        ))}
      </p>
      <LineChart data={days} x="date" dashes={dashes} dashFrom={today} focused={focused} height={320} />
    </>
  );
}
