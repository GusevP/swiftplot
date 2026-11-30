import type { Options } from '../types.js';
import { create, PASSED, type Built, type EasyChart } from './controller.js';
import type { Base } from './types.js';

export type Mount<P> = (el: HTMLElement, props: P) => EasyChart<P>;
export type PlotOptions = Omit<Options, 'theme'> & Pick<Base, 'theme'>;

/** plot() behind the easy charts' controller: an update sends the core only the options that changed. */
export const mount: Mount<PlotOptions> = (el, options) => {
  const use = options.use ?? [];
  return create<PlotOptions>(el, options, (props, { theme }) => {
    const { use: _, ...rest } = props;
    for (const k of PASSED) delete rest[k as keyof typeof rest];
    return { options: { ...(rest as Built['options']), theme }, features: null, use: () => use };
  });
};
