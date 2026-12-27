import { text, type Token } from './tokens';

/** Code as its lines, without the line breaks. */
export function linesOf(tokens: readonly Token[]): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of tokens)
    for (const [i, part] of token.text.split('\n').entries()) {
      if (i) lines.push([]);
      if (part) lines.at(-1)!.push({ ...token, text: part });
    }
  return lines;
}

/** The indexes of the lines of `now` that are new since `was`: those outside their longest common subsequence, blank ones left out. */
export function changedLines(was: readonly Token[][], now: readonly Token[][]): ReadonlySet<number> {
  const [a, b] = [was.map(text), now.map(text)];
  const common = Array.from({ length: a.length + 1 }, () => Array.from(b, () => 0).concat(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i]![j] =
        a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  const changed = new Set<number>();
  for (let i = 0, j = 0; j < b.length;) {
    if (i < a.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (i < a.length && common[i + 1]![j]! >= common[i]![j + 1]!) i++;
    else {
      if (b[j]!.trim()) changed.add(j);
      j++;
    }
  }
  return changed;
}
