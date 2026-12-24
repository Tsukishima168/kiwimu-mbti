import React, { useEffect } from 'react';
import { applyRuntimeSeo } from '../utils/seo';
import { trackButtonClick, trackPageView, trackScreenEngagement } from '../utils/analytics';
import { getAnswerArticleBySlug } from '../data/answerArticles';
import { answerArticleSeo } from '../utils/publicPageSeo';

type AnswerArticleProps = {
  slug: string;
};

const AnswerArticle: React.FC<AnswerArticleProps> = ({ slug }) => {
  const article = getAnswerArticleBySlug(slug);

  useEffect(() => {
    applyRuntimeSeo(article ? answerArticleSeo(article) : {
      title: '找不到這篇答案｜Kiwimu',
      description: '這篇 Kiwimu 答案不存在。請回到 MBTI 答案中心查看公開可引用內容。',
      canonical: 'https://kiwimu.com/answers',
      robots: 'noindex,follow',
    });
  }, [article]);

  useEffect(() => {
    if (!article) return;

    const path = `/answers/${article.slug}`;
    const enteredAt = Date.now();
    trackPageView(path);

    return () => {
      trackScreenEngagement(path, Math.round((Date.now() - enteredAt) / 1000));
    };
  }, [article]);

  if (!article) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-6 text-center text-[#111111]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.38em] text-[#5F6856]">ANSWER NOT FOUND</p>
          <h1 className="mt-4 text-4xl font-semibold">找不到這篇答案</h1>
          <a href="/answers" className="mt-8 inline-flex border border-[#1F2F1F] bg-[#1F2F1F] px-5 py-3 text-sm font-semibold text-[#F5F0E8]">
            回到 MBTI 答案中心
          </a>
        </div>
      </main>
    );
  }

  const handleClick = (buttonName: string, destination: string) => {
    trackButtonClick(buttonName, 'answers_article_cta', destination);
  };

  return (
    <main className="min-h-screen bg-[#F5F0E8] text-[#111111]">
      <article className="mx-auto max-w-4xl px-6 py-14 md:py-24">
        <nav className="mb-10 text-sm text-[#5F6856]">
          <a href="/answers" className="-my-3 inline-block py-3 underline decoration-black/20 underline-offset-4 hover:decoration-black">
            MBTI 答案中心
          </a>
          <span className="px-2">/</span>
          <span>{article.eyebrow}</span>
        </nav>

        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.38em] text-[#5F6856]">
            {article.eyebrow}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">
            {article.title}
          </h1>
          <p className="mt-5 text-sm text-[#5F6856]">
            更新日期：{article.updatedAt}
          </p>
          <p className="mt-8 border-l-2 border-black/15 pl-5 text-[17px] leading-9 text-black/82">
            {article.summary}
          </p>
        </header>

        <section className="mt-12 border-y border-black/12 py-6">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.28em] text-[#5F6856]">
            先記住這三件事
          </h2>
          <ul className="mt-5 grid gap-3">
            {article.takeaways.map((item) => (
              <li key={item} className="flex gap-3 text-[15px] leading-7 text-black/78">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8F9A3A]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-12 space-y-12">
          {article.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl font-semibold md:text-3xl">{section.title}</h2>
              {section.body ? (
                <p className="mt-4 text-[16px] leading-9 text-black/76">{section.body}</p>
              ) : null}
              {section.bullets?.length ? (
                <ul className="mt-5 grid gap-3">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-3 text-[15px] leading-8 text-black/78">
                      <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-black/72" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        <section className="mt-14 border-t border-black/12 pt-8">
          <h2 className="text-3xl font-semibold">FAQ</h2>
          <div className="mt-7 grid gap-4">
            {article.faqs.map((faq) => (
              <details key={faq.question} className="border border-black/12 bg-white/55 px-5 py-4">
                <summary className="-mx-5 -my-4 block cursor-pointer list-none px-5 py-4 text-[15px] font-semibold leading-7">
                  {faq.question}
                </summary>
                <p className="mt-3 text-[15px] leading-8 text-black/76">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {article.dessertCta ? (
          <section className="mt-14 border border-[#1F2F1F]/20 bg-[#FBFAF6] p-6 md:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#5F6856]">
              {article.dessertCta.eyebrow}
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-[#1F2F1F]">
              {article.dessertCta.title}
            </h2>
            <p className="mt-3 text-[15px] leading-8 text-black/76">
              {article.dessertCta.summary}
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a
                href={article.dessertCta.primary.href}
                onClick={() => handleClick(article.dessertCta!.primary.buttonName, article.dessertCta!.primary.href)}
                className="inline-flex min-h-12 items-center justify-center border border-[#1F2F1F] bg-[#1F2F1F] px-5 py-3.5 text-center text-sm font-semibold text-[#F5F0E8] transition-colors hover:bg-[#304F2F]"
              >
                {article.dessertCta.primary.label}
              </a>
              <a
                href={article.dessertCta.secondary.href}
                onClick={() => handleClick(article.dessertCta!.secondary.buttonName, article.dessertCta!.secondary.href)}
                className="inline-flex min-h-12 items-center justify-center border border-[#1F2F1F]/35 bg-white px-5 py-3.5 text-center text-sm font-semibold text-[#1F2F1F] transition-colors hover:border-[#1F2F1F] hover:bg-[#F5F0E8]"
              >
                {article.dessertCta.secondary.label}
              </a>
            </div>
          </section>
        ) : null}

        <section className="mt-14 border-t border-black/12 pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#5F6856]">
            下一步
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <a
              href="/quiz"
              onClick={() => handleClick('answers_article_start_v1', '/quiz')}
              className="border border-[#1F2F1F] bg-[#1F2F1F] px-5 py-4 text-center text-sm font-semibold text-[#F5F0E8] transition-colors hover:bg-[#D7C678] hover:text-[#1F2F1F]"
            >
              開始 V1 完整測驗
            </a>
            <a
              href="/explore"
              onClick={() => handleClick('answers_article_start_v15', '/explore')}
              className="border border-black/16 bg-white/70 px-5 py-4 text-center text-sm font-semibold text-black transition-colors hover:border-black hover:bg-white"
            >
              進入 V1.5 快測
            </a>
            <a
              href="/read/quiz"
              onClick={() => handleClick('answers_article_start_v2', '/read/quiz')}
              className="border border-black/16 bg-white/70 px-5 py-4 text-center text-sm font-semibold text-black transition-colors hover:border-black hover:bg-white"
            >
              進入 V2 深度路徑
            </a>
          </div>
        </section>

        <section className="mt-14 border-t border-black/12 pt-8">
          <h2 className="text-2xl font-semibold">延伸閱讀</h2>
          <div className="mt-6 grid gap-4">
            {article.related.map((item) => (
              <a
                key={`${item.title}-${item.href}`}
                href={item.href}
                onClick={() => trackButtonClick('answers_article_related_article', 'answers_article_related', item.href)}
                className="group border border-black/12 bg-[#FBFAF6] p-5 transition-colors hover:border-black/30 hover:bg-white"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[17px] font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-black/66">{item.summary}</p>
                  </div>
                  <span className="mt-1 text-lg text-[#5F6856] transition-transform group-hover:translate-x-1">→</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
};

export default AnswerArticle;
