import { code, defaults } from '../codegen/index';
import { text } from '../codegen/tokens';
import { findExample } from '../examples/index';
import { contents } from '../examples/tree';
import { reference } from '../reference/index';
import { unmapped } from './index';
import theirsJson from './theirs.json';
import type { Migration, OptionRow, Theirs } from './types';

const theirs: Theirs = theirsJson;

export const HEADING = '## 8. Migrating from another library';
export const COMMAND = 'pnpm --filter swiftplot-site migrations:llms';

const fence = (lang: string, body: string) => `\`\`\`${lang}\n${body.trimEnd()}\n\`\`\``;
const cell = (s: string) => s.replaceAll('|', '\\|');
const ours = (row: OptionRow) =>
  row.ours === null || row.ours === false ? unmapped(row.ours) : row.ours.map(p => `\`${p}\``).join(', ');

function library(m: Migration): string {
  const { version, charts } = theirs.libraries[m.id];
  const pairs = m.charts.map(pair => {
    const definition = findExample(pair.ours);
    if (!definition || definition.kind === 'plot')
      throw new Error(`the ${m.name} migration draws "${pair.ours}", which is not an easy example`);
    const { path, code: theirCode } = charts[pair.id];
    const extension = path.split('.').pop()!;
    const framework = extension === 'tsx' ? 'react' : 'js';
    const shown = code(
      framework,
      { ...definition, palette: true },
      {},
      defaults(reference[definition.chart]),
    );
    const rows = (contents(definition.data) as unknown[]).slice(0, 2).map(row => JSON.stringify(row));
    return [
      `#### ${pair.title}`,
      `${m.name}:`,
      fence(extension, theirCode),
      'swiftplot:',
      fence(framework === 'react' ? 'tsx' : 'js', text(shown)),
      `\`${definition.data.file}\` holds the same rows; its first two:`,
      fence('json', `[\n  ${rows.join(',\n  ')}\n]`),
      ...(pair.reshape
        ? [`The lines that turn the ${m.name} data into those rows:`, fence('js', pair.reshape)]
        : []),
    ].join('\n\n');
  });
  const tables = m.options.map(({ chart, rows }) =>
    [
      `On \`${chart}\`:`,
      '',
      `| ${m.name} | swiftplot | Note |`,
      '| --- | --- | --- |',
      ...rows.map(row => `| \`${cell(row.theirs)}\` | ${ours(row)} | ${cell(row.note ?? '')} |`),
    ].join('\n'),
  );
  return [
    `### From ${m.name} ${version}`,
    m.intro,
    ...pairs,
    '#### Options',
    ...tables,
    `#### What ${m.name} does that swiftplot does not`,
    m.gaps.map(gap => `- ${gap}`).join('\n'),
  ].join('\n\n');
}

/** The migration section of llms-full.txt, from the data the guides read. */
export const llmsSection = (migrations: readonly Migration[]): string =>
  [
    HEADING,
    'Port one chart at a time: find the pair below closest to it, map each prop through the table under it, and check what swiftplot does not do before promising a feature. The other library\'s code, and the column of each table headed with its name, are what you replace: take the swiftplot spelling from the "swiftplot" column, even where a name is the same, and read the "Note" column for how the behaviour differs. The swiftplot code leaves `colors` out, so the chart takes the default palette.',
    ...migrations.map(library),
  ].join('\n\n') + '\n';

/** `full` with everything from the section's heading to its end replaced by `section`, or `section` appended when there is no such heading. */
export function splice(full: string, section: string): string {
  const at = full.indexOf(`\n${HEADING}\n`);
  return at === -1 ? `${full.trimEnd()}\n\n${section}` : full.slice(0, at + 1) + section;
}
