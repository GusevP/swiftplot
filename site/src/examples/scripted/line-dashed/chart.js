import { lineChart } from 'swiftplot/charts';

const names = ['api', 'web', 'jobs'];
const days = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 1 + i)),
  api: Math.round(120 + i * 3 + 30 * Math.sin(i / 3)),
  web: Math.round(80 + i * 1.5 + 18 * Math.cos(i / 4)),
  jobs: Math.round(40 + 12 * Math.sin(i / 2) + i),
}));
const today = new Date(Date.UTC(2026, 10, 20));
const dashes = { web: [8, 4], jobs: [0, 6] };

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('p'));
  const host = box.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  row.style.cssText = 'display: flex; gap: 8px; margin: 0 0 8px';
  host.style.cssText = 'flex: 1; min-height: 0';

  const chart = lineChart(host, { data: days, x: 'date', dashes, dashFrom: today });
  /** @type {string[]} */
  let pinned = [];
  /** @param {string | null} hovered */
  const focus = hovered => chart.update({ focused: pinned.length ? { ids: pinned, pin: true } : hovered });
  for (const name of names) {
    const button = row.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', 'false');
    button.onpointerenter = button.onfocus = () => focus(name);
    button.onpointerleave = button.onblur = () => focus(null);
    button.onclick = () => {
      pinned = pinned.includes(name) ? pinned.filter(n => n !== name) : [...pinned, name];
      button.setAttribute('aria-pressed', String(pinned.includes(name)));
      focus(name);
    };
  }
  return {
    destroy() {
      chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
