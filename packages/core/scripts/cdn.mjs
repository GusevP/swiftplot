// Bundles what tsc emitted from src/cdn into the files a <script> tag loads, with the bundler and settings of site/scripts/bundle.mjs.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'vite';

const root = resolve(import.meta.dirname, '..');
const dir = resolve(root, 'dist/cdn');

async function bundle(entry, output) {
  const out = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rollupOptions: { input: resolve(dir, entry), preserveEntrySignatures: 'strict', output },
    },
  });
  const files = [out].flat().flatMap(o => o.output);
  if (files.length !== 1 || files[0].type !== 'chunk')
    throw new Error(`${entry} must bundle into one file, not ${files.map(f => f.fileName).join(', ')}`);
  return files[0].code;
}

const files = {
  'swiftplot.js': await bundle('swiftplot.js', { format: 'es' }),
  'swiftplot.charts.js': await bundle('charts.js', { format: 'es' }),
  'swiftplot.charts.global.js': await bundle('charts.js', { format: 'iife', name: 'swiftplot' }),
};

rmSync(dir, { recursive: true });
mkdirSync(dir);
for (const [name, code] of Object.entries(files)) writeFileSync(resolve(dir, name), code);
