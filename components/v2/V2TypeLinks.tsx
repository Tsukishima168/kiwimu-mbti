import { buildV2TypeFaqs } from '../../utils/publicPageSeo';
import React from 'react';
import { V2_VARIANT_SUMMARIES } from '../../data/v2VariantSummaries.generated';
import { buildV2ReportPath } from '../../utils/v2Routes';

/** 同一型的另一個 A/T，再加上同家族的其他型別。真的連結，讀者和搜尋引擎都能一路走下去。 */
export const relatedTypes = (fullType: string) => {
  const current = V2_VARIANT_SUMMARIES[fullType];
  if (!current) return [];
  return Object.values(V2_VARIANT_SUMMARIES)
    .filter((item) => item.fullCode !== fullType && item.familyKey === current.familyKey)
    .sort((a, b) => Number(b.type === current.type) - Number(a.type === current.type));
};

export default function V2TypeLinks({ fullType }: { fullType: string }) {
  const items = relatedTypes(fullType);
  if (!items.length) return null;
  const code = fullType.slice(0, 4);
  const questions = buildV2TypeFaqs(fullType, V2_VARIANT_SUMMARIES[fullType].title);
  return (
    <>
    <section className="ad-type-links ad-type-faq" aria-label="常見問題">
      <h2 className="ad-section-title">{fullType} 常見問題</h2>
      {questions.map(({ question, answer }) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
      <ul>
        <li><a href={`https://shop.kiwimu.com/?from=mbti_type_page&mbti=${code}`}>前往月島線上預訂 →</a></li>
        <li><a href={`https://map.kiwimu.com/menu?from=mbti_type_page&mbti=${code}`}>看門市完整菜單 →</a></li>
      </ul>
    </section>
    <nav className="ad-type-links" aria-labelledby="ad-type-links-title">
      <h2 id="ad-type-links-title" className="ad-section-title">看看相近的型別</h2>
      <ul>
        {items.map((item) => (
          <li key={item.fullCode}>
            <a href={buildV2ReportPath(item.fullCode)}><strong>{item.fullCode}</strong><span>{item.title}</span></a>
          </li>
        ))}
      </ul>
      <p><a href="/answers#all-types">全部 32 型</a></p>
    </nav>
    </>
  );
}
