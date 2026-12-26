import { resolve } from 'node:path';

import { build } from 'vite';

/** Where each entry pnpm size measures is a file. */
export const entries = resolve(import.meta.dirname, 'size');

/**
 * The code of each chunk Vite makes of one entry, minified as a page would ship it, with the frameworks left out.
 * @param {string} entry the file's name in `entries`, without `.js`
 */
export async function bundle(entry) {
  const out = await build({
    root: entries,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rollupOptions: {
        input: resolve(entries, `${entry}.js`),
        external: /^(react|react-dom|vue)(\/|$)/,
      },
    },
  });
  const chunks = [out].flat().flatMap(o => o.output.filter(file => file.type === 'chunk'));
  // Vite takes a package's TypeScript, by its tsconfig, where the file its exports name in dist is missing.
  const source = chunks.flatMap(c => c.moduleIds).find(id => /[\\/]packages[\\/]\w+[\\/]src[\\/]/.test(id));
  if (source) throw new Error(`${entry} is bundled from ${source}, not from dist: run pnpm build first`);
  return chunks.map(c => c.code);
}
