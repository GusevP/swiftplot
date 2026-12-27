/**
 * The section of CONTRIBUTING.md that says who may raise an entry's budget.
 * @param {string} entry
 */
export const ruleOf = entry => (entry === 'plot-line' ? 'The size of plot-line' : 'The size of a chart');

/**
 * Holds each measured size to its budget, both in bytes. `over` lists the entries above theirs; `next` is the budget
 * with every entry that measures less lowered to what it measures. An entry with no budget is only measured.
 * @param {Record<string, number>} bytes
 * @param {Record<string, number>} budget
 */
export function settle(bytes, budget) {
  for (const [entry, limit] of Object.entries(budget)) {
    if (!Number.isInteger(limit)) throw new Error(`budget.json: ${entry} must be a whole number of bytes`);
    if (!Number.isInteger(bytes[entry]))
      throw new Error(`budget.json: ${entry} is not an entry pnpm size measures`);
  }
  if (!('plot-line' in budget)) throw new Error('budget.json: plot-line has no budget');
  return {
    over: Object.keys(budget).filter(entry => bytes[entry] > budget[entry]),
    next: Object.fromEntries(Object.entries(budget).map(([e, limit]) => [e, Math.min(limit, bytes[e])])),
  };
}
