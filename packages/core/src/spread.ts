/**
 * Moves names of one `height` apart along a line, each as near its own place as the others let it. `at` holds the middles
 * they ask for, Infinity for one that goes after the rest, and the result those they get, between `lo` and `hi`, which
 * must have room for all. They keep the order of `at`, equal ones that of the list, and those that touch form a group
 * centred on the mean of what they ask for. `fixed` is the index of a name and the middle it holds: the others make way,
 * and it moves only where they would not fit. Its own `at` gives its order alone.
 */
export const spread = (
  at: readonly number[],
  height: number,
  lo: number,
  hi: number,
  fixed?: readonly [index: number, middle: number],
): number[] => {
  const order = at.map((_, i) => i).sort((a, b) => at[a]! - at[b]! || a - b);
  const out: number[] = [];
  // Middles are counted less the names before them: names that touch then share one number, and the bounds are the same for all.
  const low = lo + height / 2;
  const high = hi - height * (at.length - 0.5);
  const lay = (from: number, to: number, min: number, max: number) => {
    const groups: { sum: number; of: number }[] = [];
    for (let k = from; k < to; k++) {
      const g = { sum: at[order[k]!]! - k * height, of: 1 };
      for (let p; (p = groups.at(-1)) && p.sum / p.of > g.sum / g.of; groups.pop()) {
        g.sum += p.sum;
        g.of += p.of;
      }
      groups.push(g);
    }
    let k = from;
    for (const { sum, of } of groups) {
      const first = Math.max(min, Math.min(max, sum / of));
      for (const end = k + of; k < end; k++) out[order[k]!] = first + k * height;
    }
  };
  if (!fixed) lay(0, at.length, low, high);
  else {
    const k = order.indexOf(fixed[0]);
    const held = Math.max(low, Math.min(high, fixed[1] - k * height));
    lay(0, k, low, held);
    out[fixed[0]] = held + k * height;
    lay(k + 1, at.length, held, high);
  }
  return out;
};
