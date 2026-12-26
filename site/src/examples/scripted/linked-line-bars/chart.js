import { barChart, lineChart } from 'swiftplot/charts';
import 'swiftplot/sync'; // once in the app, or the charts are not linked

const days = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 2 + i)),
  visits: Math.round(1200 + 380 * Math.sin(i / 2) + (i % 7 > 4 ? -300 : 0)),
  signups: Math.round(40 + 14 * Math.cos(i / 3) + (i % 7 > 4 ? -12 : 0)),
}));

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const top = box.appendChild(document.createElement('div'));
  const below = box.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  top.style.cssText = below.style.cssText = 'flex: 1; min-height: 0';

  const visits = lineChart(top, { data: days, x: 'date', y: 'visits', zoom: true, sync: 'week' });
  const signups = barChart(below, { data: days, x: 'date', y: 'signups', sync: 'week' });
  return {
    destroy() {
      visits.destroy();
      signups.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
