import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import tailwindcss from '@tailwindcss/vite';
import { prerenderPublicPages } from './prerender/vitePlugin';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [
      tailwindcss(),
      react(),
      {
        name: 'guard-liff-lazy-loading',
        apply: 'build',
        generateBundle(_options, bundle) {
          // Check the emitted graph in every build, including configured auth.
          // Manual vendor groups can otherwise pull shared SDK exports eagerly.
          const visited = new Set<string>();
          const visit = (fileName: string) => {
            if (visited.has(fileName)) return;
            visited.add(fileName);
            const chunk = bundle[fileName];
            if (!chunk || chunk.type !== 'chunk') return;
            if (chunk.code.includes('LIFF_STORE:')) {
              this.error(`LINE SDK must remain lazy: ${fileName}`);
            }
            chunk.imports.forEach(visit);
          };
          Object.values(bundle).forEach((chunk) => {
            if (chunk.type === 'chunk' && chunk.isEntry) visit(chunk.fileName);
          });
        },
      },
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['kiwimu_favicon.png', 'apple-touch-icon-kiwimu.png', 'pwa-192x192.png', 'pwa-512x512.png', 'robots.txt', 'sitemap.xml'],
        manifest: {
          name: 'Kiwimu MBTI 人格測驗',
          short_name: 'Kiwimu MBTI',
          description: '透過 MBTI 測驗深刻了解自己。Kiwimu 16 型人格化身，每型對應獨特的甜點風味與情緒主題。',
          theme_color: '#1F2F1F',
          background_color: '#F5F0E8',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          lang: 'zh-TW',
          categories: ['lifestyle', 'entertainment'],
          icons: [
            {
              src: 'pwa-192x192.png?v=kiwimu',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png?v=kiwimu',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'pwa-maskable-kiwimu.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // 付款與登入 callback 必須由 server 處理 redirect／HttpOnly cookie，
          // 不能被離線 app shell 攔截成 React 404。
          // 讀者從答案中心開啟 RSS 時也要取得 XML，不能套用 React 頁面。
          // /v1 與 /v1/ 由 vercel.json 轉到 /quiz，回訪者的 service worker 也要放行，否則仍會看到 404。
          navigateFallbackDenylist: [/^\/api(?:\/|\?|$)/, /^\/feed\.xml(?:\?|$)/, /^\/s\//, /^\/v1\/?(?:\?|$)/],
          // App shell 的 HTML 與所有必要 JS/CSS 一起預快取；index.html 會
          // 直接載入 vendor chunk，漏掉它會讓已安裝 PWA 在離線時白屏。
          globPatterns: ['**/*.{js,css,html}'],
          runtimeCaching: [
            {
              // MBTI 32 圖鑑牆用的小圖（avatar / portrait）。圖鑑牆一次 eager 載
              // 32 張 avatar，和報告大圖共用一個 48 格的快取會互相擠掉：逛過三、
              // 四個型別就把整面牆的圖清光，回圖鑑牆又要重抓。拆成兩條，牆的小圖
              // 不會被報告大圖驅逐。32 avatar + 32 portrait = 64，留一點餘裕。
              urlPattern: /\/assets\/mbti32\/(?:avatar|portrait)\/[^/]+\.(?:webp|jpg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kiwimu-mbti32-portraits-v2',
                expiration: {
                  maxEntries: 70,
                  maxAgeSeconds: 60 * 60 * 24 * 60, // 60 天
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // 報告頁主圖（scene / scene-sm）。舊圖在 Cloudinary 才被涵蓋，新圖
              // 改為 /public 靜態檔後不在 precache 也不在 runtimeCaching，離線時
              // 報告頁主圖會開天窗。這條補上。og / og-jpg 只給社群爬蟲抓，瀏覽器
              // 不會請求，所以不需要額外配額。32 scene + 32 scene-sm = 64。
              urlPattern: /\/assets\/mbti32\/scene(?:-sm)?\/[^/]+\.(?:webp|jpg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kiwimu-mbti32-scenes-v2',
                expiration: {
                  maxEntries: 70,
                  maxAgeSeconds: 60 * 60 * 24 * 60, // 60 天
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Cloudinary 圖片 — 快取優先（讓結果頁離線可看）
              urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cloudinary-images',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 天
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Google Fonts
              urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 年
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
      prerenderPublicPages(),
    ],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    build: {
      chunkSizeWarningLimit: 1000,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      }
    }
  };
});
