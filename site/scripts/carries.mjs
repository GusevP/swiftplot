// A page that imports one chart must not carry another's mark, nor linked charts or names at the ends without their import:
// each entry below is bundled from the built packages, and its mark is looked for in all of them.
import { bundle } from './bundle.mjs';

/** The type of the mark that only this chart, of those listed, draws. */
const marks = {
  'pie-chart': 'arcs',
  'funnel-chart': 'funnel',
  'radial-bar-chart': 'radialBars',
  'sankey-chart': 'sankey',
  'treemap-chart': 'treemap',
  'sunburst-chart': 'sunburst',
  'histogram-chart': 'bar',
  'box-plot-chart': 'box',
};

// A mark alone says `type` then `key`, or `kind` then `valueAxis`: a chart's name or its tooltip's data does not count.
const made = type => new RegExp(`\\b(?:type|kind):\\s*(["'\`])${type}\\1,\\s*(?:key|valueAxis):`);

const wrong = [];
for (const entry of Object.keys(marks)) {
  const code = (await bundle(entry)).join('\n');
  const carried = Object.values(marks).filter(type => made(type).test(code));
  console.log(`${entry}: ${carried.join(', ')}`);
  if (!carried.includes(marks[entry]))
    wrong.push(
      `${entry}: its own mark, ${marks[entry]}, is not found, so this check would miss it elsewhere`,
    );
  for (const type of carried)
    if (type !== marks[entry])
      wrong.push(`${entry} carries the mark ${type}: is a call at the top of its module not marked pure?`);
}
// The charts of one x and its y share a builder, which must not bring a mark the chart does not draw. Here a mark is
// told by the call that begins it, base(type, options, [columns]), as not every one says its `kind` beside.
const begun = type => new RegExp(`\\(\\s*(["'\`])${type}\\1,\\s*[\\w$]+,\\s*\\[`);
const draws = {
  'line-chart': ['line', 'dots'],
  'area-chart': ['area', 'dots'],
  'scatter-chart': ['dots', 'ticks'],
  'bar-chart': ['bar'],
  'combo-chart': ['line', 'bar', 'dots'],
};
const drawn = [...new Set(Object.values(draws).flat())];
// Only `swiftplot/sync` brings linked charts, and a page that has it must keep what it registers.
const linked = 'linked: one per chart';
// Only `swiftplot/text` brings the names at the ends of lines and areas, whose mark has this type.
const atEnds = made('endNames');
for (const [entry, brings] of Object.entries(draws)) {
  const code = (await bundle(entry)).join('\n');
  const carried = drawn.filter(type => begun(type).test(code));
  console.log(`${entry}: ${carried.join(', ')}`);
  for (const type of brings)
    if (!carried.includes(type))
      wrong.push(`${entry}: its mark ${type} is not found, so this check would miss it elsewhere`);
  for (const type of carried)
    if (!brings.includes(type))
      wrong.push(`${entry} carries the mark ${type}: does charts/xy.ts, or its part, import what draws it?`);
  if (code.includes(linked))
    wrong.push(`${entry} carries linked charts, which only swiftplot/sync may bring`);
  if (atEnds.test(code))
    wrong.push(`${entry} carries the names at the ends, which only swiftplot/text may bring`);
}
const all = (await bundle('element-all')).join('\n');
if (!all.includes(linked))
  wrong.push("element-all lost linked charts: is dist/syncing.js among the core's sideEffects?");
for (const [entry, code] of [
  ['element-all', all],
  ['line-text', (await bundle('line-text')).join('\n')],
])
  if (!atEnds.test(code))
    wrong.push(`${entry} lost the names at the ends: is dist/endText.js among the core's sideEffects?`);
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
