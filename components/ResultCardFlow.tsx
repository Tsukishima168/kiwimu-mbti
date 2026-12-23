import React, { useState, useEffect, useRef } from 'react';
import type { AppUser } from '../types';
import { MbtiResultData, Score } from '../types';
import { calculatePercentages } from '../utils/logic';
import { SOUL_ANCHOR_MAP } from '../constants';
import { useLanguage } from '../contexts/LanguageContext';
import { v1ReportCopy } from '../i18n/v1Report.generated';
import { localizeFood, v1CardText } from '../i18n/v1CardText';
import { trackResultView } from '../utils/analytics';
import { shareResultToLine } from '../utils/liffShare';
import { resultShareUrl } from '../utils/shareUrl';
import { shareWithFeedback } from '../utils/shareFeedback';
import type { PassportLoginUiOptions } from '../utils/authStorage';

import { IdentityCard } from './cards/IdentityCard';
import { RadarCard } from './cards/RadarCard';
import { DessertCard } from './cards/DessertCard';
import { RegistrationGateCard } from './cards/RegistrationGateCard';
import { V2UpgradeCard } from './cards/V2UpgradeCard';
import { DeepAnalysisCard } from './cards/DeepAnalysisCard';

const SHOW_V2_UPGRADE_ENTRY = true;

interface ResultCardFlowProps {
    resultData: MbtiResultData;
    rawScores: Score;
    onRetest: () => void;
    onOpenConsultant: () => void;
    onViewArchive?: () => void;
    isArchiveMode?: boolean;
    isSharedView?: boolean;
    user?: AppUser | null;
    onLogin?: (options?: PassportLoginUiOptions) => void;
    onLogout?: () => void;
}

export const ResultCardFlow: React.FC<ResultCardFlowProps> = ({
    resultData,
    rawScores,
    user,
    onRetest,
    onLogin,
    isArchiveMode = false,
    isSharedView = false,
    onViewArchive
}) => {
    const [cardIndex, setActiveIndex] = useState(0);
    const pressStart = useRef<{ x: number; y: number } | null>(null);
    const activeCardRef = useRef<HTMLDivElement>(null);
    const [hasSkippedGate, setHasSkippedGate] = useState(false);
    const [shareMessage, setShareMessage] = useState('');
    const [shareBusy, setShareBusy] = useState(false);
    const [manualShare, setManualShare] = useState(false);

    const percentages = calculatePercentages(rawScores);
    const resultAT: 'A' | 'T' = percentages.A >= percentages.Turbulent ? 'A' : 'T';
    const identitySuffix = resultAT;
    const fullCode = `${resultData.id}-${resultAT}`;

    const { language, t } = useLanguage();
    const langKey = language as 'zh' | 'en' | 'ja' | 'ko';

    const reportCopy =
        v1ReportCopy[fullCode]?.[langKey]
        || v1ReportCopy[fullCode]?.zh
        || v1ReportCopy[`${resultData.id}-A`]?.[langKey]
        || v1ReportCopy[`${resultData.id}-A`]?.zh
        || null;

    const i18nContent = reportCopy
        ? {
            title: reportCopy.title,
            summary: reportCopy.summary,
            quote: reportCopy.quote,
            coreAnalysis: reportCopy.coreAnalysis,
            soulQuestions: reportCopy.soulQuestions.join(' | ')
        }
        : {
            title: resultData.title,
            summary: resultData.summary,
            quote: resultData.quote,
            coreAnalysis: resultData.coreAnalysis,
            soulQuestions: resultData.soulQuestions.join(' | ')
        };

    const extraI18n = reportCopy
        ? {
            keywords: reportCopy.keywords,
            strengths: reportCopy.strengths,
            blindSpots: reportCopy.blindSpots,
            career: reportCopy.career,
            relationships: reportCopy.relationships,
        }
        : null;

    const identityLabel = (percentages.A >= percentages.Turbulent)
        ? (t('assertive_label') || '堅定型')
        : (t('turbulent_label') || '動盪型');

    const displayKeywords = reportCopy?.keywords?.length ? reportCopy.keywords : resultData.keywords;
    const anchor = SOUL_ANCHOR_MAP[resultData.id] || SOUL_ANCHOR_MAP["ISFP"];

    const displayStrengths = reportCopy?.strengths?.length ? reportCopy.strengths : resultData.strengths;
    const displayBlindSpots = reportCopy?.blindSpots?.length ? reportCopy.blindSpots : resultData.blindSpots;
    const displayCareerStyle = reportCopy?.career?.style || resultData.career.style;
    const displayCareerAdvice = reportCopy?.career?.advice || resultData.career.advice;
    const displayRelStyle = reportCopy?.relationships?.style || resultData.relationships.style;
    const displayRelAdvice = reportCopy?.relationships?.advice || resultData.relationships.advice;
    const displayRelStrengths = resultData.relationships.strengths || resultData.relationships.style;

    // Pick localized hook for DessertCard
    const displayHook = langKey === 'zh'
        ? anchor.hook
        : (anchor[`hook${langKey.charAt(0).toUpperCase() + langKey.slice(1)}`] || anchor.hook);

    useEffect(() => {
        trackResultView(resultData.id, user?.uid);
        window.scrollTo(0, 0);
    }, [resultData.id, user]);

    const cardText = v1CardText(langKey);
    const dessertName = localizeFood(anchor.name, langKey);

    const handleLineShare = async () => {
        const code = `${resultData.id}-${identitySuffix}`;
        await shareResultToLine(code, anchor.name, langKey === 'zh' ? undefined : cardText.lineShare
            .replace('{dessert}', dessertName).replace('{url}', resultShareUrl(code, 'mbti_line_share')));
    };

    const shareUrl = resultShareUrl(`${resultData.id}-${identitySuffix}`, 'mbti_result_share');

    // Handle Native Web Share API
    const handleNativeShare = async () => {
        if (shareBusy) return;
        setShareBusy(true); setShareMessage(''); setManualShare(false);
        const outcome = await shareWithFeedback({
            title: t('share_title').replace('{id}', resultData.id).replace('{suffix}', identitySuffix).replace('{title}', i18nContent.title),
            text: t('share_text').replace('{dessert}', dessertName),
            url: shareUrl,
        });
        setShareBusy(false);
        if (outcome === 'cancelled') return;
        if (outcome === 'copied') setShareMessage(t('share_alert'));
        if (outcome === 'failed') {
            setManualShare(true);
            setShareMessage({ zh: '無法自動分享，請複製連結。', en: 'Sharing is unavailable. Copy the link below.', ja: '共有できませんでした。下のリンクをコピーしてください。', ko: '공유할 수 없습니다. 아래 링크를 복사해 주세요.' }[language]);
        }
    };

    // User proposed Card Logic Order: 1. Identity -> 2. Dessert -> 3. Radar -> Gate -> 4. Deep
    const cards = [
        { id: 'identity', component: IdentityCard },
        { id: 'dessert', component: DessertCard },
    ];

    if (!isSharedView) cards.push({ id: 'radar', component: RadarCard });

    const signedIn = Boolean(user && !user.isAnonymous);
    const showRegistrationGate = !isSharedView && !signedIn && !hasSkippedGate && !isArchiveMode;

    if (showRegistrationGate) {
        cards.push({ id: 'gate', component: RegistrationGateCard as any });
    }

    // 登入後（或看自己的紀錄）才打開完整分析；朋友的分享頁不顯示。
    if (!isSharedView && (signedIn || isArchiveMode)) {
        cards.push({ id: 'deep', component: DeepAnalysisCard as any });
    }

    // V2 第一版已上架：登入後、略過 gate 後、或 archive view 都可看到深度報告入口。
    if (SHOW_V2_UPGRADE_ENTRY && !isSharedView && (signedIn || hasSkippedGate || isArchiveMode)) {
        cards.push({ id: 'v2_upgrade', component: V2UpgradeCard as any });
    }

    // 登入狀態改變時卡片數量會變，位置不能超出最後一張
    const activeIndex = Math.min(cardIndex, cards.length - 1);

    const handleNext = () => {
        if (activeIndex < cards.length - 1) {
            setActiveIndex(activeIndex + 1);
        }
    };

    const handlePrev = () => {
        if (activeIndex > 0) {
            setActiveIndex(activeIndex - 1);
        }
    };

    // 左右方向鍵換頁；換頁後把焦點帶到新卡片，讀屏會念出第幾張。
    const goTo = useRef({ next: handleNext, prev: handlePrev });
    goTo.current = { next: handleNext, prev: handlePrev };
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === 'ArrowRight') goTo.current.next();
            if (event.key === 'ArrowLeft') goTo.current.prev();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const shownIndex = useRef(activeIndex);
    useEffect(() => {
        if (shownIndex.current === activeIndex) return;
        shownIndex.current = activeIndex;
        activeCardRef.current?.focus({ preventScroll: true });
    }, [activeIndex]);

    const commonProps = {
        resultData,
        rawScores,
        percentages,
        identitySuffix,
        identityLabel,
        t,
        i18nContent,
        extraI18n,
        displayKeywords,
        user,
        onNext: handleNext,
        onPrev: handlePrev,
        onLogin,
        onSkipRegistration: () => setHasSkippedGate(true),
        isArchiveMode,
        isSharedView,
        anchor,
        displayHook,
        displayStrengths,
        displayBlindSpots,
        displayCareerStyle,
        displayCareerAdvice,
        displayRelStyle,
        displayRelAdvice,
        displayRelStrengths,
        langKey,
        cardText,
        onRetest,
    };

    // 點左邊三分之一回上一張、其他地方到下一張。按鈕與連結照常運作，卡片內容也能上下滑。
    const handleTrackClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if ((event.target as Element).closest('a, button')) return;
        // 拖曳選字不算點擊
        const start = pressStart.current;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) return;
        const box = event.currentTarget.parentElement!.getBoundingClientRect();
        if (event.clientX - box.left < box.width / 3) handlePrev();
        else handleNext();
    };

    return (
        <div className="fixed inset-0 bg-black z-[150] flex items-center justify-center overflow-hidden">
            {/* Mobile container constraint */}
            <div className="w-full h-full max-w-md mx-auto bg-white relative shadow-2xl overflow-hidden">

                {/* Top Floating Actions (Close Archive, Share) */}
                <div className="absolute top-4 right-4 z-[60] flex gap-2">
                    <button
                        onClick={handleLineShare}
                        aria-label="Share to LINE"
                        className="w-11 h-11 rounded-full bg-[#087A35] flex items-center justify-center shadow hover:opacity-90 text-white transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kiwi-dark"
                        title="Share to LINE"
                    >
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M12 2C6.48 2 2 5.92 2 10.75c0 3.39 2.21 6.36 5.56 7.82-.16.63-.58 2.24-.66 2.65-.12.65.26 1.07 1 1.07.39 0 .86-.17 3.5-3.04.83.1 1.68.16 2.55.16 5.52 0 10-3.92 10-8.75S19.52 2 12 2zm1.09 11h-2.18c-.28 0-.5-.22-.5-.5v-1.63H8.78c-.28 0-.5-.22-.5-.5V8.87c0-.28.22-.5.5-.5h4.31c.28 0 .5.22.5.5v1.63h1.63c.28 0 .5.22.5.5v1.62c0 .28-.22.5-.5.5z" /></svg>
                    </button>
                    <button
                        onClick={handleNativeShare}
                        disabled={shareBusy}
                        aria-label={t('share_title').replace('{id}', resultData.id).replace('{suffix}', identitySuffix).replace('{title}', i18nContent.title)}
                        className="w-11 h-11 rounded-full bg-white/50 backdrop-blur-md flex items-center justify-center shadow hover:bg-white text-kiwi-dark transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kiwi-dark"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                    </button>

                    {isArchiveMode && onViewArchive && (
                        <button
                            onClick={onViewArchive}
                            aria-label={t('my_archive')}
                            className="w-11 h-11 rounded-full bg-white/50 backdrop-blur-md flex items-center justify-center shadow hover:bg-white text-kiwi-dark transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kiwi-dark"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    )}
                </div>

                {shareMessage ? <div role="status" className="absolute top-20 left-4 right-4 z-[60] bg-white border border-kiwi-dark p-4 text-sm leading-relaxed text-kiwi-dark">
                    <p>{shareMessage}</p>
                    {manualShare ? <a href={shareUrl} className="underline break-all">{shareUrl}</a> : null}
                </div> : null}

                {/* Stories Progress Bar */}
                <div className="absolute top-0 left-0 right-0 z-50 px-2 py-3 flex gap-1 pointer-events-none mix-blend-difference">
                    {cards.map((_, idx) => (
                        <div key={idx} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                            <div
                                className={`h-full bg-white transition-all duration-300 ${idx < activeIndex ? 'w-full' : idx === activeIndex ? 'w-full' : 'w-0'}`}
                            />
                        </div>
                    ))}
                </div>

                {/* 鍵盤與讀屏用的換頁鈕，聚焦時才顯示 */}
                <div className="absolute bottom-16 inset-x-4 z-[60] flex justify-between pointer-events-none">
                    {activeIndex > 0 ? <button type="button" onClick={handlePrev} className="sr-only focus:not-sr-only focus:pointer-events-auto focus:bg-black focus:px-4 focus:py-3 focus:text-sm focus:text-white">{cardText.prev}</button> : <span />}
                    {activeIndex < cards.length - 1 ? <button type="button" onClick={handleNext} className="sr-only focus:not-sr-only focus:pointer-events-auto focus:bg-black focus:px-4 focus:py-3 focus:text-sm focus:text-white">{cardText.next}</button> : null}
                </div>

                {/* CSS Transform Slide Track */}
                <div
                    onPointerDown={(event) => { pressStart.current = { x: event.clientX, y: event.clientY }; }}
                    onClick={handleTrackClick}
                    className="kw-v1-cards w-full h-full flex transition-transform duration-300 ease-out"
                    style={{ transform: `translateX(-${activeIndex * 100}%)` }}
                >
                    {cards.map((card, index) => {
                        const ActiveComponent = card.component as React.ComponentType<any>;
                        return (
                            <div key={card.id} ref={index === activeIndex ? activeCardRef : undefined} tabIndex={-1} role="group"
                                aria-label={cardText.position.replace('{n}', String(index + 1)).replace('{total}', String(cards.length))}
                                inert={index !== activeIndex} className="outline-none w-full h-full flex-shrink-0 relative">
                                {/* Pass through pointer events correctly; cards need ptr events for scrolling */}
                                <div className="absolute inset-0 z-30 pointer-events-auto">
                                    <ActiveComponent {...commonProps} />
                                </div>
                            </div>
                        );
                    })}
                </div>

            </div>
        </div>
    );
};

export default ResultCardFlow;
