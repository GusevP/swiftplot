import { dark, light, line, loupe, plot, ticked, tooltip } from 'swiftplot';

const minutes = Array.from({ length: 1440 }, (_, m) => m);
const perMinute = minutes.map(m =>
  Math.round(30 + 50 * Math.sin((Math.PI * m) / 1440) ** 2 + ((m * 7919) % 17)),
);
let total = 0;
const served = perMinute.map(n => (total += n));

/** @param {number} m */
const clock = m => {
  const r = Math.round(m);
  return `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
};

/** @param {HTMLElement} el */
export function mount(el) {
  return plot(el, {
    x: ticked({ domain: [0, 1439], label: 'Time', format: clock }, { step: 180 }),
    y: { domain: 'nice', label: 'Requests served' },
    theme: document.documentElement.dataset.theme === 'dark' ? dark : light,
    marks: [line({ x: minutes, y: served, label: 'served', color: '#0891b2' })],
    use: [
      tooltip({
        mode: 'x',
        title: clock,
        snap: Math.round,
        value: v => `${v.toLocaleString('en')} so far`,
      }),
      loupe({ size: [240, 160], badge: ({ x: m }) => `${perMinute[Math.round(m)]} a minute` }),
    ],
  });
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
