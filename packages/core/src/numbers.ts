import type { Locale } from './text.js';

const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const formatNumber = (v: number | `${number}`) => numbers.format(v);
/** An easy chart's values: two decimals at most, in the locale's separators. */
export function numbersIn(locale: Locale) {
  if (!locale) return formatNumber;
  const f = new Intl.NumberFormat(locale as string[], { maximumFractionDigits: 2 });
  return (v: number | `${number}`) => f.format(v);
}
