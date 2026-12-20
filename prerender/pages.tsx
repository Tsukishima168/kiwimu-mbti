import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { answerArticles } from '../data/answerArticles';
import { V2_TAIWAN_QUESTIONS } from '../data/v2TaiwanQuestions.generated';
// 只能讀公開摘要。v2VariantReports 是付費內容，不准在這裡 import。
import { V2_VARIANT_SUMMARIES, type V2VariantSummary } from '../data/v2VariantSummaries.generated';
import { exploreTranslations } from '../i18n/exploreTranslations';
import AnswerArticle from '../pages/AnswerArticle';
import AnswersHub from '../pages/AnswersHub';
import V2TypeLinks from '../components/v2/V2TypeLinks';
import { answerArticleSeo, answersHubSeo, buildV2TypeFaqs, exploreIntroSeo, v2QuizSeo, v2TypeSeo } from '../utils/publicPageSeo';
import type { RuntimeSeoConfig } from '../utils/seo';

export type PrerenderedPage = { path: string; seo: RuntimeSeoConfig; html: string };

const clean = (value: string) => value.replace(/[「」]/g, '').trim();
const Paragraphs = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).map((part) => <p key={part}>{part.trim()}</p>)}</>;

// 這頁的文字都要是讀者在未解鎖的報告頁上看得到的。
const TypePage = ({ summary }: { summary: V2VariantSummary }) => (
  <main>
    <article>
      <h1>{summary.fullCode}｜{clean(summary.title)}</h1>
      <p>{clean(summary.abstract.label)}</p>
      {summary.state ? <p>這份敘事的狀態：{[summary.state.primary, summary.state.secondary].filter(Boolean).join(' · ')}</p> : null}
      <blockquote>{clean(summary.soulQuote)}</blockquote>
      {summary.state?.framing ? <Paragraphs text={summary.state.framing} /> : null}
      <Paragraphs text={summary.abstract.body} />
      <h2>五個理解自己的切角</h2>
      <ul>{summary.tags.slice(0, 5).map((tag) => <li key={tag.label}>{clean(tag.label)}</li>)}</ul>
      <p>這是一份自我探索敘事。型別、A／T 與狀態名稱都不是心理診斷；不符合經驗的地方，可以保留不同意見。</p>
      <p>
        <a href="/read/quiz">開始 40 題探索</a> ·{' '}
        <a href={`https://shop.kiwimu.com/?from=mbti_type_page&mbti=${summary.fullCode.slice(0, 4)}`}>前往月島線上預訂</a> ·{' '}
        <a href={`https://map.kiwimu.com/menu?from=mbti_type_page&mbti=${summary.fullCode.slice(0, 4)}`}>看門市完整菜單</a>
      </p>
      <section aria-label="常見問題">
        <h2>{summary.fullCode} 常見問題</h2>
        <dl>
          {buildV2TypeFaqs(summary.fullCode, summary.title).map((faq) => (
            <React.Fragment key={faq.question}>
              <dt><strong>{faq.question}</strong></dt>
              <dd>{faq.answer}</dd>
            </React.Fragment>
          ))}
        </dl>
      </section>
    </article>
    <V2TypeLinks fullType={summary.fullCode} />
  </main>
);

// 測驗入口的價格與限時活動會過期，所以不寫進靜態頁，由瀏覽器當下顯示。
const QuizPage = () => (
  <main>
    <h1>你有自己的樣子。也有此刻的狀態。</h1>
    <p>每題選一個比較像你的反應。答完後，看看你如何與人相處、面對工作，以及對應的甜點故事。</p>
    <p>{V2_TAIWAN_QUESTIONS.length} 題生活情境，32 種閱讀視角。</p>
    <p>這是一份以 MBTI 與 A/T 為入口的敘事探索。狀態名稱是閱讀提示，由型別對應，尚非獨立的近期狀態測量。</p>
    <p><a href="/answers#all-types">全部 32 型</a></p>
  </main>
);

const ExplorePage = () => {
  const { intro, quizzes } = exploreTranslations.zh;
  return (
    <main>
      <h1>{intro.subtitle}</h1>
      <p>{quizzes.A.title}</p>
      <p>{intro.eyebrow}</p>
      <p>{intro.note}</p>
      <p><a href="/answers">MBTI 答案中心</a></p>
    </main>
  );
};

export const buildPages = ({ checkoutEnabled }: { checkoutEnabled: boolean }): PrerenderedPage[] => [
  { path: '/explore', seo: exploreIntroSeo(), html: renderToStaticMarkup(<ExplorePage />) },
  { path: '/answers', seo: answersHubSeo(), html: renderToStaticMarkup(<AnswersHub />) },
  ...answerArticles.map((article) => ({
    path: `/answers/${article.slug}`,
    seo: answerArticleSeo(article),
    html: renderToStaticMarkup(<AnswerArticle slug={article.slug} />),
  })),
  { path: '/read/quiz', seo: v2QuizSeo(), html: renderToStaticMarkup(<QuizPage />) },
  ...Object.values(V2_VARIANT_SUMMARIES).map((summary) => ({
    path: `/read/${summary.fullCode}`,
    seo: v2TypeSeo({ fullType: summary.fullCode, title: summary.title, checkoutEnabled }),
    html: renderToStaticMarkup(<TypePage summary={summary} />),
  })),
];
