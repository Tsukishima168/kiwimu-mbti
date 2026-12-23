import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { answerFeed } from './feed';
import { createServer, type Plugin, type ResolvedConfig } from 'vite';

/**
 * 建置完成後，替 sitemap 上的子頁各寫一份 HTML（dist/read/INFP-A/index.html）。
 * 在 PWA 外掛之後執行，所以這些頁面不會被塞進離線快取清單。
 */
export const prerenderPublicPages = (): Plugin => {
  let config: ResolvedConfig;
  let failed = false;
  return {
    name: 'prerender-public-pages',
    apply: 'build',
    configResolved(resolved) { config = resolved; },
    buildEnd(error) { failed = Boolean(error); },
    closeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        if (failed || config.build.ssr) return;
        const outDir = path.resolve(config.root, config.build.outDir);
        const server = await createServer({
          root: config.root,
          configFile: false,
          mode: config.mode,
          envDir: config.envDir || undefined,
          cacheDir: path.join(config.cacheDir, 'prerender'),
          appType: 'custom',
          logLevel: 'error',
          optimizeDeps: { noDiscovery: true },
          server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        });
        try {
          const { buildPages } = await server.ssrLoadModule('/prerender/pages.tsx') as typeof import('./pages');
          const { renderPage, renderNotFound } = await server.ssrLoadModule('/prerender/template.ts') as typeof import('./template');
          const template = await readFile(path.join(outDir, 'index.html'), 'utf8');
          const pages = buildPages({ checkoutEnabled: config.env.VITE_V2_CHECKOUT_ENABLED === 'true' });
          for (const page of pages) {
            const directory = path.join(outDir, page.path);
            await mkdir(directory, { recursive: true });
            await writeFile(path.join(directory, 'index.html'), renderPage(template, page.seo, page.html));
          }
          const { renderSharePage, SHARE_CODES } = await server.ssrLoadModule('/prerender/sharePages.ts') as typeof import('./sharePages');
          for (const code of SHARE_CODES) {
            const directory = path.join(outDir, 's', code);
            await mkdir(directory, { recursive: true });
            await writeFile(path.join(directory, 'index.html'), renderSharePage(code));
          }
          await writeFile(path.join(outDir, 'feed.xml'), answerFeed());
          await writeFile(path.join(outDir, '404.html'), renderNotFound(template));
          config.logger.info(`prerendered ${pages.length} public pages + 404.html`);
        } finally {
          await server.close();
        }
      },
    },
  };
};
