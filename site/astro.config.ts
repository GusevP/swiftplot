import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import type { AstroIntegration } from 'astro';
import type { Plugin } from 'vite';
import { theme } from './src/code-theme';

const source = (path: string) => fileURLToPath(new URL(`../packages/${path}`, import.meta.url));

const fixtures: AstroIntegration = {
  name: 'test-fixtures',
  hooks: {
    'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
      if (command !== 'dev') return;
      const host = (page: string) => fileURLToPath(new URL(`test/host/${page}.astro`, import.meta.url));
      injectRoute({ pattern: '/test/guide', entrypoint: host('guide') });
      injectRoute({ pattern: '/test/live', entrypoint: host('live') });
      injectRoute({ pattern: '/test/cards', entrypoint: host('cards') });
      updateConfig({
        vite: { optimizeDeps: { include: ['react', 'react/jsx-runtime', 'react-dom/client', 'vue'] } },
      });
    },
  },
};

/** In dev there is no search index, as Pagefind makes it from a build: the one of the last build is served instead. */
const devSearch: AstroIntegration = {
  name: 'dev-search',
  hooks: {
    'astro:server:setup': ({ server }) => {
      const index = fileURLToPath(new URL('dist/pagefind', import.meta.url));
      server.middlewares.use('/pagefind', (request, response, next) => {
        const file = normalize(join(index, (request.url ?? '').split('?')[0]!));
        if (!file.startsWith(index) || !existsSync(file) || file === index) return next();
        if (file.endsWith('.js')) response.setHeader('Content-Type', 'text/javascript');
        if (file.endsWith('.json')) response.setHeader('Content-Type', 'application/json');
        createReadStream(file).pipe(response);
      });
    },
  },
};

/** A story's hand-written chart imports its data as `./<name>.json`, as its printed code does: the value its story's `scripted/files.ts` derives, never a copy on disk. */
const storyFiles: Plugin = {
  name: 'story-files',
  resolveId(source, importer) {
    const story = importer && /^(.*\/src\/stories\/[^/]+\/scripted)\/[^/]+\/chart\.js$/.exec(importer)?.[1];
    const name = story && /^\.\/([^/]+)\.json$/.exec(source)?.[1];
    return name ? `${story}/files.ts?story-file=${name}` : undefined;
  },
  load(id) {
    const [files, name] = id.split('?story-file=');
    if (!name) return undefined;
    return `import { files } from ${JSON.stringify(files)};\nexport default files[${JSON.stringify(`${name}.json`)}]();\n`;
  },
};

/** Read from the built page: the list of chart pages imports `swiftplot`, which this file could load only from a package build. */
const isCanonical = (url: string) => {
  const file = `${new URL(url).pathname.slice(1) || 'index'}.html`;
  const html = readFileSync(new URL(`dist/${file}`, import.meta.url), 'utf8');
  return html.includes(`<link rel="canonical" href="${url}"`);
};

export default defineConfig({
  site: 'https://swiftplot.dev',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [mdx(), sitemap({ filter: isCanonical }), fixtures, devSearch],
  // Nothing on a page waits for the toolbar's chunks, so a smoke test that navigates on would abort them: failed requests.
  devToolbar: { enabled: !process.env.SMOKE },
  markdown: {
    shikiConfig: {
      theme,
    },
  },
  vite: {
    // Vite keeps a reload sent with no page open for the first page that opens, whose requests it would then abort.
    server: { hmr: !process.env.SMOKE },
    plugins: [storyFiles],
    resolve: {
      alias: [
        { find: /^swiftplot$/, replacement: source('core/src/index.ts') },
        { find: /^swiftplot\/all$/, replacement: source('core/src/all.ts') },
        { find: /^swiftplot\/charts$/, replacement: source('core/src/charts/index.ts') },
        { find: /^swiftplot\/element$/, replacement: source('core/src/element/index.ts') },
        { find: /^swiftplot\/element\/all$/, replacement: source('core/src/element/all.ts') },
        { find: /^swiftplot\/loupe$/, replacement: source('core/src/loupe.ts') },
        { find: /^swiftplot\/navigator$/, replacement: source('core/src/navigator.ts') },
        { find: /^swiftplot\/notes$/, replacement: source('core/src/notes.ts') },
        { find: /^swiftplot\/sync$/, replacement: source('core/src/syncing.ts') },
        { find: /^swiftplot\/text$/, replacement: source('core/src/endText.ts') },
        { find: /^swiftplot\/schema\.json$/, replacement: source('core/schema.json') },
        { find: /^@swiftplot\/react$/, replacement: source('react/src/index.ts') },
        { find: /^@swiftplot\/vue$/, replacement: source('vue/src/index.ts') },
      ],
    },
  },
});
