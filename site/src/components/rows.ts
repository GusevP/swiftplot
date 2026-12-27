import type { Data } from '../examples/tree';

export const count = (n: number) => n.toLocaleString('en-US');

const rows = 12;
const jsonLines = 24;

const more = (left: number, what: string) => `… ${count(left)} more ${what}${left === 1 ? '' : 's'}`;

/** The start of an example's data file, and how much more it holds: some have tens of thousands of rows. */
export function firstRows(data: Data): string {
  if (data.kind === 'json') {
    const lines = JSON.stringify(data.value, null, 2).split('\n');
    const left = lines.length - jsonLines;
    return [...lines.slice(0, jsonLines), ...(left > 0 ? [more(left, 'line')] : [])].join('\n');
  }
  if (!data.rows.length) return '[]';
  const left = data.rows.length - rows;
  const shown = data.rows
    .slice(0, rows)
    .map(r => JSON.stringify(r))
    .join(',\n');
  return left > 0 ? `${shown},\n${more(left, 'row')}` : `[\n${shown}\n]`;
}
