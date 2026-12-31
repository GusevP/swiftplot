import { afterEach, expect, test, vi } from 'vitest';

import { barChart, comboChart, lineChart, mount } from '../../src/charts/index.js';
import { bar, dark, notes, plot } from '../../src/index.js';
import '../../src/notes.js';
import { contextMock, errors, KeptContext, MockContext } from './errors.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const standIn = (Context?: typeof MockContext) => {
  const rest = contextMock();
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole 2D context, as vitest-canvas-mock does
  const mock: any = Context
    ? new Proxy(new Context(), {
        get: (target, k, me) => (k in target ? Reflect.get(target, k, me) : rest[k]),
      })
    : rest;
  vi.stubGlobal('CanvasRenderingContext2D', Context ?? MockContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
};

test.each([
  ['no canvas', () => {}],
  ['a canvas mock that answers everything', () => standIn()],
  ['a canvas mock that reads back no colour', () => standIn(MockContext)],
  ['a canvas mock that keeps the colours it is given', () => standIn(KeptContext)],
] as const)('with %s, notes are written, set, refused and taken away with their chart', (_, given) => {
  given();
  const seen = errors();
  const el = document.body.appendChild(document.createElement('div'));
  const n = notes([{ x: 5, y: 5, text: 'Peak\n2008', color: '#0891b2' }]);
  const chart = plot(el, {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 10], label: '' },
    dim: 0.3,
    marks: [
      bar({ x1: [2], x2: [8], y: [9], color: '#1e3a8a', label: 'a' }),
      bar({ x1: [8], x2: [9], y: [9], color: '#1e3a8a', label: 'b', hoverColor: '#000000' }),
    ],
    use: [n],
  });
  const said = () =>
    [...el.querySelectorAll('div')].filter(e => !e.children.length && /[a-z]/i.test(e.textContent!));
  expect(said().map(e => e.textContent)).toEqual(['Peak']);
  expect(el.textContent).toContain('Peak2008');
  for (const focused of ['b', 'a', null]) {
    chart.update({ focused });
    expect(said().map(e => e.textContent)).toEqual(['Peak']);
  }
  chart.update({ selected: [{ id: 'b', rows: [0] }] });
  n.set([{ x: 5, y: 5, text: 'Low' }]);
  chart.update({ theme: dark });
  expect(said().map(e => e.textContent)).toEqual(['Low']);
  expect(() => n.set([{ x: 5, y: 5, text: '' }])).toThrow('notes[0].text takes');
  expect(said().map(e => e.textContent)).toEqual(['Low']);
  n.set([{ x: 5, y: 5, text: 'Ring', ring: true, leader: true }]);
  expect(said().map(e => e.textContent)).toEqual(['Ring']);
  // The text, and the ring and the leader with an edge each.
  expect(said()[0]!.parentElement!.childElementCount).toBe(5);
  // Ringed where it has no room, with a button that shows it, on a plot of 1 px.
  chart.update({ width: 100, margin: { left: 50, right: 49 } });
  const button = el.querySelector('button')!;
  expect(button.getAttribute('aria-label')).toBe('Ring');
  const shown = () => [...el.querySelectorAll<HTMLElement>('div[aria-hidden=true]')].at(-1)!.style.display;
  for (const [open, leave] of [
    [['pointerenter', 'pointermove'], 'pointerleave'],
    [['focus'], 'blur'],
    [['click'], undefined],
  ] as const) {
    for (const type of open) button.dispatchEvent(new MouseEvent(type));
    expect(shown()).toBe('');
    chart.update({ y: { domain: [0, 12], label: '' } });
    expect(shown()).toBe('');
    if (leave) button.dispatchEvent(new MouseEvent(leave));
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(shown()).toBe('none');
    chart.update({ y: { domain: [0, 10], label: '' } });
    expect(shown()).toBe('none');
  }
  n.set([]);
  expect(said()).toEqual([]);
  expect(el.querySelector('button')).toBeNull();
  chart.destroy();
  expect(el.childElementCount).toBe(0);
  expect(seen).toEqual([]);
});

test.each([
  ['lineChart', lineChart, { x: 'd', y: 'v' }],
  ['barChart', barChart, { x: 'd', y: 'v' }],
  ['comboChart', comboChart, { x: 'd', bars: 'v' }],
] as const)(
  'the notes of a %s are written, changed, refused and taken away without a canvas',
  (name, chart, own) => {
    const seen = errors();
    const el = document.body.appendChild(document.createElement('div'));
    const draw = chart as unknown as typeof lineChart;
    const data = [1, 2, 3].map(v => ({ d: `2024-01-0${v}`, v }));
    const at = { x: '2024-01-02', y: 1 };
    const box = { width: 300, height: 200, animate: false } as const;
    const c = draw(el, { ...box, data, ...own, notes: [{ ...at, text: 'Peak' }] } as never);
    expect(el.textContent).toContain('Peak');
    c.update({ notes: [{ ...at, text: 'Low', ring: true }] });
    expect(el.textContent).toContain('Low');
    expect(el.textContent).not.toContain('Peak');
    expect(() => c.update({ notes: [{ ...at, text: '' }] })).toThrow(`${name}: notes[0].text takes`);
    expect(el.textContent).toContain('Low');
    c.update({ notes: [] });
    expect(el.textContent).not.toContain('Low');
    c.destroy();
    expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', () => {}],
  ['a canvas mock that answers everything', () => standIn()],
  ['a canvas mock that reads back no colour', () => standIn(MockContext)],
  ['a canvas mock that keeps the colours it is given', () => standIn(KeptContext)],
] as const)(
  'with %s, the notes of mount() are written, changed, refused and taken away, alone and over a notes() in use',
  (_, given) => {
    given();
    const seen = errors();
    for (const use of [[], [notes([{ x: 5, y: 5, text: 'Own' }])]]) {
      const el = document.body.appendChild(document.createElement('div'));
      const c = mount(el, {
        width: 300,
        height: 200,
        animate: false,
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 10], label: '' },
        marks: [bar({ x1: [2], x2: [8], y: [9], color: '#1e3a8a' })],
        use,
        notes: [{ x: 5, y: 5, text: 'Peak' }],
      });
      const said = () => ['Own', 'Peak', 'Low'].filter(t => el.textContent!.includes(t));
      expect(said()).toEqual(['Peak']);
      c.update({ notes: [{ x: 5, y: 5, text: 'Low', ring: true }] });
      expect(said()).toEqual(['Low']);
      expect(() => c.update({ notes: [{ x: 5, y: 5, text: '' }] })).toThrow('mount: notes[0].text takes');
      expect(said()).toEqual(['Low']);
      c.update({ notes: undefined });
      expect(said()).toEqual(use.length ? ['Own'] : []);
      c.destroy();
      expect(el.childElementCount).toBe(0);
    }
    expect(seen).toEqual([]);
  },
);
