import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { section } from './changelog.mjs';
import { check, describe, PACKAGES, sha256, SUMS, verify } from './check-tarballs.mjs';
import { createTag, githubRelease } from './github-release.mjs';
import { integrity, npm, publishArgs, published, REGISTRY, REGISTRY_ARGS } from './npm-publish.mjs';
import { remoteTags, run as realRun } from './prepare.mjs';
import { higher, highest } from './version.mjs';

const POLL = 10_000;
const LIMIT = 10 * 60_000;
export const WORKFLOW = '.github/workflows/release.yml';
export const SLSA = 'https://slsa.dev/provenance/v1';
const ATTESTATIONS = `${REGISTRY}-/npm/v1/attestations/`;

export function monotonic({ tags, version, commit }) {
  const at = tags.get(version);
  if (at && at !== commit)
    throw new Error(
      `the tag v${version} on origin is on ${at}, not ${commit}; nothing was written. If ${version} is not on npm, delete the tag and release again; otherwise release the next version`,
    );
  const top = highest([...tags.keys()].filter(v => higher(v, version)));
  if (top !== undefined)
    throw new Error(
      `v${top} was released above ${version}, so ${version} would move latest back; nothing was tagged or published. Release a version above v${top}`,
    );
}

async function provenanceProblems({ run, npmCommand, cwd, name, version, ours, repo, commit, fetch }) {
  const [bin, ...prefix] = npmCommand;
  const spec = `${name}@${version}`;
  const out = run(bin, [...prefix, 'view', spec, 'dist.attestations.url', '--json', ...REGISTRY_ARGS], {
    cwd,
  });
  if (out.code !== 0) throw new Error(`npm view ${spec} dist.attestations.url failed (exit ${out.code})`);
  const url = out.stdout.trim() ? JSON.parse(out.stdout) : undefined;
  if (!url) return ['it has no provenance'];
  if (typeof url !== 'string' || !url.startsWith(ATTESTATIONS))
    return [`its attestations are at ${JSON.stringify(url)}, not under ${ATTESTATIONS}`];
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const { attestations } = await response.json();
  const payload = attestations?.find(a => a?.predicateType === SLSA)?.bundle?.dsseEnvelope?.payload;
  if (!payload) return ['it has no SLSA provenance'];
  const statement = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
  const build = statement.predicate?.buildDefinition;
  const workflow = build?.externalParameters?.workflow;
  const problems = [];
  const sha512 = Buffer.from(ours.slice('sha512-'.length), 'base64').toString('hex');
  if (statement.subject?.[0]?.digest?.sha512 !== sha512) problems.push('its provenance is for other bytes');
  if (workflow?.repository !== `https://github.com/${repo}`)
    problems.push(`it was built in ${workflow?.repository}, not https://github.com/${repo}`);
  if (workflow?.path !== WORKFLOW) problems.push(`it was built by ${workflow?.path}, not ${WORKFLOW}`);
  const built = build?.resolvedDependencies?.[0]?.digest?.gitCommit;
  if (built !== commit) problems.push(`it was built from ${built}, not ${commit}`);
  return problems;
}

export async function publish({
  dir,
  run,
  repo,
  commit,
  files,
  digest,
  print,
  sleep,
  now,
  fetch = globalThis.fetch,
  npmCommand = npm(),
}) {
  const sums = sha256(readFileSync(join(files, SUMS)));
  if (sums !== digest)
    throw new Error(
      `${SUMS} in ${files} has sha256 ${sums}, not ${digest} that the pack job gave; nothing was written`,
    );
  verify(files);
  const held = check(files);
  const { version } = held;
  const prerelease = version.includes('-');
  const notes = section(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'), version);
  if (!notes) throw new Error(`CHANGELOG.md has no entries for ${version}; nothing was written`);
  monotonic({ tags: remoteTags(dir, run), version, commit });
  createTag({ dir, run, repo, version, commit, print });

  const [core] = PACKAGES;
  for (const name of PACKAGES) {
    const file = held.files[name];
    const spec = `${name}@${version}`;
    const ours = integrity(readFileSync(join(files, file)));
    const view = () => published({ run, npmCommand, cwd: files, name, version });
    const differs = shown =>
      new Error(`npm has ${spec} with another integrity (${shown}), not that of ${file} (${ours})`);
    const ourRun = async () => {
      const problems = await provenanceProblems({
        run,
        npmCommand,
        cwd: files,
        name,
        version,
        ours,
        repo,
        commit,
        fetch,
      });
      if (problems.length)
        throw new Error(
          `npm has ${spec} with the same bytes, and it is not this run's:\n  ${problems.join('\n  ')}`,
        );
    };
    const shown = view();
    if (shown && shown !== ours) throw differs(shown);
    if (shown) {
      await ourRun();
      print(`${spec} is already on npm from this commit; skipped.`);
      continue;
    }
    print(`Publishing ${file} to npm.`);
    const [bin, ...prefix] = npmCommand;
    const out = run(bin, [...prefix, ...publishArgs(file, prerelease)], { cwd: files, stdio: 'inherit' });
    const after = view();
    if (after && after !== ours) throw differs(after);
    if (after) {
      if (out.code !== 0) await ourRun();
      continue;
    }
    if (out.code !== 0)
      throw new Error(
        name === core
          ? `npm publish of ${file} failed and ${spec} is not on npm yet, so no wrapper was published; if npm accepted it, re-run the failed jobs once npm view ${spec} shows it, or else fix the cause and re-run them`
          : `npm publish of ${file} failed after ${core}@${version} went public; re-run the failed jobs to publish the rest`,
      );
    if (name !== core) continue;
    const start = now();
    for (;;) {
      if (now() - start >= LIMIT)
        throw new Error(
          `npm accepted ${file}, and ${spec} is not public after ${LIMIT / 60_000} minutes, so no wrapper was published; re-run the failed jobs once npm view ${spec} shows it`,
        );
      await sleep(POLL);
      const later = view();
      if (later && later !== ours) throw differs(later);
      if (later) break;
    }
  }

  const temp = mkdtempSync(join(tmpdir(), 'swiftplot-ci-publish-'));
  try {
    const url = githubRelease({
      dir,
      run,
      repo,
      version,
      commit,
      prerelease,
      notes,
      files,
      listing: describe(files),
      checked: true,
      temp,
      print,
    });
    print(`Released v${version} from ${commit}: ${url}`);
    return url;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { GITHUB_REPOSITORY: repo, GITHUB_SHA: commit, PACK_DIGEST: digest } = process.env;
    if (process.argv.length !== 3 || !repo || !commit || !digest)
      throw new Error(
        'usage: PACK_DIGEST=<sha256 of SHA256SUMS> GITHUB_REPOSITORY=<owner/repo> GITHUB_SHA=<commit> node scripts/ci-publish.mjs <artifact directory>',
      );
    await publish({
      dir: fileURLToPath(new URL('..', import.meta.url)),
      run: realRun,
      repo,
      commit,
      files: resolve(process.argv[2]),
      digest,
      print: console.log,
      sleep: ms => new Promise(done => setTimeout(done, ms)),
      now: Date.now,
    });
  } catch (error) {
    console.error(`ci-publish: ${error.message}`);
    process.exitCode = 1;
  }
}
