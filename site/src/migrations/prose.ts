export type Part = { code: boolean; text: string };

/** Plain text with backtick code spans, as parts; a backtick with no partner, or two with nothing between, stays text. */
export const prose = (text: string): Part[] =>
  text
    .split(/`([^`]+)`/)
    .map((part, i) => ({ code: i % 2 === 1, text: part }))
    .filter(p => p.code || p.text);
