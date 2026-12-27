// @vitest-environment jsdom
import { whenSettled } from 'swiftplot';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { mountExample } from '../src/charts/mount';
import { siteColors } from '../src/codegen/index';
import {
  compose,
  fromQuery,
  resolve,
  switchKey,
  type EasyExample,
  type State,
  type Switch,
} from '../src/examples/define';
import { examples } from '../src/examples/index';
import { chartPages, composed } from '../src/examples/pages';

// The marks read Path2D once, as they load.
vi.hoisted(() => {
  const Path = function () {};
  Path.prototype = new Proxy({}, { get: (_, k) => (typeof k === 'string' ? () => {} : undefined) });
  Object.assign(globalThis, { Path2D: Path });
});

let thrown: unknown[];
const caught = (e: ErrorEvent) => {
  e.preventDefault();
  thrown.push(e.error);
};
let painted: number;

beforeEach(() => {
  thrown = [];
  painted = 0;
  const state: Record<string | symbol, unknown> = {
    measureText: (s: string) => ({
      width: s.length * 6,
      actualBoundingBoxAscent: 9,
      actualBoundingBoxDescent: 3,
    }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    fill: () => void painted++,
    drawImage: () => void painted++,
    stroke: (path?: Path2D) => void (path && painted++),
  };
  const context = new Proxy(
    {},
    {
      get: (_, k) => (k in state ? state[k] : () => {}),
      set: (_, k, v) => {
        state[k] = v;
        return true;
      },
      defineProperty: () => true,
    },
  );
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext = () => context;
    },
  );
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string) =>
    kind === '2d' ? context : null) as never);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(720);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(360);
  siteColors.forEach((c, i) => document.documentElement.style.setProperty(`--c${i + 1}`, c));
  window.addEventListener('error', caught);
});
afterEach(() => {
  window.removeEventListener('error', caught);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

async function draw(definition: EasyExample, state: State) {
  const el = document.body.appendChild(document.createElement('div'));
  const before = painted;
  const mounted = mountExample(el, definition, state);
  try {
    await whenSettled(el);
    if (thrown.length) throw thrown[0];
    if (painted === before) throw new Error('nothing was drawn');
  } finally {
    mounted.destroy();
    el.remove();
  }
}

const valuesOf = (s: Switch): readonly unknown[] => (s.kind === 'boolean' ? [true, false] : s.values);
const flips = (s: Switch): State[] =>
  valuesOf(s)
    .filter(v => v !== s.value)
    .map(v => ({ [switchKey(s)]: v }));

/** States that hold every pair of values of every two switches, each drawn once: a switch a state leaves out is at its start. */
const pairs = (switches: readonly Switch[]): State[] => [
  {},
  ...switches.flatMap(flips),
  ...switches.flatMap((s, i) =>
    switches.slice(i + 1).flatMap(t => flips(s).flatMap(a => flips(t).map(b => ({ ...a, ...b })))),
  ),
];

const easy = (id: string) => examples.get(id) as EasyExample;
const members = chartPages.flatMap(page => page.members);
const definitionOf = (id: string) => composed(easy(id)).definition as EasyExample;

test('pairs() holds each value of each two switches together, and no state twice', () => {
  const [stack, text, legend] = easy('bar-grouped').switches;
  const tooltip = easy('bar-labels').switches.find(s => switchKey(s) === 'tooltip');
  expect(pairs([])).toEqual([{}]);
  expect(pairs([tooltip!])).toEqual([{}, { tooltip: 'nearest' }, { tooltip: 'off' }]);
  const switches = [stack!, text!, legend!, tooltip!];
  const starts = Object.fromEntries(switches.map(s => [switchKey(s), s.value]));
  const states = pairs(switches).map(state => ({ ...starts, ...state }));
  for (const [i, s] of switches.entries())
    for (const t of switches.slice(i + 1))
      for (const v of valuesOf(s))
        for (const w of valuesOf(t))
          expect(states).toContainEqual(expect.objectContaining({ [switchKey(s)]: v, [switchKey(t)]: w }));
  expect(new Set(states.map(state => JSON.stringify(state))).size).toBe(states.length);
});

test('a combination the chart refuses fails here, as a shared Horizontal does beside a line on y', async () => {
  const page = chartPages.find(p => p.slug === 'bar')!;
  const open = { ...page, members: page.members.map(m => ({ ...m, unavailable: undefined }) as typeof m) };
  for (const [id, message] of [
    ['bar-time-target', /takes only x, in numbers, on a horizontal chart/],
    ['bar-negative', /takes only x, in numbers, on a horizontal chart/],
  ] as const) {
    const { definition } = compose(open, easy(id));
    await expect(draw(definition, { horizontal: true }), id).rejects.toThrow(message);
  }
  const { definition } = compose(open, easy('bar-horizontal'));
  await expect(draw(definition, { horizontal: false, 'yAxis.reverse': true })).rejects.toThrow(
    /yAxis\.reverse applies to horizontal bars/,
  );
});

describe.each(members)('$id on its chart page', ({ id }) => {
  test('draws with every pair of switch values', { timeout: 60_000 }, async () => {
    const definition = definitionOf(id);
    for (const state of pairs(definition.switches))
      await draw(definition, state).catch((cause: Error) => {
        throw new Error(`${id} in ${JSON.stringify(state)}: ${cause.message}`, { cause });
      });
  });

  test('each switch alone changes the props', () => {
    const definition = definitionOf(id);
    const start = resolve(definition, {});
    for (const s of definition.switches)
      for (const state of flips(s))
        expect(resolve(definition, state), JSON.stringify(state)).not.toEqual(start);
  });
});

test('every page groups every switch of its members', () => {
  for (const { id } of members) expect(composed(easy(id)).rest, id).toEqual([]);
});

test('an option has one label on every chart page and in the recipes', () => {
  const labels: Record<string, string> = {
    horizontal: 'Horizontal',
    stack: 'Stack',
    points: 'Points',
    lineWidth: 'Line width',
    maxBarWidth: 'Max width',
    legend: 'Legend',
    grid: 'Grid',
    zoom: 'Zoom',
    crosshair: 'Crosshair',
    locale: 'Locale',
    'yAxis.reverse': 'Reversed',
  };
  const seen = new Set<string>();
  for (const e of examples.values()) {
    const { groups, rest } = composed(e);
    for (const s of [...groups.flatMap(g => g.controls.map(c => c.switch)), ...rest]) {
      const key = switchKey(s);
      const label = key === 'tooltip' && s.kind === 'boolean' ? 'Tooltip' : labels[key];
      if (label === undefined) continue;
      seen.add(key);
      expect(s.label, `${key} on ${e.id}`).toBe(label);
    }
  }
  expect([...seen].sort()).toEqual([...Object.keys(labels), 'tooltip'].sort());
});

test('Fill is on where a line on its own has the fade, and off takes it away', () => {
  for (const id of ['line-gaps', 'line-log', 'running-total']) {
    const definition = definitionOf(id);
    expect(resolve(definition, {}), id).not.toHaveProperty('fill');
    expect(definition.switches.find(s => switchKey(s) === 'fill')?.value, id).toBe(true);
    expect(resolve(definition, { fill: false }).fill, id).toBe(false);
  }
  for (const id of ['line-zoom', 'line-from-rows', 'line-long-data']) {
    const definition = definitionOf(id);
    expect(resolve(definition, {}), id).not.toHaveProperty('fill');
    expect(resolve(definition, { fill: true }).fill, id).toBe(true);
  }
  const compared = definitionOf('line-compare');
  expect(resolve(compared, fromQuery(compared, new URLSearchParams('fill=true')))).not.toHaveProperty('fill');
});

test('line-rows offers to join its gaps, and starts with them open', () => {
  expect(definitionOf('line-rows').switches).toContainEqual(
    expect.objectContaining({ prop: 'join', value: false }),
  );
});

test('line-compare always compares, so its Legend has two lines and its Fill is off', () => {
  const { definition, groups } = composed(easy('line-compare'));
  const compare = definition.switches.find(s => switchKey(s) === 'compare') as Switch;
  expect(valuesOf(compare)).toEqual(['30 days', '7 days']);
  for (const [query, days] of [
    ['', 30],
    ['compare=30+days', 30],
    ['compare=7+days', 7],
    ['compare=off', 30],
  ] as const) {
    const props = resolve(definition as EasyExample, fromQuery(definition, new URLSearchParams(query)));
    expect(props, query).toMatchObject({ compare: { days }, legend: true });
    expect((props.data as unknown[]).length).toBeGreaterThan(days);
  }
  const fill = groups.flatMap(g => g.controls).find(c => switchKey(c.switch) === 'fill')!;
  expect(fill).toMatchObject({ switch: { value: false }, unavailable: 'The two fills would overlap' });
});

test('two-y-axes always has its second axis, so Zero aligned and Wet line each change the props in any state', () => {
  const definition = definitionOf('two-y-axes');
  const propsAt = (query: string) => resolve(definition, fromQuery(definition, new URLSearchParams(query)));
  expect(propsAt('y2=false')).toEqual(propsAt(''));
  for (const state of pairs(definition.switches)) {
    const props = resolve(definition, state);
    expect(props, JSON.stringify(state)).toMatchObject({ y2Bars: 'rain', y2Axis: { label: 'Rain (mm)' } });
    for (const key of ['y2Axis.align', 'rules']) {
      const s = definition.switches.find(s => switchKey(s) === key)!;
      const flipped = { ...state, [key]: !(state[key] ?? s.value) };
      expect(resolve(definition, flipped), `${key} in ${JSON.stringify(state)}`).not.toEqual(props);
    }
  }
});

describe('the bar page', () => {
  const page = chartPages.find(p => p.slug === 'bar')!;

  test('groups its switches by what they change', () => {
    expect(composed(easy('bar-grouped')).groups.map(g => g.label)).toEqual(['Bars', 'Labels', 'Pointer']);
    expect(composed(easy('bar-error-bars')).groups.map(g => g.label)).toEqual([
      'Bars',
      'Labels',
      'Pointer',
      'Drawn on top',
    ]);
  });

  test('no Tooltip sets a mode while the bars lie, where core reads the nearest bar whatever the mode', () => {
    for (const { id } of page.members) {
      const definition = definitionOf(id);
      for (const state of pairs(definition.switches)) {
        const { horizontal, tooltip } = resolve(definition, state);
        if (horizontal) expect(typeof tooltip, `${id} in ${JSON.stringify(state)}`).not.toBe('object');
      }
    }
  });

  test('Tooltip chooses between the column and the nearest bar on bar-labels, whose bars always stand', () => {
    const at = (id: string, query: string) => {
      const definition = definitionOf(id);
      return resolve(definition, fromQuery(definition, new URLSearchParams(query)));
    };
    expect(at('bar-labels', '')).not.toHaveProperty('tooltip');
    expect(at('bar-labels', 'tooltip=nearest&horizontal=true')).toMatchObject({
      tooltip: { mode: 'nearest' },
    });
    expect(at('bar-labels', 'tooltip=nearest&horizontal=true')).not.toHaveProperty('horizontal');
    expect(at('bar-labels', 'tooltip=off').tooltip).toBe(false);
    expect(at('bar-grouped', 'tooltip=nearest')).not.toHaveProperty('tooltip');
    expect(at('bar-grouped', 'tooltip=false').tooltip).toBe(false);
  });

  test('lying bars keep each axis title with its values', () => {
    expect(resolve(definitionOf('bar-from-rows'), { horizontal: true })).toMatchObject({
      horizontal: true,
      xAxis: { label: 'Developers (%)' },
    });
    expect(resolve(definitionOf('bar-from-rows'), { horizontal: true })).not.toHaveProperty('yAxis');
    expect(resolve(definitionOf('bar-error-bars'), { horizontal: true, 'xAxis.rotate': true })).toMatchObject(
      {
        xAxis: { label: 'Reaction time (ms)', rotate: -45 },
        yAxis: { label: 'Caffeine' },
      },
    );
  });
});
