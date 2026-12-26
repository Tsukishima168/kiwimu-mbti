import React, { useEffect, useState } from 'react';
import { shareWithFeedback } from '../../utils/shareFeedback';
import { exploreV2PriceLine } from '../../utils/v2PromoCopy';
import { ExplorePersonality } from '../../data/questions-explore';
import { Language } from '../../contexts/LanguageContext';
import { trackButtonClick } from '../../utils/analytics';
import { recordMbtiResult } from '../../utils/attribution';
import { getStateAsset } from '../../data/kiwimuVisualAssets';
import KiwimuVisual from '../visuals/KiwimuVisual';

const tk = {
  ink:    '#1A1A1A',
  forest: '#1F2F1F',
  paper:  '#F5F0E8',
  acid:   '#D7C678',
  muted:  '#5F6856',
} as const;

interface Props {
  language:    Language;
  mbtiType:    string;
  suffix:      'A' | 'T';
  personality: ExplorePersonality;
  quizVersion: 'A' | 'B';
  resultCopy: {
    stateLabel: string;
    coreLabel: string;
    saysLabel: string;
    shareLabel: string;
    shareButton: string;
    shareCopied: string;
    retestButton: string;
    fullQuizButton: string;
    stickerButton: string;
  };
  onRetest:    () => void;
}

const SHARE_TITLES: Record<Language, string> = {
  zh: 'Kiwimu 狀態測驗',
  en: 'Kiwimu State Test',
  ja: 'Kiwimu 状態テスト',
  ko: 'Kiwimu 상태 테스트',
};

const SHARE_TEXT_BUILDERS: Record<Language, (state: string, core: string) => string> = {
  zh: (state, core) => `我是「${state}」的 Kiwimu — ${core}`,
  en: (state, core) => `I got "${state}" on Kiwimu — ${core}`,
  ja: (state, core) => `今日の私は「${state}」だった。${core}`,
  ko: (state, core) => `오늘의 나는 "${state}" 상태였어. ${core}`,
};

const VARIANT_LABELS: Record<Language, Record<'A' | 'T', string>> = {
  zh: { A: '堅定型', T: '動盪型' },
  en: { A: 'ASSERTIVE', T: 'TURBULENT' },
  ja: { A: '自己主張型', T: '慎重型' },
  ko: { A: '자기주장형', T: '신중형' },
};

export default function ExploreResult({ language, mbtiType, suffix, personality, quizVersion, resultCopy, onRetest }: Props) {
  const fullType = `${mbtiType}-${suffix}`;
  const stateAsset = getStateAsset(personality.stateGroup);
  const v2ReportUrl = `/read/${fullType}?from=mbti_explore_result&source=v15_result`;
  const dessertMenuUrl = `https://map.kiwimu.com/menu?from=mbti_explore_result&mbti=${encodeURIComponent(fullType)}`;
  const shopUrl = `https://shop.kiwimu.com/?from=mbti_explore_result&mbti=${encodeURIComponent(fullType)}`;
  const passportUrl = `https://passport.kiwimu.com/?screen=passport&tab=hub&from=mbti_explore_result&mbti=${encodeURIComponent(fullType)}`;
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [manualShare, setManualShare] = useState(false);
  const copy = {
    zh: { failed: '無法自動分享，請複製下方連結。', shared: '已開啟分享。', dessert: `看 ${fullType} 的靈魂甜點與菜單`, v2: `試讀 ${fullType} 的 V2 報告`, passport: '回會員護照看今日任務', busy: '正在準備分享…' },
    en: { failed: 'Sharing is unavailable. Copy the link below.', shared: 'Shared.', dessert: `See ${fullType} soul dessert & menu`, v2: `Preview the ${fullType} V2 report`, passport: 'See today’s tasks in Passport', busy: 'Preparing to share…' },
    ja: { failed: '共有できませんでした。下のリンクをコピーしてください。', shared: '共有しました。', dessert: `${fullType}のソウルスイーツとメニューを見る`, v2: `${fullType}のV2レポートを試し読み`, passport: '会員パスポートで今日のタスクを見る', busy: '共有を準備しています…' },
    ko: { failed: '공유할 수 없습니다. 아래 링크를 복사해 주세요.', shared: '공유했습니다.', dessert: `${fullType} 소울 디저트와 메뉴 보기`, v2: `${fullType} V2 보고서 미리 보기`, passport: '회원 패스포트에서 오늘의 할 일 보기', busy: '공유 준비 중…' },
  }[language];
  const shareUrl = new URL('/explore', window.location.origin);
  shareUrl.searchParams.set('v', quizVersion.toLowerCase());
  shareUrl.searchParams.set('lang', language);
  const bodyFontFamily =
    language === 'ja'
      ? "'Noto Sans JP', 'Inter', sans-serif"
      : language === 'ko'
        ? "'Noto Sans KR', 'Inter', sans-serif"
        : language === 'zh'
          ? "'Noto Sans TC', 'Inter', sans-serif"
          : "'Inter', sans-serif";

  useEffect(() => {
    recordMbtiResult(fullType);
    const w = window as Window & { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', 'explore_complete', {
        mbti_type:    mbtiType,
        suffix,
        full_type:    fullType,
        state:        personality.state,
        quiz_version: quizVersion,
      });
    }
  }, [fullType, mbtiType, personality.state, quizVersion, suffix]);

  const handleShare = async () => {
    if (shareBusy) return;
    setShareBusy(true); setShareMessage(''); setManualShare(false);
    const url = shareUrl.toString();
    const headline = SHARE_TEXT_BUILDERS[language](personality.state, personality.core);
    const text = `${headline}\n\n${url}`;
    const outcome = await shareWithFeedback({ title: SHARE_TITLES[language], text, url });
    setShareBusy(false);
    if (outcome === 'cancelled') return;
    setShareMessage(outcome === 'copied' ? resultCopy.shareCopied : outcome === 'shared' ? copy.shared : copy.failed);
    setManualShare(outcome === 'failed');
  };

  return (
    <main className="explore-result" style={{ minHeight: '100svh', background: tk.paper, display: 'flex', flexDirection: 'column', fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '48px 24px', maxWidth: 600, margin: '0 auto', width: '100%' }}>

        {/* Type badge */}
        <div style={{ marginBottom: 16 }}>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, letterSpacing: '0.3em', textTransform: 'uppercase' as const, background: tk.acid, color: tk.ink, padding: '4px 10px', border: `1.5px solid ${tk.ink}` }}>
            {fullType}
          </span>
        </div>

        {/* State */}
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase' as const, color: tk.muted, marginBottom: 12 }}>
          {resultCopy.stateLabel}
        </div>
        <h1 style={{ fontSize: 'clamp(36px, 10vw, 56px)', fontWeight: 800, color: tk.ink, lineHeight: 1.1, marginBottom: 12, letterSpacing: '-0.02em' }}>
          {personality.state}
        </h1>

        {/* Core */}
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase' as const, color: tk.muted, marginBottom: 10 }}>
          {resultCopy.coreLabel}
        </div>
        <p style={{ fontSize: 15, color: tk.muted, marginBottom: 24, lineHeight: 1.5, fontFamily: bodyFontFamily }}>
          {personality.core}
        </p>

        {/* Character */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 32, marginLeft: -24, marginRight: -24 }}>
          <KiwimuVisual
            asset={stateAsset}
            alt={`Kiwimu ${personality.state}`}
            style={{ width: '100%', maxWidth: 320, height: 320, objectFit: 'contain' }}
          />
        </div>

        {/* Divider */}
        <div style={{ height: 1.5, background: tk.ink, marginBottom: 32 }} />

        {/* Kiwimu says */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase' as const, color: tk.muted, marginBottom: 12 }}>
            {resultCopy.saysLabel}
          </div>
          <p style={{ fontSize: 15, lineHeight: 1.8, color: tk.ink, fontFamily: bodyFontFamily }}>
            「{personality.kiwimuSays}」
          </p>
        </div>

        {/* Share card */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase' as const, color: tk.muted, marginBottom: 10 }}>
            {resultCopy.shareLabel}
          </div>
          <div style={{ border: `1.5px solid ${tk.ink}`, background: '#FFFDF7', padding: '28px 24px', display: 'flex', flexDirection: 'column' as const, gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, letterSpacing: '0.3em', textTransform: 'uppercase' as const, background: tk.acid, color: tk.ink, padding: '3px 8px', border: `1.5px solid ${tk.ink}` }}>{fullType}</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: '0.15em', color: tk.muted }}>kiwimu</span>
            </div>
            <div style={{ fontSize: 'clamp(24px, 7vw, 36px)', fontWeight: 800, color: tk.ink, lineHeight: 1.1, letterSpacing: '-0.02em' }}>{personality.state}</div>
            <div style={{ fontSize: 13, color: tk.muted, lineHeight: 1.6, fontFamily: bodyFontFamily }}>{personality.core}</div>
            <div style={{ height: 1, background: tk.ink, opacity: 0.15 }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: tk.muted, letterSpacing: '0.1em' }}>kiwimu.com/explore</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, color: tk.ink, letterSpacing: '0.1em' }}>{VARIANT_LABELS[language][suffix]}</span>
            </div>
          </div>
        </div>

        {/* CTAs — 3-tier hierarchy: Share -> Recommended V2 -> Secondary Grid -> Quiet footer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Tier 1: Primary action on light surface (forest fill + cream text) */}
          <button type="button" disabled={shareBusy} onClick={handleShare} style={{ display: 'block', width: '100%', minHeight: 48, padding: '16px 24px', background: tk.forest, border: `1.5px solid ${tk.forest}`, color: tk.paper, fontWeight: 700, fontSize: 16, textAlign: 'center' as const, cursor: 'pointer', fontFamily: "'Space Grotesk', 'Inter', 'Noto Sans TC', sans-serif" }}>
            {shareBusy ? copy.busy : resultCopy.shareButton}
          </button>
          {shareMessage ? <p role="status" style={{ fontSize: 14, lineHeight: 1.7, color: tk.ink, margin: 0 }}>{shareMessage}</p> : null}
          {manualShare ? <a href={shareUrl.toString()} style={{ fontSize: 14, lineHeight: 1.7, overflowWrap: 'anywhere', color: tk.ink }}>{shareUrl.toString()}</a> : null}

          {/* Tier 2: Recommended next step (soft gold highlight card) */}
          <a
            href={v2ReportUrl}
            onClick={() => trackButtonClick('explore_result_to_v2_report', 'explore_result', v2ReportUrl)}
            style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '18px 20px', background: tk.acid, border: `1.5px solid ${tk.ink}`, color: tk.forest, textDecoration: 'none', textAlign: 'left' as const }}
          >
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase' as const }}>
              {{ zh: '推薦下一步 · V2 深度報告', en: 'NEXT STEP · V2 DEEP REPORT', ja: '次のおすすめ · V2レポート', ko: '추천 다음 단계 · V2 보고서' }[language]}
            </span>
            <span style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.4, fontFamily: bodyFontFamily }}>
              {copy.v2} <span aria-hidden="true">→</span>
            </span>
            <span style={{ fontSize: 13, lineHeight: 1.65, color: tk.ink, fontFamily: bodyFontFamily }}>
              {exploreV2PriceLine(language)}
            </span>
          </a>

          {/* Tier 3: Secondary actions (compact 2x2 grid, collapses cleanly on narrow screens) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <a href={dessertMenuUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackButtonClick('explore_result_to_dessert', 'explore_result', dessertMenuUrl)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '12px 14px', background: '#FFFDF7', border: `1.5px solid ${tk.ink}`, color: tk.ink, fontWeight: 700, fontSize: 14, textDecoration: 'none', textAlign: 'center' as const, fontFamily: bodyFontFamily }}>
              {copy.dessert} <span aria-hidden="true" style={{ marginLeft: 4 }}>↗</span>
            </a>
            <a href={shopUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackButtonClick('explore_result_to_shop', 'explore_result', shopUrl)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '12px 14px', background: '#FFFDF7', border: `1.5px solid ${tk.ink}`, color: tk.ink, textAlign: 'center', textDecoration: 'none', fontWeight: 700, fontSize: 14, fontFamily: bodyFontFamily }}>
              {{ zh: '直接到商城選購', en: 'Shop desserts', ja: 'オンラインショップで選ぶ', ko: '온라인 스토어에서 구매하기' }[language]} <span aria-hidden="true" style={{ marginLeft: 4 }}>↗</span>
            </a>
            <a href="/" onClick={() => trackButtonClick('explore_result_to_v1', 'explore_result', '/')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '12px 14px', background: 'transparent', border: `1.5px solid ${tk.ink}`, color: tk.ink, fontWeight: 600, fontSize: 14, textDecoration: 'none', textAlign: 'center' as const, fontFamily: bodyFontFamily }}>
              {resultCopy.fullQuizButton} <span aria-hidden="true" style={{ marginLeft: 4 }}>→</span>
            </a>
            <a href={passportUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackButtonClick('explore_result_to_passport', 'explore_result', passportUrl)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '12px 14px', background: 'transparent', border: `1.5px solid ${tk.ink}`, color: tk.ink, fontWeight: 600, fontSize: 14, textDecoration: 'none', textAlign: 'center' as const, fontFamily: bodyFontFamily }}>
              {copy.passport} <span aria-hidden="true" style={{ marginLeft: 4 }}>↗</span>
            </a>
          </div>

          {/* Quiet footer actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 8, borderTop: '1px solid rgba(26,26,26,0.14)' }}>
            <a href="https://store.line.me/stickershop/product/33314326/zh-Hant" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: tk.muted, fontWeight: 600, fontSize: 13, textDecoration: 'underline', textUnderlineOffset: 4, fontFamily: bodyFontFamily }}>
              {resultCopy.stickerButton}
            </a>
            <button type="button" onClick={onRetest} style={{ background: 'none', border: 'none', color: tk.muted, fontSize: 13, minHeight: 44, cursor: 'pointer', padding: '8px 4px', fontFamily: "'JetBrains Mono', 'Noto Sans TC', monospace", letterSpacing: '0.08em' }}>
              {resultCopy.retestButton}
            </button>
          </div>
        </div>
      </div>
      <style>{`
        .explore-result :is(button, a):focus-visible { outline: 2px solid ${tk.forest}; outline-offset: 4px; }
        .explore-result :is(button, a) { touch-action: manipulation; }
      `}</style>
    </main>
  );
}
