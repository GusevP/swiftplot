export type Part = { code: boolean; text: string };

/** Plain text with backtick code spans, as parts; a backtick with no partner, or two with nothing between, stays text. */
export const prose = (text: string): Part[] => {
  const parts: Part[] = [];
  let plain = '';
  for (const [whole, code] of text.matchAll(/``|`([^`]+)`|[^`]+|`/g)) {
    if (code === undefined) {
      plain += whole;
      continue;
    }
    if (plain) parts.push({ code: false, text: plain });
    plain = '';
    parts.push({ code: true, text: code });
  }
  if (plain) parts.push({ code: false, text: plain });
  return parts;
};
