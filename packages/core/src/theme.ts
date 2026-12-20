/** The chart's own colours: text, tick marks and muted text, grid lines, and the tooltip's box. */
export type Theme = { text: string; muted: string; grid: string; surface: string; border: string };

export const light: Theme = { text: '#667', muted: '#888', grid: '#eef0f2', surface: '#fff', border: '#dde' };

export const dark: Theme = {
  text: '#aab2c0',
  muted: '#8a93a3',
  grid: '#23262e',
  surface: '#1a1a1a',
  border: '#2c303a',
};
