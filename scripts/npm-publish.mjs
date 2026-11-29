import { createHash } from 'node:crypto';
import { command } from './prepare.mjs';

export const REGISTRY = 'https://registry.npmjs.org/';
// A scope registry in the owner's npm config beats --registry for scoped names, so name both.
export const REGISTRY_ARGS = ['--registry', REGISTRY, `--@swiftplot:registry=${REGISTRY}`];
const SRI = /^sha512-[A-Za-z0-9+/]{86}==$/;

export const npm = (env = process.env, platform = process.platform) =>
  command('npm', ['node_modules/npm/bin/npm-cli.js'], { env, platform });
export const integrity = bytes => `sha512-${createHash('sha512').update(bytes).digest('base64')}`;

const said = out =>
  [out.stdout, out.stderr]
    .map(text => text?.trim())
    .filter(Boolean)
    .join('\n') || 'nothing';

export function published({ run, npmCommand, cwd, name, version }) {
  const [bin, ...prefix] = npmCommand;
  const out = run(
    bin,
    [...prefix, 'view', `${name}@${version}`, 'dist.integrity', '--json', ...REGISTRY_ARGS],
    {
      cwd,
    },
  );
  let body;
  try {
    body = out.stdout.trim() ? JSON.parse(out.stdout) : undefined;
  } catch {
    body = undefined;
  }
  // npm view sometimes wraps the one value it found in a list.
  if (Array.isArray(body) && body.length === 1) [body] = body;
  if (out.code === 0 && typeof body === 'string' && SRI.test(body)) return body;
  if (out.code !== 0 && body?.error?.code === 'E404') return null;
  throw new Error(
    `npm view ${name}@${version} gave no integrity and no E404 (exit ${out.code}); npm printed:\n${said(out)}`,
  );
}

export const publishArgs = (file, prerelease) => [
  'publish',
  `./${file}`,
  '--access',
  'public',
  // Without it npm adds provenance only when its own visibility check succeeds, and publishes anyway when it fails.
  '--provenance',
  // An inherited dry-run=true would exit 0 without publishing.
  '--dry-run=false',
  // npm keeps 10 logs by default, and the checks around a failed publish push its log out.
  '--logs-max=50',
  ...REGISTRY_ARGS,
  ...(prerelease ? ['--tag', 'next'] : []),
];
