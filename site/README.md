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

The weather story's data is a committed snapshot of Open-Meteo's ERA5 archive: for Tokyo, the daily columns in
`src/stories/weather/data/daily.json` and the hourly temperatures in `public/stories/weather/hours-v1.i16`; for Tokyo
and four more cities, each one's hot days in two periods in `src/stories/weather/data/cities.json`, the other cities'
hours fetched in 21-year parts. The build and the tests never call the network; `weather` writes all three files again,
by hand, about monthly. Each refresh moves the snapshot's last day, so the prose figures in
`src/content/stories/weather.mdx` and the snapshot pins in `test/stories.test.ts` must be worked out again in the same
change.
