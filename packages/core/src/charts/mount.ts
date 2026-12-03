import { a11y } from '../features/a11y.js';
import { table } from '../features/table.js';
import type { TooltipOptions } from '../features/tooltip.js';
import type { Options } from '../types.js';
import { create, PASSED, type Built, type EasyChart } from './controller.js';
import type { Base } from './types.js';

export type Mount<P> = (el: HTMLElement, props: P) => EasyChart<P>;
export type PlotOptions = Omit<Options, 'theme'> &
  Pick<Base, 'theme'> & {
    /**
     * Keyboard and screen-reader access, as `use: [a11y(tip)]` gives, reading this tooltip text. A new tip of the same
     * mode is read from then on and keeps the chart; give it here or in `use`, not both, which installs it twice.
     */
    a11y?: TooltipOptions;
    /**
     * A "View data" button, as `use: [table(tip, { label, x })]` gives, from this tooltip text or `{ tip, label, x }`.
     * A new tip of the same mode is read from then on and keeps the chart; give it here or in `use`, not both.
     */
    table?: TooltipOptions | { tip: TooltipOptions; label?: string; x?: string };
  };

type Ref = { current?: TooltipOptions };
type Mode<M> = Extract<TooltipOptions, { mode: M }>;
/** Text of the mode the tip has now, whose formatters call the tip the ref holds when they run. */
const current = (ref: Ref): TooltipOptions => {
  const tip = <M>() => ref.current as Mode<M>;
  return ref.current!.mode === 'x'
    ? {
        mode: 'x',
        title: x => tip<'x'>().title(x),
        value: (y, axis, label) => tip<'x'>().value(y, axis, label),
        snap: x => tip<'x'>().snap?.(x) ?? x,
      }
    : { mode: 'nearest', text: (label, x, y, row) => tip<'nearest'>().text(label, x, y, row) };
};

/** plot() behind the easy charts' controller: an update sends the core only the options that changed. */
export const mount: Mount<PlotOptions> = (el, options) => {
  const use = options.use ?? [];
  return create<PlotOptions>(el, options, (props, { theme, memo }) => {
    const { use: _, a11y: spoken, table: given, ...rest } = props;
    for (const k of PASSED) delete rest[k as keyof typeof rest];
    const listed = given && ('tip' in given ? given : { tip: given });
    const said = memo<Ref>('a11y', [], () => ({}));
    const shown = memo<Ref>('table', [], () => ({}));
    const keep = () => {
      said.current = spoken || undefined;
      shown.current = listed ? listed.tip : undefined;
    };
    keep();
    return {
      options: { ...(rest as Built['options']), theme },
      features: [spoken ? spoken.mode : false, listed ? [listed.tip.mode, listed.label, listed.x] : false],
      texts: listed && listed.tip,
      use: () => {
        keep();
        return [
          ...use,
          ...(spoken ? [a11y(current(said))] : []),
          ...(listed ? [table(current(shown), listed)] : []),
        ];
      },
    };
  });
};
