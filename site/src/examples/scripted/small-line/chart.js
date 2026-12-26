import { a11y, dark, light, line, plot, tooltip } from 'swiftplot';

const hours = Array.from({ length: 24 }, (_, h) => h);
const requests = hours.map(h =>
  Math.round(420 - 300 * Math.cos((Math.PI * (h - 3)) / 12) + ((h * 37) % 11) * 9),
);

/** @param {number} h */
const clock = h => `${String(h).padStart(2, '0')}:00`;

/** @type {import('swiftplot').TooltipOptions} */
const tip = { mode: 'x', snap: Math.round, title: clock, value: v => v.toFixed(0) };

/** @param {HTMLElement} el */
export function mount(el) {
  return plot(el, {
    x: { domain: [0, 23], label: 'Hour', format: clock },
    y: { domain: 'nice', label: 'Requests' },
    theme: document.documentElement.dataset.theme === 'dark' ? dark : light,
    marks: [line({ x: hours, y: requests, color: '#0891b2', label: 'Requests' })],
    description: 'Requests in each hour of one day',
    use: [tooltip(tip), a11y(tip)],
  });
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
