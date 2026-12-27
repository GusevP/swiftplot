# swiftplot-site

The swiftplot.dev site: Astro, built to static files in `site/dist`. Commands run from the repository root after
`pnpm install`.

| What                        | Command                                           |
| --------------------------- | ------------------------------------------------- |
| Develop                     | `pnpm --filter swiftplot-site dev`                |
| Build (pages, then search)  | `pnpm --filter swiftplot-site build`              |
| Preview the build           | `pnpm --filter swiftplot-site exec astro preview` |
| Typecheck                   | `pnpm --filter swiftplot-site typecheck`          |
| Unit tests                  | `pnpm --filter swiftplot-site test`               |
| Browser tests (after build) | `pnpm --filter swiftplot-site test:smoke`         |
| New weather snapshot        | `pnpm --filter swiftplot-site weather`            |

The site reads the packages' sources, so it needs no package build of its own. The search index (Pagefind) is written by
`build` only, so search works in the preview, not in `dev`.

`public/_headers` sets caching: files with a content hash in their names (`/_astro/*`, Pagefind's `fragment/` and `index/`)
are cached for a year as immutable; everything else, the pages included, revalidates on every request.

## Examples

`/examples` has a page for each chart type and a list of recipes. The files are in `src/examples/`; `pages.ts` says where
each example goes. Every example keeps its own address, `/examples/<id>`.

**Add an example.** Write `<id>.ts` with `example({ … })`, named after its `id`: the browser loads it by that name, and
nothing in the build checks it. Import it in `index.ts` and add it to `registry([ … ])`. Then give it one place in
`pages.ts`, as a member or a recipe.

**A member** is another dataset for a chart page. It must use the page's chart from data, so not `plot()` or code written by
hand. Add it to the page's `members`:

- `{ id, tab: 'Below zero' }` is a tab of its own. The page opens on its first member, which must be a tab.
- `{ id, under: 'bar-grouped' }` has no tab and lights that one. Both must use the same data file.
- `unavailable: { horizontal: 'Not with a line on y' }` greys out a shared switch that does not fit and shows the reason.
- Name each of the example's own switches, by key, in one of the page's `groups`, unless a group already has that key.

**A shared switch** is one option on the same data, offered on every member. Add the `Switch` object to one of the page's
`groups`. It starts at the value the member's props already give, and a member's own switch with the same key wins. Mark it
`unavailable` on the members it does not fit.

**A recipe** needs a callback, code around the chart or an explanation of its own. Add its id to the page's `recipes`, or to
`loneRecipes` if it belongs to no chart. For one written by hand:

1. Put `chart.js`, `Chart.tsx` and `Chart.vue` in `scripted/<id>/`.
2. Describe it in `scripted/index.ts`, in place of `<id>.ts` and `index.ts`.
3. Add the three files to `scripted/code.ts`.

The build refuses, with a message that names the example or the page:

- an example with no place in `pages.ts`, or with two
- a member made with another chart, or under a tab with another data file
- an `unavailable` key that is no shared switch, or one with no reason
- a key in `groups` that no member has, or the same key twice
- a prop that no value of a shared switch gives, unless the switch is `unavailable` there
- an id that is a chart page's address, such as `bar`, unless it is that page's first tab
- two datasets with the same file name: examples that share one import the same rows from `data/`

The unit tests find the rest. `test/combinations.test.ts` draws each member with every pair of switch values, and fails on a
pair the chart refuses and on a member's switch in no group. `test/pages.test.ts` holds the number of members and recipes
and some lists of switches, and `test/reference.test.ts` lists the options of some pages. The browser tests hold counts too:
`test/smoke/examples-index.smoke.ts` those of recipes and of each card's datasets, `test/smoke/example.smoke.ts` the bar
page's recipes. Update them with the change, and run `test:smoke` after a build.

## The weather story

The weather story's data is a committed snapshot of Open-Meteo's ERA5 archive: for Tokyo, the daily columns in
`src/stories/weather/data/daily.json` and the hourly temperatures in `public/stories/weather/hours-v1.i16`; for Tokyo
and four more cities, each one's hot days in two periods in `src/stories/weather/data/cities.json`, the other cities'
hours fetched in 21-year parts. The build and the tests never call the network; `weather` writes all three files again,
by hand, about monthly. Each refresh moves the snapshot's last day, so the prose figures in
`src/content/stories/weather.mdx` and the snapshot pins in `test/stories.test.ts` must be worked out again in the same
change.
