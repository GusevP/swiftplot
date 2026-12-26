import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { ruleOf, settle } from './budget.mjs';
import { bundle, entries } from './bundle.mjs';

const cdn = resolve(import.meta.dirname, '../../packages/core/dist/cdn');
const gzipped = code => gzipSync(code, { level: 9 }).length;

const bytes = {};
for (const file of readdirSync(entries)
  .filter(f => f.endsWith('.js'))
  .sort()) {
  const entry = file.replace(/\.js$/, '');
  bytes[entry] = (await bundle(entry)).reduce((sum, code) => sum + gzipped(code), 0);
}
if (!Number.isInteger(bytes['plot-line']))
  throw new Error(`${entries}/plot-line.js is missing: the plot-line budget cannot be checked`);
for (const file of readdirSync(cdn).sort()) bytes[`cdn/${file}`] = gzipped(readFileSync(resolve(cdn, file)));
const sizes = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, +(b / 1024).toFixed(1)]));
writeFileSync(resolve(entries, 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n');
console.table(sizes);

const budgetFile = resolve(entries, 'budget.json');
const budget = JSON.parse(readFileSync(budgetFile, 'utf8'));
const { over, next } = settle(bytes, budget);
for (const entry of Object.keys(budget)) console.log(`${entry}: ${bytes[entry]} B`);
if (over.length) {
  for (const entry of over)
    console.error(
      `${entry} is ${bytes[entry]} B, over its budget of ${budget[entry]} B (CONTRIBUTING.md, "${ruleOf(entry)}")`,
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
