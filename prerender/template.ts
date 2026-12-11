import { RUNTIME_JSONLD_ID, type RuntimeSeoConfig } from '../utils/seo';

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 換掉剛好一處；找不到或不只一處就讓建置失敗，不要默默產出錯的頁面。 */
const replaceOnce = (html: string, pattern: RegExp, next: string) => {
  const count = html.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))?.length ?? 0;
  if (count !== 1) throw new Error(`Prerender: expected one ${pattern}, found ${count}`);
  return html.replace(pattern, () => next);
};

const setMeta = (html: string, attribute: 'name' | 'property', key: string, content?: string) => {
  const pattern = new RegExp(`[ \\t]*<meta\\s+${attribute}="${key}"\\s+content="[^"]*"\\s*/?>\\n?`);
  return replaceOnce(html, pattern, content === undefined ? '' : `  <meta ${attribute}="${key}" content="${escapeHtml(content)}">\n`);
};

/** 首頁專屬的 FAQ 與測驗資料不能跟著複製到子頁；店家、網站、角色資料保留。 */
const dropHomeOnlyJsonLd = (html: string) =>
  html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (_match, open, body, close) => {
    const data = JSON.parse(body);
    if (Array.isArray(data['@graph'])) {
      data['@graph'] = data['@graph'].filter((node: { '@type': string }) => !['FAQPage', 'Quiz'].includes(node['@type']));
    }
    return `${open}${JSON.stringify(data).replace(/</g, '\\u003c')}${close}`;
  });

const dropHomeSemanticLayer = (html: string) =>
  replaceOnce(html, /[ \t]*<!-- =+ Moon Moon AI Semantic Layer =+ -->[\s\S]*?<!-- =+ End Semantic Layer =+ -->\n?/, '');

const HIDE_UNTIL_APP = `<script>(function(){var root=document.documentElement;root.classList.add('has-js');addEventListener('error',function(event){var target=event.target;if(target===window||(target&&target.tagName==='SCRIPT'&&target.type==='module'))root.classList.remove('has-js')},true)})()</script>`;

export const renderPage = (template: string, seo: RuntimeSeoConfig, body: string): string => {
  let html = dropHomeSemanticLayer(dropHomeOnlyJsonLd(template));
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(seo.title)}</title>`);
  html = replaceOnce(html, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${escapeHtml(seo.canonical)}">`);
  html = setMeta(html, 'name', 'description', seo.description);
  html = setMeta(html, 'name', 'keywords', seo.keywords);
  html = setMeta(html, 'name', 'robots', seo.robots ?? 'index,follow');
  html = setMeta(html, 'property', 'og:type', seo.ogType ?? 'website');
  html = setMeta(html, 'property', 'og:url', seo.canonical);
  html = setMeta(html, 'property', 'og:title', seo.title);
  html = setMeta(html, 'property', 'og:description', seo.description);
  html = setMeta(html, 'property', 'og:image', seo.image);
  html = setMeta(html, 'property', 'og:image:type', undefined);
  html = setMeta(html, 'property', 'og:image:alt', seo.image ? seo.title : undefined);
  html = setMeta(html, 'name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary');
  html = setMeta(html, 'property', 'twitter:url', seo.canonical);
  html = setMeta(html, 'name', 'twitter:title', seo.title);
  html = setMeta(html, 'name', 'twitter:description', seo.description);
  html = setMeta(html, 'name', 'twitter:image', seo.image);

  // 有 JS 時由 App 接手畫面，先藏起靜態內容，讀者不會看到沒排版的一閃。
  // 沒有 JS 的爬蟲則直接讀到內容。App 掛載時會整個換掉 #root。
  // 主程式載入或執行失敗時把靜態內容放回來，不要留下空白頁。
  const jsonLd = seo.jsonLd
    ? `  <script type="application/ld+json" id="${RUNTIME_JSONLD_ID}">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>\n`
    : '';
  html = replaceOnce(html, /<\/head>/, `${jsonLd}  ${HIDE_UNTIL_APP}\n  <style>.has-js [data-prerendered]{display:none}</style>\n</head>`);
  return replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${body ? `<div data-prerendered>${body}</div>` : ''}</div>`);
};

/** 不存在的網址：狀態碼由 Vercel 回 404，畫面仍由 App 顯示原本的找不到頁面。 */
export const renderNotFound = (template: string): string =>
  renderPage(template, {
    title: '找不到這個頁面｜Kiwimu',
    description: '這個網址不存在。請回到 Kiwimu 首頁。',
    canonical: 'https://kiwimu.com/',
    robots: 'noindex,follow',
  }, '<main><h1>找不到這個頁面</h1><p><a href="/">回到 Kiwimu 首頁</a></p></main>')
    .replace(/[ \t]*<link rel="canonical"[^>]*>\n?/, '');
