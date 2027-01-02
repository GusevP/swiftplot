# Contributing to swiftplot

## Reporting a bug

Open an issue with the bug form: the swiftplot version, the browser, a reproduction, what happened and what you
expected. A reproduction is the smallest page that shows the bug: a StackBlitz or CodePen link, or one HTML file, with
the data inline and nothing else from your app. Questions and ideas go to
[Discussions](https://github.com/GusevP/swiftplot/discussions).

swiftplot is before 1.0, so its API may still change between minor versions. Every change is listed in
[CHANGELOG.md](CHANGELOG.md).

## Develop

From the repository root. `build` and `typecheck` run in every package under `packages/` and in the site (`site/`), `test` there and in `tests/`, whose two private packages run the wrappers' tests on the lowest React and Vue they support, `test:import` in the packages only. GitHub runs these checks, checks that the charts listed in `site/scripts/carries.mjs`, each imported alone, carry only the marks they draw, and that what each import of a feature brings, such as linked charts from `swiftplot/sync`, is absent from the line, area, scatter, bar and combo charts and present in `line-all` and `element-all` (`node site/scripts/carries.mjs`, after `pnpm build`), re-measures the bundle sizes, compares the migration pages' snippets with chart-bench (`node site/scripts/migration-snippets.mjs --check`), then packs the packages and checks the tarballs, on every push to `main` and every pull request (`.github/workflows/ci.yml`, read-only; the core and Playwright tests run in jobs beside the rest):

```sh
pnpm install
pnpm --filter swiftplot exec playwright install chromium   # once, for the tests
pnpm build
pnpm test:import # imports each package's dist/ in Node, after pnpm build
pnpm test:smoke  # Playwright on the built site, after pnpm build
pnpm test        # Vitest (in a real browser for the packages), one package at a time, then node --test on scripts/
pnpm typecheck
pnpm --filter swiftplot run test   # one package
pnpm --filter swiftplot exec vitest run test/core-loupe.test.ts   # one file
pnpm lint        # oxlint, type-aware
pnpm format      # oxfmt
pnpm format:check
pnpm size        # bundle sizes into site/scripts/size/sizes.json, held to budget.json, after pnpm build
```

The site is the Astro project in `site/`. `pnpm --filter swiftplot-site dev` serves it while you edit; `pnpm --filter swiftplot-site build`, then `pnpm --filter swiftplot-site exec astro preview`, serves the build, with search. `pnpm test:smoke` needs that build in `site/dist` and the Chromium installed above, and starts the preview itself. The site's other commands are in [site/README.md](site/README.md).

## The size of plot-line

`plot-line` (gzip of `plot()` and `line()`) is a ratchet checked in CI, in bytes: a change may lower it, and then lowers the budget in the same commit; none may raise it except a correctness fix, or a measured speed fix, that the owner approves. A new option is a key on a core type only when the code that reads it is imported; otherwise it ships as an import composing through an existing hook (`Axis.scale`, a mark, a feature in `use`). Where no hook fits, a general hook lands first, on its own, byte-neutral or paid for by bytes it removes itself. Only such a fix may raise the budget, approved by the owner, with the new number in the changelog. The three raises that were neither are 0.18's font slot (decision D1 of its plan), whose 220 B over 14,211 (214 B net) the owner approved, and 0.20's `tickPadding` on x, y and y2 (decision D2 of its plan), whose 54 B, over the 40 planned, the owner approved, and 0.24's room below the plot, whose 15 B the owner approved. The fixes after the font slot, approved too, were +128 B for tick and axis-title fonts written as longhands, +23 B for a bound on a font's variants, +31 B and +14 B to measure the chart's fonts again once a web font loads, and −1 B twice, for 14,619 B; 0.19's one pass over a single column in the extent a filled line reads, a speed fix the owner approved, added 32 B, for 14,651 B; then `tickPadding`'s 54 B, for 14,705 B, and the room below the plot, for 14,720 B; then 0.25.1's correctness fix the owner approved, a `null` in `y` that breaks a line or an area as NaN does and `Date` objects that still set the axis, added 9 B, for 14,729 B.

The hooks to compose through, beside `Axis.scale`: on a mark, `Mark.reach` (`{ edges, solve }`, the margin solver dots bring), `Prepared.annotate` (the writer of labels and rule lines), `Mark.gl.webgl` (the WebGL layer's choice, passes and loss) and `Mark.arrange.arranger` (stacking and dodging); on a feature, `Internals.onReport(report, phase)`, `Internals.laid()` and `Internals.origin(mark)`, which `onLayout()` and `onHover()` use, and `Internals.typeset(set)`, through which `fonts()` hands the chart a font per role before the layout; on a value, a `curve` with `trace` and `sample` (`monotoneX`), a `dash` with `stroke` (`dashed()`), a `hit` that is a `LineHit` (`nearestOnLine`), a `fill` or `stroke` with `paint` (`gradient()`) and a `y2.align` with `check`, `scale` and `fit` (`sharedZero`). A stepped axis is `ticked(axis, { step })`, an `Axis.scale`.

The budget is in `site/scripts/size/budget.json`. `pnpm size` fails when an entry there measures more than its budget, naming both numbers, and lowers the file when one measures less: commit the lowered file, or CI fails on the diff. Only the owner raises the number of `plot-line`: the raise is a change to `budget.json` in the same commit, named in the changelog.

## The size of a chart

Each chart of `swiftplot/charts` has a budget in the same file, for a page that imports it alone, as do a line with a bar chart (`line-bar-charts`), every chart together (`all-charts`) and the three files of `dist/cdn/`. They are checked and lowered as `plot-line` is, but a change may raise one without the owner's approval: edit `budget.json` in the same commit and update its row in the size table of the changelog. A new chart comes with its entry, `site/scripts/size/<kind>-chart.js`, its budget and its row in the README.

An optional feature that most charts do not use and that costs more than about 1 KB gzipped gets an import of its own, as `swiftplot/loupe` is; a smaller one is built in. The import sets its entry in `packages/core/src/charts/registry.ts`, and is listed in `packages/core/src/all.ts`, so that `swiftplot/all` and the element's `swiftplot/element/all` have it, and among the `exports` and `sideEffects` of the package. The prop given without its import throws through `needs()`, whatever `use` holds; a feature given in `use` needs no import.

## A new mark

A new mark that draws its rows on the axes says where to `swiftplot/geometry`, or its rows are no items there: `Mark.inputs` names the kind, the axis of the value and the columns (`value`, each row's own, and every one a box is made from), and `Mark.boxes` gives each row's box in device pixels, with the function the mark paints and answers the pointer by, so that the sums are in one place. `boxes` reads its arguments alone, as a geometry outlives its chart; a mark of kind `'dot'` needs none. One that WebGL draws lists in `gl.source` what its buffers are filled from, by which `geometry.transition` knows whether it changed. Add the mark to the test "acceptance: plot() of each mark with axes gives what each of its rows drew" in `packages/core/test/geometry.test.ts`, and a new kind to `GeometryKind`, the Interaction guide's table and `llms-full.txt`.

## The changelog

`CHANGELOG.md` is read by people who upgrade, and becomes the notes of the release. Add to the one text under `## Unreleased`, and rewrite what is there when your change touches it. The 0.27.0 entry is the model.

- Open with two or three sentences on what the release is about.
- `### Behaviour that changes`, `### Added` and `### Fixed` have one bullet per change a user can see: a bold lead that says what changed, then one to three short sentences, with a line of code where it helps.
- The ways back to the last release go in one table under "Behaviour that changes", one row each, not in the bullets.
- Leave out how it works inside and the rare cases: those belong in the guide and the JSDoc. An exception stays only if many users will meet it.
- A fix to something that is itself unreleased gets no entry: correct the bullet of that change.
- `### Sizes` has one table, the last release against now, one row per bundle whose budget changed. A later change updates the numbers in its row and adds no second list.

## Releasing

Every package has the same version, and one release is one tag `vX.Y.Z`, one GitHub Release with the three tarballs and `SHA256SUMS`, and the three packages on npm with provenance. The changelog is `CHANGELOG.md`: work adds its entries under `## Unreleased`, written by hand as [The changelog](#the-changelog) says. Two commands run on your machine, with your own `git` and `gh` logins; the build and the publish run in GitHub Actions (`.github/workflows/release.yml`):

```sh
pnpm release:prepare <version | patch | minor | major>   # one local commit: versions and changelog
pnpm release [--dry-run]                                 # checks the commit on main and starts release.yml
```

`release:prepare` needs a clean tree, a version higher than the current one and than every `v` tag on `origin`, and entries under `## Unreleased` (or, for `X.Y.Z`, in its `X.Y.Z-*` sections). It sets the version in every package, turns `## Unreleased` into `## X.Y.Z - date` and commits `release: vX.Y.Z`. For a release `X.Y.Z`, the sections of its pre-releases (`## X.Y.Z-rc.0 - date`) are folded into that section after the Unreleased entries, so `0.6.0` right after `0.6.0-rc.0` needs no new entries. It does not push or tag: get the commit onto `main` as usual and let its checks run. A version with a hyphen (`0.1.0-rc.0`) is a pre-release.

`pnpm release` takes the version from the packages and requires: `origin` is the repository in `package.json`; the version is not `0.0.0`; no package is `private` and all three hold that version; a clean tree with `HEAD` equal to `main` on `origin`; no higher version tagged, and the tag `vX.Y.Z` absent or on this commit; changelog entries for the version; the `ci.yml` push run on `main` for the commit passed, with its `check` and `pack` jobs (a pull-request run does not count; it waits up to 30 minutes for one still running); no `release.yml` run still unfinished; and the `npm` environment set up as below. It shows the commit and the notes and asks you to type the version. Only then does it dispatch `release.yml` on `main` with that commit and print the run's link. `--dry-run` shows the same, lists every reason a real run would stop, and dispatches nothing; it looks at the `ci.yml` run once.

The run's `pack` job makes the same checks again, builds and packs from the commit, checks the tarballs, and lists each file with its size and SHA-256 in its summary. Its `publish` job waits in the `npm` environment: read that list, then approve. It checks the files against what `pack` made, creates the tag on the commit, publishes `swiftplot`, `@swiftplot/react` and `@swiftplot/vue` in turn (a pre-release under the dist-tag `next`), waiting after each until npm shows it with its provenance, and makes the GitHub Release last. No npm token is stored: npm accepts the run as a trusted publisher and attaches provenance.

Two settings, made once by the owner, back this. On GitHub, the environment `npm` (Settings, Environments): you as required reviewer, "Prevent self-review" off so you can approve your own run, "Allow administrators to bypass" off, and deployment branches "Selected branches and tags" with only `main`; `pnpm release` refuses to dispatch until the environment exists with a reviewer and `main` alone. On npmjs.com, for each of `swiftplot`, `@swiftplot/react` and `@swiftplot/vue`, a trusted publisher: GitHub Actions, repository `GusevP/swiftplot`, workflow `release.yml`, environment `npm`, direct publish allowed. Create the publishers at most 2 days before the first release: one that has not published within 2 days expires and must be made again.

If `publish` fails, use "Re-run failed jobs" on the same run; never re-run `pack` once something is public. Each step checks what is done: the tag is accepted only on the run's commit, a version already on npm is skipped only with the same bytes and provenance from this workflow and commit, and a published Release is checked and never changed. A failure that needs a code change cannot be re-run, since the fix is another commit: if nothing is on npm yet, delete the tag `vX.Y.Z` on `origin` (if it was made), merge the fix and release it with the same version; once `swiftplot` is on npm that version is spent, so the fix ships as the next version.
