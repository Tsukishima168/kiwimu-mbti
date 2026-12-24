// Deployment trigger: 2026-01-27-moon-island
import React, { Suspense, lazy, useState, useEffect } from 'react';
import { sessionCache } from './utils/sessionCache';
import { PENDING_RUN_KEY, parsePendingRun } from './utils/pendingRun';
import { AppUser, Option, MbtiResultData, Score } from './types';
import { getAuthSupabaseClient, restoreAuthSessionFromUrl, toAppUser, signOutSupabase, trackSsoEvent } from './utils/supabaseAuthBridge';
import { useCloudSync } from './hooks/useCloudSync';
import { calculateResults, getVariant } from './utils/logic';
import { getResultData, QUESTIONS } from './constants';
import { loadResultData } from './utils/dataLoader';
import Intro from './components/Intro';
import Quiz from './components/Quiz';
import Loading from './components/Loading';
import Manifesto from './components/Manifesto';
import Login from './components/Login';
import LoginCallback from './components/LoginCallback';
import UserMenu from './components/UserMenu';
import ProfileSetupModal from './components/ProfileSetupModal';
import { trackLoginCallback, trackPageView, trackScreenEngagement, trackQuizComplete, trackUserLogin, trackLoginGateOpened, trackLoginSuccess, trackArchiveGateOpened, trackArchiveView, getSessionId } from './utils/analytics';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';

const FooterLinks = () => {
  const { language } = useLanguage();
  const langSuffix = language === 'zh' ? '' : `-${language}`;
  const privacyText = language === 'en' ? 'Privacy Policy' : language === 'ja' ? 'プライバシーポリシー' : language === 'ko' ? '개인정보 보호정책' : '隱私權政策';
  const answersText = language === 'en' ? 'MBTI Answers (Chinese)' : language === 'ja' ? 'MBTI解説（中国語）' : language === 'ko' ? 'MBTI 해설(중국어)' : 'MBTI 答案中心';
  const termsText = language === 'en' ? 'Terms of Use' : language === 'ja' ? '利用規約' : language === 'ko' ? '이용 약관' : '使用者條款';

  return (
    <footer className="py-3 text-center text-xs text-gray-400">
      <a href="/answers" className="hover:text-kiwi-dark transition-colors">{answersText}</a>
      <span className="mx-2">·</span>
      <a href={`/privacy${langSuffix}.html`} target="_blank" rel="noopener" className="hover:text-kiwi-dark transition-colors">{privacyText}</a>
      <span className="mx-2">·</span>
      <a href={`/terms${langSuffix}.html`} target="_blank" rel="noopener" className="hover:text-kiwi-dark transition-colors">{termsText}</a>
    </footer>
  );
};

// 行銷像素追蹤
import { initAllPixels, trackMarketingEvent, MARKETING_EVENTS, createCustomAudience } from './utils/marketingPixels';
import { getSession, initSession, trackAction, saveUserBehavior } from './utils/userDataCollector';
import { initLiff } from './utils/liffShare';

// UTM 追蹤（新增）
import { initUTMTracking } from './utils/utmTracking';

// 第一接觸歸因 cookie（R4，五站共用契約，寫入端）
import { captureAttributionFromUrl, recordMbtiResult } from './utils/attribution';

// 推薦追蹤（新增）
import { initReferralTracking, parseReferralParams } from './utils/referralTracking';

// Moon Island 整合
import { saveMBTIToMoonIsland } from './utils/moonIslandSync';
// 測驗完成寄結果信（已登入且有 email）
import { sendResultEmail } from './utils/sendResultEmail';

import NotFound from './components/NotFound';
import DiscordLinkGate from './components/DiscordLinkGate';
import { sendDiscordNotification } from './utils/discord';
import {
  installMbtiEconomyOutboxRetry,
  prepareMbtiAttempt,
  reportMbtiCompleted,
} from './utils/economyEvents';
import { isV2Pathname, normalizeV2Pathname } from './utils/v2Routes';
import { applyRuntimeSeo } from './utils/seo';
import { hasNonTrackingQuery } from './utils/trackingQuery';
import { openPassportLogin, PASSPORT_AUTH_COMPLETE_EVENT, type PassportLoginUiOptions } from './utils/authStorage';
import { KIWIMU_CAMPAIGN_ASSETS } from './data/kiwimuVisualAssets';

const Result = lazy(() => import('./components/Result'));
const MyArchive = lazy(() => import('./components/MyArchive'));
const ExploreApp = lazy(() => import('./components/explore/ExploreApp'));
const StateTest = lazy(() => import('./pages/StateTest'));
const Today = lazy(() => import('./pages/Today'));
const ResultLegacyDump = lazy(() => import('./components/ResultLegacyDump'));
const V2App = lazy(() => import('./components/v2/V2App'));
const V2ReportLibrary = lazy(() => import('./components/v2/V2ReportLibrary'));
const V2QuizFlow = lazy(() => import('./components/v2/V2QuizFlow'));
const AnswersHub = lazy(() => import('./pages/AnswersHub'));
const AnswerArticle = lazy(() => import('./pages/AnswerArticle'));

const RouteFallback = () => (
  <div className="min-h-screen bg-kiwi-bg flex items-center justify-center text-sm text-[#4d5f2f]">
    Loading...
  </div>
);

type Stage = 'login' | 'callback' | 'intro' | 'manifesto' | 'quiz' | 'loading' | 'result' | 'archive' | 'og-render' | 'state-test' | 'today' | '404';
type PostLoginDestination = 'intro' | 'result' | 'archive';
type LoginOptions = PassportLoginUiOptions;

const ROOT_PATHS = new Set(['/', '/index.html']);
const V1_PATHS = new Set(['/quiz', '/v1']);
const POST_LOGIN_DESTINATION_KEY = 'post_login_destination';
const SITE_URL = 'https://kiwimu.com';
const DEFAULT_SOCIAL_IMAGE = KIWIMU_CAMPAIGN_ASSETS.socialFallback.src;
const DEFAULT_LOGIN_ERROR_MESSAGE = '登入視窗已關閉，請再試一次。';

const isV1Pathname = (pathname: string) =>
  Array.from(V1_PATHS).some((basePath) => pathname === basePath || pathname.startsWith(`${basePath}/`));
const isExplorePathname = (pathname: string) => pathname.startsWith('/explore') || pathname.startsWith('/state-test');
const isPublicContentPathname = (pathname: string) => pathname.startsWith('/answers');

const normalizeCanonicalPath = (pathname: string) => pathname === '/index.html' ? '/' : pathname;

const buildAbsoluteUrl = (pathname: string) => `${SITE_URL}${normalizeCanonicalPath(pathname)}`;

const getStagePath = (currentStage: Stage, pathname: string) => {
  if (currentStage === 'state-test') {
    return '/state-test';
  }

  if (isV1Pathname(pathname)) {
    if (currentStage === 'intro' || currentStage === 'manifesto' || currentStage === 'quiz') {
      return '/quiz';
    }

    if (currentStage === 'loading') {
      return '/quiz/loading';
    }

    if (currentStage === 'result') {
      return '/quiz/result';
    }

    if (currentStage === 'archive') {
      return '/quiz/archive';
    }
  }

  if (currentStage === 'intro') {
    return '/';
  }

  return `/${currentStage}`;
};

const getPostLoginPath = (destination: PostLoginDestination) => {
  if (destination === 'result') return '/quiz/result';
  if (destination === 'archive') return '/quiz/archive';
  return '/';
};

const buildV1SeoConfig = (stage: Stage, pathname: string, resultData: MbtiResultData | null, hasQuery = false) => {
  const normalizedPath = normalizeCanonicalPath(pathname);
  const onRootPath = ROOT_PATHS.has(pathname);
  const canonicalPath =
    stage === 'intro' && onRootPath
      ? '/'
      : stage === 'manifesto' && onRootPath
        ? '/'
        : normalizedPath;
  const canonical = buildAbsoluteUrl(canonicalPath);
  const defaultKeywords = '免費 MBTI 測驗,MBTI 免費,免費 16 型人格測驗,MBTI 測驗 中文,MBTI 線上測驗,Kiwimu,MBTI,16 型人格,MoonType MBTI,月島 MBTI,月島甜點,靈魂甜點,A 型 T 型,Z 世代 MBTI,台灣';
  const defaultRobots = 'noindex,nofollow';

  if (stage === 'intro' && onRootPath) {
    return {
      title: '免費 MBTI 測驗｜16 型人格 × 靈魂甜點｜Kiwimu × 月島甜點',
      description: '免費 MBTI 16 型人格測驗：40 題找到你的人格類型、A/T 變體、靈魂甜點與情緒敘事。MoonType × Kiwimu 月島甜點獨家，繁體中文／English／日本語／한국어。',
      canonical,
      image: DEFAULT_SOCIAL_IMAGE,
      keywords: defaultKeywords,
      ogType: 'website',
      robots: hasQuery ? defaultRobots : 'index,follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${canonical}#webpage`,
            name: 'Kiwimu MBTI 人格測驗',
            description: '用 MBTI 找到你的靈魂甜點與人格語言。',
            url: canonical,
            inLanguage: 'zh-TW',
          },
          {
            '@type': 'Quiz',
            '@id': `${canonical}#quiz`,
            name: 'Kiwimu MBTI 人格測驗',
            description: '40 題 MBTI 人格測驗，定位你的類型與靈魂甜點。',
            url: canonical,
            inLanguage: 'zh-TW',
          },
        ],
      },
    };
  }

  if (stage === 'result' && resultData) {
    return {
      title: `${resultData.id} 人格結果｜${resultData.title}｜Kiwimu MBTI`,
      description: `${resultData.summary} 對應靈魂甜點：${resultData.dessert.name}。`,
      canonical,
      image: resultData.characterImage || DEFAULT_SOCIAL_IMAGE,
      keywords: `${defaultKeywords},${resultData.id},${resultData.title}`,
      ogType: 'article',
      robots: defaultRobots,
    };
  }

  const fallbackMap: Record<Exclude<Stage, 'result' | 'intro'>, { title: string; description: string }> = {
    manifesto: {
      title: '開始你的免費 MBTI 測驗｜Kiwimu 靈魂甜點前言',
      description: '在開始免費 MBTI 16 型人格測驗前，先讀懂 Kiwimu 想用人格與甜點說的那句話。',
    },
    quiz: {
      title: '免費 MBTI 測驗進行中｜Kiwimu 16 型人格 40 題',
      description: '40 題免費 MBTI 16 型人格測驗進行中，正在定位你的類型、A/T 變體與靈魂甜點。',
    },
    loading: {
      title: 'Kiwimu 正在整理你的結果',
      description: 'Kiwimu 正在把你的作答節奏整理成 MBTI 結果與靈魂甜點。',
    },
    archive: {
      title: 'Kiwimu 測驗存檔｜我的人格檔案',
      description: '登入後查看你在 Kiwimu 留下的人格檔案與測驗記錄。',
    },
    login: {
      title: 'Kiwimu 登入中',
      description: '登入 Kiwimu，儲存你的測驗結果與人格檔案。',
    },
    callback: {
      title: 'Kiwimu 登入回應中',
      description: 'Kiwimu 正在完成登入流程。',
    },
    'og-render': {
      title: 'Kiwimu 結果預覽',
      description: 'Kiwimu MBTI 結果分享預覽。',
    },
    'state-test': {
      title: 'Kiwimu State Test',
      description: 'Kiwimu 狀態測試頁。',
    },
    today: {
      title: 'Kiwimu Today',
      description: 'Kiwimu 今日狀態頁。',
    },
    '404': {
      title: '找不到這個頁面｜Kiwimu',
      description: '這個 Kiwimu 頁面不存在，返回首頁重新開始。',
    },
  };

  const fallback = stage === 'intro'
    ? {
        title: 'Kiwimu MBTI 人格測驗',
        description: '用 MBTI 找到你的靈魂甜點與人格語言。',
      }
    : stage === 'result'
      ? {
          title: 'Kiwimu 結果頁',
          description: 'Kiwimu 正在整理你的 MBTI 結果。',
        }
      : fallbackMap[stage];

  return {
    title: fallback.title,
    description: fallback.description,
    canonical,
    image: DEFAULT_SOCIAL_IMAGE,
    keywords: defaultKeywords,
    ogType: 'website',
    robots: defaultRobots,
  };
};

const replaceRoute = (pathname: string) => {
  if (window.location.pathname === pathname) return;
  window.history.replaceState({}, '', pathname);
};

const App: React.FC = () => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [stage, setStage] = useState<Stage>('intro');
  const [resultData, setResultData] = useState<MbtiResultData | null>(null);
  const [scores, setScores] = useState<Score | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showSaveToast, setShowSaveToast] = useState<{ show: boolean; success: boolean; message: string }>({ show: false, success: true, message: '' });
  // 是否為分享連結瀏覽模式（?r=INFP-A）
  const [isSharedView, setIsSharedView] = useState(false);

  // 【新增】測試模式狀態
  const [showTestPanel, setShowTestPanel] = useState(false);
  const lastSessionRestoreUidRef = React.useRef<string | null>(null);

  const shouldSyncV1 = ROOT_PATHS.has(window.location.pathname) || isV1Pathname(window.location.pathname);
  const { saveCompletedTest, saveToCloud } = useCloudSync(shouldSyncV1 && !user?.isAnonymous ? user : null);

  const showLoginError = (message: string) => {
    setShowSaveToast({ show: true, success: false, message });
    window.setTimeout(() => setShowSaveToast({ show: false, success: true, message: '' }), 4500);
  };

  const applyRouteFromLocation = (hasSavedResult: boolean) => {
    const rParam = new URLSearchParams(window.location.search).get('r');
    if (rParam && !hasSavedResult) {
      const shareMatch = rParam.match(/^([A-Z]{4})-([AT])$/);
      if (shareMatch) {
        const [, sharedType, sharedSuffix] = shareMatch;
        const sharedData = getResultData(sharedType);
        setResultData(sharedData);
        setScores({
          E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0,
          A: sharedSuffix === 'A' ? 8 : 0,
          Turbulent: sharedSuffix === 'T' ? 8 : 0
        });
        setIsSharedView(true);
        setStage('result');
        return;
      }
    }

    if (window.location.pathname.includes('callback') || window.location.search.includes('code=')) {
      setStage('callback');
      return;
    }

    const ogMatch = window.location.pathname.match(/\/result\/([A-Z]+-[AT])\/og-render/);
    if (ogMatch && ogMatch[1]) {
      const [type, suffix] = ogMatch[1].split('-');
      const data = getResultData(type);
      setResultData(data);
      setScores({
        E: 0, I: 0,
        S: 0, N: 0,
        T: 0, F: 0,
        J: 0, P: 0,
        A: suffix === 'A' ? 1 : 0,
        Turbulent: suffix === 'T' ? 1 : 0
      });
      setStage('og-render');
      return;
    }

    const pathname = window.location.pathname;
    if (isV2Pathname(pathname) || pathname.startsWith('/explore') || pathname.startsWith('/state-test') || isPublicContentPathname(pathname)) {
      return; // handled by top-level render guard
    }
    if (pathname === '/quiz') {
      setStage('quiz');
      return;
    }
    if (pathname === '/quiz/result') {
      if (hasSavedResult) {
        setStage('result');
      } else {
        replaceRoute('/quiz');
        setStage('intro');
      }
      return;
    }
    if (pathname === '/quiz/archive') {
      setStage('archive');
      return;
    }
    if (pathname !== '/' && pathname !== '/index.html') {
      setStage('404');
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(false);

      // 初始化行銷像素
      initAllPixels();

      // 初始化用戶 Session
      initSession();

      // 【新增】初始化 UTM 追蹤
      initUTMTracking();

      // 【新增】第一接觸歸因 cookie（R4：外部 UTM 首次接觸 + 站內 from 覆寫）
      captureAttributionFromUrl();

      // 【新增】初始化推薦追蹤
      initReferralTracking();

      // 初始化 LIFF
      initLiff();

      // 追蹤頁面進入
      trackMarketingEvent(MARKETING_EVENTS.PAGE_VIEW);
      trackAction('app_init', { timestamp: Date.now() });

      // 僅限本機開發模式開啟測試面板（正式站不對外暴露）
      if (import.meta.env.DEV) {
        const params = new URLSearchParams(window.location.search);
        if (params.get('test') === 'true') {
          setShowTestPanel(true);
        }
      }

      // referral tracking (Firebase-based, skipped during Supabase migration)
      parseReferralParams();
    };
    init();
  }, []);

  useEffect(() => installMbtiEconomyOutboxRetry(), []);

  // 測試模式快捷鍵（Ctrl+Shift+T）：僅本機開發模式啟用
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'T') {
        e.preventDefault();
        setShowTestPanel(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  useEffect(() => {
    // Profile setup prompt: show when user is logged in but has no displayName
    if (!loading) {
      if (user && !user.displayName) {
        setShowProfileSetup(true);
      } else {
        setShowProfileSetup(false);
      }
    }
  }, [user, loading]);

  useEffect(() => {
    const supabase = getAuthSupabaseClient();
    let active = true;

    if (!supabase) {
      // No auth client — restore any saved quiz result and proceed
      const savedResult = sessionCache.getItem('last_quiz_result');
      const savedScores = sessionCache.getItem('last_quiz_scores');
      if (savedResult && savedScores) {
        setResultData(JSON.parse(savedResult));
        setScores(JSON.parse(savedScores));
        const currentStage = sessionCache.getItem('flow_stage');
        if (currentStage) setStage(currentStage as Stage);
      }
      applyRouteFromLocation(Boolean(savedResult));
      setLoadingAuth(false);
      return;
    }

    const handleSession = (supabaseUser: import('@supabase/supabase-js').User | null) => {
      const pathname = window.location.pathname;
      const isV1Route = isV1Pathname(pathname);
      const postLoginDestination = sessionCache.getItem(POST_LOGIN_DESTINATION_KEY) as PostLoginDestination | null;

      if (supabaseUser) {
        const appUser = toAppUser(supabaseUser);
        setUser(appUser);
        if (lastSessionRestoreUidRef.current !== appUser.uid) {
          lastSessionRestoreUidRef.current = appUser.uid;
          trackSsoEvent('session_restored', { provider: appUser.providerData[0]?.providerId });
        }
      } else {
        setUser(null);
        lastSessionRestoreUidRef.current = null;
      }

      const savedResult = sessionCache.getItem('last_quiz_result');
      const savedScores = sessionCache.getItem('last_quiz_scores');
      const currentStage = sessionCache.getItem('flow_stage');
      const isResultRoute = pathname === '/quiz/result';
      const isArchiveRoute = pathname === '/quiz/archive';

      // P1 Fix: check saved post-login restore state outside isV1Route gate
      // so applyRouteFromLocation can't overwrite stage back to 'callback'.
      // Also handles Discord-only flow (no quiz result).
      if (currentStage === 'login' && supabaseUser) {
        sessionCache.removeItem('flow_stage');
        sessionCache.removeItem(POST_LOGIN_DESTINATION_KEY);
        if (postLoginDestination === 'archive') {
          replaceRoute(getPostLoginPath('archive'));
          setStage('archive');
        } else if (savedResult && savedScores) {
          const restoredResult = JSON.parse(savedResult);
          const restoredScores = JSON.parse(savedScores);
          setResultData(restoredResult);
          setScores(restoredScores);
          replaceRoute(getPostLoginPath('result'));
          trackAction('report_unlock_success', {
            path: pathname,
            mbtiType: restoredResult.id,
            sessionId: getSession(),
          });
          setStage('result');
        } else {
          // Discord-only login — DiscordLinkGate overlay reads discord_link_state
          // from sessionStorage and renders on top of intro
          replaceRoute(getPostLoginPath('intro'));
          setStage('intro');
        }
        setLoadingAuth(false);
        return;
      }

      // Archive/login CTA can intentionally restore the last result view after OAuth.
      if (currentStage === 'result' && supabaseUser && savedResult && savedScores) {
        sessionCache.removeItem('flow_stage');
        sessionCache.removeItem(POST_LOGIN_DESTINATION_KEY);
        setResultData(JSON.parse(savedResult));
        setScores(JSON.parse(savedScores));
        replaceRoute(getPostLoginPath('result'));
        setStage('result');
        setLoadingAuth(false);
        return;
      }

      if (isArchiveRoute && supabaseUser) {
        setStage('archive');
        setLoadingAuth(false);
        return;
      }

      if (isArchiveRoute && !supabaseUser) {
        replaceRoute('/');
        setStage('intro');
        setLoadingAuth(false);
        return;
      }

      if (isResultRoute && savedResult && savedScores) {
        setResultData(JSON.parse(savedResult));
        setScores(JSON.parse(savedScores));
        setStage('result');
        setLoadingAuth(false);
        return;
      }

      if (savedResult && savedScores && isV1Route) {
        setResultData(JSON.parse(savedResult));
        setScores(JSON.parse(savedScores));
        if (currentStage) {
          setStage(currentStage as Stage);
        }
      }

      applyRouteFromLocation(Boolean(savedResult));
      setLoadingAuth(false);
    };

    // Count one fresh sign-in per account, whichever signal arrives first.
    const recordFreshLogin = (supabaseUser: import('@supabase/supabase-js').User) => {
      if (lastSessionRestoreUidRef.current === supabaseUser.id) return;
      // A fresh sign-in is not also a restored session.
      lastSessionRestoreUidRef.current = supabaseUser.id;
      const appUser = toAppUser(supabaseUser);
      const provider = supabaseUser.app_metadata?.provider || 'google';
      trackUserLogin('google', appUser.uid);
      trackLoginCallback('success', 'google', {
        provider,
        path: window.location.pathname,
        previous_stage: sessionCache.getItem('flow_stage') || 'unknown',
      });
      trackMarketingEvent(MARKETING_EVENTS.LOGIN);
      trackAction('login', { provider });
      trackAction('login_success', {
        provider,
        path: window.location.pathname,
        sessionId: getSession(),
      });
      trackLoginSuccess({
        from_stage: sessionCache.getItem('login_origin_stage') || 'unknown',
        restore_destination: sessionCache.getItem(POST_LOGIN_DESTINATION_KEY) || 'intro',
        had_result_before_login: Boolean(sessionCache.getItem('last_quiz_result')),
        provider,
        session_id: getSessionId(),
      });
      trackSsoEvent('login_success', { provider, path: window.location.pathname });
    };

    // Listen for auth changes (login / logout / token refresh)
    // P2 Fix: fire login analytics on fresh OAuth return (flow_stage=login present)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_IN' && session?.user && sessionCache.getItem('flow_stage') === 'login') {
        recordFreshLogin(session.user);
      }
      handleSession(session?.user ?? null);
    });

    // The popup signs in on Passport's origin, so this tab may never get SIGNED_IN.
    const handlePassportAuthComplete = () => {
      void supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        if (data.session?.user) recordFreshLogin(data.session.user);
        handleSession(data.session?.user ?? null);
      });
    };
    window.addEventListener(PASSPORT_AUTH_COMPLETE_EVENT, handlePassportAuthComplete);

    void (async () => {
      const restore = await restoreAuthSessionFromUrl();
      if (!active) return;

      // Skip getSession if we just exchanged a PKCE code — onAuthStateChange
      // already fired handleSession via exchangeCodeForSession.
      if (!restore.handled) {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        handleSession(data.session?.user ?? null);
      }
    })();

    return () => {
      active = false;
      window.removeEventListener(PASSPORT_AUTH_COMPLETE_EVENT, handlePassportAuthComplete);
      subscription.unsubscribe();
    };
  }, []);

  // 各頁停留時間：切換前送出上一頁的 engagement
  const stageEnteredAtRef = React.useRef<number>(Date.now());
  const previousStageRef = React.useRef<Stage | null>(null);

  useEffect(() => {
    const pathname = window.location.pathname;
    if (isV2Pathname(pathname) || isExplorePathname(pathname) || isPublicContentPathname(pathname)) {
      return;
    }

    applyRuntimeSeo(buildV1SeoConfig(stage, pathname, resultData, hasNonTrackingQuery(window.location.search)));
  }, [resultData, stage]);

  useEffect(() => {
    if (isV2Pathname(window.location.pathname) || isPublicContentPathname(window.location.pathname)) {
      return;
    }

    const now = Date.now();
    const prev = previousStageRef.current;
    const enteredAt = stageEnteredAtRef.current;
    const pathname = window.location.pathname;
    if (isExplorePathname(pathname)) {
      return;
    }

    if (prev != null && prev !== stage) {
      const seconds = Math.round((now - enteredAt) / 1000);
      trackScreenEngagement(getStagePath(prev, pathname), seconds);
    }

    previousStageRef.current = stage;
    stageEnteredAtRef.current = now;
    window.scrollTo(0, 0);

    trackPageView(getStagePath(stage, pathname));
  }, [stage]);

  const goToManifesto = () => {
    trackAction('view_manifesto'); // 【新增】追蹤查看宣言
    setStage('manifesto');
  };

  const startQuiz = () => {
    // 【新增】追蹤開始測驗
    trackMarketingEvent(MARKETING_EVENTS.START_QUIZ);
    trackAction('start_quiz');
    void prepareMbtiAttempt('v1-40');

    setStage('quiz');
  };

  const handleQuizComplete = async (answers: Option[]) => {
    const { type, scores } = calculateResults(answers);
    const variant = getVariant(scores);

    // 優先從 Supabase 載入，fallback 到 constants
    const data = await loadResultData(type, variant) || getResultData(type, variant);

    setIsSharedView(false);
    setScores(scores);
    setResultData(data);
    const resultCached = sessionCache.setItem('last_quiz_result', JSON.stringify(data));
    const scoresCached = sessionCache.setItem('last_quiz_scores', JSON.stringify(scores));
    const localResultSaved = resultCached && scoresCached;

    // Track Completion (現有的 GA4)
    trackQuizComplete(type, 0, user?.uid || undefined);

    // 【新增】R4：測驗結果覆寫 kw_attr cookie 的 mbti/mbti_ts（五站共用歸因契約）
    recordMbtiResult(`${type}-${variant}`);

    // Notify Discord (Always, regardless of user login status)
    void sendDiscordNotification(type, variant, 'zh', user?.uid, {
      funnel: 'v1',
      stage: 'result',
      source: isV1Pathname(window.location.pathname) ? 'quiz_route' : 'home_route',
      path: window.location.pathname,
      sessionId: getSession(),
      isLoggedIn: Boolean(user && !user.isAnonymous),
    });

    trackSsoEvent('quiz_completed', { mbti_type: type, variant });

    // Economy v2 only receives answer indices and a tracking UUID. Identity is
    // verified from the shared Supabase JWT and all eligibility lives on server.
    void reportMbtiCompleted({
      answers,
      questionBank: QUESTIONS,
      quizVersion: 'v1-40',
    }).then(result => {
      trackAction('economy_mbti_completed', {
        code: result?.code || 'UNAVAILABLE',
        quizVersion: 'v1-40',
      });
    });

    // 【新增】追蹤行銷轉換事件
    trackMarketingEvent(MARKETING_EVENTS.COMPLETE_QUIZ, {
      mbtiType: type,
      variant: variant,
      value: 100 // 虛擬轉換價值，可依需求調整
    });

    // 【新增】建立自訂受眾（用於再行銷）
    createCustomAudience(type, variant);

    // 【新增】記錄用戶行為
    trackAction('complete_quiz', { mbtiType: type, variant });
    trackAction('v1_complete', { mbtiType: type, variant });

    setStage('loading');

    if (!localResultSaved) {
      setShowSaveToast({ show: true, success: false, message: '瀏覽器無法暫存這次結果。請先保留此頁，重新整理可能無法找回。' });
      setTimeout(() => setShowSaveToast({ show: false, success: true, message: '' }), 4500);
    }

    // 還沒存進帳號的結果先記著，登入後再補存（保存成功就清掉）
    if (!user || user.isAnonymous) sessionCache.setItem(PENDING_RUN_KEY, JSON.stringify({ type, variant, scores }));
    else sessionCache.removeItem(PENDING_RUN_KEY);

    // Save to cloud in background - don't block UI
    if (user && !user.isAnonymous) {
      saveCompletedTest(type, variant, scores)
        .then(runId => {
          if (!runId) sessionCache.setItem(PENDING_RUN_KEY, JSON.stringify({ type, variant, scores, uid: user.uid }));
          setShowSaveToast({
            show: true,
            success: Boolean(runId),
            message: runId
              ? '你的靈魂甜點配方已封存於 Kiwimu 宇宙 ✦'
              : localResultSaved ? '結果已暫存在此裝置，雲端尚未保存；請稍後再試。' : '結果目前只留在此頁，雲端尚未保存；重新整理前請稍後再試。',
          });
          setTimeout(() => setShowSaveToast({ show: false, success: true, message: '' }), runId ? 3500 : 4500);
        })
        .catch(err => {
          console.error('Failed to save test results:', err);
          setShowSaveToast({ show: true, success: false, message: localResultSaved ? '結果已暫存在此裝置，雲端尚未保存；請稍後再試。' : '結果目前只留在此頁，雲端尚未保存；重新整理前請稍後再試。' });
          setTimeout(() => setShowSaveToast({ show: false, success: true, message: '' }), 4500);
        });

      // 儲存用戶行為資料到 Firebase
      saveUserBehavior(user.uid, type, variant).catch(console.error);

      // referral conversion tracking skipped (Firebase db removed)

      // 【新增】同步 MBTI 結果到月島品牌資料庫
      const userEmail = user.email || user.providerData[0]?.email;
      if (userEmail) {
        saveMBTIToMoonIsland(
          userEmail,
          type,
          user.displayName || undefined,
          user.photoURL || undefined
        ).catch(err => console.error('Failed to sync to Moon Island:', err));

        // 【新增】測驗完成後寄結果信（僅已登入且有 email）
        sendResultEmail(userEmail, type, variant, {
          title: data.title,
          summary: data.summary,
          dessert: data.dessert,
        }).catch(() => { });
      } else {
        console.warn('⚠️ User email not available, skipping Moon Island sync');
      }
    }
  };

  // 未登入時做完測驗，之後在同一個分頁登入：把那次結果存進帳號
  useEffect(() => {
    if (!user || user.isAnonymous || !shouldSyncV1) return;
    const pending = parsePendingRun(sessionCache.getItem(PENDING_RUN_KEY), user.uid);
    if (!pending) {
      sessionCache.removeItem(PENDING_RUN_KEY);
      return;
    }
    // 先拿掉再存，避免畫面重整或重複觸發時存兩次；失敗再放回去
    const raw = JSON.stringify(pending);
    sessionCache.removeItem(PENDING_RUN_KEY);
    void saveCompletedTest(pending.type, pending.variant, pending.scores).then(runId => {
      if (!runId && !sessionCache.getItem(PENDING_RUN_KEY)) sessionCache.setItem(PENDING_RUN_KEY, raw);
      setShowSaveToast({
        show: true,
        success: Boolean(runId),
        message: runId ? '你的靈魂甜點配方已封存於 Kiwimu 宇宙 ✦' : '結果已暫存在此裝置，雲端尚未保存；請稍後再試。',
      });
      window.setTimeout(() => setShowSaveToast({ show: false, success: true, message: '' }), runId ? 3500 : 4500);
    });
  }, [user?.uid, shouldSyncV1]);

  const handleLoadingFinished = () => {
    // 【新增】追蹤查看結果
    if (resultData) {
      trackMarketingEvent(MARKETING_EVENTS.VIEW_RESULT, {
        mbtiType: resultData.id,
      });
      trackAction('view_result', { mbtiType: resultData.id });
    }

    replaceRoute('/quiz/result');
    setStage('result');

  };

  const handleRetest = () => {
    // 從朋友的連結開始自己的測驗後，就不再是「看朋友的結果」
    setIsSharedView(false);
    // 【新增】追蹤重測事件
    trackMarketingEvent(MARKETING_EVENTS.RETEST);
    trackAction('retest', { previousType: resultData?.id });

    setResultData(null);
    setScores(null);
    sessionCache.removeItem('last_quiz_result');
    sessionCache.removeItem('last_quiz_scores');
    sessionCache.removeItem('flow_stage');
    sessionCache.removeItem(PENDING_RUN_KEY);

    if (!isV1Pathname(window.location.pathname)) {
      window.history.pushState({}, '', '/quiz');
    }

    setStage('intro');
  };

  const handleLogin = (options: LoginOptions = {}) => {
    // Always mark flow_stage so handleSession can return to correct stage after OAuth
    sessionCache.setItem('login_origin_stage', stage);
    sessionCache.setItem('flow_stage', 'login');
    const shouldRestoreResult = Boolean(resultData && scores && !isSharedView);
    sessionCache.setItem(POST_LOGIN_DESTINATION_KEY, shouldRestoreResult ? 'result' : 'intro');
    if (shouldRestoreResult && resultData && scores) {
      sessionCache.setItem('last_quiz_result', JSON.stringify(resultData));
      sessionCache.setItem('last_quiz_scores', JSON.stringify(scores));
    } else {
      sessionCache.removeItem('last_quiz_result');
      sessionCache.removeItem('last_quiz_scores');
    }
    // Preserve discord_link_state across OAuth redirect (URL is lost after /callback)
    const discordState = new URLSearchParams(window.location.search).get('discord_link_state');
    if (discordState) {
      sessionCache.setItem('discord_link_state', discordState);
    }
    trackAction('login_gate_opened', {
      path: window.location.pathname,
      has_result: shouldRestoreResult,
      is_shared_view: isSharedView,
      sessionId: getSession(),
    });
    trackLoginGateOpened({
      trigger: 'click',
      path: window.location.pathname,
      has_result: shouldRestoreResult,
      is_shared_view: isSharedView,
      session_id: getSessionId(),
    });
    if (options.presentation === 'screen') {
      setStage('login');
      return;
    }

    openPassportLogin({
      intent: shouldRestoreResult ? 'unlock_report' : 'login',
      onError: (detail) => {
        const message = detail.message || DEFAULT_LOGIN_ERROR_MESSAGE;
        if (options.onError) {
          options.onError(message);
        } else {
          showLoginError(message);
        }
      },
    });
  };

  const handleLogout = async () => {
    try {
      await signOutSupabase();
      setUser(null);
      sessionCache.removeItem('flow_stage');
      sessionCache.removeItem(PENDING_RUN_KEY);
      sessionCache.removeItem('login_origin_stage');
      sessionCache.removeItem(POST_LOGIN_DESTINATION_KEY);
      if (stage !== 'result') {
        replaceRoute('/');
        setStage(isV1Pathname(window.location.pathname) || ROOT_PATHS.has(window.location.pathname) ? 'intro' : 'state-test');
      }
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleViewArchive = () => {
    // 【新增】追蹤查看檔案
    trackMarketingEvent(MARKETING_EVENTS.VIEW_ARCHIVE);
    trackAction('view_archive');

    if (!user || user.isAnonymous) {
      trackArchiveGateOpened({
        has_result: Boolean(resultData),
        session_id: getSessionId(),
        mbti_type: resultData?.id,
      });
      sessionCache.setItem('flow_stage', 'login');
      sessionCache.setItem('login_origin_stage', stage);
      sessionCache.setItem(POST_LOGIN_DESTINATION_KEY, 'archive');
      if (resultData && scores) {
        sessionCache.setItem('last_quiz_result', JSON.stringify(resultData));
        sessionCache.setItem('last_quiz_scores', JSON.stringify(scores));
      }
      openPassportLogin({
        intent: 'archive',
        onError: (detail) => showLoginError(detail.message || DEFAULT_LOGIN_ERROR_MESSAGE),
      });
    } else {
      trackArchiveView({
        has_result: Boolean(resultData),
        session_id: getSessionId(),
        mbti_type: resultData?.id,
      });
      replaceRoute('/quiz/archive');
      setStage('archive');
    }
  };

  const handleBackFromArchive = () => {
    if (resultData && scores) {
      replaceRoute('/quiz/result');
      setStage('result');
    } else {
      replaceRoute('/');
      setStage(isV1Pathname(window.location.pathname) || ROOT_PATHS.has(window.location.pathname) ? 'intro' : 'state-test');
    }
  };

  const handleProfileSetupComplete = () => {
    setShowProfileSetup(false);
  };

  // 【新增】測試用：快速跳轉到結果頁面
  const jumpToResult = async (mbtiType: string) => {
    // 生成模擬分數
    const mockScores: Score = {
      E: mbtiType.includes('E') ? 70 : 30,
      I: mbtiType.includes('I') ? 70 : 30,
      S: mbtiType.includes('S') ? 65 : 35,
      N: mbtiType.includes('N') ? 65 : 35,
      T: mbtiType.includes('T') ? 60 : 40,
      F: mbtiType.includes('F') ? 60 : 40,
      J: mbtiType.includes('J') ? 55 : 45,
      P: mbtiType.includes('P') ? 55 : 45,
      A: 60,
      Turbulent: 40
    };

    // 載入結果數據
    const result = await loadResultData(mbtiType);

    setScores(mockScores);
    setResultData(result);
    setStage('result');
    setShowTestPanel(false);

    console.log(`[TEST MODE] Jumped to ${mbtiType} result page`);
  };

  // V1.5 /explore + /state-test 路由 — 完全獨立，不觸發 V1 Firebase 邏輯
  const _path = window.location.pathname;
  if (_path.startsWith('/explore') || _path.startsWith('/state-test')) {
    return (
      <LanguageProvider>
        <Suspense fallback={<RouteFallback />}>
          <ExploreApp />
        </Suspense>
      </LanguageProvider>
    );
  }

  if (_path === '/answers' || _path.startsWith('/answers/')) {
    const answerSlug = decodeURIComponent(_path.replace(/^\/answers\/?/, '').replace(/\/$/, ''));
    return (
      <Suspense fallback={<RouteFallback />}>
        {answerSlug ? <AnswerArticle slug={answerSlug} /> : <AnswersHub />}
      </Suspense>
    );
  }

  // V2 /read 路由 — 完全獨立，不觸發 V1 Firebase 邏輯
  if (isV2Pathname(_path)) {
    const normalizedV2Path = normalizeV2Pathname(_path);
    return (
      <Suspense fallback={<RouteFallback />}>
        {normalizedV2Path === '/read/library' ? <V2ReportLibrary /> : normalizedV2Path === '/read/quiz' ? <V2QuizFlow user={user} /> : <div className="v2-app"><V2App user={user} /></div>}
      </Suspense>
    );
  }

  if (loadingAuth && stage !== 'callback') {
    return <div className="min-h-screen bg-kiwi-bg flex items-center justify-center">Loading...</div>;
  }


  return (
    <LanguageProvider>
      <div className="antialiased min-h-screen bg-kiwi-bg overflow-x-hidden">
        <div className={`min-h-screen bg-kiwi-bg transition-colors duration-1000 ${stage === 'quiz' ? 'bg-[#fff5e6]' : ''} overflow-x-hidden`}>
          {stage !== 'og-render' && <DiscordLinkGate user={user} onLogin={handleLogin} />}
          {stage !== 'intro' && stage !== 'manifesto' && stage !== 'result' && stage !== 'og-render' && (
            <div className="fixed top-[calc(var(--ku-rail-height)+1.5rem)] right-6 z-50">
              <UserMenu user={user} onLogin={handleLogin} onLogout={handleLogout} />
            </div>
          )}

          {showProfileSetup && user && (
            <ProfileSetupModal
              user={user}
              onComplete={handleProfileSetupComplete}
              isOpen={showProfileSetup}
            />
          )}

          <Suspense fallback={<RouteFallback />}>
            {stage === 'callback' && <LoginCallback />}
            {stage === 'login' && <Login isUnlockMode={Boolean(resultData && scores)} />}
            {stage === 'intro' && <Intro onStart={goToManifesto} user={user} onLogin={handleLogin} onViewArchive={handleViewArchive} onLogout={handleLogout} />}
            {stage === 'manifesto' && <Manifesto onProceed={startQuiz} />}
            {stage === 'quiz' && <Quiz user={user} onComplete={handleQuizComplete} onSaveToCloud={saveToCloud} />}
            {stage === 'loading' && <Loading onFinished={handleLoadingFinished} />}
            {stage === 'result' && resultData && scores && (
              <Result
                resultData={resultData}
                rawScores={scores}
                onRetest={handleRetest}
                onOpenConsultant={() => console.log('Open consultant modal')}
                onViewArchive={handleViewArchive}
                user={user}
                onLogin={handleLogin}
                onLogout={handleLogout}
                isSharedView={isSharedView}
              />
            )}
            {stage === 'og-render' && resultData && scores && (
              <ResultLegacyDump
                resultData={resultData}
                rawScores={scores}
                onRetest={handleRetest}
                onOpenConsultant={() => console.log('Open consultant modal')}
                onViewArchive={handleViewArchive}
                user={user}
                onLogin={handleLogin}
                onLogout={handleLogout}
              />
            )}
            {stage === 'archive' && user && (
              <MyArchive key={Date.now()} user={user} onBack={handleBackFromArchive} />
            )}
            {stage === 'state-test' && <StateTest />}
            {stage === 'today' && <Today />}
            {stage === '404' && (
              <NotFound onHome={() => {
                window.history.pushState({}, '', '/'); // Reset URL
                setStage('intro');
              }} />
            )}
          </Suspense>

          {/* 底部法律連結（低調放置） */}
          {stage !== 'login' && stage !== 'callback' && (
            <FooterLinks />
          )}

          {/* Toast Notification for Save Status */}
          {showSaveToast.show && (
            <div className="fixed top-24 left-1/2 transform -translate-x-1/2 z-[200] fade-in">
              <div className={`${showSaveToast.success ? 'bg-green-600' : 'bg-orange-500'} text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3`}>
                <span className="text-sm font-medium">{showSaveToast.message}</span>
              </div>
            </div>
          )}

          {/* 【新增】測試面板 */}
          {showTestPanel && (
            <div className="fixed bottom-4 right-4 z-[300] bg-black/95 text-white p-6 rounded-lg shadow-2xl border border-white/20 max-w-md animate-slide-in">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-lg font-bold">測試模式</h3>
                  <p className="text-xs text-gray-400 mt-1">快速跳轉到結果頁面</p>
                </div>
                <button
                  onClick={() => setShowTestPanel(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 mb-4">
                {['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'].map(type => (
                  <button
                    key={type}
                    onClick={() => jumpToResult(type)}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded text-xs font-mono transition-all hover:scale-105 active:scale-95"
                  >
                    {type}
                  </button>
                ))}
              </div>

              <div className="text-xs text-gray-400 border-t border-white/10 pt-3 space-y-1">
                <p>快捷鍵：<kbd className="bg-white/10 px-2 py-1 rounded font-mono">Ctrl+Shift+T</kbd></p>
                <p>或網址加上 <code className="bg-white/10 px-1 rounded">?test=true</code></p>
              </div>
            </div>
          )}
        </div>
      </div>
    </LanguageProvider>
  );
};

export default App;
