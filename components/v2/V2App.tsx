import React, { useEffect, useMemo, useRef, useState } from 'react';
import { V2_REPORT_PRICE_TWD } from '../../shared/v2Product';
import type { AppUser } from '../../types';
import V2Welcome from './V2Welcome';
import V2AccountBar from './V2AccountBar';
import V2TypeLinks from './V2TypeLinks';
import DessertPhoto from './DessertPhoto';
import ReportParagraphs from './ReportParagraphs';
import { loginWithGoogle, useSupabaseAuth } from './useSupabaseAuth';
import { getDimensionDescription, matchingRecordedResult, hasDimensionAnswers } from './reportReading';
import { requestPaidReport, reportAccessFailure, type PaidReportBundle } from './reportAccess';
import { readBookmark, saveBookmark } from './readingBookmark';
import {
  getV2VariantSummary,
  type V2VariantSummary,
} from '../../data/v2VariantSummaries.generated';
import { getRarityData } from '../../data/rarityData';
import { getResultData } from '../../constants';
import type { MbtiResultData, Score } from '../../types';
import {
  loadUnifiedDessertContract,
  type UnifiedDessertContract,
} from '../../utils/dataLoader';
import { calculatePercentages, getVariant } from '../../utils/logic';
import { trackAction } from '../../utils/userDataCollector';
import {
  trackPageView,
  trackButtonClick,
  trackScreenEngagement,
  trackV2CheckoutStart,
  trackV2PaywallView,
  trackV2Unlocked,
} from '../../utils/analytics';
import { applyRuntimeSeo } from '../../utils/seo';
import { v2TypeSeo } from '../../utils/publicPageSeo';
import { hasNonTrackingQuery } from '../../utils/trackingQuery';
import {
  clearV2Entitlement,
  clearLegacyV2OrderId,
  getLastV1Result,
  getLastV2PrototypeResult,
  readCachedV2Entitlement,
  readLegacyV2OrderId,
  hasV2UnlockQuery,
  unlockV2Purchase,
  unlockV2Preview,
  type V2Entitlement,
} from '../../utils/v2Access';
import { getAuthSupabaseClient } from '../../utils/supabaseAuthBridge';
import {
  buildV2ReportPath,
  normalizeV2Pathname,
  parseV2RouteTarget,
  type V2VariantCode,
} from '../../utils/v2Routes';
import { buildV2ReportDessertLink, trackDessertOrderClick } from '../../utils/utmTracking';
import { V2_PROMO_PAYWALL_COPY, v2PaywallOffer } from '../../utils/v2PromoCopy';
import {
  clearPromoIntent,
  readPromoIntent,
  runPromoClaim,
  savePromoIntent,
  trackPromoLoginComplete,
  trackPromoLoginStart,
  V2_PROMO_UNLOCK_TYPE,
} from './promoUnlock';
import { usePendingEconomyClaimUrl } from '../../hooks/usePendingEconomyClaimUrl';
import {
  KIWIMU_CAMPAIGN_ASSETS,
  getIdentityAsset,
  getSceneAsset,
  sceneAccentStyle,
  toAbsoluteAssetUrl,
} from '../../data/kiwimuVisualAssets';
import KiwimuVisual from '../visuals/KiwimuVisual';
import KiwimuScenePlate from '../visuals/KiwimuScenePlate';
import KiwimuAtlasWall from '../visuals/KiwimuAtlasWall';
import './v2-tailwind.css';
import './v2.css';
import './v2-dark.css';
import './v2-report-reading.css';

interface V2AppProps {
  user?: AppUser | null;
}

type ReportFamilyKey = 'analysts' | 'diplomats' | 'sentinels' | 'explorers';
type VariantCode = 'A' | 'T';
type DessertLoadStatus = 'idle' | 'loading' | 'ready' | 'unavailable';
type CheckoutStatus = 'idle' | 'starting' | 'pending' | 'checking';
type PercentageKey = 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P' | 'A' | 'Turbulent';

type SpectrumRow = {
  label: string;
  selectedCode: string;
  oppositeCode: string;
  selectedPct: number | null;
  description: string;
};

type TagCard = {
  code: string;
  zh: string;
  en: string;
};

type CompareCard = {
  code: VariantCode;
  badge: string;
  title: string;
  tone: string;
  strategyLabel: string;
  strategy: string;
  energyLabel: string;
  energy: string;
  cost?: string;
  details?: Array<{ label: string; body: string }>;
};

type VariantPrototypeCopy = {
  eyebrow: string;
  subtitle: string;
  soulQuote: string;
  heroLines: string[];
  status: string;
  tags: TagCard[];
  professionalQuote: string;
  compareCards: CompareCard[];
  frequencyPrimary: string;
  frequencyPrimaryLabel: string;
  frequencySecondary: string;
  frequencySecondaryLabel: string;
  frequencyNote: string;
};

type ReportNavChapter = {
  id: string;
  label: string;
  locked: boolean;
};

const LOCAL_PREVIEW_HOSTS = new Set(['localhost', '127.0.0.1']);
const IS_DEV = import.meta.env.DEV;
const IS_CHECKOUT_ENABLED = import.meta.env.VITE_V2_CHECKOUT_ENABLED === 'true';

const FAMILY_META: Record<ReportFamilyKey, { familyLabel: string; familyAccent: string; familyKeyLabel: string; familyStage: string }> = {
  analysts: {
    familyLabel: '分析家類 ANALYSTS',
    familyAccent: '#B4DCFF',
    familyKeyLabel: 'Midnight / 深夜思考的冷靜',
    familyStage: '#0C1220',
  },
  diplomats: {
    familyLabel: '外交家類 DIPLOMATS',
    familyAccent: '#FFD6B4',
    familyKeyLabel: 'Dusk / 感知先於語言',
    familyStage: '#140D1E',
  },
  sentinels: {
    familyLabel: '守護者類 SENTINELS',
    familyAccent: '#C9F3C2',
    familyKeyLabel: 'Forest / 幾乎是黑的深綠',
    familyStage: '#0E1510',
  },
  explorers: {
    familyLabel: '探險家類 EXPLORERS',
    familyAccent: '#FFD98A',
    familyKeyLabel: 'Ember / 熱度藏在最深處',
    familyStage: '#1A0E08',
  },
};

const DIMENSION_TAGS: Record<string, TagCard> = {
  E: { code: 'SOC-PULSE', zh: '社群節拍驅動', en: 'Social Pulse' },
  I: { code: 'INNER-SHLD', zh: '內在防空洞', en: 'Inner Shelter' },
  S: { code: 'FACT-SCAN', zh: '現實感測系統', en: 'Fact Scanner' },
  N: { code: 'PATTERN-SIGHT', zh: '模式預見者', en: 'Pattern Sight' },
  T: { code: 'LOGIC-CORE', zh: '邏輯主控台', en: 'Logic Core' },
  F: { code: 'AFFECT-LAYER', zh: '情感感應層', en: 'Affect Layer' },
  J: { code: 'ORDER-RIG', zh: '秩序施工架', en: 'Order Rig' },
  P: { code: 'FLOW-ADAPT', zh: '即興調頻器', en: 'Flow Adapt' },
  A: { code: 'CORE-STEADY', zh: '穩定核心', en: 'Core Steady' },
  T_VARIANT: { code: 'SELF-AUDIT', zh: '高頻自審', en: 'Self Audit' },
};

const SPECTRUM_CONFIG: Array<{
  label: string;
  selectedFromType?: number;
  selectedFromVariant?: VariantCode;
  selectedKey?: PercentageKey;
  oppositeKey: PercentageKey;
}> = [
  { label: '能量獲取', selectedFromType: 0, oppositeKey: 'I' },
  { label: '資訊處理', selectedFromType: 1, oppositeKey: 'N' },
  { label: '決策判斷', selectedFromType: 2, oppositeKey: 'F' },
  { label: '生活態度', selectedFromType: 3, oppositeKey: 'P' },
  { label: '自我抗壓', selectedFromVariant: 'A', selectedKey: 'A', oppositeKey: 'Turbulent' },
];

const cleanText = (value?: string | null) => (value || '').replace(/\s*---\s*$/, '').replace(/[「」]/g, '').trim();

const getOppositeKey = (selectedKey: PercentageKey): PercentageKey => {
  switch (selectedKey) {
    case 'E':
      return 'I';
    case 'I':
      return 'E';
    case 'S':
      return 'N';
    case 'N':
      return 'S';
    case 'T':
      return 'F';
    case 'F':
      return 'T';
    case 'J':
      return 'P';
    case 'P':
      return 'J';
    case 'A':
      return 'Turbulent';
    default:
      return 'A';
  }
};

const buildTagWall = (type: string, variant: VariantCode): TagCard[] => {
  const tags = type.split('').map((letter) => DIMENSION_TAGS[letter]).filter(Boolean);
  tags.push(variant === 'A' ? DIMENSION_TAGS.A : DIMENSION_TAGS.T_VARIANT);
  return tags;
};

const buildSpectrumRows = (
  type: string,
  variant: VariantCode,
  scores: Score,
  dimensionBullets: ReadonlyArray<{ label: string; body: string }>,
): SpectrumRow[] => {
  const percentages = calculatePercentages(scores);

  return SPECTRUM_CONFIG.map((config) => {
    const selectedCode = config.selectedFromVariant ? variant : type[config.selectedFromType || 0];
    const selectedKey = (config.selectedKey || selectedCode) as PercentageKey;
    const oppositeKey = config.selectedFromVariant ? getOppositeKey(selectedKey) : getOppositeKey(selectedCode as PercentageKey);


    return {
      label: config.label,
      selectedCode,
      oppositeCode: oppositeKey === 'Turbulent' ? 'T' : oppositeKey,
      selectedPct: hasDimensionAnswers(scores, selectedKey, oppositeKey) ? percentages[selectedKey] : null,
      description: getDimensionDescription(selectedCode, dimensionBullets, Boolean(config.selectedFromVariant)),
    };
  });
};

const buildPrototypeCopy = (
  variant: VariantCode,
  summary: V2VariantSummary,
  resultData: MbtiResultData,
): VariantPrototypeCopy => {
  const familyMeta = FAMILY_META[summary.familyKey as ReportFamilyKey];
  const typeTitle = variant === 'A' ? '穩定變體' : '高敏變體';
  const abstractBody = summary.abstract.body;

  return {
    eyebrow: `${familyMeta.familyLabel} · KIWIMU V2 深度報告`,
    subtitle: `${summary.title} · ${typeTitle}`,
    soulQuote: cleanText(summary.soulQuote || resultData.quote || abstractBody),
    heroLines: [summary.abstract.body],
    status: variant === 'A' ? '當前狀態：穩定輸出期 / 低噪推進中' : '當前狀態：高頻調整期 / 自我監測中',
    tags: buildTagWall(resultData.id, variant).slice(0, 6),
    professionalQuote: abstractBody,
    compareCards: [
      {
        code: 'A',
        badge: variant === 'A' ? '你的型' : '相對型',
        title: '較快定盤',
        tone: 'A 變體',
        strategyLabel: '自我回應',
        strategy: '比較容易信任當下判斷，遇到壓力時傾向先採取行動。',
        energyLabel: '閱讀提醒',
        energy: '穩定感能節省反覆確認的力氣，也可能讓他人跟不上你的決定。',
      },
      {
        code: 'T',
        badge: variant === 'T' ? '你的型' : '另一型',
        title: '較常回看',
        tone: 'T 變體',
        strategyLabel: '自我回應',
        strategy: '比較常回頭檢查自己的判斷，遇到壓力時會多看幾種可能。',
        energyLabel: '閱讀提醒',
        energy: '敏感度能捕捉細節，也可能讓一個已經足夠的答案遲遲不能落地。',
      },
    ],
    frequencyPrimary: `${getRarityData(resultData.id)?.totalPopulation ?? 2.4}%`,
    frequencyPrimaryLabel: '人口出現率',
    frequencySecondary: variant === 'A' ? '1.0%' : '0.9%',
    frequencySecondaryLabel: '變體切面',
    frequencyNote: '這個比例不是要證明你多特別，而是讓你知道這種狀態確實有人活過。',
  };
};

const REPORT_CHAPTERS: ReportNavChapter[] = [
  { id: 'ch-01', label: '01 當下的你', locked: false },
  { id: 'ch-02', label: '02 你怎麼保護自己', locked: true },
  { id: 'ch-03', label: '03 偏好怎麼出現', locked: true },
  { id: 'ch-04', label: '04 生活裡的樣子', locked: true },
  { id: 'ch-05', label: '05 可以試的事', locked: true },
  { id: 'ch-06', label: '06 工作與關係', locked: true },
  { id: 'ch-07', label: '07 感官與提問', locked: true },
  { id: 'ch-08', label: '08 帶走這個', locked: true },
];

export default function V2App({ user }: V2AppProps) {
  const auth = useSupabaseAuth();
  const isLocalPreview = LOCAL_PREVIEW_HOSTS.has(window.location.hostname);
  const pathname = window.location.pathname;
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const hasQuery = hasNonTrackingQuery(window.location.search);
  const routeTarget = useMemo(() => parseV2RouteTarget(pathname, params), [params, pathname]);
  const [entitlement, setEntitlementState] = useState<V2Entitlement>(() => readCachedV2Entitlement());
  const [paidReports, setPaidReports] = useState<(PaidReportBundle & { ownerId: string | null }) | null>(null);
  const [reportAccess, setReportAccess] = useState<{
    status: 'loading' | 'granted' | 'denied' | 'error'; ownerId: string | null; fullType: string | null; message: string;
  } | null>(null);
  const [reportRefresh, setReportRefresh] = useState(0);
  const [reportMessage, setReportMessage] = useState('');
  const [checkoutStatus, setCheckoutStatus] = useState<CheckoutStatus>('idle');
  const [checkoutPaymentUrl, setCheckoutPaymentUrl] = useState('');
  const [activeChapter, setActiveChapter] = useState('ch-01');
  const [resumeChapter, setResumeChapter] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [dessertContract, setDessertContract] = useState<UnifiedDessertContract | null>(null);
  const [dessertLoadStatus, setDessertLoadStatus] = useState<DessertLoadStatus>('idle');
  const [dessertRefresh, setDessertRefresh] = useState(0);
  // 限時免費：promoEnded 只在 server 回 PROMO_ENDED 時設定（頁面跨過結束時間仍開著）。
  const [promoEnded, setPromoEnded] = useState(false);
  const [promoStatus, setPromoStatus] = useState<'idle' | 'claiming'>('idle');
  const promoClaimRef = useRef(0);
  const source = params.get('source') || 'direct';

  const knownType = useMemo(() => {
    const previous = getLastV2PrototypeResult() || getLastV1Result();
    return previous ? `${previous.resultData.id}-${getVariant(previous.scores)}` : null;
  }, []);
  const recordedBundle = useMemo(() => {
    if (!routeTarget) return null;
    const v2 = getLastV2PrototypeResult();
    const v1 = getLastV1Result();
    return matchingRecordedResult(routeTarget.fullType, [v2, v1]);
  }, [routeTarget]);
  const resultBundle = useMemo(() => recordedBundle || (routeTarget ? {
    resultData: getResultData(routeTarget.type, routeTarget.variant),
    // A shared type page has no personal scores. Its spectrum stays qualitative.
    scores: { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0, A: 0, Turbulent: 0 },
  } : null), [recordedBundle, routeTarget]);

  const variant = routeTarget?.variant || (resultBundle ? getVariant(resultBundle.scores) : 'A');
  const fullType = routeTarget?.fullType || (resultBundle ? `${resultBundle.resultData.id}-${variant}` : null);
  const checkoutContextRef = useRef({ ownerId: auth.userId, fullType });
  checkoutContextRef.current = { ownerId: auth.userId, fullType };
  const checkoutRequestRef = useRef(0);
  const currentPaidReports = paidReports?.ownerId === auth.userId && paidReports?.report.fullCode === fullType ? paidReports : null;
  const currentAccess = reportAccess?.ownerId === auth.userId && reportAccess?.fullType === fullType ? reportAccess : null;
  const canReadReport = Boolean(currentPaidReports?.report);
  const isUnlocked = canReadReport;
  const isReportLoading = auth.isLoading || !currentAccess || currentAccess.status === 'loading';
  const variantSummary = useMemo(
    () => (fullType ? getV2VariantSummary(fullType) : null),
    [fullType],
  );
  const dessertType = resultBundle?.resultData.id ?? null;
  const canonicalPath = fullType ? buildV2ReportPath(fullType) : '/read';
  const canonicalUrl = `https://kiwimu.com${canonicalPath}`;

  // The pending claim is written by the outbox flush, which finishes after this
  // component first renders, so a plain call would snapshot the pre-claim URL
  // and the CTA would drop economy_claim. Stays above the early returns below
  // so the hook call is unconditional.
  // R3: 站內跨站連結不用 UTM，改用單一 from 參數；mbti 類型改由 kw_attr cookie（R4）攜帶。
  const passportUrl = usePendingEconomyClaimUrl('https://passport.kiwimu.com/?screen=passport&tab=hub&from=mbti_v2_footer_passport');

  useEffect(() => {
    if (!dessertType) {
      setDessertContract(null);
      setDessertLoadStatus('idle');
      return;
    }

    let cancelled = false;
    setDessertContract(null);
    setDessertLoadStatus('loading');

    void loadUnifiedDessertContract(dessertType, dessertRefresh > 0).then((contract) => {
      if (cancelled) return;
      setDessertContract(contract);
      setDessertLoadStatus(contract ? 'ready' : 'unavailable');
    });

    return () => {
      cancelled = true;
    };
  }, [dessertType, dessertRefresh]);

  useEffect(() => {
    const normalizedPath = normalizeV2Pathname(window.location.pathname);
    if (normalizedPath !== window.location.pathname) {
      window.history.replaceState({}, '', `${normalizedPath}${window.location.search}`);
      return;
    }

    if (window.location.pathname === '/read' && routeTarget) {
      const nextUrl = new URL(window.location.href);
      nextUrl.pathname = buildV2ReportPath(routeTarget.fullType);
      nextUrl.searchParams.delete('mbti');
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
    }
  }, [routeTarget]);

  useEffect(() => {
    const baseType = resultBundle?.resultData.id;
    if (fullType && variantSummary) {
      applyRuntimeSeo(v2TypeSeo({
        fullType,
        title: variantSummary.title,
        checkoutEnabled: IS_CHECKOUT_ENABLED,
        fallbackImage: getIdentityAsset(baseType || '')?.src || resultBundle?.resultData.characterImage,
        robots: hasQuery ? 'noindex,follow' : 'index,follow',
      }));
      return;
    }

    applyRuntimeSeo({
      title: '免費 MBTI 測驗與報告試讀｜Kiwimu MBTI V2',
      description: `Kiwimu V2 敘事探索：40 道生活情境，讀懂 A/T 傾向、日常反應、關係與小練習。測驗與第 01 章試讀免費；完整報告 NT$${V2_REPORT_PRICE_TWD}，單次解鎖。${IS_CHECKOUT_ENABLED ? '' : '目前尚未開放新購買。'}`,
      canonical: canonicalUrl,
      ogType: 'article',
      image: KIWIMU_CAMPAIGN_ASSETS.socialFallback.src,
      keywords: `MBTI,MBTI 深度報告,16 型人格,A 型 T 型,免費 MBTI 試讀,免費 MBTI 測驗,Z 世代 MBTI,MoonType MBTI,月島 MBTI,Kiwimu,月島甜點,靈魂甜點,NT$${V2_REPORT_PRICE_TWD} MBTI 深度報告`,
      robots: 'noindex,follow',
    });
  }, [canonicalUrl, fullType, hasQuery, resultBundle, variantSummary]);

  useEffect(() => {
    const enteredAt = Date.now();
    trackPageView(canonicalPath);
    return () => {
      trackScreenEngagement(canonicalPath, Math.round((Date.now() - enteredAt) / 1000));
    };
  }, [canonicalPath]);

  useEffect(() => {
    if (!fullType || !hasV2UnlockQuery(params, { allowPreview: IS_DEV })) {
      return;
    }

    // Dev-only preview stays synchronous: it grants no paid entitlement.
    const unlocked = unlockV2Preview(params.get('order_id') || 'query-preview');
    setEntitlementState(unlocked);
    trackAction('v2_unlock_success', {
      mbtiType: fullType,
      unlockType: unlocked.unlockType,
      source,
    });
    trackV2Unlocked(fullType || 'unknown', unlocked.unlockType || 'unknown', source || 'unknown');
  }, [fullType, params, source]);

  useEffect(() => {
    // `?unlock=success` arrives on the LINE Pay confirm redirect, but the query
    // string alone proves nothing: anyone could append it to a report URL. Ask
    // the server whether the order really reached `confirmed` before granting
    // anything, and stay locked if the answer is anything other than yes.
    if (!fullType || params.get('unlock') !== 'success') {
      return;
    }

    let cancelled = false;
    const legacyOrderId = readLegacyV2OrderId();

    void (async () => {
      let verified = false;
      let reason = 'verify_failed';
      try {
        const supabase = getAuthSupabaseClient();
        const session = supabase ? (await supabase.auth.getSession()).data.session : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
        const response = await fetch('/api/v2/verify-unlock', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ mbtiType: fullType, orderId: legacyOrderId || undefined }),
        });
        const payload = await response.json().catch(() => null);
        verified = response.ok
          && Boolean(payload?.ok)
          && payload?.data?.mbtiType?.toUpperCase() === fullType;
        reason = typeof payload?.code === 'string' ? payload.code : reason;
      } catch {
        reason = 'network_error';
      }

      if (cancelled) return;

      if (!verified) {
        trackAction('v2_unlock_rejected', { mbtiType: fullType, reason, source });
        return;
      }

      const unlocked = unlockV2Purchase('http-only-cookie', fullType);
      setEntitlementState(unlocked);
      clearLegacyV2OrderId();
      trackAction('v2_unlock_success', {
        mbtiType: fullType,
        unlockType: unlocked.unlockType,
        source,
      });
      trackV2Unlocked(fullType, unlocked.unlockType || 'unknown', source || 'unknown');

      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('unlock');
      cleanUrl.searchParams.delete('order_id');
      cleanUrl.searchParams.delete('transaction_id');
      window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    })();

    return () => {
      cancelled = true;
    };
  }, [fullType, params, source]);

  useEffect(() => {
    checkoutRequestRef.current += 1;
    setReportMessage('');
    setCheckoutPaymentUrl('');
    setCheckoutStatus('idle');
  }, [auth.userId, fullType]);

  useEffect(() => {
    // 登入前按過「免費解鎖」的讀者，登入回來後自動領取一次（同分頁、30 分鐘內）。
    if (!fullType || auth.isLoading || !auth.userId) return;
    if (!readPromoIntent(fullType)) return;
    clearPromoIntent();
    trackPromoLoginComplete(fullType, canonicalPath);
    startPromoClaim(auth.userId);
    // startPromoClaim reads the latest refs; re-run only when the account or report changes.
  }, [auth.userId, auth.isLoading, fullType]);

  useEffect(() => {
    if (!fullType) {
      setPaidReports(null);
      return;
    }
    if (auth.isLoading) return;

    let cancelled = false;
    const ownerId = auth.userId;
    setPaidReports(null);
    setReportAccess({ status: 'loading', ownerId, fullType, message: '' });

    const loadPaidReports = async () => {
      if (IS_DEV && isLocalPreview) {
        const module = await import('../../data/v2VariantReports.generated');
        if (cancelled) return;
        const report = module.getV2VariantReport(fullType);
        if (!report) throw new Error('REPORT_NOT_FOUND');
        const oppositeCode = `${fullType.slice(0, 4)}-${fullType.endsWith('-A') ? 'T' : 'A'}`;
        setPaidReports({
          report,
          oppositeReport: module.getV2VariantReport(oppositeCode),
          ownerId,
        });
        setReportAccess({ status: 'granted', ownerId, fullType, message: '' });
        return;
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const legacyOrderId = readLegacyV2OrderId();
      const supabase = getAuthSupabaseClient();
      const { data: sessionData } = supabase
        ? await supabase.auth.getSession()
        : { data: { session: null } };
      const token = sessionData.session?.access_token;
      if (token) headers.Authorization = `Bearer ${token}`;
      if (
        entitlement.sourceOrderId
        && !['supabase-db', 'server-verified', 'http-only-cookie'].includes(entitlement.sourceOrderId)
      ) {
        headers['X-V2-Order-Id'] = entitlement.sourceOrderId;
      } else if (legacyOrderId) {
        headers['X-V2-Order-Id'] = legacyOrderId;
      }

      const payload = await requestPaidReport(fullType, headers);

      if (cancelled) return;
      setPaidReports({ ...payload, ownerId });
      setReportAccess({ status: 'granted', ownerId, fullType, message: '' });
      const unlocked = unlockV2Purchase('server-verified', fullType);
      setEntitlementState(unlocked);
      clearLegacyV2OrderId();
      setReportMessage('');
    };

    void loadPaidReports().catch((error) => {
      if (cancelled) return;
      const failure = reportAccessFailure(error);
      setPaidReports(null);
      setReportAccess({ ...failure, ownerId, fullType });
      if (!isLocalPreview && failure.status === 'denied') {
        clearV2Entitlement();
        setEntitlementState({ status: 'locked' });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [fullType, isLocalPreview, auth.userId, auth.isLoading, reportRefresh]);

  useEffect(() => {
    if (!fullType || entitlement.status === 'unlocked') {
      return;
    }

    trackAction('v2_paywall_view', {
      mbtiType: fullType,
      source,
      hasUser: Boolean(user && !user.isAnonymous),
    });
    trackV2PaywallView(fullType, source, v2PaywallOffer(Date.now(), promoEnded) === 'promo' ? 'promo_free' : 'paid');
  }, [entitlement.status, fullType, source, user, promoEnded]);

  useEffect(() => {
    if (!fullType) {
      return;
    }

    setActiveChapter('ch-01');
    let savedChapter = canReadReport && auth.userId ? readBookmark(auth.userId, fullType) : null;
    setResumeChapter(savedChapter);

    const sections = REPORT_CHAPTERS.map((chapter) => document.getElementById(chapter.id)).filter(
      (node): node is HTMLElement => Boolean(node),
    );

    const updateActiveChapter = (event?: Event) => {
      // A fixed reading line is more stable than intersectionRatio for long mobile
      // chapters: the previous section can occupy more viewport area even after the
      // next heading has reached the reader. Eight geometry reads are small enough to
      // run on the passive scroll event and keep the final smooth-scroll frame exact.
      const readingLine = Math.min(window.innerHeight * 0.28, 240);
      const current = sections.reduce(
        (selected, candidate) =>
          candidate.getBoundingClientRect().top <= readingLine ? candidate : selected,
        sections[0],
      );

      if (current) {
        setActiveChapter(current.id);
        if (event && canReadReport && auth.userId && savedChapter !== current.id) {
          saveBookmark(auth.userId, fullType, current.id);
          savedChapter = current.id;
        }
      }
    };

    updateActiveChapter();
    window.addEventListener('scroll', updateActiveChapter, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateActiveChapter);
    };
  }, [fullType, canReadReport, auth.userId]);

  useEffect(() => {
    const updateProgress = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const nextProgress = total > 0 ? (window.scrollY / total) * 100 : 0;
      setScrollProgress(nextProgress);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateProgress);
    };
  }, []);

  // Entrance reveal: fade/rise each block once as it scrolls into view.
  useEffect(() => {
    if (!fullType) {
      return;
    }

    const targets = Array.from(document.querySelectorAll<HTMLElement>('.ad-reveal'));
    if (targets.length === 0) {
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );

    targets.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
    };
  }, [fullType, canReadReport]);

  const handleCheckout = () => {
    // Open login synchronously from the tap so mobile browsers allow it.
    if (!IS_DEV && !auth.isLoggedIn) {
      setReportMessage('先登入保存購買紀錄。登入完成後，再按付款即可。');
      void loginWithGoogle({ onError: setReportMessage });
      return;
    }
    const ownerId = auth.userId;
    const requestId = ++checkoutRequestRef.current;
    const isCurrentRequest = () => checkoutRequestRef.current === requestId
      && checkoutContextRef.current.ownerId === ownerId
      && checkoutContextRef.current.fullType === fullType;
    void (async () => {
      if (!fullType) {
        return;
      }

      const checkoutUrl = '/api/linepay/request';
      trackAction('v2_checkout_start', {
        mbtiType: fullType,
        source,
        checkoutUrl,
        mode: isLocalPreview ? 'local_simulation' : 'shop_redirect',
      });
      trackV2CheckoutStart(fullType, source, checkoutUrl);

      if (IS_DEV) {
        if (!isLocalPreview) {
          trackAction('v2_checkout_blocked_dev', {
            mbtiType: fullType,
            source,
            reason: 'dev_only_mode',
          });
          return;
        }

        const unlocked = unlockV2Preview(`local-${Date.now()}`);
        setEntitlementState(unlocked);
        trackAction('v2_unlock_success', {
          mbtiType: fullType,
          unlockType: unlocked.unlockType,
          source: 'local_preview',
        });
        return;
      }

      try {
        setCheckoutStatus('starting');
        setCheckoutPaymentUrl('');
        setReportMessage('');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const supabase = getAuthSupabaseClient();
        const { data: sessionData } = supabase
          ? await supabase.auth.getSession()
          : { data: { session: null } };
        if (!isCurrentRequest()) return;
        if (!sessionData.session?.access_token || sessionData.session.user.id !== ownerId) throw new Error('AUTH_REQUIRED');
        headers.Authorization = `Bearer ${sessionData.session.access_token}`;

        const response = await fetch('/api/linepay/request', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            mbtiType: fullType,
            source,
          }),
        });

        const result = await response.json() as {
          ok?: boolean;
          paymentUrl?: string;
          appPaymentUrl?: string;
          error?: string;
          code?: string;
        };
        if (!isCurrentRequest()) return;

        if (!response.ok || !result.ok || !result.paymentUrl) {
          throw new Error(result.code || result.error || 'LINE Pay request failed');
        }

        setCheckoutPaymentUrl(result.paymentUrl);
        setCheckoutStatus('pending');

        const paymentWindow = window.open(result.paymentUrl, '_blank', 'noopener,noreferrer');
        setReportMessage(
          paymentWindow
            ? 'LINE Pay 付款頁已在新分頁開啟。手機完成付款後，請回到這裡按「我已完成付款，檢查解鎖」。'
            : '付款頁已建立。若瀏覽器沒有開新分頁，請按下方「重新開啟 LINE Pay 付款頁」。',
        );
      } catch (error) {
        if (!isCurrentRequest()) return;
        console.error('Failed to start LINE Pay checkout', error);
        setCheckoutStatus('idle');
        setReportMessage(error instanceof Error && error.message === 'VERIFIED_EMAIL_REQUIRED'
          ? '請使用已驗證 Email 的帳號登入，才能購買及收到付款通知。'
          : error instanceof Error && error.message === 'AUTH_REQUIRED'
            ? '登入已失效，請重新登入後再付款。'
            : '暫時無法開啟付款頁，請稍後再試。');
        trackAction('v2_checkout_error', {
          mbtiType: fullType,
          source,
          error: error instanceof Error ? error.message : 'unknown',
        });
      }
    })();
  };

  // 限時免費：UI 只呼叫 API，權限由 server 寫入 v2_promo_unlocks 後，再由 /api/v2/report 判斷。
  const startPromoClaim = (ownerId: string) => {
    if (!fullType) return;
    const requestId = ++promoClaimRef.current;
    const isCurrentRequest = () => promoClaimRef.current === requestId
      && checkoutContextRef.current.ownerId === ownerId
      && checkoutContextRef.current.fullType === fullType;
    setPromoStatus('claiming');
    void runPromoClaim({
      fullType,
      source,
      ownerId,
      getSession: async () => {
        const supabase = getAuthSupabaseClient();
        return supabase ? (await supabase.auth.getSession()).data.session : null;
      },
      isCurrent: isCurrentRequest,
      onGranted: () => setReportRefresh(value => value + 1),
      onEnded: () => setPromoEnded(true),
      onMessage: setReportMessage,
    }).finally(() => {
      if (promoClaimRef.current === requestId) setPromoStatus('idle');
    });
  };

  const handlePromoUnlock = () => {
    if (!fullType) return;
    // Open login synchronously from the tap so mobile browsers allow the popup.
    if (!auth.isLoggedIn) {
      savePromoIntent(fullType);
      trackPromoLoginStart(fullType, canonicalPath);
      setReportMessage(V2_PROMO_PAYWALL_COPY.loginPending);
      void loginWithGoogle({ onError: setReportMessage });
      return;
    }
    if (auth.userId) startPromoClaim(auth.userId);
  };

  const handleCheckPaymentStatus = () => {
    const ownerId = auth.userId;
    const requestId = ++checkoutRequestRef.current;
    const isCurrentRequest = () => checkoutRequestRef.current === requestId
      && checkoutContextRef.current.ownerId === ownerId
      && checkoutContextRef.current.fullType === fullType;
    void (async () => {
      if (!fullType || !ownerId) return;

      try {
        setCheckoutStatus('checking');
        setReportMessage('正在向 LINE Pay 確認付款狀態。');
        const supabase = getAuthSupabaseClient();
        const session = supabase ? (await supabase.auth.getSession()).data.session : null;
        if (!isCurrentRequest()) return;
        if (!session?.access_token || session.user.id !== ownerId) throw new Error('AUTH_REQUIRED');
        const response = await fetch('/api/linepay/status', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ mbtiType: fullType }),
        });
        const payload = await response.json().catch(() => null) as {
          ok?: boolean;
          code?: string;
          data?: {
            mbtiType?: string;
            redirectUrl?: string;
          };
        } | null;
        if (!isCurrentRequest()) return;

        if (response.ok && payload?.ok && payload.data?.redirectUrl) {
          setReportMessage('付款已確認，正在載入完整報告。');
          window.location.assign(payload.data.redirectUrl);
          return;
        }

        if (response.status === 202 || payload?.code === 'AUTH_PENDING') {
          setCheckoutStatus('pending');
          setReportMessage('LINE Pay 尚未回報付款完成。請確認手機流程完成後，再按一次檢查解鎖。');
          return;
        }

        const code = payload?.code || 'UNKNOWN';
        const messageByCode: Record<string, string> = {
          NO_PENDING_ORDER: '找不到這次付款的待確認訂單，請重新產生付款 QR。',
          ORDER_NOT_FOUND: '找不到這次付款的訂單，請重新產生付款 QR。',
          PAYMENT_CANCELLED: 'LINE Pay 回報這筆付款已取消，請重新產生付款 QR。',
          PAYMENT_FAILED: 'LINE Pay 回報這筆付款失敗，請重新產生付款 QR。',
          ORDER_TYPE_MISMATCH: '這筆付款和目前報告型別不同，請回到正確的報告頁重新付款。',
          STATUS_CHECK_FAILED: '暫時無法向 LINE Pay 確認狀態，請稍後再試。',
        };
        if (['NO_PENDING_ORDER', 'ORDER_NOT_FOUND', 'PAYMENT_CANCELLED', 'PAYMENT_FAILED'].includes(code)) {
          setCheckoutPaymentUrl('');
          setCheckoutStatus('idle');
        } else {
          setCheckoutStatus('pending');
        }
        const displayMessage = Object.hasOwn(messageByCode, code) ? messageByCode[code] : '';
        if (!displayMessage) console.warn('LINE Pay unlock status was not confirmed', { code, status: response.status });
        setReportMessage(displayMessage || '暫時無法確認解鎖狀態，請稍後再按一次「檢查解鎖」。');
      } catch (error) {
        if (!isCurrentRequest()) return;
        console.error('Failed to check LINE Pay status', error);
        setCheckoutStatus('pending');
        setReportMessage(error instanceof Error && error.message === 'AUTH_REQUIRED'
          ? '登入已失效，請重新登入購買時的帳號，再檢查原付款。'
          : '暫時無法確認付款狀態，請稍後再試。');
      }
    })();
  };

  const handleResetPreview = () => {
    clearV2Entitlement();
    setEntitlementState({ status: 'locked' });
  };

  const handleShareStory = async () => {
    if (!fullType) return;
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setReportMessage('報告連結已複製，可以貼給想分享的人。');
      trackAction('v2_story_share_click', { mbtiType: fullType, source });
    } catch {
      setReportMessage(`無法自動複製，請手動複製連結：${canonicalUrl}`);
    }
  };

  const handleDownloadBookmark = () => {
    if (!fullType || !variantSummary) return;
    const quoteText = cleanText(
      currentPaidReports?.report.important
      || currentPaidReports?.report.soulQuote
      || variantSummary.soulQuote
      || variantSummary.abstract.body,
    );
    const titleText = cleanText(currentPaidReports?.report.title || variantSummary.title);
    const stateLabel = cleanText(
      currentPaidReports?.report.state?.name
      || variantSummary.state?.name
      || `${fullType} · ${titleText}`,
    );
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

      // Quiet Atlas deep forest background + gentle top glow
      ctx.fillStyle = '#0D1C15';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const glow = ctx.createRadialGradient(540, 180, 40, 540, 180, 760);
      glow.addColorStop(0, 'rgba(215, 198, 120, 0.14)');
      glow.addColorStop(1, 'rgba(13, 28, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Framed card with subtle cream hairline
      ctx.strokeStyle = 'rgba(243, 239, 226, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(76, 76, 928, 1198);

      // Top specimen metadata
      ctx.fillStyle = '#D7C678';
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText('KIWIMU QUIET ATLAS · BOOKMARK', 132, 168);

      ctx.fillStyle = '#F3EFE2';
      ctx.font = '700 84px "Space Grotesk", "Noto Sans TC", sans-serif';
      ctx.fillText(fullType, 132, 286);

      ctx.fillStyle = 'rgba(243, 239, 226, 0.78)';
      ctx.font = '500 34px "Noto Sans TC", sans-serif';
      ctx.fillText(titleText, 132, 348);

      ctx.fillStyle = 'rgba(215, 198, 120, 0.88)';
      ctx.font = '500 24px "Noto Sans TC", sans-serif';
      ctx.fillText(stateLabel, 132, 404);

      // Divider
      ctx.strokeStyle = 'rgba(215, 198, 120, 0.35)';
      ctx.beginPath();
      ctx.moveTo(132, 456);
      ctx.lineTo(948, 456);
      ctx.stroke();

      // Quote body (character-wrapped for CJK readability)
      ctx.fillStyle = '#F3EFE2';
      ctx.font = '600 44px "Noto Serif TC", "Noto Sans TC", serif';
      const maxWidth = 816;
      const lines: string[] = [];
      for (const paragraph of quoteText.split(/\n+/)) {
        let line = '';
        for (const ch of Array.from(paragraph.trim())) {
          const next = line + ch;
          if (ctx.measureText(next).width > maxWidth && line) {
            lines.push(line);
            line = ch;
          } else {
            line = next;
          }
        }
        if (line) lines.push(line);
      }
      const lineHeight = 76;
      const startY = Math.max(560, 740 - (lines.length * lineHeight) / 2);
      lines.slice(0, 7).forEach((line, idx) => {
        ctx.fillText(line, 132, startY + idx * lineHeight);
      });

      // Bottom footer
      ctx.strokeStyle = 'rgba(243, 239, 226, 0.14)';
      ctx.beginPath();
      ctx.moveTo(132, 1140);
      ctx.lineTo(948, 1140);
      ctx.stroke();

      ctx.fillStyle = 'rgba(243, 239, 226, 0.68)';
      ctx.font = '500 24px "JetBrains Mono", "Noto Sans TC", monospace';
      ctx.fillText(`kiwimu.com/read/${fullType}`, 132, 1200);
      ctx.fillStyle = '#D7C678';
      ctx.fillText('月島甜點 × KIWIMU', 690, 1200);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `kiwimu-${fullType}-bookmark.png`;
      link.click();
      setReportMessage('金句書籤卡已下載，可以直接收藏或分享。');
      trackAction('v2_bookmark_download', { mbtiType: fullType, source });
    } catch {
      setReportMessage('無法產生書籤圖檔，請直接截圖或複製報告連結。');
    }
  };

  const handleChapterNav = (chapterId: string) => {
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
    const target =
      document.getElementById(chapterId) ?? document.querySelector<HTMLElement>('.ad-paywall-box');

    if (target) {
      const heading = target.querySelector<HTMLElement>('h1, h2') ?? target;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      target.scrollIntoView({ behavior, block: 'start' });
      if (document.getElementById(chapterId)) {
        setActiveChapter(chapterId);
      }
    }
  };

  if (!resultBundle || !fullType) {
    return <V2Welcome knownType={knownType} />;
  }

  if (!variantSummary) {
    return (
      <div className="v2-surface v2-root">
        <div className="v2-shell">
          <section className="v2-panel v2-empty-panel">
            <p className="v2-label">報告整理中</p>
            <h1 className="v2-empty-title">{resultBundle.resultData.id} 的內容暫時無法顯示</h1>
            <p className="v2-empty-copy">請稍後再試，或回到圖鑑入口重新探索。</p>
          </section>
        </div>
      </div>
    );
  }

  const { resultData, scores } = resultBundle;
  const identityAsset = getIdentityAsset(resultData.id);
  // 32 場景圖以 `${type}-${variant}` 對應；缺圖時退回既有 16 型 identity cutout。
  const sceneAsset = getSceneAsset(fullType);
  const familyMeta = FAMILY_META[variantSummary.familyKey as ReportFamilyKey];
  const currentVariant = variant as VariantCode;
  const prototypeCopy = buildPrototypeCopy(currentVariant, variantSummary, resultData);
  const variantReport = currentPaidReports?.report ?? null;
  // 狀態層：草案裡的「當前狀態命名」。MBTI 是入口座標，狀態才是此刻的讀數。
  // 兩者並置——32 型仍是主標與分享單位，狀態升到同一層而不是取代它。
  const stateInfo = variantReport?.state ?? variantSummary?.state ?? null;
  const stateTruth = variantReport?.state?.truth ?? '';
  const oppositeVariant = currentVariant === 'A' ? 'T' : 'A';
  const oppositeVariantReport = currentPaidReports?.oppositeReport ?? null;
  const dimensionBullets = variantReport?.dimension.bullets ?? [];
  const spectrumRows = buildSpectrumRows(resultData.id, variant as VariantCode, scores, dimensionBullets);
  const previewTags = variantReport?.tags ?? variantSummary?.tags ?? [];
  const versionTags = previewTags.length
    ? previewTags.map((tag) => cleanText(tag.label)).filter(Boolean).slice(0, 6)
    : prototypeCopy.tags.map((tag) => tag.zh).slice(0, 6);
  const rootStyle = {
    '--v2-ink': 'var(--t1)',
    '--v2-acid': 'var(--signal)',
    '--v2-paper': 'var(--bg-2)',
    '--v2-muted': 'var(--t3)',
    '--v2-family': familyMeta.familyAccent,
    '--v2-stage': familyMeta.familyStage,
  } as React.CSSProperties;

  const compareCards: CompareCard[] = (['A', 'T'] as VariantCode[]).map((code) => {
    const sourceReport = code === currentVariant ? variantReport : oppositeVariantReport;
    const fallbackCard = prototypeCopy.compareCards.find((card) => card.code === code) || prototypeCopy.compareCards[0];
    const subtypeItems = sourceReport?.professional.subtypeItems || [];

    return {
      ...fallbackCard,
      badge: code === currentVariant ? '你的型' : '另一型',
      title: cleanText(sourceReport?.professional.subtypeTitle || fallbackCard.title),
      tone: code === 'A' ? '較少回看自己的判斷' : '較常回看自己的判斷',
      strategyLabel: cleanText(subtypeItems[0]?.label || fallbackCard.strategyLabel),
      strategy: cleanText(subtypeItems[0]?.body || fallbackCard.strategy),
      energyLabel: cleanText(subtypeItems[1]?.label || fallbackCard.energyLabel),
      energy: cleanText(subtypeItems[1]?.body || fallbackCard.energy),
      details: subtypeItems.slice(2).map(item => ({ label: cleanText(item.label), body: cleanText(item.body) })),
    };
  });

  const currentCompareCard =
    compareCards.find((card) => card.code === currentVariant) || compareCards[0];
  const abstractContent = variantReport?.abstract.body || variantSummary.abstract.body;
  const professionalTitle = cleanText(variantReport?.professional.coreTitle || variantSummary.title);
  const professionalBody = cleanText(
    variantReport?.narrative.overview
      || variantReport?.professional.coreBody
      || variantSummary.abstract.body,
  );
  const dimensionTip = cleanText(variantReport?.dimension.tip);
  const careerContent = variantReport?.career ?? { title: '工作裡的推進方式', bullets: [] };
  const relationshipContent = variantReport?.relationship ?? { title: '關係裡的靠近方式', bullets: [] };
  const editorialDessert = variantReport?.dessert ?? { name: '', visualLogic: '', pairings: [] };
  const dessertNameFromContract = cleanText(
    dessertContract?.display_name || dessertContract?.soul_dessert_name,
  );
  const dessertName = dessertNameFromContract || '月島甜點提案';
  const dessertCanonicalName = cleanText(dessertContract?.canonical_name);
  const dessertDescription = cleanText(dessertContract?.description)
    || (dessertLoadStatus === 'loading'
      ? '正在讀取月島現行菜單。'
      : dessertContract?.linkage_type === 'seasonal'
        ? '這份配對會隨季節檔期調整，目前沒有固定商品介紹。'
        : dessertContract
          ? '月島菜單目前沒有提供固定商品介紹。'
          : '目前無法讀取月島菜單，請前往菜單頁確認甜點資訊。');
  const dessertNarrative = dessertNameFromContract === cleanText(editorialDessert.name)
    ? cleanText(editorialDessert.visualLogic)
    : '';
  const dessertAvailability = dessertContract?.is_available === false
    ? '目前未標示為可供應。'
    : '實際供應、規格與價格以菜單頁為準。';
  const dessertLinkageNote = dessertLoadStatus === 'loading'
    ? '正在同步月島現行菜單。'
    : dessertContract?.linkage_type === 'exact'
      ? `已對應現行品項。${dessertAvailability}`
      : dessertContract?.linkage_type === 'theme_match'
        ? `這是依風味主題配對的現行品項，不代表同一款甜點。${dessertAvailability}`
        : dessertContract?.linkage_type === 'seasonal'
          ? '這是季節性配對，品項可能隨檔期更換；請以菜單頁為準。'
          : '目前無法讀取月島現行菜單，請直接前往菜單確認。';
  const dessertSourceSummary = [
    dessertCanonicalName ? `菜單品名：${dessertCanonicalName}` : '',
    dessertLinkageNote,
  ].filter(Boolean).join(' ');
  const dessertImageUrl = cleanText(dessertContract?.image_url);
  const dessertOrderUrl = buildV2ReportDessertLink(dessertContract?.cta_url, resultData.id, variant, 'v2_report_dessert');
  const tasteMenuUrl = buildV2ReportDessertLink(dessertContract?.cta_url, resultData.id, variant, 'v2_report_taste');
  const readerUnlockType = currentPaidReports?.access === 'promo' ? V2_PROMO_UNLOCK_TYPE : 'paid';
  const paywallOffer = v2PaywallOffer(Date.now(), promoEnded);
  const showPromoOffer = paywallOffer === 'promo' && !isReportLoading && currentAccess?.status !== 'error';
  const abyssalContent = variantReport?.abyssal ?? [];
  const carryFull = cleanText(variantReport?.carry || variantReport?.important || variantSummary.soulQuote);
  const coverQuote = cleanText(variantReport?.soulQuote || variantSummary.soulQuote || variantReport?.important || resultData.quote || abstractContent);
  const coverKicker = cleanText(variantReport?.abstract.label || variantSummary.abstract.label || currentCompareCard.tone);
  const coverTitle = cleanText(variantReport?.title || variantSummary.title || professionalTitle);
  const unlockPrimaryLabel = isUnlocked
    ? '列印 / 收藏完整報告'
    : isLocalPreview
      ? '解鎖我的完整報告'
      : IS_DEV
        ? 'DEV 階段暫不開放'
        : auth.isLoggedIn ? `NT$${V2_REPORT_PRICE_TWD} 解鎖這份完整報告` : `登入後以 NT$${V2_REPORT_PRICE_TWD} 購買`;

  // ─ Apple Dark helpers ─
  const DIM_NAMES: Record<string, string> = {
    I: 'Introverted', E: 'Extroverted', N: 'Intuitive', S: 'Sensing',
    T: 'Thinking', F: 'Feeling', J: 'Judging', P: 'Perceiving',
  };

  const suppressedSideText = (variantReport?.suppressedSide ?? '')
    .replace(/\n---\s*$/mu, '').trim();

  const behaviorLogic = variantReport?.design.behaviorLogic ?? [];
  const importantQuote = variantReport?.important ?? '';
  const narrativeScenes = variantReport?.narrative.scenes ?? [];
  const narrativeCounterpoint = variantReport?.narrative.counterpoint ?? '';
  const sceneFor = (kind: 'state' | 'daily' | 'work' | 'relationship') =>
    narrativeScenes.find((scene) => scene.kind === kind);
  const stateScene = sceneFor('state');
  const dailyScene = sceneFor('daily');
  const workScene = sceneFor('work');
  const relationshipScene = sceneFor('relationship');

  const activeChapterLabel =
    REPORT_CHAPTERS.find((chapter) => chapter.id === activeChapter)?.label ?? REPORT_CHAPTERS[0].label;

  return (
    <div
      className="v2-surface v2-root v2-report-shell"
      style={{
        ...rootStyle,
        ...sceneAccentStyle(sceneAsset),
        // 背景交給 CSS：inline style 會蓋掉 .v2-surface.v2-report-shell 的頂光漸層
        color: 'var(--t1)',
      }}
    >
      {/* Ambient orbs */}
      <div className="ad-orb ad-orb-1" />
      <div className="ad-orb ad-orb-2" />

      {/* Scroll progress bar */}
      <div className="v2-report-progress" style={{ width: `${scrollProgress}%` }} />

      {/* Floating chapter nav — right rail on desktop, bottom bar on mobile */}
      <nav className="ad-chapternav" aria-label="報告章節">
        <span className="ad-chapternav-current" aria-hidden="true">{activeChapterLabel}</span>
        <div className="ad-chapternav-track">
          {REPORT_CHAPTERS.map((chapter) => {
            const isActive = activeChapter === chapter.id;
            const isLocked = chapter.locked && !canReadReport;
            return (
              <button
                key={chapter.id}
                type="button"
                className={`ad-chapternav-item${isActive ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}`}
                onClick={() => handleChapterNav(chapter.id)}
                aria-current={isActive ? 'true' : undefined}
              >
                <span className="ad-chapternav-label">{chapter.label}</span>
                <span className="ad-chapternav-dot" />
              </button>
            );
          })}
        </div>
      </nav>

      <details className="ad-mobile-contents">
        <summary><span>{activeChapterLabel}</span><span>章節目錄 <span aria-hidden="true">⌃</span></span></summary>
        <nav aria-label="手機報告章節">
          {REPORT_CHAPTERS.map(chapter => (
            <button key={chapter.id} type="button" aria-current={chapter.id === activeChapter ? 'location' : undefined}
              onClick={event => { const details = event.currentTarget.closest('details'); if (details) details.open = false; handleChapterNav(chapter.id); }}>
              <span>{chapter.label}</span><span>{chapter.locked && !canReadReport ? '完整報告' : '→'}</span>
            </button>
          ))}
        </nav>
      </details>

      <div className="ad-page">
      <V2AccountBar />
      {canReadReport && resumeChapter && resumeChapter !== 'ch-01' ? <aside className="ad-reading-resume" aria-label="上次閱讀位置">
        <p>這台裝置上次讀到 <strong>{REPORT_CHAPTERS.find(chapter => chapter.id === resumeChapter)?.label}</strong></p>
        <button className="ad-btn-ghost" type="button" onClick={() => { handleChapterNav(resumeChapter); setResumeChapter(null); }}>接著讀 <span aria-hidden="true">→</span></button>
      </aside> : null}
      {canReadReport ? (currentPaidReports?.access === 'promo'
        ? <p className="ad-purchase-account-note">{V2_PROMO_PAYWALL_COPY.savedNote}<a href="/read/library">我的報告</a>繼續閱讀。</p>
        : <p className="ad-purchase-account-note">已取得的報告可從<a href="/read/library">我的報告</a>繼續閱讀。若付款時未登入，請在這台裝置登入後保存到帳號。</p>) : null}

      {/* ── HERO ─────────────────────────────────────────────── */}
      <header id="ch-01" className="atlas-report-hero ad-reveal">
        <div className="ad-hero-eyebrow">
          <span className="ad-hero-eyebrow-dot" />
          {familyMeta.familyLabel} · Kiwimu V2 深度報告
        </div>

        {sceneAsset ? (
          <KiwimuScenePlate
            asset={sceneAsset}
            title={coverTitle}
            bleed
            priority
            indexLabel={`NO. ${String(sceneAsset.index).padStart(2, '0')} / 32`}
          />
        ) : null}

        <div className="ad-hero-row">
          <div className="ad-hero-type-block">
            <div className="ad-hero-type-row">
              <span className="ad-hero-type">{resultData.id}</span>
              <div className="ad-hero-variant-block">
                <span className="ad-hero-variant-chip">{currentVariant}</span>
                <span className="ad-hero-variant-label">
                  {currentVariant === 'A' ? '較少回看自己的判斷' : '較常回看自己的判斷'}
                </span>
              </div>
            </div>
            <h1 className="ad-hero-subtitle"><span className="ad-visually-hidden">{fullType} </span>{coverKicker} · {coverTitle}</h1>
            {/* 兩版各有自己的名稱；從 V1 結果頁過來的人看到這句，才知道是同一型 */}
            <p className="ad-hero-v1-name">V1 經典版裡，這一型叫「{resultData.title}」</p>
          </div>
          {!sceneAsset && identityAsset ? (
            <div className="ad-char-reveal">
              <KiwimuVisual
                asset={identityAsset}
                alt={`${fullType} 人格 Kiwimu 插畫`}
                loading="eager"
                fetchPriority="high"
              />
            </div>
          ) : null}
        </div>

        {stateInfo ? (
          <div className="ad-hero-statename">
            <span className="ad-hero-statename-head">
              <span className="ad-hero-statename-dot" />
              這份敘事的狀態
            </span>
            <strong className="ad-hero-statename-primary">{stateInfo.primary}</strong>
            {stateInfo.secondary ? (
              <span className="ad-hero-statename-secondary">{stateInfo.secondary}</span>
            ) : null}
          </div>
        ) : null}

        <blockquote className="ad-hero-quote">{coverQuote}</blockquote>
        {stateInfo?.framing ? (
          <ReportParagraphs className="ad-hero-framing" text={stateInfo.framing} />
        ) : null}
        <ReportParagraphs className="ad-hero-abstract" text={abstractContent} />
        <p className="ad-hero-snapshot">這是一份自我探索敘事。型別、A／T 與狀態名稱都不是心理診斷；不符合經驗的地方，可以保留不同意見。</p>

        {stateInfo ? null : (
          <div className="ad-hero-state">
            <span className="ad-hero-state-dot" />
            <span>{currentVariant === 'A' ? '當前狀態：穩定輸出期 / 低噪推進中' : '當前狀態：高頻調整期 / 自我監測中'}</span>
          </div>
        )}
      </header>

      {/* ── 01: TAG WALL (FREE) ──────────────────────────────── */}
      <div className="atlas-report-section ad-reveal">
        <p className="ad-section-kicker">01 · Tag Wall</p>
        <h2 className="ad-section-title">五個理解自己的切角</h2>
        <div className="ad-tag-grid">
          {versionTags.slice(0, 5).map((tag, index) => {
            const zhPart = tag.split('(')[0]?.trim() ?? tag;
            return (
              <div key={tag} className="ad-tag">
                <span className="ad-tag-index" aria-hidden="true">0{index + 1}</span>
                <div className="ad-tag-info">
                  <span className="ad-tag-zh">{zhPart}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── PAYWALL GATE ─────────────────────────────────────── */}
      {!canReadReport ? (
        <div className="ad-paywall-box ad-reveal">
          <p className="ad-paywall-eyebrow">⬡ {isReportLoading ? 'Verifying' : currentAccess?.status === 'error' ? 'Try again' : showPromoOffer ? V2_PROMO_PAYWALL_COPY.eyebrow : 'Premium'}</p>
          <h2 className="ad-paywall-title">
            {isReportLoading ? '正在驗證並載入完整報告'
              : currentAccess?.status === 'error' ? '完整報告暫時無法載入'
                : showPromoOffer ? V2_PROMO_PAYWALL_COPY.title
                  : IS_CHECKOUT_ENABLED ? '解鎖這份完整報告' : '完整報告尚未開放新購買'}
          </h2>
          <p className="ad-paywall-sub">
            {isReportLoading
              ? '請稍候，通過權限確認後會自動展開。'
              : '解鎖 Section 02 – 08 · 完整七章敘事閱讀'}
          </p>
          {!isReportLoading && currentAccess?.status !== 'error' ? (
            <ol className="ad-paywall-chapters" aria-label="完整報告包含的七個章節">
              {[
                ['02', '你怎麼保護自己', 'A／T 雙軌壓力對照與保護背後的代價'],
                ['03', '偏好怎麼出現', '四組認知光譜與你的日常選擇瞬間'],
                ['04', '生活裡的樣子', '具體生活現場與容易忽略的內在慣性'],
                ['05', '可以試的事', '四張可執行的微小生活練習卡'],
                ['06', '工作與關係', '合作分工、靠近節奏與沒說出口的需要'],
                ['07', '味覺提案與提問', '靈魂甜點配對與兩個留給自己的深問題'],
                ['08', '帶走這個', '給這個變體的臨別短箋與金句書籤卡'],
              ].map(([num, title, desc]) => (
                <li key={num} className="ad-paywall-chapter-item">
                  <span className="ad-paywall-chapter-num" aria-hidden="true">{num}</span>
                  <div>
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
          {showPromoOffer ? (
            <>
              <p className="ad-paywall-note">{V2_PROMO_PAYWALL_COPY.priceNote}</p>
              <button
                type="button"
                className="ad-btn-primary ad-btn-center"
                onClick={handlePromoUnlock}
                disabled={promoStatus === 'claiming' || auth.isLoading}
              >
                {promoStatus === 'claiming'
                  ? V2_PROMO_PAYWALL_COPY.ctaBusy
                  : auth.isLoggedIn ? V2_PROMO_PAYWALL_COPY.ctaLoggedIn : V2_PROMO_PAYWALL_COPY.ctaLoggedOut}
              </button>
              <p className="ad-paywall-note">{V2_PROMO_PAYWALL_COPY.note}</p>
              <p className="ad-paywall-note"><a href="/read/library">{V2_PROMO_PAYWALL_COPY.ownedHint}</a></p>
            </>
          ) : null}
          {!isReportLoading && !showPromoOffer ? <p className="ad-paywall-note">NT${V2_REPORT_PRICE_TWD} · 單次解鎖 · 保存到購買帳號</p> : null}
          {!isReportLoading && !showPromoOffer && !IS_CHECKOUT_ENABLED ? <p className="ad-paywall-note">目前尚未開放新購買。已取得的報告請使用取得時的帳號，從「我的報告」繼續閱讀。</p> : null}
          {!isReportLoading && !showPromoOffer && currentAccess?.status !== 'error' && (IS_CHECKOUT_ENABLED || (IS_DEV && isLocalPreview)) ? (
            checkoutPaymentUrl ? (
              <div className="ad-paywall-actions">
                <a
                  className="ad-btn-ghost ad-btn-center"
                  href={checkoutPaymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  重新開啟 LINE Pay 付款頁
                </a>
                <button
                  type="button"
                  className="ad-btn-primary ad-btn-center"
                  onClick={handleCheckPaymentStatus}
                  disabled={checkoutStatus === 'checking'}
                >
                  {checkoutStatus === 'checking' ? '正在檢查付款狀態…' : '我已完成付款，檢查解鎖'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="ad-btn-primary ad-btn-center"
                onClick={handleCheckout}
                disabled={checkoutStatus === 'starting' || (!IS_DEV && auth.isLoading)}
              >
                {checkoutStatus === 'starting' ? '正在建立付款頁…' : unlockPrimaryLabel}
              </button>
            )
          ) : null}
          {!isReportLoading && (currentAccess?.status === 'error' || (currentAccess?.status === 'denied' && !showPromoOffer)) ? (
            <div className="ad-paywall-actions">
              {!auth.isLoggedIn && currentAccess.status === 'denied' ? <button type="button" className="ad-btn-ghost ad-btn-center" onClick={() => { setReportMessage(''); void loginWithGoogle({ onError: setReportMessage }); }}>已經解鎖過？登入原本的帳號 →</button> : null}
              <button type="button" className="ad-btn-ghost ad-btn-center" onClick={() => setReportRefresh(value => value + 1)}>重新載入報告</button>
              <a className="ad-btn-ghost ad-btn-center" href="/read/library">查看我的報告 →</a>
            </div>
          ) : null}
          {currentAccess?.message && !(showPromoOffer && currentAccess.status === 'denied') ? <p className="ad-paywall-note" role="status">{currentAccess.message}</p> : null}
          {reportMessage ? <p className="ad-paywall-note" role="status">{reportMessage}</p> : null}
          {!isReportLoading && !showPromoOffer && IS_CHECKOUT_ENABLED ? <p className="ad-paywall-note">購買後，這份報告會保存到你的登入帳號；付款通知會寄到該帳號的 Email。</p> : null}
          {IS_DEV && isLocalPreview ? (
            <div className="ad-mt-12">
              <button type="button" className="ad-btn-ghost ad-btn-center ad-btn-sm" onClick={handleResetPreview}>
                重置預覽
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
        {/* ── 02: PROFESSIONAL INSIGHTS ───────────────────────── */}
        <div id="ch-02" className="atlas-report-section ad-reveal">
          <p className="ad-section-kicker">02 · Professional Insights</p>
          <h2 className="ad-section-title">保護自己的方式，也有它的代價</h2>
          <p className="ad-section-lead">A 與 T 描述兩種自我回應傾向。把它們放在一起讀，看看哪些做法替你省力，哪些也讓你付出代價。</p>
          <div className="ad-card ad-mb-8">
            <ReportParagraphs className="ad-body-15" text={professionalBody} />
          </div>
          {stateScene ? (
            <aside className="ad-narrative-scene ad-mb-12" aria-label="一個可能的狀態畫面">
              <span className="ad-narrative-scene-kicker">一個可能的畫面</span>
              <h3>{stateScene.label}</h3>
              <ReportParagraphs text={stateScene.body} />
            </aside>
          ) : null}
          {stateTruth ? (
            <details className="ad-state-details ad-mb-12">
              <summary>再想一想：這個做法幫了什麼忙？</summary>
              <div className="ad-state-truth-body">
                {stateTruth.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => (
                  line.startsWith('- ')
                    ? <p key={line} className="ad-state-truth-item">{line.slice(2)}</p>
                    : <p key={line} className="ad-state-truth-line">{line}</p>
                ))}
              </div>
            </details>
          ) : null}
          <p className="ad-compare-hint">A／T 對照 · 兩種傾向都可以閱讀，沒有優劣排名</p>
          <div className="ad-grid-2 ad-compare-scroll" tabIndex={0} role="region" aria-label="A 與 T 傾向對照">
            {compareCards.map((card) => (
              <div key={card.code} className={`ad-subtype-card${card.code === currentVariant ? ' is-active' : ''}`}>
                <div className="ad-subtype-header">
                  <div>
                    <div className="ad-subtype-big-letter">{card.code}</div>
                    <div className="ad-subtype-tone">{card.tone}</div>
                  </div>
                  {card.code === currentVariant ? <span className="ad-badge-acid">本次傾向</span> : null}
                </div>
                <div className="ad-subtype-name">{card.title}</div>
                <div className="ad-subtype-row">
                  <div className="ad-subtype-label">{card.strategyLabel}</div>
                  <ReportParagraphs className="ad-subtype-value" text={card.strategy} />
                </div>
                <div className="ad-subtype-row">
                  <div className="ad-subtype-label">{card.energyLabel}</div>
                  <ReportParagraphs className="ad-subtype-value" text={card.energy} />
                </div>
                {card.details?.map(item => (
                  <div className="ad-subtype-row" key={item.label}>
                    <div className="ad-subtype-label">{item.label}</div>
                    <ReportParagraphs className="ad-subtype-value" text={item.body} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          {narrativeCounterpoint ? (
            <p className="ad-reader-permission">{narrativeCounterpoint}</p>
          ) : null}
          <p className="ad-reflect">回想一個最近的情境：這個反應當時幫了你什麼？後來又留下了什麼？</p>
        </div>

        {/* ── 03: DIMENSION SPECTRUM ───────────────────────────── */}
        <div id="ch-03" className="atlas-report-section ad-reveal">
          <p className="ad-section-kicker">03 · Dimension Spectrum</p>
          <h2 className="ad-section-title">四種偏好怎麼出現</h2>
          <p className="ad-section-lead">四組偏好是觀察日常選擇的角度。若有百分比，它只表示這次作答的加權傾向，不代表能力或人口排名；直接開啟型別報告時，不會替你補上分數。</p>
          <div className="ad-dim-grid">
            {spectrumRows.slice(0, 4).map((row) => (
              <div key={row.label} className="ad-dim-card">
                <div className="ad-dim-letter">{row.selectedCode}</div>
                <div className="ad-dim-name">{row.label} · {DIM_NAMES[row.selectedCode] ?? row.selectedCode}</div>
                {row.selectedPct !== null ? <>
                  <div className="ad-dim-track" aria-hidden="true"><div className="ad-dim-fill" style={{ width: `${row.selectedPct}%` }} /></div>
                  <div className="ad-dim-score">{row.selectedPct}% <span>本次作答</span></div>
                </> : <p className="ad-dim-score-note">型別閱讀 · 尚無本機作答分數</p>}
                <ReportParagraphs className="ad-dim-tip" text={row.description} />
              </div>
            ))}
          </div>
        </div>

        {/* ── 04: DIGITAL PERSONA ──────────────────────────────── */}
        {behaviorLogic.length > 0 ? (
          <div id="ch-04" className="atlas-report-section ad-reveal">
            <p className="ad-section-kicker">04 · Digital Persona</p>
            <h2 className="ad-section-title">它在生活裡的樣子</h2>
            <p className="ad-section-lead">以下是這個型別的敘事觀察。找一個你熟悉的場景對照，看看哪些反應像你，哪些需要換個說法。</p>
            {dailyScene ? (
              <aside className="ad-narrative-scene ad-mb-12" aria-label="一個可能的日常畫面">
                <span className="ad-narrative-scene-kicker">一個可能的畫面</span>
                <h3>{dailyScene.label}</h3>
                <ReportParagraphs text={dailyScene.body} />
              </aside>
            ) : null}
            <div className="ad-card">
              <div className="ad-list-label">可以觀察的日常選擇</div>
              <ul className="ad-arrow-list">
                {behaviorLogic.map((item) => (
                  <li key={item.label}><strong className="ad-strong-label">{item.label}</strong><ReportParagraphs text={item.body} /></li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        <section id="ch-05" className="atlas-report-section ad-reveal">
          <p className="ad-section-kicker">05 · Small Practices</p>
          <h2 className="ad-section-title">把理解，放進一件小事裡。</h2>
          <p className="ad-section-lead">不用一次改變很多。挑一個有感的練習，試完再看看它是否適合你。</p>
          <div className="ad-practice-list">
            {variantReport?.practices.map((item, index) => (
              <article key={item.label} className="ad-practice">
                <span className="ad-practice-index" aria-hidden="true">{['?', '↗', '↔', '◌'][index]}</span>
                <div><h3>{item.label}</h3><ReportParagraphs text={item.body} /></div>
              </article>
            ))}
          </div>
        </section>

        {/* ── 06: CAREER × RELATIONSHIP ────────────────────────── */}
        <div id="ch-06" className="atlas-report-section ad-reveal">
          <p className="ad-section-kicker">06 · Career × Relationship</p>
          <h2 className="ad-section-title">工作裡的推進方式 × 關係裡的靠近方式</h2>
          <p className="ad-section-lead">工作與關係可能喚起不同的反應。分開讀這兩個場景，看看你在哪裡自在，又在哪裡需要多一點空間。</p>
          <div className="ad-grid-2">
            <div className="ad-card">
              <div className="ad-list-label">工作裡的合作與分工</div>
              {workScene ? (
                <aside className="ad-narrative-scene ad-narrative-scene-inline ad-narrative-scene-leading" aria-label="一個可能的工作畫面">
                  <span className="ad-narrative-scene-kicker">一個可能的畫面</span>
                  <h3>{workScene.label}</h3>
                  <ReportParagraphs text={workScene.body} />
                </aside>
              ) : null}
              <ul className="ad-arrow-list">
                {careerContent.bullets.map((item) => (
                  <li key={item.label}><strong className="ad-strong-label">{item.label}</strong><ReportParagraphs text={item.body} /></li>
                ))}
              </ul>
            </div>
            <div className="ad-card">
              <div className="ad-list-label">關係裡的表達與回應</div>
              {relationshipScene ? (
                <aside className="ad-narrative-scene ad-narrative-scene-inline ad-narrative-scene-leading" aria-label="一個可能的關係畫面">
                  <span className="ad-narrative-scene-kicker">一個可能的畫面</span>
                  <h3>{relationshipScene.label}</h3>
                  <ReportParagraphs text={relationshipScene.body} />
                </aside>
              ) : null}
              <ul className="ad-arrow-list">
                {relationshipContent.bullets.map((item) => (
                  <li key={item.label}><strong className="ad-strong-label">{item.label}</strong><ReportParagraphs text={item.body} /></li>
                ))}
              </ul>
            </div>
          </div>
          {suppressedSideText ? (
            <div className="ad-suppressed-card">
              <div className="ad-suppressed-label">另一個還沒說出口的需要</div>
              <ReportParagraphs className="ad-suppressed-body" text={suppressedSideText} />
            </div>
          ) : null}
          <p className="ad-reflect">如果有一句話一直沒說出口，你希望在什麼樣的場合被聽見？</p>
        </div>

        {/* ── 07: SOUL REFLECTION ──────────────────────────────── */}
        <div id="ch-07" className="atlas-report-section ad-reveal">
          <p className="ad-section-kicker">07 · Taste Pairing</p>
          <h2 className="ad-section-title">{dessertName}</h2>
          <p className="ad-section-lead">甜點配對是 Kiwimu 的品牌敘事，不是心理測量結論。品項資料同步月島菜單；實際供應、規格與價格以菜單頁為準。</p>
          <div className="ad-grid-2">
            <div>
              <div className="ad-card ad-dessert-card ad-mb-8">
                <DessertPhoto
                  src={dessertImageUrl}
                  name={dessertName}
                  fullType={fullType}
                  loading={dessertLoadStatus === 'loading'}
                  unavailable={dessertLoadStatus === 'unavailable'}
                  onRetry={() => {
                    setDessertContract(null);
                    setDessertLoadStatus('loading');
                    setDessertRefresh(attempt => attempt + 1);
                  }}
                />
                <ReportParagraphs className="ad-body-15 ad-mb-12" text={dessertDescription} />
                {dessertNarrative ? (
                  <div className="ad-pairing-card">
                    <div className="ad-pairing-label">品牌敘事 · 非商品說明</div>
                    <ReportParagraphs className="ad-pairing-body" text={dessertNarrative} />
                  </div>
                ) : null}
                <p className="ad-dessert-meta-note">{dessertSourceSummary}</p>
                <a
                  href={tasteMenuUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="ad-btn-ghost"
                  onClick={() => trackDessertOrderClick(resultData.id, variant, {
                    entrySurface: 'v2_report_taste', url: tasteMenuUrl, unlockType: readerUnlockType,
                  })}
                >
                  到月島菜單看看 ↗
                </a>
              </div>
            </div>
            <div>
              {abyssalContent.map((q, idx) => (
                <div key={q.title} className="ad-abyssal-card">
                  <div className="ad-abyssal-index">留給自己 0{idx + 1} · {q.title}</div>
                  <ReportParagraphs className="ad-abyssal-body" text={q.body} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── CARRY / IMPORTANT ────────────────────────────────── */}
        <div id="ch-08" className="ad-carry-section ad-reveal">
          <h2 className="ad-carry-eyebrow">帶走的字</h2>
          <p className="ad-carry-frame">這份報告讀到這裡，你帶走的不是一個分類，而是一種認識自己的角度。</p>
          <ReportParagraphs className="ad-carry-body" text={carryFull} />
          {importantQuote ? (
            <div className="ad-carry-quote ad-bookmark-card">
              <div className="ad-bookmark-head">
                <span className="ad-bookmark-code">{fullType} · {coverTitle}</span>
                <span className="ad-bookmark-mark" aria-hidden="true">BOOKMARK</span>
              </div>
              <p className="ad-carry-quote-text">{importantQuote}</p>
              <div className="ad-bookmark-actions">
                <button type="button" className="ad-btn-ghost" onClick={handleDownloadBookmark}>
                  下載金句書籤卡 ↓
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* ── FOOTER ───────────────────────────────────────────── */}
        <div className="atlas-report-footer ad-reveal">
          <p className="ad-footer-title">讓這次閱讀，回到生活。</p>
          <p className="ad-footer-sub">{dessertName} · 這次敘事的味覺提案</p>
          <div className="ad-btn-row">
            <a
              href={dessertOrderUrl}
              target="_blank"
              rel="noreferrer"
              className="ad-btn-primary"
              onClick={() => trackDessertOrderClick(resultData.id, variant, {
                entrySurface: 'v2_report_dessert', url: dessertOrderUrl, unlockType: readerUnlockType,
              })}
            >
              查看月島甜點 ↗
            </a>
            <button type="button" className="ad-btn-ghost" onClick={handleShareStory}>
              複製報告連結
            </button>
            <a
              href={passportUrl}
              target="_blank"
              rel="noreferrer"
              className="ad-btn-ghost"
              onClick={() => trackButtonClick('v2_footer_to_passport', 'v2_footer', passportUrl)}
            >
              回護照看今日任務 ↗
            </a>
          </div>
        </div>
        </>
      )}

      {reportMessage && canReadReport ? <p className="atlas-report-feedback" role="status">{reportMessage}</p> : null}

      {fullType ? <V2TypeLinks fullType={fullType} showQuizCta={!knownType && !recordedBundle && !canReadReport} /> : null}

      {/* ── DEV STRIP ────────────────────────────────────────── */}
      {IS_DEV ? (
        <section className="v2-dev-strip ad-mt-32">
          <div>
            <p className="v2-label">LOCAL DEBUG</p>
            <p>source={source} · mbti={fullType} · entitlement={isUnlocked ? 'unlocked' : 'locked'}</p>
          </div>
          <div className="v2-dev-actions">
            {isUnlocked ? (
              <button type="button" className="kiwimu-btn" onClick={() => window.print()}>
                列印目前頁面
              </button>
            ) : null}
            {isLocalPreview ? (
              <button type="button" className="kiwimu-btn" onClick={handleResetPreview}>
                重置預覽鎖定
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      </div>{/* /ad-page */}
    </div>
  );
}
