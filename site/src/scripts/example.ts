import { load, mountExample } from '../charts/mount';
import { code, type Defaults } from '../codegen/index';
import { changedLines, linesOf } from '../codegen/lines';
import type { Token } from '../codegen/tokens';
import { chosen, exampleHref, fromQuery, switchKey, type State } from '../examples/define';
import { composed } from '../examples/pages';
import type { Framework } from './preferences';

const nodes = (tokens: readonly Token[]) =>
  tokens.map(t =>
    t.kind === 'plain'
      ? t.text
      : Object.assign(document.createElement('span'), { className: t.kind, textContent: t.text }),
  );

const marked = (line: (string | HTMLElement)[]) => {
  const mark = document.createElement('mark');
  mark.append(...line);
  return mark;
};

/** Scrolls the code's own box, and never the page, to its first marked line when that is out of sight. */
function showMark(code: HTMLElement) {
  const mark = code.querySelector('mark')!;
  const box = code.parentElement!;
  const [line, frame] = [mark.getBoundingClientRect(), box.getBoundingClientRect()];
  if (line.top < frame.top || line.bottom > frame.bottom)
    box.scrollTop += line.top - frame.top - box.clientHeight / 2;
}

type Choice = HTMLSelectElement | RadioNodeList;
const isToggle = (input: Element | RadioNodeList | null): input is HTMLInputElement =>
  input instanceof HTMLInputElement && input.type === 'checkbox';

async function start(demo: HTMLElement) {
  const own = await load(demo.dataset.example!);
  const definition = demo.dataset.composed === undefined ? own : composed(own).definition;
  const defaults = JSON.parse(demo.dataset.defaults ?? '{}') as Defaults;
  const scope = demo.closest('[data-scope]') ?? demo;
  const form = demo.querySelector('form');
  const given = fromQuery(definition, new URLSearchParams(location.search));
  for (const [key, value] of Object.entries(given)) {
    const input = form!.elements.namedItem(key);
    if (isToggle(input)) input.checked = value as boolean;
    else (input as Choice).value = value as string;
  }
  const state = (): State =>
    Object.fromEntries(
      definition.switches.map(s => {
        const input = form!.elements.namedItem(switchKey(s));
        return [switchKey(s), isToggle(input) ? input.checked : (input as Choice).value];
      }),
    );
  const carry = (now: State) => {
    const picked = Object.entries(chosen(definition, given, now));
    for (const tab of scope.querySelectorAll<HTMLAnchorElement>('a[data-carries]')) {
      const keys = tab.dataset.carries!.split(' ');
      tab.href = exampleHref(
        tab.dataset.tab!,
        Object.fromEntries(picked.filter(([key]) => keys.includes(key))),
      );
    }
  };
  const written = demo.dataset.composed === undefined ? undefined : new Map<HTMLElement, Token[][]>();
  const render = (now: State) => {
    for (const el of scope.querySelectorAll<HTMLElement>('code[data-live]')) {
      const lines = linesOf(code(el.dataset.live as Framework, definition, now, defaults));
      const was = written?.get(el);
      const changed = was && changedLines(was, lines);
      written?.set(el, lines);
      el.replaceChildren(
        ...lines.flatMap((line, i) => {
          const at = changed?.has(i) ? [marked(nodes(line))] : nodes(line);
          return i ? ['\n', ...at] : at;
        }),
      );
      if (changed?.size) showMark(el);
    }
  };
  const initial = state();
  const mounted = mountExample(demo.querySelector<HTMLElement>('.chart')!, definition, initial);
  render(initial);
  carry(initial);
  form?.addEventListener('submit', event => event.preventDefault());
  form?.addEventListener('change', () => {
    const now = state();
    mounted.update(now);
    render(now);
    carry(now);
  });
}

for (const demo of document.querySelectorAll<HTMLElement>('[data-example][data-defaults]')) void start(demo);
