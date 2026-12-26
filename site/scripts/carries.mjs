// A page that imports one chart must not carry another's mark: each entry below is bundled from the built packages, and
// its mark is looked for in all of them.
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
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
