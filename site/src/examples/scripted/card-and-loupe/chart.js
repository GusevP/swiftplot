import { beside, place } from 'swiftplot';
import { lineChart } from 'swiftplot/charts';
import 'swiftplot/loupe';

const minutes = Array.from({ length: 1440 }, (_, m) => {
  const busy = Math.sin((Math.PI * m) / 1440) ** 2;
  return {
    minute: m,
    api: Math.round(90 + 90 * busy + 14 * Math.sin(m / 9) + ((m * 7919) % 11)),
    web: Math.round(220 + 60 * busy + 18 * Math.sin(m / 13) + ((m * 6151) % 13)),
  };
});

/** @param {number} m */
const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * The minute nearest the pointer's x, the earlier of two as near, which the crosshair and the loupe read.
 * @param {Partial<import('swiftplot').Layout>} layout
 * @param {number} px
 */
const minuteAt = ({ xValue }, px) =>
  minutes[Math.max(0, Math.min(Math.ceil(Number(xValue?.(px)) - 0.5), minutes.length - 1))];

/** The card's height at most, its border included, in CSS pixels. */
const CARD = 72;

/**
 * Over or under the point, across it from the card; with no room there, past the card on its own side.
 * @param {import('swiftplot').LoupeAt} at
 */
export const clear = ({ hit, x, y, w, h, width, height }) => {
  // No hit, no card, as under a linked chart's pointer: the loupe stands where a tooltip would.
  if (!hit) return place(x, y, w, h, { width, height });
  const py = Math.max(0, Math.min(hit.py, height)); // a point the y axis cuts off can be outside the chart
  const { left } = place(hit.px, py, w, h, { width, height });
  const cardAbove = py > height / 2; // the half in which beside() puts the card above the point
  const across = cardAbove ? py + 12 : py - 12 - h;
  const past = cardAbove ? py - 24 - CARD - h : py + 24 + CARD;
  return { left, top: across >= 0 && across <= height - h ? across : past };
};

/** @param {HTMLElement} el */
export function mount(el) {
  const chart = lineChart(el, {
    data: minutes,
    x: 'minute',
    y: ['api', 'web'],
    xAxis: { format: clock, step: 240 },
    yAxis: { label: 'Response, ms' },
    tooltip: false,
    reach: Infinity,
    loupe: { size: [180, 90], parts: ['line', 'dot', 'grid', 'badge', 'window'], place: clear },
  });

  const card = chart.overlay.appendChild(document.createElement('div'));
  card.style.cssText = `position: absolute; left: 0; top: 0; width: max-content; box-sizing: border-box; max-height: ${CARD}px; overflow: auto; padding: 8px 12px; border: 1px solid; border-radius: 8px; background: Canvas; color: CanvasText`;
  card.hidden = true;
  const time = card.appendChild(document.createElement('b'));
  const figures = card.appendChild(document.createElement('div'));

  /** @type {Pick<import('swiftplot').Layout, 'width' | 'height' | 'xValue'>} */
  let room = { width: 0, height: 0 };
  /** @type {import('swiftplot').Hover | null} */
  let hover = null;
  const placeCard = () => {
    const row = hover?.hit && minuteAt(room, hover.px);
    card.hidden = !row;
    if (!hover?.hit || !row) return;
    time.textContent = clock(row.minute);
    figures.textContent = `api ${row.api} ms, web ${row.web} ms`;
    card.style.transform = beside(hover.hit.px, hover.hit.py, room);
  };
  // Set after the handle is there: given to lineChart(), onLayout would first run before it returns.
  chart.update({
    onLayout(layout) {
      room = layout;
      placeCard();
    },
    onHover(next) {
      hover = next;
      placeCard();
    },
  });
  return chart;
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
