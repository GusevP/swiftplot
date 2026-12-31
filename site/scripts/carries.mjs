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
// What only the import of a feature brings to a chart, by its file in dist: a page that has the import must keep it.
const registered = {
  'endText.js': made('endNames'),
  'geometry.js': /\bkeysOf\b/,
  'loupe.js': /loupe: place gave no finite/,
  'navigator.js': /Start of the range shown/,
  'notes.js': /notes takes a list of notes/,
  'syncing.js': /linked: one per chart/,
};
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
  for (const [file, brought] of Object.entries(registered))
    if (brought.test(code)) wrong.push(`${entry} carries what only the import of dist/${file} may bring`);
}
for (const [entry, files] of Object.entries({
  'element-all': Object.keys(registered),
  'line-all': Object.keys(registered),
  'line-navigator': ['navigator.js'],
  'line-notes': ['notes.js'],
  'line-text': ['endText.js'],
})) {
  const code = (await bundle(entry)).join('\n');
  for (const file of files)
    if (!registered[file].test(code))
      wrong.push(
        `${entry} lost what dist/${file} registers: is it, or dist/all.js, among the core's sideEffects?`,
      );
}
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
