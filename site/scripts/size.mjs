import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { build } from 'vite';

const root = resolve(import.meta.dirname, 'size');

async function gzipBytes(input) {
  const out = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    build: { write: false, rollupOptions: { input, external: /^(react|react-dom|vue)(\/|$)/ } },
  });
  return [out]
    .flat()
    .flatMap(o => o.output)
    .reduce(
      (bytes, file) => (file.type === 'chunk' ? bytes + gzipSync(file.code, { level: 9 }).length : bytes),
      0,
    );
}

const bytes = {};
for (const file of readdirSync(root)
  .filter(f => f.endsWith('.js'))
  .sort())
  bytes[file.replace(/\.js$/, '')] = await gzipBytes(resolve(root, file));
if (!Number.isInteger(bytes['plot-line']))
  throw new Error(`${root}/plot-line.js is missing: the plot-line budget cannot be checked`);
const sizes = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, +(b / 1024).toFixed(1)]));
writeFileSync(resolve(root, 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n');
console.table(sizes);

const budgetFile = resolve(root, 'budget.json');
const budget = JSON.parse(readFileSync(budgetFile, 'utf8'))['plot-line'];
const measured = bytes['plot-line'];
if (!Number.isInteger(budget)) throw new Error(`${budgetFile}: plot-line must be a whole number of bytes`);
if (measured > budget) {
  console.error(
    `plot-line is ${measured} B, over its budget of ${budget} B (CONTRIBUTING.md, "The size of plot-line")`,
  );
  process.exit(1);
}
if (measured < budget) {
  writeFileSync(budgetFile, JSON.stringify({ 'plot-line': measured }, null, 2) + '\n');
  console.log(`plot-line is ${measured} B, under its budget of ${budget} B: budget.json lowered, commit it`);
}
