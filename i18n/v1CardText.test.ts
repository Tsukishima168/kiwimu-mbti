import { describe, expect, it } from 'vitest';
import { SOUL_ANCHOR_MAP } from '../constants';
import { localizeFood } from './v1CardText';
import { v1ReportCopy } from './v1Report.generated';

const languages = ['en', 'ja', 'ko'] as const;

describe('V1 外語結果', () => {
  it.each(languages)('%s：每種靈魂甜點、系列、色調與飲品都有翻譯', (language) => {
    const names = Object.values(SOUL_ANCHOR_MAP).flatMap((a) => [a.name, a.series, a.quad, a.drinkA, a.drinkT]);
    const missing = [...new Set(names)].filter((name) => localizeFood(name, language) === name);
    expect(missing).toEqual([]);
  });

  it.each(languages)('%s：32 種結果都有摘要、三個提問，A 與 T 的分析不同', (language) => {
    for (const [code, copy] of Object.entries(v1ReportCopy)) {
      const report = copy[language];
      expect(report?.summary, code).toBeTruthy();
      expect(report?.soulQuestions.length, code).toBeGreaterThanOrEqual(3);
      const other = code.endsWith('-A') ? code.replace('-A', '-T') : code.replace('-T', '-A');
      expect(report?.coreAnalysis, code).not.toBe(v1ReportCopy[other][language]?.coreAnalysis);
    }
  });

  it('韓文內容沒有混入漢字', () => {
    const korean = Object.values(v1ReportCopy).map((copy) => JSON.stringify(copy.ko)).join('');
    expect(korean.match(/.{0,8}[\u4e00-\u9fff]+.{0,8}/g)).toBeNull();
  });
});
