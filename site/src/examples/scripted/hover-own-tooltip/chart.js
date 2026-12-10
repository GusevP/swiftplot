import { place } from 'swiftplot';
import { comboChart } from 'swiftplot/charts';

const nights = [
  { night: 'Mon', booked: 82, seats: 240 },
  { night: 'Tue', booked: 96, seats: 240 },
  { night: 'Wed', booked: 128, seats: 240 },
  { night: 'Thu', booked: 104, seats: 240 },
  { night: 'Fri', booked: 167, seats: 240 },
  { night: 'Sat', booked: 176, seats: 240 },
  { night: 'Sun', booked: 121, seats: 240 },
];

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('p'));
  const host = box.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  row.style.cssText = 'display: flex; flex-wrap: wrap; gap: 0 16px; margin: 0 0 8px';
  host.style.cssText = 'flex: 1; min-height: 0';

  /** @param {string} name */
  const checkbox = name => {
    const label = row.appendChild(document.createElement('label'));
    const input = label.appendChild(document.createElement('input'));
    input.type = 'checkbox';
    input.checked = true;
    input.onchange = () => show();
    label.append(` ${name}`);
    return input;
  };
  const dim = checkbox('Dim');
  const crosshair = checkbox('Crosshair');
  const hoverColor = checkbox('Hover colour');

  const chart = comboChart(host, {
    data: nights,
    x: 'night',
    bars: 'booked',
    lines: 'seats',
    hoverColor: '#f59e0b',
    tooltip: false,
  });
  const show = () =>
    chart.update({
      dim: dim.checked ? 0.3 : false,
      crosshair: crosshair.checked,
      hoverColor: hoverColor.checked ? '#f59e0b' : undefined,
    });

  const card = chart.overlay.appendChild(document.createElement('div'));
  card.style.cssText =
    'position: absolute; left: 0; top: 0; width: max-content; padding: 8px 12px; border: 1px solid; border-radius: 8px; background: Canvas; color: CanvasText';
  const name = card.appendChild(document.createElement('b'));
  const figures = card.appendChild(document.createElement('div'));

  let room = { width: 0, height: 0 };
  /** @type {import('swiftplot').Hover['hit']} */
  let hit = null;
  const placeCard = () => {
    const night = nights[hit?.source ?? -1];
    card.hidden = !night;
    if (!hit || !night) return;
    name.textContent = night.night;
    figures.textContent = `${night.booked} of ${night.seats} seats booked`;
    const { left, top } = place(hit.px, hit.py, card.offsetWidth, card.offsetHeight, room);
    card.style.translate = `${left}px ${top}px`;
  };
  // Set after the handle is there: given to comboChart(), onLayout would first run before it returns.
  chart.update({
    onLayout(layout) {
      room = layout;
      placeCard();
    },
    onHover(hover) {
      hit = hover?.hit ?? null;
      placeCard();
    },
  });
  return {
    destroy() {
      chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
