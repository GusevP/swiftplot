import type { Theme } from 'swiftplot';
import { lineChart } from 'swiftplot/charts';
import { look } from './landing';
import { everyWhileVisible, whenNear } from './visible';

type Design = { theme?: Theme; colors?: string[] } & Record<string, unknown>;
type Own = {
  months: { month: string; visits: number; signups: number; orders: number }[];
  randomDesign: (random: () => number, dark?: boolean) => Design;
  keys: { line: readonly string[] };
  propsOf: (design: Design, of: readonly string[]) => object;
};
// A glob, not a static import: on a case-insensitive disk TypeScript resolves chart.js to its sibling Chart.tsx.
const own = Object.values(import.meta.glob<Own>('../examples/scripted/own-design/chart.js'))[0]!;

const root = document.documentElement;
const every = 5000;

export function designDemo(section: HTMLElement): void {
  const host = section.querySelector<HTMLElement>('#design-chart')!;
  whenNear(host, () => void own().then(m => start(section, host, m)));
}

function start(section: HTMLElement, host: HTMLElement, { months, randomDesign, keys, propsOf }: Own) {
  const panel = host.parentElement!;
  const code = section.querySelector('pre code')!;
  const swatches = [...section.querySelectorAll<HTMLElement>('.swatch')];
  const toggle = section.querySelector<HTMLButtonElement>('[data-design="toggle"]')!;
  const next = section.querySelector<HTMLButtonElement>('[data-design="next"]')!;
  const copy = section.querySelector<HTMLButtonElement>('[data-copy]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const site = () => {
    const { c, dark } = look();
    return { colors: c.slice(0, 3), theme: dark ? ('dark' as const) : ('light' as const) };
  };
  const chart = lineChart(host, {
    data: months,
    x: 'month',
    y: [
      { field: 'visits', label: 'Visits' },
      { field: 'signups', label: 'Signups' },
      { field: 'orders', label: 'Orders' },
    ],
    yAxis: { domain: [0, 220] },
    ...site(),
  });
  type Patch = Parameters<typeof chart.update>[0];

  let design: Design | undefined;
  const show = (colors: readonly string[]) => {
    code.textContent = JSON.stringify(design ? propsOf(design, keys.line) : site(), null, 2);
    swatches.forEach((s, i) => (s.style.background = colors[i] ?? ''));
  };
  const draw = () => {
    design = randomDesign(Math.random, root.dataset.theme === 'dark');
    panel.style.background = design.theme!.surface!;
    panel.style.color = design.theme!.text!;
    chart.update(Object.fromEntries(keys.line.map(k => [k, design![k]])) as Patch);
    show(design.colors!);
  };

  let paused = false;
  let hovered = host.matches(':hover');
  let selecting = false;
  const sync = everyWhileVisible(panel, every, draw, () => paused || hovered || selecting);
  const pause = (on: boolean) => {
    paused = on;
    toggle.textContent = on ? 'Resume' : 'Pause';
    sync();
  };
  const motion = () => {
    toggle.disabled = reduced.matches;
    if (reduced.matches) pause(true);
  };
  motion();
  reduced.addEventListener('change', motion);
  next.disabled = copy.disabled = false;
  const focused = document.activeElement;
  if (focused && section.contains(focused) && focused.matches(':focus-visible')) pause(true);

  toggle.addEventListener('click', () => pause(!paused));
  next.addEventListener('click', () => {
    pause(true);
    draw();
  });
  copy.addEventListener('click', () => pause(true));
  host.addEventListener('pointerenter', () => {
    hovered = true;
    sync();
  });
  host.addEventListener('pointerleave', () => {
    hovered = false;
    sync();
  });
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    selecting = !!s && !s.isCollapsed && code.contains(s.anchorNode);
    sync();
  });
  section.addEventListener('focusin', e => {
    if ((e.target as Element).matches(':focus-visible')) pause(true);
  });
  new MutationObserver(() => {
    if (design) return draw();
    const now = site();
    chart.update(now);
    show(now.colors);
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  show(site().colors);
}
