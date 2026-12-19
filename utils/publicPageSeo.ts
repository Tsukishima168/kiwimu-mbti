import type { AnswerArticle } from '../data/answerArticles';
import { answersHubContent } from '../data/answersHubContent';
import { KIWIMU_CAMPAIGN_ASSETS, getSceneAsset, toAbsoluteAssetUrl } from '../data/kiwimuVisualAssets';
import { V2_REPORT_PRICE_TWD } from '../shared/v2Product';
import type { RuntimeSeoConfig } from './seo';

// 公開頁的標題、說明、標準網址只寫在這裡：瀏覽器執行時與建置時產生的
// HTML 都讀同一份，兩邊才不會寫成不同的內容。
const SITE_URL = 'https://kiwimu.com';

const faqEntities = (faqs: Array<{ question: string; answer: string }>) => faqs.map((faq) => ({
  '@type': 'Question',
  name: faq.question,
  acceptedAnswer: { '@type': 'Answer', text: faq.answer },
}));

const breadcrumbs = (canonical: string, items: Array<{ name: string; item: string }>) => ({
  '@type': 'BreadcrumbList',
  '@id': `${canonical}#breadcrumbs`,
  itemListElement: items.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, ...entry })),
});

export const answersHubSeo = (): RuntimeSeoConfig => {
  const { meta, faqs } = answersHubContent;
  const canonical = `${SITE_URL}${meta.canonicalPath}`;
  return {
    title: meta.title,
    description: meta.description,
    canonical,
    keywords: meta.keywords,
    ogType: 'article',
    image: KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          name: meta.title,
          description: meta.description,
          url: canonical,
          inLanguage: 'zh-TW',
        },
        breadcrumbs(canonical, [{ name: 'Kiwimu', item: SITE_URL }, { name: 'MBTI 答案中心', item: canonical }]),
        { '@type': 'FAQPage', '@id': `${canonical}#faq`, mainEntity: faqEntities(faqs) },
      ],
    },
  };
};

export const answerArticleSeo = (article: AnswerArticle): RuntimeSeoConfig => {
  const canonical = `${SITE_URL}/answers/${article.slug}`;
  const organization = { '@type': 'Organization', name: 'Kiwimu', url: SITE_URL };
  return {
    title: `${article.title}｜Kiwimu`,
    description: article.description,
    canonical,
    keywords: article.keywords,
    ogType: 'article',
    image: KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          '@id': `${canonical}#article`,
          headline: article.title,
          description: article.description,
          dateModified: article.updatedAt,
          datePublished: article.updatedAt,
          author: organization,
          publisher: organization,
          mainEntityOfPage: canonical,
          inLanguage: 'zh-TW',
        },
        breadcrumbs(canonical, [
          { name: 'Kiwimu', item: SITE_URL },
          { name: 'MBTI 答案中心', item: `${SITE_URL}/answers` },
          { name: article.title, item: canonical },
        ]),
        { '@type': 'FAQPage', '@id': `${canonical}#faq`, mainEntity: faqEntities(article.faqs) },
      ],
    },
  };
};

export const exploreIntroSeo = (): RuntimeSeoConfig => {
  const canonical = `${SITE_URL}/explore`;
  return {
    title: 'Kiwimu 5 題快速人格測驗｜今天的 MBTI 狀態卡',
    description: '用 5 題快速定位你今天的 MBTI 狀態節奏，生成一張可分享的 Kiwimu 狀態卡。',
    canonical,
    image: KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
    keywords: 'Kiwimu,MBTI,快速人格測驗,Explore,狀態卡,今日狀態',
    ogType: 'website',
    robots: 'index,follow',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          name: 'Kiwimu 5 題快速人格測驗',
          description: '用 5 題快速定位你今天的 MBTI 狀態節奏。',
          url: canonical,
          inLanguage: 'zh-TW',
        },
        {
          '@type': 'Quiz',
          '@id': `${canonical}#quiz`,
          name: 'Kiwimu 今日狀態快測',
          description: '5 題快速人格快測，生成 Kiwimu 今日狀態卡。',
          url: canonical,
          inLanguage: 'zh-TW',
        },
      ],
    },
  };
};

export const v2QuizSeo = (quizPath = '/read/quiz'): RuntimeSeoConfig => ({
  title: '免費 MBTI 自我探索｜Kiwimu V2 40 題生活情境｜MoonType × 月島甜點',
  description: '從 40 個貼近台灣生活的情境開始，整理你的 16 型人格、近期 A/T 回應傾向與對應的 Quiet Atlas 敘事報告。',
  canonical: `${SITE_URL}${quizPath}`,
  ogType: 'website',
  image: KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
  keywords: '免費 MBTI 測驗,MBTI 免費,免費 16 型人格測驗,MBTI 深度報告,Kiwimu,MoonType MBTI,月島 MBTI,A 型 T 型,Z 世代 MBTI,月島甜點,靈魂甜點',
  robots: 'index,follow',
});

export const buildV2TypeFaqs = (fullType: string, title: string): Array<{ question: string; answer: string }> => {
  const cleanTitle = title.replace(/[「」]/g, '').trim();
  return [
    {
      question: `${fullType}「${cleanTitle}」在 Kiwimu 裡代表什麼？`,
      answer: `這是 Kiwimu 以 MBTI 16 型結合 A／T 變體建立的 32 種編輯敘事視角之一，用來整理你的日常步調與情感節奏，供自我理解與挑選靈魂甜點參考，並非心理診斷。`,
    },
    {
      question: `測出 ${fullType} 之後可以做什麼？`,
      answer: `你可以先免費閱讀 ${fullType} 公開摘要與第一章，也可以將結果存進 Kiwimu Passport，或直接到月島甜點線上商店（shop.kiwimu.com）與菜單頁（map.kiwimu.com/menu）挑選甜點。`,
    },
    {
      question: `${fullType} 對應的月島靈魂甜點買得到嗎？`,
      answer: `對應品項於台南市安南區月島甜點（本原街一段97巷168號，電話 06 247 5468）門市與 shop.kiwimu.com 上架，季節品項以當週菜單為準，亦可透過 LINE@ @931cxefd 詢問。`,
    },
  ];
};

export const v2TypeSeo = ({ fullType, title, checkoutEnabled, fallbackImage, robots = 'index,follow' }: {
  fullType: string; title: string; checkoutEnabled: boolean; fallbackImage?: string; robots?: string;
}): RuntimeSeoConfig => {
  // 分享圖優先用該 A/T 變體的場景圖；JPEG 版是給 LINE 等對 WebP 支援不穩的爬蟲。
  const scene = getSceneAsset(fullType);
  const canonical = `${SITE_URL}/read/${fullType}`;
  const cleanTitle = title.replace(/[「」]/g, '').trim();
  const pageTitle = `${fullType} MBTI 深度報告｜${title}｜Kiwimu × 月島甜點`;
  const description = `${fullType} 深度 MBTI 報告：${title}。從 16 型 × A/T 變體解讀你的靈魂甜點、職涯傾向與情緒敘事。第 01 章免費試讀，完整報告 NT$${V2_REPORT_PRICE_TWD}，單次解鎖。${checkoutEnabled ? '' : '目前尚未開放新購買。'}`;
  const faqs = buildV2TypeFaqs(fullType, cleanTitle);

  return {
    title: pageTitle,
    description,
    canonical,
    ogType: 'article',
    image: scene ? toAbsoluteAssetUrl(scene.ogJpg.src) : fallbackImage || KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
    keywords: [
      'MBTI', 'MBTI 深度報告', '16 型人格', 'A 型 T 型', '免費 MBTI 試讀', '免費 MBTI 測驗',
      'Z 世代 MBTI', 'MoonType MBTI', '月島 MBTI', fullType, fullType.slice(0, 4), title,
      'Kiwimu', '月島甜點', '靈魂甜點', `NT$${V2_REPORT_PRICE_TWD} MBTI 深度報告`,
    ].join(','),
    robots,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          name: pageTitle,
          description,
          url: canonical,
          inLanguage: 'zh-TW',
        },
        breadcrumbs(canonical, [
          { name: 'Kiwimu', item: SITE_URL },
          { name: 'MBTI 答案中心', item: `${SITE_URL}/answers` },
          { name: `${fullType}｜${cleanTitle}`, item: canonical },
        ]),
        { '@type': 'FAQPage', '@id': `${canonical}#faq`, mainEntity: faqEntities(faqs) },
      ],
    },
  };
};
