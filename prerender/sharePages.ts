import { getResultData } from '../constants';

const LETTERS = [['I', 'E'], ['N', 'S'], ['F', 'T'], ['J', 'P'], ['-A', '-T']];
export const SHARE_CODES = LETTERS.reduce<string[]>((all, pair) => all.flatMap(head => pair.map(tail => head + tail)), ['']);

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * 分享預覽頁 /s/INFP-T：只給 LINE、FB、IG 等抓預覽的程式看，每一型有自己的圖與標題。
 * vercel.json 只把這些程式從 /?r=INFP-T 轉過來；客人點連結仍直接開首頁的結果，不經過這裡。
 * 萬一有人直接打開，立刻帶回 /?r=；網址已帶 r 代表是被轉來的抓取程式，不再跳，免得來回。圖片由 V1 原稿角色排版而成（public/assets/share）。
 */
export const renderSharePage = (code: string): string => {
  const [type, suffix] = code.split('-') as [string, 'A' | 'T'];
  const result = getResultData(type, suffix);
  const title = escapeHtml(`${code} ${result.title}｜靈魂甜點是「${result.dessert.name}」`);
  const description = '你是哪一種甜點？40 題免費人格測驗，測完馬上看結果。Kiwimu × 月島甜點';
  const image = `https://kiwimu.com/assets/share/${code}.jpg`;
  const target = `/?r=${code}&amp;from=mbti_result_share`;
  return `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="noindex,follow">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Kiwimu">
  <meta property="og:locale" content="zh_TW">
  <meta property="og:url" content="https://kiwimu.com/s/${code}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image}">
  <script>if(!/[?&]r=/.test(location.search))location.replace('/?r=${code}&from=mbti_result_share')</script>
</head>
<body><p><a href="${target}">看 ${title} 的結果</a></p></body>
</html>
`;
};
