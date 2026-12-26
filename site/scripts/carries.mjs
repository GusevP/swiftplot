// A page that imports one chart must not carry another's mark, nor linked charts without their import: each entry below is
// bundled from the built packages, and its mark is looked for in all of them.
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
// The charts of one x and its y share a builder, which must not bring bars where none are drawn.
for (const [entry, brings] of [
  ['line-chart', false],
  ['area-chart', false],
  ['scatter-chart', false],
  ['bar-chart', true],
  ['combo-chart', true],
]) {
  const carried = made('bar').test((await bundle(entry)).join('\n'));
  console.log(`${entry}: ${carried ? 'bars' : 'no bars'}`);
  if (carried !== brings)
    wrong.push(
      brings
        ? `${entry}: its bars are not found, so this check would miss them elsewhere`
        : `${entry} carries bars: does charts/xy.ts import marks/bar.ts or charts/xyBars.ts?`,
    );
}
// Only `swiftplot/sync` brings linked charts, and a page that has it must keep what it registers.
const linked = 'linked: one per chart';
for (const [entry, brings] of [
  ['line-chart', false],
  ['element-all', true],
]) {
  const carried = (await bundle(entry)).join('\n').includes(linked);
  console.log(`${entry}: ${carried ? 'linked charts' : 'no linked charts'}`);
  if (carried !== brings)
    wrong.push(
      brings
        ? `${entry} lost linked charts: is dist/syncing.js among the core's sideEffects?`
        : `${entry} carries linked charts, which only swiftplot/sync may bring`,
    );
}
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
