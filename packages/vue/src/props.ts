export const flag = { type: [Boolean, Object], default: undefined };
export const bool = { type: Boolean, default: undefined };
export const choice = { type: [Boolean, String], default: undefined };

export const plotProps = () => ({
  width: null,
  height: null,
  margin: null,
  x: null,
  y: null,
  y2: null,
  grid: choice,
  compact: bool,
  valueAxis: null,
  frame: null,
  marks: null,
  use: null,
  tooltip: null,
  a11y: null,
  table: null,
  description: null,
  locale: null,
  dim: null,
  theme: null,
  view: null,
  hidden: null,
  focused: null,
  selected: null,
  pointer: null,
  reach: null,
  sync: null,
});
