import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { resultTranslations } from '../i18n/resultTranslations';
import { reportAccessFailure, ReportAccessError } from './v2/reportAccess';
import Intro from './Intro';

const ui = vi.hoisted(() => ({ language: 'zh' as 'zh' | 'en' | 'ja' | 'ko' }));
vi.mock('../contexts/LanguageContext', () => ({
  useLanguage: () => ({
    language: ui.language,
    setLanguage: () => {},
    t: (key: string) => (resultTranslations[ui.language] as Record<string, string>)[key] ?? key,
  }),
}));

const intro = (language: typeof ui.language) => {
  ui.language = language;
  return renderToStaticMarkup(createElement(Intro, { onStart: () => {}, user: null, onLogin: () => {} }));
};

describe('customer-facing copy', () => {
  it.each([
    ['zh', ['Discover Your Inner Self', '探索內在自我']],
    ['en', ['Discover Your Inner Self']],
    ['ja', ['Discover Your Inner Self', '内なる自分を探求する']],
    ['ko', ['내면의 자아 발견하기']],
  ] as const)('keeps each subtitle language on its own unbroken mobile line (%s)', (language, parts) => {
    const html = intro(language);
    for (const part of parts) {
      expect(html).toContain(`<span class="block whitespace-nowrap md:inline md:whitespace-normal">${part}</span>`);
    }
  });

  it('does not tell free readers they purchased the report', () => {
    for (const error of [new ReportAccessError(401, 'AUTH_REQUIRED'), new Error('down')]) {
      expect(reportAccessFailure(error).message).not.toMatch(/購買時|已購/);
    }
  });
});
