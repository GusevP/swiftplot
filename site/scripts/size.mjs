import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { build } from 'vite';
import { settle } from './budget.mjs';

const root = resolve(import.meta.dirname, 'size');
const cdn = resolve(import.meta.dirname, '../../packages/core/dist/cdn');
const gzipped = code => gzipSync(code, { level: 9 }).length;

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
    .reduce((bytes, file) => (file.type === 'chunk' ? bytes + gzipped(file.code) : bytes), 0);
}

const bytes = {};
for (const file of readdirSync(root)
  .filter(f => f.endsWith('.js'))
  .sort())
  bytes[file.replace(/\.js$/, '')] = await gzipBytes(resolve(root, file));
if (!Number.isInteger(bytes['plot-line']))
  throw new Error(`${root}/plot-line.js is missing: the plot-line budget cannot be checked`);
for (const file of readdirSync(cdn).sort()) bytes[`cdn/${file}`] = gzipped(readFileSync(resolve(cdn, file)));
const sizes = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, +(b / 1024).toFixed(1)]));
writeFileSync(resolve(root, 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n');
console.table(sizes);
for (const entry of ['plot-line', 'line-chart', 'all-charts']) console.log(`${entry}: ${bytes[entry]} B`);

const budgetFile = resolve(root, 'budget.json');
const budget = JSON.parse(readFileSync(budgetFile, 'utf8'));
const { over, next } = settle(bytes, budget);
if (over.length) {
  for (const entry of over)
    console.error(
      `${entry} is ${bytes[entry]} B, over its budget of ${budget[entry]} B (CONTRIBUTING.md, "The size of plot-line")`,
    );
  process.exit(1);
}
const lowered = Object.keys(budget).filter(entry => next[entry] < budget[entry]);
if (lowered.length) {
  writeFileSync(budgetFile, JSON.stringify(next, null, 2) + '\n');
  for (const entry of lowered)
    console.log(
      `${entry} is ${next[entry]} B, under its budget of ${budget[entry]} B: budget.json lowered, commit it`,
    );
}
