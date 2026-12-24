
import { sessionCache } from '../utils/sessionCache';
import { dessertOrderUrl } from '../utils/dessertOrder';
import { getAuthSupabaseClient } from '../utils/supabaseAuthBridge';
import { useMemberBalance } from '../utils/useMemberBalance';
import React, { useRef, useState, useEffect } from 'react';
import type { AppUser } from '../types';
import { MbtiResultData, Score } from '../types';
import { calculatePercentages } from '../utils/logic';
import { DIMENSION_EXPLANATIONS, getResultData } from '../constants';
import { getRarityData, getRarityLabel, getRarityMessage } from '../data/rarityData';
import { getCelebrityArchetypes } from '../data/celebrityData';
import html2canvas from 'html2canvas';
import UserMenu from './UserMenu';
import { shareResultToLine } from '../utils/liffShare';
import { resultShareUrl } from '../utils/shareUrl';
import RetestConfirmDialog from './RetestConfirmDialog';
import { trackResultDownload, trackResultShare, trackButtonClick, trackResultView } from '../utils/analytics';
import { MARKETING_EVENTS, trackLINEEvent } from '../utils/marketingPixels';
import { trackOutboundClick } from '../utils/utmTracking';
import type { PassportLoginUiOptions } from '../utils/authStorage';
import { usePendingEconomyClaimUrl } from '../hooks/usePendingEconomyClaimUrl';
import { v1ResultV2OfferLine, v1ResultV2TrialNote } from '../utils/v2PromoCopy';


interface ResultProps {
  resultData: MbtiResultData;
  rawScores: Score;
  onRetest: () => void;
  onOpenConsultant: () => void;
  onViewArchive?: () => void;
  isArchiveMode?: boolean;
  user?: AppUser | null;
  onLogin?: (options?: PassportLoginUiOptions) => void;
  onLogout?: () => void;
  isSharedView?: boolean;
}

type UnlockEntryPoint = 'locked_section' | 'floating_banner';

const ALL_TYPES = ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP', 'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'];

const SOUL_ANCHOR_MAP: Record<string, any> = {
  INTJ: { name: "北海道經典巴斯克", series: "巴斯克", quad: "經典", alt: ["檸檬巴斯克", "鹹蛋黃巴斯克"], drinkA: "美式咖啡", drinkT: "經典拿鐵", hook: "極致的濃度直達靈魂核心，是理智與感官的完美角力。" },
  INTP: { name: "檸檬柚子千層蛋糕", series: "千層", quad: "亮色", alt: ["蜜香紅茶千層", "十勝水果派對千層"], drinkA: "日本柚子美式", drinkT: "薄荷茶", hook: "結構細膩且層次分明，適合在深度思考中尋求一絲清亮。" },
  ENTJ: { name: "奶酒提拉米蘇", series: "提拉米蘇", quad: "深色", alt: ["經典提拉米蘇", "抹茶提拉米蘇"], drinkA: "美式咖啡", drinkT: "焙茶拿鐵", hook: "微醺的權力展演，苦甜之間盡是掌控局勢的餘韻。" },
  ENTP: { name: "柚子蘋果提拉米蘇", series: "提拉米蘇", quad: "亮色", alt: ["奶酒提拉米蘇", "抹茶提拉米蘇"], drinkA: "日本柚子美式", drinkT: "烤布丁拿鐵", hook: "打破常規的驚喜風味，在每一次味覺挑戰中看見邊界。" },
  INFJ: { name: "蜜香紅茶千層", series: "千層", quad: "深色", alt: ["檸檬柚子千層蛋糕", "經典十勝原味千層"], drinkA: "博士茶", drinkT: "抹茶拿鐵", hook: "沉穩的茶韻撫平外界的嘈雜，帶你潛入最深的內在宇宙。" },
  INFP: { name: "焦糖烤布丁戚風", series: "戚風", quad: "暖色", alt: ["檸檬蘋果戚風蛋糕", "莓果戚風蛋糕"], drinkA: "博士茶", drinkT: "花草茶", hook: "輕盈柔軟的著陸點，在銳利的世界裡提供一場溫柔的安放。" },
  ENFJ: { name: "摩卡焦糖提拉米蘇", series: "提拉米蘇", quad: "深色", alt: ["奶酒提拉米蘇", "柚子蘋果提拉米蘇"], drinkA: "西西里美式", drinkT: "抹茶拿鐵", hook: "提拉米蘇的義文是「帶我向上」——你天生就是讓人感到被托舉的引力核心。" },
  ENFP: { name: "十勝水果派對千層", series: "千層", quad: "果香", alt: ["檸檬柚子千層蛋糕", "蜜香紅茶千層"], drinkA: "日本柚子美式", drinkT: "花草茶", hook: "層次繽紛且富有生命力，裝滿奇奇怪怪且閃亮的靈感碎片。" },
  ISTJ: { name: "經典十勝原味千層", series: "千層", quad: "經典", alt: ["巧克力布朗尼千層", "蜜香紅茶千層"], drinkA: "美式咖啡", drinkT: "經典拿鐵", hook: "結構的絕對精準與對承諾的執著，最值得信賴的味覺基石。" },
  ISFJ: { name: "經典烤布丁", series: "單品", quad: "經典", alt: ["本口味目前為最佳配對"], drinkA: "蕎麥茶", drinkT: "烤布丁拿鐵", hook: "安全感的終極錨點，最純粹、最直接的溫柔安撫與回歸。" },
  ESTJ: { name: "鹹蛋黃巴斯克", series: "巴斯克", quad: "深色", alt: ["北海道經典巴斯克", "檸檬巴斯克"], drinkA: "美式咖啡", drinkT: "焙茶拿鐵", hook: "鋼鐵意志與濃郁核心的結合，穩健中帶有不容忽視的力量。" },
  ESFJ: { name: "莓果戚風蛋糕", series: "戚風", quad: "果香", alt: ["綜合水果戚風蛋糕", "檸檬蘋果戚風蛋糕"], drinkA: "日本柚子美式", drinkT: "經典拿鐵", hook: "溫和友善的包覆感，與摯愛分享這份純粹快樂的本質。" },
  ISTP: { name: "經典提拉米蘇", series: "提拉米蘇", quad: "經典", alt: ["抹茶提拉米蘇", "柚子蘋果提拉米蘇"], drinkA: "美式咖啡", drinkT: "焙茶拿鐵", hook: "冷靜大膽的口感平衡，無需多言的硬派實力展現。" },
  ISFP: { name: "抹茶提拉米蘇", series: "提拉米蘇", quad: "深色", alt: ["經典提拉米蘇", "奶酒提拉米蘇"], drinkA: "日本柚子美式", drinkT: "花草茶", hook: "細膩美感的微苦回甘，用最溫柔的方式對抗世界的喧囂。" },
  ESTP: { name: "巧克力布朗尼千層", series: "千層", quad: "深色", alt: ["經典十勝原味千層", "蜜香紅茶千層"], drinkA: "西西里美式", drinkT: "焙茶拿鐵", hook: "極致感官的爆發體驗，追求速度與最直白的生命熱情。" },
  ESFP: { name: "檸檬巴斯克", series: "巴斯克", quad: "亮色", alt: ["北海道經典巴斯克", "鹹蛋黃巴斯克"], drinkA: "日本柚子美式", drinkT: "烤布丁拿鐵", hook: "帶著焦糖外殼登場，酸亮得不留退路——你出現的地方，就是全場最亮的角落。" }
};

const MENU_DATA = {
  desserts: [
    { title: "提拉米蘇系列", items: ["經典提拉米蘇", "摩卡焦糖提拉米蘇", "抹茶提拉米蘇", "柚子蘋果提拉米蘇", "奶酒提拉米蘇"], desc: "苦甜平衡與大人感，收斂但有餘韻。" },
    { title: "戚風蛋糕系列", items: ["北海道十勝戚風蛋糕", "檸檬蘋果戚風蛋糕", "莓果戚風蛋糕", "焦糖烤布丁戚風", "綜合水果戚風蛋糕"], desc: "輕盈柔軟的著陸點，讓情緒慢慢回到穩定。" },
    { title: "千層蛋糕系列", items: ["經典十勝原味千層", "巧克力布朗尼千層", "特濃宇治抹茶千層", "格雷伯爵奶蓋千層", "檸檬柚子千層蛋糕", "蜜香紅茶千層", "特濃靜岡焙茶千層", "十勝水果派對千層"], desc: "層次與結構，適合需要清醒與比較的人。" },
    { title: "巴斯克系列", items: ["北海道經典巴斯克", "檸檬巴斯克", "鹹蛋黃巴斯克"], desc: "高濃度直達核心，安靜但有壓迫感。" },
    { title: "單品", items: ["經典烤布丁"], desc: "安全感錨點，最直接的安撫與回歸。" }
  ],
  drinks: [
    { title: "美式系", items: ["美式咖啡", "西西里美式", "日本柚子美式"], imageUrl: "https://res.cloudinary.com/dvizdsv4m/image/upload/v1767872296/Americano_ypoftv.webp" },
    { title: "拿鐵系", items: ["經典拿鐵", "烤布丁拿鐵", "抹茶拿鐵", "焙茶拿鐵"], imageUrl: "https://res.cloudinary.com/dvizdsv4m/image/upload/v1767872211/Latta_nklym6.webp" },
    { title: "茶系", items: ["花草茶", "博士茶", "薄荷茶", "蕎麥茶"], imageUrl: "https://res.cloudinary.com/dvizdsv4m/image/upload/v1767872296/Tea_cioupy.webp" }
  ]
};

const LINE_STICKER_SHOP_URL = 'https://store.line.me/stickershop/product/33314326/zh-Hant';
const V2_NOTIFY_URL = 'https://line.me/R/ti/p/@kiwimu';
const KOFI_URL = 'https://ko-fi.com/kiwimu';

/* IG Story dimension label map — 3 trait pillars per MBTI type */
const IG_STORY_DIMENSION_MAP: Record<string, { zh: string; en: string }> = {
  INTJ: { zh: "策略 · 遠見 · 意志力",    en: "Strategy · Vision · Willpower" },
  INTP: { zh: "解構 · 洞察 · 純粹理性",  en: "Analysis · Insight · Pure Reason" },
  ENTJ: { zh: "野心 · 執行力 · 支配感",  en: "Ambition · Drive · Command" },
  ENTP: { zh: "創新 · 辯證 · 可能性",    en: "Innovation · Debate · Possibility" },
  INFJ: { zh: "直覺 · 同理 · 使命感",    en: "Intuition · Empathy · Mission" },
  INFP: { zh: "銳敏 · 卓越 · 情緒能量",  en: "Sensitivity · Excellence · Emotional Resonance" },
  ENFJ: { zh: "影響力 · 光輝 · 人際能量", en: "Influence · Radiance · Social Energy" },
  ENFP: { zh: "熱情 · 創意 · 自由意志",  en: "Passion · Creativity · Free Will" },
  ISTJ: { zh: "秩序 · 責任 · 精確執行",  en: "Order · Duty · Precision" },
  ISFJ: { zh: "守護 · 細膩 · 無私奉獻",  en: "Protection · Sensitivity · Selfless Care" },
  ESTJ: { zh: "效率 · 秩序 · 主導力",    en: "Efficiency · Order · Leadership" },
  ESFJ: { zh: "和諧 · 溫暖 · 社群意識",  en: "Harmony · Warmth · Community" },
  ISTP: { zh: "冷靜 · 技術 · 即戰力",    en: "Calm · Technique · Instant Action" },
  ISFP: { zh: "美感 · 敏感 · 活在當下",  en: "Aesthetics · Sensitivity · Presence" },
  ESTP: { zh: "行動 · 感官 · 即時回應",  en: "Action · Sensation · Instant Response" },
  ESFP: { zh: "表演 · 喜悅 · 感染力",    en: "Performance · Joy · Charisma" },
};

const SHARE_EDITORIAL_PALETTE = {
  ink: '#111111',
  olive: '#6F7732',
  moss: '#8F9A3A',
  limeMist: '#C3CC67',
  paper: '#F8F7F1',
  grid: 'rgba(16, 16, 16, 0.10)',
};

const extractStoryExcerpt = (text: string, maxLength = 160) => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  const sentenceMatch = normalized.match(/^(.{0,160}[。！!?])/);
  if (sentenceMatch?.[1]) {
    return sentenceMatch[1].trim();
  }

  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}…`
    : normalized;
};

const splitQuoteLines = (quote: string) => {
  const stripped = quote.replace(/[「」]/g, '').trim();
  if (!stripped) return ['quiet', 'soul'];

  const chunks = stripped
    .replace(/[，、]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (chunks.length >= 2) {
    return chunks.slice(0, 2);
  }

  const midpoint = Math.ceil(stripped.length / 2);
  return [stripped.slice(0, midpoint), stripped.slice(midpoint)];
};

const splitEditorialTitle = (title: string) => {
  const stripped = title.replace(/\s+/g, '').trim();
  if (!stripped) return ['quiet', 'soul'];
  if (stripped.length <= 3) return [stripped];
  if (stripped.length <= 6) return [stripped.slice(0, 3), stripped.slice(3)];
  return [stripped.slice(0, 3), stripped.slice(3, 6), stripped.slice(6)];
};

const SpectrumBar = ({ leftLabel, rightLabel, leftScore, rightScore, leftDesc, rightDesc }: any) => (
  <div className="mb-8 md:mb-12 border-b border-gray-200 pb-8 md:pb-12 last:border-0 text-left">
    <div className="flex justify-between items-baseline mb-3 md:mb-4">
      <span className="text-[10px] md:text-xs tracking-[0.15em] uppercase text-black font-bold">{leftLabel}</span>
      <span className="text-[10px] md:text-xs tracking-[0.15em] uppercase text-black font-bold">{rightLabel}</span>
    </div>
    <div className="relative h-[2px] bg-gray-200 w-full mb-4 md:mb-6 overflow-hidden">
      <div className="absolute top-0 left-0 h-full bg-black transition-all duration-[1.5s] ease-out" style={{ width: `${leftScore}%` }} />
      <div className="absolute top-1/2 -mt-1 w-2 h-2 bg-black rounded-full z-10" style={{ left: `calc(${leftScore}% - 4px)` }}></div>
    </div>
    <div className="flex justify-between items-center mb-4 md:mb-6 font-serif">
      <div className="text-3xl md:text-5xl font-bold text-black tracking-tighter">{leftScore}<span className="text-sm md:text-lg font-normal text-black font-sans ml-1">%</span></div>
      <div className="text-3xl md:text-5xl font-bold text-black text-right tracking-tighter">{rightScore}<span className="text-sm md:text-lg font-normal text-black font-sans ml-1">%</span></div>
    </div>
    <div className="flex justify-between text-[10px] text-black font-mono tracking-[0.1em] font-medium uppercase">
      <p className="max-w-[140px] md:max-w-[180px] leading-relaxed">{leftDesc}</p>
      <p className="max-w-[140px] md:max-w-[180px] text-right leading-relaxed">{rightDesc}</p>
    </div>
  </div>
);

const Result: React.FC<ResultProps> = ({ resultData, rawScores, onRetest, onOpenConsultant, onViewArchive, isArchiveMode = false, user, onLogin, onLogout, isSharedView = false }) => {
  const percentages = calculatePercentages(rawScores);
  const resultRef = useRef<HTMLDivElement>(null);
  const [selectedOtherType, setSelectedOtherType] = useState<MbtiResultData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAlt, setShowAlt] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const [shareImage, setShareImage] = useState<{ url: string; title: string } | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('已複製連結到剪貼簿');
  const [unlockEntryPoint, setUnlockEntryPoint] = useState<UnlockEntryPoint | null>(null);

  // V1 Login Gate — shared links always stay partial and should not unlock via login.
  const isLocked = ((user == null || user.isAnonymous) || isSharedView) && !isArchiveMode;

  const showCustomToast = (msg: string, durationMs = 3000) => {
    setToastMsg(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), durationMs);
  };

  const resultAT = percentages.A >= percentages.Turbulent ? 'A' : 'T';
  const identitySuffix = resultAT;
  const identityChinese = resultAT === 'A' ? '堅定型' : '動盪型';
  const fullResultType = `${resultData.id}-${identitySuffix}`;
  const balance = useMemberBalance(getAuthSupabaseClient(), user?.uid);
  const [dessert, setDessert] = useState<Parameters<typeof dessertOrderUrl>[1]>(null);
  useEffect(() => {
    const abort = new AbortController();
    setDessert(null);
    fetch('https://shop.kiwimu.com/api/menu/mbti/' + encodeURIComponent(resultData.id), {signal: abort.signal})
      .then(response => response.ok ? response.json() : null)
      .then(value => { if (!abort.signal.aborted && value?.success) setDessert(value.data); })
      .catch(() => { /* The full menu remains available. */ });
    return () => abort.abort();
  }, [resultData.id]);
  const orderUrl = dessertOrderUrl(fullResultType, dessert);
  const exploreUrl = `/explore?from=mbti_result_explore&source=v1_result&mbti_type=${resultData.id}&variant=${identitySuffix}`;
  const v2ReportUrl = `/read/${fullResultType}?from=mbti_result_v2&source=v1_result`;
  // R3: 站內跨站連結不用 UTM，改用單一 from 參數；mbti 類型改由 kw_attr cookie（R4）攜帶。
  const passportUrl = usePendingEconomyClaimUrl(
    `https://passport.kiwimu.com/?screen=passport&tab=hub&from=mbti_result_passport`,
  );
  const anchor = SOUL_ANCHOR_MAP[resultData.id] || SOUL_ANCHOR_MAP["ISFP"];
  const isOgRenderPreview = typeof window !== 'undefined' && window.location.pathname.includes('/og-render');
  const storyExcerpt = extractStoryExcerpt(resultData.coreAnalysis, 132);
  const storyOutro = extractStoryExcerpt(resultData.summary || anchor.hook || resultData.quote, 92);
  const quoteLines = splitQuoteLines(resultData.quote);
  const titleLines = splitEditorialTitle(resultData.title);
  const showUnlockModal = unlockEntryPoint !== null;

  // 底部工具列與保存提示等滑過角色圖才出現，回到角色圖時收起，不要蓋住角色。
  const characterRef = useRef<HTMLDivElement>(null);
  const [pastCharacter, setPastCharacter] = useState(false);
  useEffect(() => {
    const update = () => {
      const character = characterRef.current;
      if (character) setPastCharacter(character.getBoundingClientRect().bottom < window.innerHeight * 0.5);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMenu(false);
        setUnlockEntryPoint(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    trackResultView(resultData.id, user?.uid, {
      mbti_variant: identitySuffix,
      report_access_level: isLocked ? 'preview' : 'full',
      is_logged_in: Boolean(user && !user.isAnonymous),
      is_shared_view: isSharedView,
      is_archive_mode: isArchiveMode,
    });
  }, [identitySuffix, isArchiveMode, isLocked, isSharedView, resultData.id, user]);

  const triggerFullReportLogin = (entryPoint: 'locked_section' | 'floating_banner') => {
    sessionCache.setItem('post_login_destination', 'result');
    sessionCache.setItem('result_unlock_entry_point', entryPoint);
    setUnlockEntryPoint(entryPoint);
  };

  const confirmFullReportLogin = () => {
    if (unlockEntryPoint) {
      sessionCache.setItem('result_unlock_entry_point', unlockEntryPoint);
    }
    trackButtonClick('confirm_passport_login', 'result_unlock_modal');
    onLogin?.({
      presentation: 'popup',
      onError: (message) => {
        showCustomToast(message || '登入視窗已關閉，請再試一次。');
      },
    });
  };

  // 看朋友的結果時沒有自己的結果可失去，直接開始；其他情況先確認。
  const [confirmRetest, setConfirmRetest] = useState(false);
  const handleRetestClick = () => (isSharedView ? onRetest() : setConfirmRetest(true));

  const handleLineShare = async () => {
    trackResultShare('line', `${resultData.id}-${identitySuffix}`, user?.uid);
    await shareResultToLine(`${resultData.id}-${identitySuffix}`, anchor.name);
  };

  /* Generate share URL for this result type */
  const getShareUrl = () => resultShareUrl(`${resultData.id}-${identitySuffix}`, 'mbti_result_share');

  /* Copy share link to clipboard with GA4 tracking */
  const handleCopyShareLink = async () => {
    const shareUrl = getShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
      trackResultShare('link', `${resultData.id}-${identitySuffix}`, user?.uid);
      showCustomToast('連結已複製 ✦ 傳給朋友，看看他們是哪種靈魂甜點 🍰', 3500);
    } catch {
      showCustomToast('複製失敗，請手動複製網址', 2500);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [selectedOtherType]);

  /* DOWNLOAD IG STORY — generate editorial 1080×1920 card */
  const handleDownloadIG = async () => {
    const element = document.getElementById('ig-story-container');
    if (!element) return;

    try {
      // Small delay to ensure images render
      await new Promise(resolve => setTimeout(resolve, 500));

      const canvas = await html2canvas(element, {
        scale: 1.5, // Better quality without crashing mobile
        useCORS: true,
        allowTaint: true,
        backgroundColor: SHARE_EDITORIAL_PALETTE.paper,
        width: 1080,
        height: 1920,
        windowWidth: 1080,
        windowHeight: 1920,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        onclone: (doc) => {
          // Force fonts in cloned document if needed
          const hiddenDiv = doc.getElementById('ig-story-container');
          if (hiddenDiv) {
            hiddenDiv.style.display = 'flex';
            hiddenDiv.style.transform = 'none';
          }
        }
      });

      const dataUrl = canvas.toDataURL('image/png', 0.9); // 0.9 quality

      trackResultDownload('ig_story', resultData.id);

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      if (!isMobile) {
        // Desktop: Direct download
        const link = document.createElement('a');
        link.download = `KIWIMU_STORY_${resultData.id}.png`;
        link.href = dataUrl;
        link.click();
        showCustomToast('限動圖卡下載完成 ✦ 貼到 IG 限動分享給朋友吧 🍰', 3500);
      } else {
        // Mobile: Show modal for long-press
        setShareImage({ url: dataUrl, title: 'Instagram Story' });
      }
    } catch (err) {
      console.error('Failed to save IG story:', err);
      showCustomToast('產生圖片失敗，請重試或截圖分享 🙏', 3000);
    }
  };

  const renderIGStoryCard = (mode: 'capture' | 'preview') => {
    const isPreview = mode === 'preview';
    const previewScale = isPreview && typeof window !== 'undefined'
      ? Math.min(Math.max((Math.min(window.innerWidth - 32, 420)) / 1080, 0.28), 1)
      : 1;
    const containerStyle: React.CSSProperties = isPreview
      ? {
        position: 'relative',
        width: `${1080 * previewScale}px`,
        height: `${1920 * previewScale}px`,
        backgroundColor: SHARE_EDITORIAL_PALETTE.paper,
        overflow: 'hidden',
        boxShadow: '0 36px 100px rgba(0,0,0,0.14)',
        border: '1px solid rgba(17,17,17,0.10)',
      }
      : {
        position: 'fixed',
        top: 0,
        left: '-9999px',
        width: '1080px',
        height: '1920px',
        backgroundColor: SHARE_EDITORIAL_PALETTE.paper,
        zIndex: -50,
        overflow: 'hidden',
      };

    return (
      <div
        id={isPreview ? undefined : 'ig-story-container'}
        style={containerStyle}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '1080px',
            height: '1920px',
            transform: isPreview ? `scale(${previewScale})` : 'none',
            transformOrigin: 'top left',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(${SHARE_EDITORIAL_PALETTE.grid} 1px, transparent 1px),
                linear-gradient(90deg, ${SHARE_EDITORIAL_PALETTE.grid} 1px, transparent 1px)
              `,
              backgroundSize: '54px 54px',
              backgroundPosition: '-1px -1px',
            }}
          />

          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'radial-gradient(circle at 78% 86%, rgba(17,17,17,0.06), transparent 18%)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ position: 'absolute', top: '96px', left: '96px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span style={{ fontSize: '32px', lineHeight: 1.1, letterSpacing: '0.02em', color: SHARE_EDITORIAL_PALETTE.ink }}>CREATIVE</span>
            <span style={{ fontSize: '32px', lineHeight: 1.1, letterSpacing: '0.02em', color: SHARE_EDITORIAL_PALETTE.ink }}>STORY</span>
            <div style={{ display: 'flex', gap: '32px', marginTop: '52px', fontSize: '22px', letterSpacing: '0.02em', color: 'rgba(17,17,17,0.82)' }}>
              <span>KIWIMU'S</span>
              <span>ARCHIVE</span>
            </div>
          </div>

          <div style={{ position: 'absolute', top: '142px', left: '50%', transform: 'translateX(-50%)', fontSize: '92px', color: SHARE_EDITORIAL_PALETTE.ink, fontWeight: 400 }}>
            →
          </div>

          <div style={{ position: 'absolute', top: '122px', right: '108px', display: 'grid', gridTemplateColumns: 'repeat(2, 34px)', gap: '10px', alignItems: 'start' }}>
            <div style={{ width: '34px', height: '34px', background: SHARE_EDITORIAL_PALETTE.ink }} />
            <div style={{ width: '34px', height: '34px', background: SHARE_EDITORIAL_PALETTE.olive }} />
            <div style={{ width: '34px', height: '34px', background: SHARE_EDITORIAL_PALETTE.limeMist }} />
            <div style={{ fontSize: '22px', lineHeight: 1.05, color: SHARE_EDITORIAL_PALETTE.ink, display: 'flex', alignItems: 'center' }}>
              COLOR
              <br />
              PICTURE
            </div>
          </div>

          <div
            style={{
              position: 'absolute',
              top: '378px',
              left: 0,
              right: 0,
              height: '576px',
              overflow: 'hidden',
              borderTop: '1px solid rgba(17,17,17,0.10)',
              borderBottom: '1px solid rgba(17,17,17,0.10)',
              background: 'linear-gradient(180deg, rgba(230,234,214,0.86) 0%, rgba(244,244,238,0.96) 100%)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                padding: '16px 72px 0 72px',
              }}
            >
              <img
                src={resultData.characterImage}
                alt={`Kiwimu ${resultData.id}`}
                crossOrigin="anonymous"
                style={{
                  // 下載用的 html2canvas 不支援 object-fit，寬度要照原圖比例，否則角色會被壓扁
                  width: 'auto',
                  maxWidth: 'none',
                  height: '100%',
                  filter: 'saturate(0.96) contrast(1.02)',
                }}
              />
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(17,17,17,0.06) 100%)',
              }}
            />
          </div>

          <div style={{ position: 'absolute', top: '1038px', left: '96px', width: '390px', color: SHARE_EDITORIAL_PALETTE.ink }}>
            <div style={{ marginTop: '18px', fontSize: '108px', lineHeight: 1.06, fontWeight: 500, letterSpacing: '-0.06em' }}>
              {titleLines.map((line, index) => (
                <div key={`${line}-${index}`}>{line}</div>
              ))}
              <div>.</div>
            </div>

            <div
              style={{
                display: 'inline-block',
                marginTop: '44px',
                padding: '4px 16px 10px',
                background: SHARE_EDITORIAL_PALETTE.olive,
                color: '#F8F7F1',
                fontSize: '28px',
                lineHeight: 1.5,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              {anchor.series}
            </div>

            <div style={{ marginTop: '72px', fontSize: '23px', color: 'rgba(17,17,17,0.82)' }}>
              dessert : {anchor.name}
            </div>
          </div>

          <div style={{ position: 'absolute', top: '1044px', right: '96px', width: '356px', color: SHARE_EDITORIAL_PALETTE.ink }}>
            <div style={{ fontSize: '30px', lineHeight: 1.1, letterSpacing: '0.08em', textTransform: 'uppercase', color: SHARE_EDITORIAL_PALETTE.olive }}>
              {resultData.id}-{identitySuffix} / {identityChinese.replace('型', '')}
            </div>

            <div style={{ marginTop: '34px', fontSize: '27px', lineHeight: 1.32, textAlign: 'left', whiteSpace: 'pre-line' }}>
              {quoteLines.join('\n')}
            </div>

            <div style={{ marginTop: '40px', fontSize: '18px', lineHeight: 1.52, letterSpacing: '0.01em', textAlign: 'justify' }}>
              {storyExcerpt}
            </div>

            <div style={{ marginTop: '34px', fontSize: '18px', lineHeight: 1.5, letterSpacing: '0.01em', textAlign: 'justify', color: 'rgba(17,17,17,0.84)' }}>
              {storyOutro}
            </div>
          </div>

          <div style={{ position: 'absolute', top: '1200px', left: '492px', fontSize: '72px', color: SHARE_EDITORIAL_PALETTE.ink, fontWeight: 500 }}>
            ↗
          </div>
          <div style={{ position: 'absolute', top: '1190px', right: '104px', width: '28px', height: '28px', borderTop: '5px solid #111', borderRight: '5px solid #111' }} />
          <div style={{ position: 'absolute', top: '1566px', left: '572px', width: '28px', height: '28px', borderLeft: '5px solid #111', borderBottom: '5px solid #111' }} />

          <div style={{ position: 'absolute', bottom: '124px', left: '96px', fontSize: '24px', color: 'rgba(17,17,17,0.84)' }}>
            camera : kiwimu archive
          </div>
          <div style={{ position: 'absolute', bottom: '124px', right: '96px', fontSize: '24px', color: 'rgba(17,17,17,0.84)' }}>
            archive by kiwimu
          </div>
          <div style={{ position: 'absolute', right: '20px', bottom: '34px', fontSize: '260px', lineHeight: 0.8, letterSpacing: '-0.08em', color: 'rgba(17,17,17,0.04)', fontWeight: 500 }}>
            {resultData.id.slice(0, 2)}
          </div>
        </div>
      </div>
    );
  };

  if (isOgRenderPreview) {
    return (
      <div className="min-h-screen bg-[#efede4] px-4 py-10 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col gap-3 text-center md:mb-10">
            <p className="text-[11px] font-mono uppercase tracking-[0.35em] text-stone-500">MBTI V1 IG Story Preview</p>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900 md:text-4xl">{resultData.id}-{identitySuffix} editorial share card</h1>
            <p className="mx-auto max-w-2xl text-sm leading-6 text-stone-600 md:text-base">
              這個頁面是 preview branch 專用的可視審看入口。實際下載仍會使用同一套版型的 hidden capture card。
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                onClick={handleDownloadIG}
                className="rounded-full bg-stone-900 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                Download Story PNG
              </button>
              <button
                onClick={() => window.history.back()}
                className="rounded-full border border-stone-300 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-stone-700 transition-colors hover:border-stone-900 hover:text-stone-900"
              >
                Back
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            {renderIGStoryCard('preview')}
          </div>
        </div>

        {renderIGStoryCard('capture')}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-kiwi-paper pb-24 fade-in select-none">
      {/* Floating UserMenu */}
      {onLogin && onLogout && (
        <div className="absolute top-[calc(var(--ku-rail-height)+0.75rem)] right-4 z-50 md:fixed md:top-[calc(var(--ku-rail-height)+1.5rem)] md:right-6">
          <UserMenu user={user ?? null} onLogin={onLogin} onLogout={onLogout} />
        </div>
      )}

      {confirmRetest && (
        <RetestConfirmDialog
          onCancel={() => setConfirmRetest(false)}
          onConfirm={() => { setConfirmRetest(false); onRetest(); }}
        />
      )}

      {showUnlockModal && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 px-4 pb-4 pt-16 backdrop-blur-sm md:items-center md:pb-16"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-login-title"
        >
          <div className="w-full max-w-[420px] border-2 border-kiwi-dark bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-100 px-6 py-5">
              <div>
                <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.35em] text-gray-300">PASSPORT LOGIN</p>
                <h3 id="unlock-login-title" className="font-serif text-2xl font-bold leading-tight text-kiwi-dark">
                  保留這份結果後登入
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUnlockEntryPoint(null)}
                className="flex h-9 w-9 items-center justify-center border border-gray-200 text-lg leading-none text-gray-400 transition-colors hover:border-kiwi-dark hover:text-kiwi-dark"
                aria-label="關閉登入提示"
              >
                ×
              </button>
            </div>
            <div className="px-6 py-6">
              <p className="font-serif text-sm leading-7 text-gray-600">
                這份 {fullResultType} 報告目前留在此頁。登入後可以保存至帳號；請保留此頁，直到確認登入完成。第一次保存送 5 點會員點數。
              </p>
              <div className="mt-6 grid gap-3">
                <button
                  type="button"
                  onClick={confirmFullReportLogin}
                  className="w-full bg-kiwi-dark px-5 py-4 text-[10px] font-bold uppercase tracking-[0.28em] text-white transition-colors hover:bg-black"
                >
                  前往 Passport 登入
                </button>
                <button
                  type="button"
                  onClick={() => setUnlockEntryPoint(null)}
                  className="w-full border border-gray-200 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.22em] text-gray-500 transition-colors hover:border-kiwi-dark hover:text-kiwi-dark"
                >
                  先留在結果頁
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SHARED VIEW BANNER ── 當透過 ?r= 連結進來，引導訪客做測驗 */}
      {isSharedView && (
        <div className="fixed top-[var(--ku-rail-height)] left-0 right-0 z-[60] bg-black text-white py-3 px-4 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-center shadow-xl">
          <span className="text-xs sm:text-sm font-medium">
            <span className="opacity-60 mr-1.5">✦</span>
            你正在查看朋友的靈魂甜點 · {resultData.id}-{resultAT} {resultData.title}
          </span>
          <button
            onClick={onRetest}
            className="shrink-0 px-4 py-1.5 rounded-full text-xs font-black tracking-[0.1em] uppercase transition-all active:scale-95 hover:scale-105"
            style={{ background: '#D7C678', color: '#000' }}
          >
            測測你的甜點 →
          </button>
        </div>
      )}

      <div ref={resultRef} className={`bg-white ${isSharedView ? 'pt-12 sm:pt-10' : ''}`}>
        <div id="full-report-container" className="bg-white px-2 py-4 md:px-0 md:py-0">

          {/* 1. HEADER - 響應式字體與間距 */}
          <div className="w-full pt-20 pb-12 md:py-20 border-b border-gray-100 transition-colors duration-1000" style={{ backgroundColor: resultData.bgColor }}>
            <div className="max-w-4xl mx-auto px-6 text-center">
              <div className="border border-kiwi-dark px-4 py-1.5 mb-6 md:mb-8 inline-block bg-white shadow-sm">
                <p className="text-[10px] font-mono tracking-[0.2em] md:tracking-[0.4em] uppercase font-bold text-kiwi-dark">COMPREHENSIVE ANALYSIS 綜合分析</p>
              </div>
              <h1 className="text-5xl md:text-7xl lg:text-8xl font-serif font-bold text-kiwi-dark tracking-normal mb-2 md:mb-4 leading-none md:leading-tight">
                {resultData.id}-{identitySuffix}
              </h1>
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-light text-kiwi-dark tracking-[0.15em] md:tracking-[0.2em] mb-6 md:mb-10 font-serif italic">{resultData.title}</h2>
              <p className="text-lg md:text-xl lg:text-2xl text-gray-500 font-serif leading-relaxed italic max-w-2xl mx-auto px-4">「{resultData.quote.replace(/[「」]/g, '')}」</p>
            </div>
          </div>

          <div className="max-w-4xl mx-auto px-6 py-12 md:py-20 md:px-12">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-16 border-b border-gray-100 pb-12 md:pb-20">
              <div className="md:col-span-5">
                <div ref={characterRef} className="aspect-[3/4] bg-white relative overflow-hidden border border-gray-100 shadow-xl mx-auto max-w-sm md:max-w-none">
                  <img src={resultData.characterImage} alt={resultData.id} className="w-full h-full object-cover" />
                </div>
                <div className="mt-6 md:mt-8 pt-6 border-t border-gray-100 flex justify-between items-end">
                  <div className="space-y-1 text-left">
                    <p className="text-[9px] md:text-[10px] font-bold tracking-[0.2em] md:tracking-[0.3em] text-gray-300 uppercase font-mono">IDENTITY</p>
                    <p className="text-xs md:text-sm font-serif font-bold text-kiwi-dark tracking-wide italic uppercase">{identityChinese} ({identitySuffix})</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] md:text-[10px] font-bold tracking-[0.2em] md:tracking-[0.3em] text-gray-300 uppercase font-mono">TYPE</p>
                    <p className="text-xs md:text-sm font-serif font-bold text-kiwi-dark tracking-wide italic uppercase">{resultData.id}-{identitySuffix}</p>
                  </div>
                </div>
              </div>
              <div className="md:col-span-7 flex flex-col justify-center text-left">
                <div className="mb-8 md:mb-10">
                  <span className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.5em] border-b-2 border-kiwi-dark pb-2 mb-6 md:mb-8 inline-block uppercase text-gray-400 font-mono">CORE ESSENCE 核心本質</span>
                  <p className="text-gray-800 leading-relaxed font-serif text-xl md:text-2xl lg:text-3xl font-medium text-justify md:text-left">{resultData.coreAnalysis}</p>
                </div>
                <div className="flex flex-wrap gap-3 md:gap-4">
                  {resultData.keywords.map(k => (
                    <span key={k} className="px-4 py-1.5 md:px-5 border border-gray-200 text-gray-400 text-[10px] tracking-[0.2em] md:tracking-[0.4em] uppercase font-mono font-bold">{k}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. COGNITIVE SPECTRUM - 優化手機版顯示 */}
            {!isSharedView && <div className="py-12 md:py-20 border-b border-gray-100">
              <h3 className="text-center text-2xl md:text-3xl font-serif font-bold mb-12 md:mb-20 tracking-[0.08em] uppercase text-kiwi-dark">Cognitive Spectrum <br className="md:hidden" /> 認知光譜</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 md:gap-x-20 gap-y-12 md:gap-y-20">
                <SpectrumBar leftLabel="EXTROVERT (E)" rightLabel="INTROVERT (I)" leftScore={percentages.E} rightScore={percentages.I} leftDesc="在領導與開拓中獲取能量。" rightDesc="在深度反思中沈澱力量。" />
                <SpectrumBar leftLabel="SENSING (S)" rightLabel="INTUITION (N)" leftScore={percentages.S} rightScore={percentages.N} leftDesc="關注現實、事實與實務。" rightDesc="洞悉規律與未來機遇。" />
                <SpectrumBar leftLabel="THINKING (T)" rightLabel="FEELING (F)" leftScore={percentages.T} rightScore={percentages.F} leftDesc="極度理性與目標導向。" rightDesc="關注核心價值與感性連結。" />
                <SpectrumBar leftLabel="JUDGING (J)" rightLabel="PERCEIVING (P)" leftScore={percentages.J} rightScore={percentages.P} leftDesc="果斷決策，追求確定感。" rightDesc="靈活開放，擁抱彈性。" />
                <div className="md:col-span-2">
                  <SpectrumBar leftLabel="ASSERTIVE (A)" rightLabel="TURBULENT (T)" leftScore={percentages.A} rightScore={percentages.Turbulent} leftDesc="自信穩定，心理韌性強。" rightDesc="精益求精，對環境高度敏感。" />
                </div>
              </div>
            </div>}
            {isSharedView && <p className="py-8 text-sm leading-relaxed text-gray-600 border-b border-gray-100">這是型別介紹；分享頁不包含個人作答分數。</p>}

            {/* 4. IDENTITY ANALYSIS (維度解析盒) - 響應式重構 */}
            <div className="py-16 md:py-24 border-b border-gray-100">
              <div className="flex flex-col md:flex-row gap-8 md:gap-16 items-start text-left">
                <div className="w-full md:w-1/3 border-l-4 border-kiwi-dark pl-6 md:pl-10 py-2">
                  <h3 className="text-2xl md:text-3xl font-serif font-bold tracking-wide uppercase mb-2">Identity <br /> 維度解析</h3>
                  <p className="text-[10px] font-mono tracking-[0.3em] uppercase text-gray-400 mb-6 font-bold">THE 32ND VARIANCE</p>
                  <span className="px-4 py-2 md:px-6 bg-kiwi-dark text-white text-[10px] md:text-[11px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase shadow-lg" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>{identityChinese}</span>
                </div>
                <div className="w-full md:w-2/3">
                  <h4 className="text-2xl md:text-3xl lg:text-4xl font-serif font-bold mb-6 md:mb-8 text-kiwi-dark">{resultAT === 'A' ? '「自信、穩定與心理韌性」' : '「銳敏、卓越與情緒能量」'}</h4>
                  <p className="text-lg md:text-xl lg:text-2xl font-serif text-gray-700 leading-relaxed text-justify">
                    身為 <span className="font-bold border-b-2 border-kiwi-dark">{resultData.id}-{identitySuffix}</span>，{resultAT === 'A' ? '你對自己的判斷有一份穩定的信任。壓力來的時候，你的抗壓性強，通常比較自信，也不輕易焦慮。這份心理韌性，讓你在面對變數時仍能守住自己的步調。' : '你代表了極高的自我驅動力與特質。在你的世界裡，追求完美並非負擔，而是你與生俱來的使命。雖然你對環境的微小變化與他人的感受有著超乎常人的敏銳度，但也請記得，這種「高度敏感」正是你不斷進步的燃料，讓你在專業領域能達到令人難以企及的深度。'}
                  </p>
                  <ul className="mt-8 space-y-3 text-base md:text-lg font-serif text-gray-700 leading-relaxed">
                    {(['EI', 'SN', 'TF', 'JP'] as const).map(key => <li key={key} className="border-l-2 border-gray-200 pl-4">{resultData.dimensionAnalysis[key]}</li>)}
                  </ul>
                </div>
              </div>
            </div>

            {/* 5. GLOSSARY - 手機版優化 */}
            <div className="py-12 md:py-20 border-b border-gray-100 bg-gray-50/40">
              <h3 className="text-center text-base md:text-lg font-serif font-bold tracking-[0.08em] text-gray-400 uppercase mb-12 md:mb-20">Theoretical Framework & Definitions <br className="md:hidden" /> 詞彙表指南</h3>
              <div className="max-w-3xl mx-auto space-y-8 md:space-y-12">
                {DIMENSION_EXPLANATIONS.map(dim => (
                  <div key={dim.key} className="flex flex-col md:flex-row gap-4 md:gap-10 text-left items-start group border-b border-gray-100/50 pb-8 md:pb-10 last:border-0">
                    <div className="w-full md:w-24 flex items-baseline md:block gap-3 md:gap-0">
                      <span className="text-3xl md:text-4xl font-serif font-bold text-kiwi-dark transition-colors group-hover:text-gray-400">{dim.key}</span>
                      <span className="block text-[9px] font-mono text-gray-400 uppercase tracking-widest mt-0 md:mt-2">{dim.label}</span>
                    </div>
                    <p className="flex-1 text-base md:text-lg text-gray-600 font-serif leading-relaxed text-justify opacity-80 group-hover:opacity-100 transition-opacity">{dim.text}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* === V1 LOGIN GATE === */}
            {isLocked && (
              <div>
                {/* Blurred peek strip */}
                <div className="max-h-64 overflow-hidden relative pointer-events-none" aria-hidden="true">
                  <div className="blur-md select-none opacity-80">
                    <div className="py-16 border-b border-gray-100">
                      <h3 className="text-center text-[10px] font-bold tracking-[0.5em] text-gray-300 mb-12 font-mono uppercase">LIFE INSIGHTS 生活洞見</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 text-left">
                        <div className="border-l-2 border-kiwi-dark pl-6">
                          <p className="text-lg font-serif text-gray-800 leading-relaxed">{resultData.career.style}</p>
                        </div>
                        <div className="border-l-2 border-kiwi-dark pl-6">
                          <p className="text-lg font-serif text-gray-800 leading-relaxed">{resultData.relationships.style}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 h-44 bg-gradient-to-b from-transparent to-white" />
                </div>

                {/* Login CTA */}
                <div className="py-10 md:py-24 px-6 text-center border-b border-gray-100">
                  <div className="max-w-xs mx-auto border-2 border-kiwi-dark px-8 py-10 text-left">
                    <p className="text-[9px] font-mono tracking-[0.4em] uppercase text-gray-300 mb-5 font-bold">FULL REPORT LOCKED</p>
                    <h3 className="text-2xl font-serif font-bold text-kiwi-dark mb-3 leading-tight">解鎖完整報告</h3>
                    <p className="text-xs font-serif text-gray-400 leading-relaxed mb-8">
                      {isSharedView
                        ? '你正在查看朋友的部分報告。開始你的測驗後，才能查看屬於你的完整解析。'
                        : '職涯策略、人際導航、名人原型、靈魂甜點全內容，登入即可永久解鎖。'}
                    </p>
                    <button
                      onClick={() => (isSharedView ? onRetest() : triggerFullReportLogin('locked_section'))}
                      className="w-full bg-kiwi-dark text-white py-4 text-[10px] font-bold tracking-[0.3em] uppercase hover:bg-gray-800 transition-colors"
                    >
                      {isSharedView ? '開始你的測驗' : '登入解鎖完整報告'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 06–13: FULL REPORT SECTIONS — visible when logged in, shared view, or archive mode */}
            {!isLocked && (<>

            {/* 06. LIFE INSIGHTS */}
            <div className="py-16 md:py-24 border-b border-gray-100">
              <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.5em] md:tracking-[0.8em] text-gray-300 mb-12 md:mb-20 font-mono uppercase">LIFE INSIGHTS 生活洞見</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-24 text-left">
                <section>
                  <div className="flex items-center gap-4 md:gap-6 mb-8 md:mb-12">
                    <span className="text-4xl md:text-5xl font-display font-bold text-gray-100">01</span>
                    <div>
                      <h3 className="text-xl md:text-2xl font-display font-bold text-kiwi-dark tracking-widest uppercase">Career</h3>
                      <p className="text-[10px] font-mono font-bold text-gray-400 tracking-widest uppercase">職涯策略</p>
                    </div>
                  </div>
                  <div className="space-y-8 md:space-y-12">
                    <div className="border-l-2 border-kiwi-dark pl-6">
                      <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">WORK STYLE</h4>
                      <p className="text-lg md:text-xl font-serif text-gray-800 leading-relaxed">{resultData.career.style}</p>
                    </div>
                    <div className="border-l-2 border-kiwi-dark pl-6">
                      <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">STRATEGIC ADVICE</h4>
                      <p className="text-lg md:text-xl font-serif text-gray-600 leading-relaxed italic">{resultData.career.advice}</p>
                    </div>
                    <div className="border-l-2 border-kiwi-dark pl-6">
                      <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">SUITABLE ROLES 適合的職業</h4>
                      <p className="text-lg md:text-xl font-serif text-gray-800 leading-relaxed">{resultData.career.suitableJobs.join('、')}</p>
                    </div>
                  </div>
                </section>
                <section>
                  <div className="flex items-center gap-4 md:gap-6 mb-8 md:mb-12">
                    <span className="text-4xl md:text-5xl font-display font-bold text-gray-100">02</span>
                    <div>
                      <h3 className="text-xl md:text-2xl font-display font-bold text-kiwi-dark tracking-widest uppercase">Relationships</h3>
                      <p className="text-[10px] font-mono font-bold text-gray-400 tracking-widest uppercase">關係哲學</p>
                    </div>
                  </div>
                  <div className="space-y-8 md:space-y-12">
                    <div className="border-l-2 border-kiwi-dark pl-6">
                      <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">LOVE PHILOSOPHY</h4>
                      <p className="text-lg md:text-xl font-serif text-gray-800 leading-relaxed">{resultData.relationships.style}</p>
                    </div>
                    <div className="border-l-2 border-kiwi-dark pl-6">
                      <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">SOCIAL STYLE 社交風格</h4>
                      <p className="text-lg md:text-xl font-serif text-gray-600 leading-relaxed italic">{resultData.socialStyle}</p>
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* 7. RELATIONSHIP NAVIGATION - 響應式 Box */}
            <div className="py-16 md:py-24 border-b border-gray-100">
              <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.5em] md:tracking-[0.6em] uppercase text-gray-400 mb-12 md:mb-16 font-mono">RELATIONSHIP NAVIGATION <br className="md:hidden" /> 人際導航</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-black overflow-hidden shadow-xl text-left">
                <div className="bg-white p-8 md:p-14 lg:p-20 border-b md:border-b-0 md:border-r border-black">
                  <h4 className="font-bold text-[10px] tracking-[0.3em] md:tracking-[0.5em] uppercase mb-6 md:mb-10 text-kiwi-dark font-mono">SUPERPOWER 關係強項</h4>
                  <p className="text-gray-800 text-lg md:text-xl font-serif leading-relaxed">{resultData.relationships.strengths}</p>
                </div>
                <div className="bg-kiwi-dark text-white p-8 md:p-14 lg:p-20">
                  <h4 className="font-bold text-[10px] tracking-[0.3em] md:tracking-[0.5em] uppercase mb-6 md:mb-10 text-gray-400 font-mono">GROWTH AREA 關係盲點與建議</h4>
                  <p className="text-gray-100 text-lg md:text-xl font-serif leading-relaxed" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{resultData.relationships.advice}</p>
                </div>
              </div>
            </div>

            {/* 08. PERSONALITY RARITY */}
            {(() => {
              const rarityData = getRarityData(resultData.id);
              if (!rarityData) return null;

              const rarityLabel = getRarityLabel(rarityData.rank);
              const rarityMessage = getRarityMessage(rarityData.rank);

              return (
                <div className="py-16 md:py-24 border-b border-gray-100">
                  <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.5em] md:tracking-[0.8em] text-gray-300 mb-12 md:mb-20 font-mono uppercase">PERSONALITY RARITY 人格稀有度</h3>

                  <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
                    <p className="text-lg md:text-xl font-serif text-gray-800 mb-4">
                      在人群中的出現率（概略估計）
                    </p>

                    {/* Rarity Bar */}
                    <div className="relative h-2 bg-gray-100 w-full mb-8 rounded-full overflow-hidden">
                      <div
                        className="absolute top-0 left-0 h-full bg-kiwi-dark transition-all duration-1000 ease-out"
                        style={{ width: `${rarityData.totalPopulation}%` }}
                      />
                    </div>

                    <div className="text-5xl md:text-7xl font-display font-bold text-kiwi-dark mb-4">
                      {rarityData.totalPopulation}%
                    </div>

                    <div className="inline-block px-6 py-2 bg-gray-50 border border-gray-200 rounded-full mb-6">
                      <span className="text-xs font-mono text-gray-500 tracking-wider">
                        稀有度排名：{rarityData.rank} / 16
                      </span>
                    </div>

                    <p className="text-xl md:text-2xl font-serif text-kiwi-dark mb-12">
                      {rarityMessage}
                    </p>

                    {/* Gender Breakdown */}
                    <div className="grid grid-cols-2 gap-8 max-w-md mx-auto text-left">
                      <div className="border-l-2 border-kiwi-dark pl-4">
                        <p className="text-[10px] font-mono font-bold text-gray-400 tracking-widest uppercase mb-2">男性</p>
                        <p className="text-3xl md:text-4xl font-display font-bold text-gray-700">{rarityData.male}%</p>
                      </div>
                      <div className="border-l-2 border-kiwi-dark pl-4">
                        <p className="text-[10px] font-mono font-bold text-gray-400 tracking-widest uppercase mb-2">女性</p>
                        <p className="text-3xl md:text-4xl font-display font-bold text-gray-700">{rarityData.female}%</p>
                      </div>
                    </div>
                  </div>

                  {/* Disclaimer */}
                  <div className="max-w-2xl mx-auto mt-12 p-6 bg-gray-50 border-l-4 border-gray-300">
                    <p className="text-xs md:text-sm text-gray-600 leading-relaxed font-serif">
                      ⓘ 稀有度是參考指標，用來提供共鳴與視角，不代表稀有=更好，也不代表人格固定不變。數值會因資料來源、地區、年齡與量表不同而有差異。這裡的百分比是概略估計，沒有單一官方來源，也不是 Kiwimu 測驗者的統計。
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* 09. RESONANCE ARCHETYPES (CELEBRITY) */}
            {(() => {
              const archetypes = getCelebrityArchetypes(resultData.id);
              if (archetypes.length === 0) return null;

              return (
                <div className="py-16 md:py-24 border-b border-gray-100">
                  <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.5em] md:tracking-[0.8em] text-gray-300 mb-8 md:mb-12 font-mono uppercase">RESONANCE ARCHETYPES 共鳴原型</h3>

                  <p className="text-center text-sm md:text-base text-gray-600 font-serif max-w-2xl mx-auto mb-12 md:mb-16 leading-relaxed px-6">
                    這不是你=他們，而是你可能與他們在思考風格、工作節奏、價值傾向有相似點
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 max-w-4xl mx-auto px-6">
                    {archetypes.map((archetype, index) => (
                      <div key={index} className="border border-gray-200 overflow-hidden hover:border-kiwi-dark transition-all duration-300">
                        <div className="p-8 md:p-10 bg-white">
                          {/* Name */}
                          <div className="mb-6 border-b border-gray-100 pb-4">
                            <h4 className="text-2xl md:text-3xl font-serif font-bold text-kiwi-dark mb-1">
                              {archetype.name}
                            </h4>
                            <p className="text-sm md:text-base text-gray-500 font-mono">
                              {archetype.nameEn}
                            </p>
                            <p className="text-[10px] font-mono text-gray-400 tracking-wider uppercase mt-2">
                              {archetype.profession}
                            </p>
                          </div>

                          {/* Resonance Traits */}
                          <div>
                            <h5 className="text-[10px] font-mono font-bold text-gray-400 tracking-widest uppercase mb-4">
                              共鳴特徵
                            </h5>
                            <ul className="space-y-3">
                              {archetype.resonanceTraits.map((trait, i) => (
                                <li key={i} className="flex items-start gap-3 text-gray-700">
                                  <span className="text-kiwi-dark font-mono text-xs mt-1">•</span>
                                  <span className="text-sm md:text-base font-serif leading-relaxed">{trait}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* 10. SOUL REFLECTION - 響應式字體 */}
            <div className="py-16 md:py-24 border-b border-gray-100 bg-gray-50/20">
              <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.5em] md:tracking-[0.6em] uppercase text-gray-400 mb-16 md:mb-24 font-mono">SOUL REFLECTION 靈魂拷問</h3>
              <div className="space-y-8 md:space-y-12 max-w-3xl mx-auto px-0 md:px-4">
                {resultData.soulQuestions.map((q, idx) => (
                  <div key={idx} className="bg-white border border-gray-100 p-8 md:p-12 text-center group transition-all duration-700 hover:bg-kiwi-dark hover:text-white hover:shadow-xl">
                    <span className="text-4xl md:text-5xl font-display font-bold text-gray-100 group-hover:text-white/20 transition-colors block mb-4 md:mb-6">0{idx + 1}</span>
                    <p className="text-xl md:text-2xl lg:text-3xl font-serif leading-relaxed italic px-2 md:px-6">{q}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 9. STRENGTHS & BLIND SPOTS - 手機單欄 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 py-16 md:py-24 border-b border-gray-100 text-left px-0 md:px-4">
              <div>
                <h4 className="text-2xl md:text-3xl font-serif font-bold text-kiwi-dark mb-8 md:mb-10 border-l-8 border-kiwi-dark pl-6">STRENGTHS 優勢</h4>
                <ul className="space-y-4 md:space-y-6">
                  {resultData.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-4 text-gray-700 font-serif">
                      <span className="text-[11px] font-mono text-gray-300 font-bold mt-1">0{i + 1}.</span>
                      <span className="text-lg md:text-xl lg:text-2xl leading-snug">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-2xl md:text-3xl font-serif font-bold text-gray-400 mb-8 md:mb-10 border-l-8 border-gray-100 pl-6">BLIND SPOTS 盲點</h4>
                <ul className="space-y-4 md:space-y-6">
                  {resultData.blindSpots.map((s, i) => (
                    <li key={i} className="flex items-start gap-4 text-gray-400 font-serif opacity-60">
                      <span className="text-[11px] font-mono text-gray-200 font-bold mt-1">0{i + 1}.</span>
                      <span className="text-lg md:text-xl lg:text-2xl leading-snug">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-2 border-l-2 border-kiwi-dark pl-6">
                <h4 className="text-[10px] font-bold tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-400 mb-4 font-mono">GROWTH ADVICE 成長建議</h4>
                <p className="text-lg md:text-xl font-serif text-gray-800 leading-relaxed">{resultData.growthAdvice}</p>
              </div>
            </div>

            {/* 10. QUOTE */}
            <div className="py-24 md:py-40 text-center">
              <div className="text-gray-100 text-[100px] md:text-[180px] font-display opacity-40 mb-[-40px] md:mb-[-90px] select-none font-bold">“</div>
              <h2 className="text-2xl md:text-4xl lg:text-5xl font-serif font-bold text-kiwi-dark leading-snug italic max-w-4xl mx-auto px-6 relative z-10">
                越是深刻地理解自己，越能溫柔地擁抱世界。
              </h2>
            </div>

            {/* 11. SOUL DESSERT HEART ANCHOR MODULE - 重寫 CSS 使其完整響應 */}
            <div className="soul-module mb-32 md:mb-48 px-0 md:px-12">
              <style>{`
                .soul-card { border: 1px solid #121212; display: flex; flex-direction: column; background: #fff; padding: 0; position: relative; }
                @media (min-width: 768px) { .soul-card { flex-direction: row; } }
                
                .soul-img-box { width: 100%; min-height: 250px; background: #f9f9f9; overflow: hidden; }
                @media (min-width: 768px) { .soul-img-box { flex: 1; min-height: 400px; } }
                
                .soul-img-box img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.8s ease; }
                .soul-img-box:hover img { transform: scale(1.05); }
                
                .soul-info-box { width: 100%; padding: 30px; display: flex; flex-direction: column; justify-content: center; text-align: left; }
                @media (min-width: 768px) { .soul-info-box { flex: 1.3; padding: 50px; } }
                
                .soul-label { font-family: 'Noto Sans TC', sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 0.3em; color: #999; text-transform: uppercase; margin-bottom: 12px; }
                
                .soul-name { font-family: 'Noto Serif TC', serif; font-size: 32px; font-weight: 700; color: #121212; margin-bottom: 15px; line-height: 1.1; }
                @media (min-width: 768px) { .soul-name { font-size: 42px; } }
                
                .soul-hook { font-family: 'Noto Serif TC', serif; font-size: 16px; line-height: 1.8; color: #444; margin-bottom: 25px; text-justify: inter-word; }
                @media (min-width: 768px) { .soul-hook { font-size: 18px; } }
                
                .soul-chips { display: flex; gap: 8px; margin-bottom: 30px; flex-wrap: wrap; }
                .soul-chip { border: 1px solid #eee; padding: 4px 12px; font-size: 9px; font-weight: 700; color: #888; letter-spacing: 0.1em; border-radius: 2px; }
                
                .soul-drink-section { border-top: 1px solid #f5f5f5; padding-top: 25px; }
                .soul-drink-label { font-size: 9px; font-weight: 700; color: #ccc; margin-bottom: 15px; tracking: 0.2em; uppercase; }
                
                .soul-drink-row { display: flex; flex-direction: column; font-size: 13px; margin-bottom: 8px; color: #aaa; padding: 8px 0; transition: all 0.3s; }
                @media (min-width: 500px) { .soul-drink-row { flex-direction: row; justify-content: space-between; font-size: 14px; padding: 10px 0; } }
                
                .soul-drink-row.active { color: #121212; font-weight: 700; border-l-4 border-kiwi-dark pl-4 bg-gray-50; }
                
                .soul-btns { margin-top: 35px; display: flex; flex-direction: column; gap: 15px; }
                @media (min-width: 500px) { .soul-btns { flex-direction: row; gap: 20px; } }
                
                .soul-btn { flex: 1; border: 1px solid #121212; background: none; padding: 14px; font-size: 10px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; cursor: pointer; transition: all 0.3s; text-align: center; }
                @media (min-width: 768px) { .soul-btn { padding: 16px; font-size: 11px; letter-spacing: 0.3em; } }
                
                .soul-btn:hover { background: #121212; color: #fff; }
                .soul-btn-black { background: #121212; color: #fff; }
                
                .soul-alt-box { border-top: 1px solid #f0f0f0; margin-top: 0px; background: #fff; padding: 30px; }
                @media (min-width: 768px) { .soul-alt-box { padding: 50px; } }
              `}</style>

              <div className="soul-card shadow-2xl overflow-hidden">
                <div className="soul-img-box">
                  <img src={resultData.dessert.imageUrl} alt="Soul Dessert" />
                </div>
                <div className="soul-info-box">
                  <span className="soul-label">SOUL DESSERT 靈魂甜點</span>
                  <h3 className="soul-name">{anchor.name}</h3>
                  <p className="soul-hook">{anchor.hook}</p>
                  <div className="soul-chips">
                    <span className="soul-chip">系列：{anchor.series}</span>
                    <span className="soul-chip">象限：{anchor.quad}</span>
                  </div>
                  <div className="soul-drink-section">
                    <p className="soul-drink-label">你的狀態加成飲品推薦</p>
                    <div className={`soul-drink-row ${resultAT === 'A' ? 'active' : ''}`}>
                      <span className="tracking-widest">A（堅定型）最佳推薦</span>
                      <span className="font-serif italic mt-1 md:mt-0">{anchor.drinkA}</span>
                    </div>
                    <div className={`soul-drink-row ${resultAT === 'T' ? 'active' : ''}`}>
                      <span className="tracking-widest">T（動盪型）最佳推薦</span>
                      <span className="font-serif italic mt-1 md:mt-0">{anchor.drinkT}</span>
                    </div>
                  </div>
                  <div className="soul-btns" style={{ flexDirection: 'column' }} data-html2canvas-ignore>
                    <button onClick={handleLineShare} className="soul-btn" style={{ backgroundColor: '#06C755', color: 'white', border: '1px solid #06C755', width: '100%' }}>傳送給 LINE 好友</button>
                    <div style={{ display: 'flex', gap: '15px', width: '100%' }}>
                      <button className="soul-btn" onClick={() => setShowAlt(!showAlt)} style={{ flex: 1 }}>{showAlt ? '收起建議' : '同象限替換'}</button>
                      <button className="soul-btn soul-btn-black" onClick={() => setShowMenu(true)} style={{ flex: 1 }}>完整菜單</button>
                    </div>
                  </div>
                </div>
              </div>
            </div> {/* closes soul-module */}

            </>)} {/* closes !isLocked locked sections */}
          </div> {/* closes full-report-container */}

          {!isLocked && showAlt && (
            <div className="soul-alt-box border-x border-b border-black fade-in text-left">
              <p className="text-[10px] font-mono tracking-[0.3em] md:tracking-[0.4em] uppercase text-gray-300 mb-6 md:mb-8 font-bold">Alternative Selection 替換建議（同系同象限）</p>
              <div className="flex flex-col md:flex-row gap-8 md:gap-10">
                {anchor.alt.map((item: string) => (
                  <div key={item} className="flex flex-col">
                    <span className="font-serif text-xl md:text-2xl text-kiwi-dark font-bold border-b-2 border-kiwi-dark pb-2 mb-2">{item}</span>
                    <span className="text-[9px] text-gray-400 uppercase tracking-widest">OPTIMAL MATCH</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODAL MENU - 全螢幕響應式 */}
          {showMenu && (
            <div className="fixed inset-0 z-[1000] bg-black/95 flex items-center justify-center p-4 md:p-16 transition-all fade-in" onClick={() => setShowMenu(false)}>
              <div className="bg-white max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-16 relative rounded-sm shadow-2xl border border-white/20" onClick={e => e.stopPropagation()}>
                <button onClick={() => setShowMenu(false)} className="sticky top-0 right-0 float-right ml-4 text-4xl md:text-5xl font-light hover:rotate-90 transition-transform duration-300 z-50">&times;</button>
                <div className="mb-8 md:mb-12 mt-4 md:mt-0">
                  <h3 className="font-display text-3xl md:text-5xl font-bold mb-4 tracking-tighter">THE FULL MENU</h3>
                  <p className="text-gray-400 text-[10px] md:text-[11px] tracking-[0.3em] md:tracking-[0.4em] uppercase font-bold border-b border-gray-100 pb-4">把人格解析轉化為一份靈魂心錨</p>
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-mono font-bold text-kiwi-dark tracking-widest uppercase mb-6 bg-gray-50 px-4 py-2">Desserts 甜點類別</p>
                  {MENU_DATA.desserts.map(cat => (
                    <div key={cat.title} className="border-b border-gray-100 last:border-0">
                      <button className="w-full text-left py-4 md:py-6 font-serif text-xl md:text-2xl font-bold flex justify-between items-center group" onClick={() => setOpenAccordion(openAccordion === cat.title ? null : cat.title)}>
                        <span className="group-hover:pl-4 transition-all duration-300">{cat.title}</span>
                        <span className="font-light text-2xl md:text-3xl">{openAccordion === cat.title ? '−' : '+'}</span>
                      </button>
                      {openAccordion === cat.title && (
                        <div className="pb-8 md:pb-10 space-y-6 fade-in px-2 md:px-4">
                          <p className="text-xs md:text-sm italic text-gray-400 mb-6 border-l-4 border-kiwi-dark pl-4 md:pl-6 leading-relaxed">{cat.desc}</p>
                          <div className="grid gap-3 md:gap-4">
                            {cat.items.map(i => (
                              <div key={i} className="flex justify-between items-center text-lg md:text-xl font-serif border-b border-gray-50 pb-2">
                                <span>{i}</span>
                                <span className="text-[9px] font-mono text-gray-300 tracking-widest hidden md:inline">AVAILABLE</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  <p className="text-[10px] font-mono font-bold text-kiwi-dark tracking-widest uppercase mb-6 bg-gray-50 px-4 py-2 mt-8 md:mt-12">Drinks 飲品類別</p>
                  {MENU_DATA.drinks.map(cat => (
                    <div key={cat.title} className="border-b border-gray-100 last:border-0">
                      <button className="w-full text-left py-4 md:py-6 font-serif text-xl md:text-2xl font-bold flex justify-between items-center group" onClick={() => setOpenAccordion(openAccordion === cat.title ? null : cat.title)}>
                        <span className="group-hover:pl-4 transition-all duration-300">{cat.title}</span>
                        <span className="font-light text-2xl md:text-3xl">{openAccordion === cat.title ? '−' : '+'}</span>
                      </button>
                      {openAccordion === cat.title && (
                        <div className="pb-8 md:pb-10 space-y-6 fade-in px-2 md:px-4">
                          {/* Category Image */}
                          {cat.imageUrl && (
                            <div className="w-full h-48 md:h-64 mb-6 rounded-lg overflow-hidden border border-gray-100 shadow-sm">
                              <img src={cat.imageUrl} alt={cat.title} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className="grid gap-3 md:gap-4">
                            {cat.items.map(i => (
                              <div key={i} className="flex justify-between items-center text-lg md:text-xl font-serif border-b border-gray-50 pb-2">
                                <span>{i}</span>
                                <span className="text-[9px] font-mono text-gray-300 tracking-widest hidden md:inline">CRAFTED</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!isLocked && (
            <>
          {/* BRAND INTRO & GIF */}
          <div className="flex flex-col items-center py-20 md:py-32 border-t border-gray-100 bg-white/30">
            <a href="https://linktr.ee/moon_moon_dessert" target="_blank" rel="noopener noreferrer" className="group relative w-20 h-20 md:w-24 md:h-24 mb-10 rounded-full overflow-hidden border border-gray-100 shadow-2xl hover:scale-110 transition-all duration-500">
              <img src="https://media3.giphy.com/media/v1.Y2lkPTc5MGI3NjExM3N2cW13djJidTVwZ2YxdnlrcHRwZGFuNmExdGZnbDN4eW85YXZiaSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/LTRNEJfeVV17OTUEGF/giphy.gif" alt="KIWIMU Brand" className="w-full h-full object-cover" />
            </a>
            <div className="max-w-md px-6 text-center">
              <h4 className="text-xl md:text-2xl font-serif font-bold text-kiwi-dark mb-4 tracking-tight">探索內在與美味的邊界</h4>
              <p className="text-xs md:text-sm text-gray-500 leading-loose font-serif italic">
                KIWIMU 是一個致力於將人格探索與生活美學結合的創作品牌。<br className="hidden md:block" />
                我們相信每一種靈魂都有其獨特的風味，期待與你在這趟奇幻之旅中相遇。
              </p>
            </div>
          </div>

          {/* 12. ARCHIVE - 2 columns on mobile, 4 on desktop */}
          <div className="border-t border-gray-100 pt-20 md:pt-32">
            <h3 className="text-center text-[10px] md:text-[11px] font-bold tracking-[0.6em] md:tracking-[0.8em] uppercase mb-20 md:mb-32 text-gray-300 font-mono">PERSONALITY ARCHIVE <br className="md:hidden" /> 深度檔案館</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mb-20 md:mb-32">
              {ALL_TYPES.map(type => {
                const data = getResultData(type);
                return (
                  <button key={type} onClick={() => setSelectedOtherType(data)} className="group flex flex-col text-left transition-all duration-700 bg-white p-3 md:p-6 hover:shadow-2xl border border-gray-100 relative hover:-translate-y-2">
                    <div className="w-full aspect-square overflow-hidden bg-gray-50 mb-4 md:mb-8 border border-gray-100 shadow-sm relative">
                      <img src={data.characterImage} alt={type} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" />
                      {/* Overlay for aesthetic */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-500"></div>
                    </div>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-baseline mb-1 md:mb-2">
                      <span className="font-display font-bold text-xl md:text-3xl text-kiwi-dark">{type}</span>
                      <span className="text-[8px] md:text-[9px] font-mono text-gray-300 uppercase tracking-widest font-bold group-hover:text-black transition-colors hidden md:inline">INSPECT</span>
                    </div>
                    <span className="text-xs md:text-sm font-serif text-gray-500 italic font-medium truncate w-full">{data.title}</span>
                    <p className="mt-2 md:mt-4 text-[10px] md:text-[11px] text-gray-400 line-clamp-2 leading-relaxed opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity duration-500 hidden md:block">{data.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* NEXT JOURNEY — 導流 CTA */}
          <div className="max-w-5xl mx-auto px-6 py-20 md:py-32 border-t border-gray-100">
            <div className="mb-16 md:mb-24 text-center">
              <p className="text-[9px] md:text-[10px] font-mono text-gray-300 tracking-[0.5em] uppercase mb-2 font-bold">
                NEXT JOURNEY
              </p>
              <div className="w-16 h-[1px] bg-kiwi-dark mx-auto"></div>
            </div>
            <div className="space-y-0">
              {[
                {
                  id: 'state-explore',
                  number: '01',
                  title: '探索今日狀態',
                  subtitle: 'V1.5 STATE CARD',
                  description: '用 5 題快速捕捉你現在的節奏，生成一張可分享的 Kiwimu 狀態卡',
                  url: exploreUrl,
                  external: false,
                  onClick: () => trackButtonClick('v1_result_to_explore', 'v1_result_next_journey', exploreUrl),
                },
                {
                  id: 'v2-report',
                  number: '02',
                  title: '閱讀 V2 深度報告',
                  subtitle: 'V2 DEEP REPORT',
                  description: `把 ${fullResultType} 展開成 A/T 變體、關係、職場、原型與靈魂甜點的深度報告`,
                  url: v2ReportUrl,
                  external: false,
                  onClick: () => trackButtonClick('v1_result_to_v2_report', 'v1_result_next_journey', v2ReportUrl),
                },
                {
                  id: 'passport',
                  number: '03',
                  title: balance === null ? '回護照看今日任務' : `回護照看任務 · 會員點數 ${balance} P`,
                  subtitle: 'MEMBER PASSPORT',
                  description: '在家先做線上任務，到店再繼續集章；下次從護照查看紀錄',
                  url: passportUrl,
                  external: true,
                  onClick: () => trackOutboundClick('PASSPORT', 'navigation', { destination_type: 'passport', entry_surface: 'result_explore_more', section: 'zh-result-cta', mbti_type: resultData.id, url: passportUrl }),
                },
                {
                  id: 'dessert-booking',
                  number: '04',
                  title: '訂購靈魂甜點',
                  subtitle: 'ORDER DESSERT',
                  description: '線上預訂你的專屬甜點，到店取貨享受美味',
                  url: orderUrl,
                  external: true,
                  onClick: () => trackOutboundClick('DESSERT_BOOKING', 'navigation', { destination_type: orderUrl.startsWith('https://shop.') ? 'shop_product' : 'order_menu', entry_surface: 'result_dessert_card', section: 'zh-result-cta', mbti_type: resultData.id, url: orderUrl }),
                },
                {
                  id: 'moon-map',
                  number: '05',
                  title: '月島導覽地圖',
                  subtitle: 'ISLAND MAP',
                  description: '探索 Moon Moon 品牌生態，發現完整的島嶼世界',
                  url: `https://map.kiwimu.com?from=mbti_result_explore&mbti=${fullResultType}`,
                  external: true,
                  onClick: () => trackOutboundClick('MOON_MAP', 'navigation', { destination_type: 'map_explore', entry_surface: 'result_explore_more', section: 'zh-result-cta', mbti_type: resultData.id, url: `https://map.kiwimu.com?from=mbti_result_explore&mbti=${fullResultType}` }),
                },
              ].map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  onClick={item.onClick}
                  className="group block border-b border-gray-100 last:border-b-0 py-10 md:py-14 transition-all hover:bg-gray-50"
                >
                  <div className="flex items-start justify-between gap-6 md:gap-12">
                    <div className="flex-shrink-0">
                      <span className="text-5xl md:text-7xl font-display font-bold text-gray-100 group-hover:text-kiwi-dark transition-colors duration-500">{item.number}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[9px] md:text-[10px] font-mono text-gray-400 tracking-[0.3em] uppercase mb-3 font-bold">{item.subtitle}</p>
                      <h3 className="text-2xl md:text-3xl lg:text-4xl font-serif font-bold text-kiwi-dark mb-3 md:mb-4 group-hover:text-black transition-colors">{item.title}</h3>
                      <p className="text-sm md:text-base text-gray-600 leading-relaxed font-serif max-w-2xl">{item.description}</p>
                    </div>
                    <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-kiwi-dark transform group-hover:translate-x-2 transition-transform duration-300"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
            </>
          )}

          {/* V2 深度報告 — 引流到 V2 public teaser / paywall */}
          <div className="border-t border-gray-100 bg-[#F8F8F5] px-6 py-16 md:py-20">
            <div className="max-w-3xl mx-auto">
              <div
                className="rounded-3xl p-8 md:p-12 relative overflow-hidden"
                style={{ background: '#1A1A1A', color: '#F8F8F5' }}
              >
                <span
                  className="inline-flex items-center gap-2 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    background: '#D7C678',
                    color: '#1A1A1A',
                    border: '1px solid #1A1A1A',
                    borderRadius: 999,
                  }}
                >
                  <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: '#1A1A1A' }} />
                  V2 TEASER · NOW OPEN
                </span>
                <h3
                  className="mt-5 text-3xl md:text-4xl font-bold leading-[1.1]"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  你的 {fullResultType}<br className="md:hidden" />
                  可以往更深處讀
                </h3>
                <p className="mt-4 text-sm md:text-base leading-relaxed text-white/70">
                  V2 在 V1 基礎上加入 A / T 變體分流、心理原型層、關係與職場語境，寫成一份更完整的深度報告。<br />
                  {v1ResultV2OfferLine()}
                </p>
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <a
                    href={v2ReportUrl}
                    onClick={() => trackButtonClick('v1_result_to_v2_report', 'v1_result_upsell', v2ReportUrl)}
                    className="rounded-full px-5 py-4 text-center text-xs font-black uppercase tracking-[0.08em] md:text-sm md:tracking-[0.12em]"
                    style={{ background: '#D7C678', color: '#1A1A1A', border: '1px solid #D7C678' }}
                  >
                    查看我的 V2 深度報告
                  </a>
                  <a
                    href={V2_NOTIFY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackButtonClick('v1_result_line_follow', 'v1_result_upsell', V2_NOTIFY_URL);
                      // 這顆走 trackButtonClick 而非 trackOutboundClick，不會經過
                      // utmTracking 的 LINE cv 掛載點，需個別送出
                      trackLINEEvent(MARKETING_EVENTS.CLICK_LINE_CTA, { medium: 'v1_result_upsell' });
                    }}
                    className="rounded-full px-5 py-4 text-center text-xs font-semibold uppercase tracking-[0.12em] md:text-sm md:tracking-[0.18em]"
                    style={{ background: 'transparent', color: '#F8F8F5', border: '1px solid rgba(248,248,245,0.32)' }}
                  >
                    加入 LINE 接收更新
                  </a>
                </div>
                <p
                  className="mt-5 text-white/40"
                  style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}
                >
                  {v1ResultV2TrialNote()}
                </p>
              </div>
            </div>
          </div>

          {/* DISCLAIMER & FOOTER */}
          <div className="text-center max-w-2xl mx-auto py-16 md:py-24 border-t border-gray-100 px-6">
            <p className="text-[10px] md:text-[11px] font-mono text-gray-300 tracking-[0.4em] md:tracking-[0.5em] uppercase mb-6 font-bold">DISCLAIMER 免責聲明</p>
            <p className="text-sm md:text-base font-serif text-gray-400 leading-relaxed mb-8 italic">
              人格測驗提供的是一面鏡子，而非標籤。<br className="hidden md:block" />
              你永遠可以選擇成為不同的樣子。
            </p>
            <div className="flex flex-col items-center py-12 md:py-20">
              <a
                href={KOFI_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackButtonClick('ko_fi_footer', 'result_footer', KOFI_URL)}
                className="mb-8 inline-flex items-center justify-center border border-gray-200 px-5 py-2.5 text-[11px] font-bold tracking-[0.16em] text-gray-500 transition-colors hover:border-kiwi-dark hover:text-kiwi-dark"
              >
                請我喝咖啡
              </a>
              <p className="text-[9px] md:text-[10px] text-gray-300 tracking-[0.4em] md:tracking-[0.6em] uppercase font-mono font-bold">KIWIMU MBTI LAB © 2026</p>
            </div>
          </div>
        </div>

        {/* ── LOSS AVERSION BANNER — 匿名用戶才顯示，固定在浮動選單上方 */}
        {pastCharacter && !isSharedView && (user == null || user.isAnonymous) && !isArchiveMode && (
          <div className="fixed bottom-[96px] md:bottom-[100px] left-1/2 transform -translate-x-1/2 z-40 w-max max-w-[90vw]">
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-xl cursor-pointer transition-all hover:scale-105 active:scale-95"
              style={{ background: '#D7C678', color: '#000' }}
              onClick={() => { trackButtonClick('login_gate_banner', 'result_floating'); triggerFullReportLogin('floating_banner'); }}
            >
              <span className="text-[10px] md:text-[11px] font-black tracking-[0.08em] leading-tight min-[360px]:whitespace-nowrap">
                ✦ 你的靈魂配方將在離開後消散 — 入籍宇宙永久封存
              </span>
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </div>
          </div>
        )}

        {/* Floating Menu - compact mobile actions；收起時用 invisible，鍵盤也不會停在看不見的按鈕上 */}
        <div className={`${pastCharacter ? 'opacity-100' : 'invisible opacity-0'} fixed bottom-6 md:bottom-12 left-1/2 transform -translate-x-1/2 bg-black/95 text-white p-1.5 md:p-3 rounded-3xl md:rounded-full shadow-2xl flex items-center justify-between md:justify-center gap-1 md:gap-3 z-50 w-[calc(100vw-32px)] max-w-[430px] md:w-max md:max-w-[95vw] border border-white/10 backdrop-blur-xl transition-all duration-300 hover:scale-[1.02]`}>
          {/* LINE share */}
          <button onClick={handleLineShare} className="shrink-0 w-12 h-12 flex flex-col md:flex-row gap-1 items-center justify-center rounded-2xl md:rounded-full bg-[#06C755] hover:bg-[#05b34c] transition-all duration-300 border border-white/20 hover:scale-110 active:scale-95 shadow-lg" title="LINE 分享" aria-label="LINE 分享">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 md:w-6 md:h-6"><path d="M12 2C6.48 2 2 5.92 2 10.75c0 3.39 2.21 6.36 5.56 7.82-.16.63-.58 2.24-.66 2.65-.12.65.26 1.07 1 1.07.39 0 .86-.17 3.5-3.04.83.1 1.68.16 2.55.16 5.52 0 10-3.92 10-8.75S19.52 2 12 2zm1.09 11h-2.18c-.28 0-.5-.22-.5-.5v-1.63H8.78c-.28 0-.5-.22-.5-.5V8.87c0-.28.22-.5.5-.5h4.31c.28 0 .5.22.5.5v1.63h1.63c.28 0 .5.22.5.5v1.62c0 .28-.22.5-.5.5z" /></svg>
            <span className="md:hidden text-xs leading-none tracking-normal font-bold text-black">LINE</span>
          </button>
          <div className="hidden md:block shrink-0 w-[1px] h-4 md:h-6 bg-white/20"></div>
          {/* Retest */}
          <button onClick={handleRetestClick} className="shrink-0 w-12 h-12 md:w-auto md:h-auto md:px-8 md:py-3 rounded-2xl md:rounded-full hover:bg-gray-800 transition-all duration-300 text-[9px] md:text-[11px] font-bold tracking-[0.05em] md:tracking-[0.2em] uppercase whitespace-nowrap hover:scale-105 active:scale-95 flex flex-col md:flex-row gap-1 md:gap-0 items-center justify-center" title="重測" aria-label="重測">
            <svg className="w-4 h-4 md:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.2"><path strokeLinecap="round" strokeLinejoin="round" d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2M18.5 3.8V8h-4.2M5.5 20.2V16h4.2" /></svg>
            <span className="md:hidden text-xs leading-none tracking-normal">重測</span>
            <span className="hidden md:inline">Retest 重測</span>
          </button>
          {/* Archive / 入籍宇宙 */}
          {onViewArchive && !isArchiveMode && (
            <>
              <div className="hidden md:block shrink-0 w-[1px] h-4 md:h-6 bg-white/20"></div>
              <button
                onClick={() => { trackButtonClick(!user || user.isAnonymous ? '入籍宇宙' : '我的甜點館', 'result_floating'); onViewArchive(); }}
                className="shrink-0 w-12 h-12 md:w-auto md:h-auto md:px-8 md:py-3 rounded-2xl md:rounded-full hover:bg-gray-800 transition-all duration-300 text-[9px] md:text-[11px] font-bold tracking-[0.05em] md:tracking-[0.2em] whitespace-nowrap hover:scale-105 active:scale-95 flex flex-col md:flex-row gap-1 md:gap-0 items-center justify-center"
                title={!user || user.isAnonymous ? '入籍 Kiwimu 宇宙，永久保存你的靈魂配方' : '查看我的甜點館'}
                aria-label={!user || user.isAnonymous ? '入籍宇宙' : '我的甜點館'}
              >
                <svg className="w-4 h-4 md:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3l2.2 5.3L20 9l-4.4 3.8 1.3 5.8L12 15.5l-4.9 3.1 1.3-5.8L4 9l5.8-.7L12 3z" /></svg>
                <span className="md:hidden text-xs leading-none tracking-normal">{!user || user.isAnonymous ? '入籍' : '甜點館'}</span>
                <span className="hidden md:inline">{!user || user.isAnonymous ? '入籍宇宙 ✦' : '我的甜點館'}</span>
              </button>
            </>
          )}
          <div className="hidden md:block shrink-0 w-[1px] h-4 md:h-6 bg-white/20"></div>
          <a
            href={LINE_STICKER_SHOP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackButtonClick('LINE 貼圖', 'result_floating', LINE_STICKER_SHOP_URL)}
            className="hidden md:inline-flex shrink-0 px-3 md:px-6 py-2 md:py-3 rounded-full hover:bg-gray-800 transition-all duration-300 text-[9px] md:text-[11px] font-bold tracking-[0.05em] md:tracking-[0.15em] uppercase whitespace-nowrap hover:scale-105 active:scale-95"
            title="購買 LINE 貼圖"
          >
            LINE 貼圖
          </a>
          <div className="hidden md:block shrink-0 w-[1px] h-4 md:h-6 bg-white/20"></div>
          {/* 複製連結 */}
          <button
            onClick={handleCopyShareLink}
            className="shrink-0 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-1.5 w-12 h-12 md:w-auto md:h-auto md:px-6 md:py-3 rounded-2xl md:rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300 text-[9px] md:text-[11px] font-bold tracking-[0.05em] md:tracking-[0.15em] uppercase whitespace-nowrap hover:scale-105 active:scale-95"
            title="複製連結分享給朋友"
            aria-label="複製連結"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
            <span className="md:hidden text-xs leading-none tracking-normal">複製</span>
            <span className="hidden md:inline">複製連結</span>
          </button>
          <div className="hidden md:block shrink-0 w-[1px] h-4 md:h-6 bg-white/20"></div>
          {/* IG Story download — highlighted as primary CTA */}
          <button
            onClick={handleDownloadIG}
            className="shrink-0 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 w-12 h-12 md:w-auto md:h-auto md:px-5 md:py-3 rounded-2xl md:rounded-full transition-all duration-300 active:scale-95 hover:scale-105 shadow-lg"
            style={{ background: '#D7C678', color: '#000' }}
            title="下載 IG Story 限動圖卡"
            aria-label="下載 IG Story 限動圖卡"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="md:w-5 md:h-5 shrink-0"><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>
            <span className="md:hidden text-xs leading-none tracking-normal font-bold">限動</span>
            <span className="hidden md:inline text-[9px] md:text-[11px] font-black tracking-[0.05em] md:tracking-[0.15em] uppercase whitespace-nowrap">限動</span>
          </button>
        </div>

        {/* SHARE MODAL (In-app overlay for better mobile compatibility) */}
        {
          shareImage && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4 md:p-8 select-none" onClick={() => setShareImage(null)}>
              <div className="w-full max-w-lg bg-white rounded-2xl overflow-hidden flex flex-col shadow-2xl slide-up" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                  <span className="font-mono text-[10px] tracking-[0.2em] font-bold text-gray-400 uppercase">{shareImage.title}</span>
                  <button onClick={() => setShareImage(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-black hover:text-white transition-colors">&times;</button>
                </div>

                {/* Image preview + gesture hint */}
                <div className="overflow-y-auto max-h-[60vh] bg-gray-50 flex flex-col items-center relative">
                  {/* Long-press hint overlay */}
                  <div className="sticky top-0 w-full z-10 bg-black/80 backdrop-blur-sm px-5 py-3 flex items-center gap-3">
                    <span className="text-2xl">👇</span>
                    <div>
                      <p className="text-white text-[12px] font-bold leading-tight">長按圖片 → 儲存影像</p>
                      <p className="text-white/60 text-[10px] leading-tight mt-0.5">存到相簿後，直接貼到 IG 限動分享給朋友</p>
                    </div>
                  </div>
                  <img
                    src={shareImage.url}
                    alt="Share Result"
                    className="w-full h-auto cursor-pointer"
                    style={{ WebkitTouchCallout: 'default' }}
                  />
                </div>

                {/* CTAs */}
                <div className="p-4 bg-white border-t border-gray-100 flex flex-col gap-2.5">
                  {/* Primary: IG Story / Web Share API CTA */}
                  <button
                    onClick={async () => {
                      const shareUrl = getShareUrl();
                      trackResultShare('instagram', `${resultData.id}-${identitySuffix}`, user?.uid);
                      if (navigator.share) {
                        try {
                          await navigator.share({
                            title: `我的靈魂甜點是 ${anchor.name}！`,
                            text: `我在 Kiwimu MBTI Lab 測出了靈魂甜點「${anchor.name}」，你也來看看你是什麼甜點 ✦`,
                            url: shareUrl,
                          });
                        } catch { /* user cancelled */ }
                      } else {
                        await navigator.clipboard.writeText(shareUrl);
                        showCustomToast('連結已複製 ✦ 貼到 IG 限動分享吧 📲', 3000);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl text-[12px] font-black tracking-[0.08em] uppercase transition-all active:scale-95"
                    style={{ background: '#D7C678', color: '#000' }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>
                    分享到 IG 限動
                  </button>
                  {/* Secondary: LINE + 複製連結 */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        const shareUrl = getShareUrl();
                        const text = `我在 Kiwimu 測出了靈魂甜點「${anchor.name}」！你是哪種甜點？👉 ${shareUrl}`;
                        trackResultShare('line', `${resultData.id}-${identitySuffix}`, user?.uid);
                        window.open(`https://line.me/R/msg/text/?${encodeURIComponent(text)}`);
                      }}
                      className="flex items-center justify-center gap-2 bg-[#06C755] text-white py-3 rounded-xl text-[11px] font-bold"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M12 2C6.48 2 2 5.92 2 10.75c0 3.39 2.21 6.36 5.56 7.82-.16.63-.58 2.24-.66 2.65-.12.65.26 1.07 1 1.07.39 0 .86-.17 3.5-3.04.83.1 1.68.16 2.55.16 5.52 0 10-3.92 10-8.75S19.52 2 12 2zm1.09 11h-2.18c-.28 0-.5-.22-.5-.5v-1.63H8.78c-.28 0-.5-.22-.5-.5V8.87c0-.28.22-.5.5-.5h4.31c.28 0 .5.22.5.5v1.63h1.63c.28 0 .5.22.5.5v1.62c0 .28-.22.5-.5.5z" /></svg>
                      LINE 分享
                    </button>
                    <button
                      onClick={handleCopyShareLink}
                      className="flex items-center justify-center gap-2 bg-gray-100 text-gray-700 py-3 rounded-xl text-[11px] font-bold hover:bg-gray-200 transition-colors"
                    >
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                      複製連結
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        }

        {renderIGStoryCard('capture')}

        {/* MODAL ARCHIVE (Fully Responsive) */}
        {
          selectedOtherType && (
            <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/95 p-0 md:p-8 fade-in" onClick={() => setSelectedOtherType(null)}>
              <div className="w-full md:max-w-4xl h-[90vh] md:h-auto md:max-h-[85vh] overflow-y-auto bg-white flex flex-col md:flex-row relative slide-up shadow-2xl rounded-t-2xl md:rounded-sm" onClick={e => e.stopPropagation()}>

                {/* Close Button */}
                <button
                  onClick={() => setSelectedOtherType(null)}
                  className="absolute top-4 right-4 md:top-6 md:right-6 text-black z-20 hover:rotate-90 transition-all duration-300 w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/80 hover:bg-black hover:text-white shadow-lg"
                >
                  <span className="text-xl md:text-2xl font-light">&times;</span>
                </button>

                {/* Left: Compact Image Column */}
                <div className="w-full md:w-1/3 bg-gray-50 relative group h-[200px] md:h-auto shrink-0">
                  <img src={selectedOtherType.characterImage} className="w-full h-full object-cover absolute inset-0" alt={selectedOtherType.id} />
                  <div className="absolute bottom-0 left-0 w-full p-4 md:p-6 bg-gradient-to-t from-black/80 to-transparent">
                    <h3 className="text-3xl md:text-4xl font-display font-bold text-white tracking-tighter">{selectedOtherType.id}</h3>
                    <p className="text-white/80 text-[10px] md:text-xs font-serif italic mt-1">{selectedOtherType.title}</p>
                  </div>
                </div>

                {/* Right: Content Column */}
                <div className="w-full md:w-2/3 p-6 md:p-12 text-kiwi-dark text-left overflow-y-auto">
                  <div className="mb-6 md:mb-8 pb-6 md:pb-8 border-b border-gray-100">
                    <div className="border border-kiwi-dark/20 px-3 py-1 inline-block mb-4 md:mb-6 bg-white shadow-sm">
                      <p className="text-[8px] md:text-[9px] font-mono tracking-[0.3em] uppercase font-bold text-gray-500">ARCHIVE DATA</p>
                    </div>
                    <h4 className="text-xl md:text-3xl font-serif font-bold text-gray-800 leading-snug mb-3 md:mb-4">
                      {selectedOtherType.summary}
                    </h4>
                    <p className="text-sm md:text-base text-gray-500 font-serif italic">
                      {selectedOtherType.quote}
                    </p>
                  </div>

                  <div className="space-y-6 md:space-y-8">
                    <div>
                      <span className="block text-[8px] md:text-[9px] font-mono tracking-[0.3em] uppercase text-gray-400 mb-2 md:mb-3 font-bold">CORE ANALYSIS</span>
                      <p className="text-gray-700 leading-relaxed font-serif text-sm md:text-base text-justify">
                        {selectedOtherType.coreAnalysis}
                      </p>
                    </div>

                    <div>
                      <span className="block text-[8px] md:text-[9px] font-mono tracking-[0.3em] uppercase text-gray-400 mb-2 md:mb-3 font-bold">KEYWORDS</span>
                      <div className="flex flex-wrap gap-2">
                        {selectedOtherType.keywords.map(k => (
                          <span key={k} className="px-2 md:px-3 py-1 bg-gray-50 text-gray-500 text-[9px] md:text-[10px] tracking-widest font-bold uppercase">{k}</span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 md:gap-6 pt-2 md:pt-4">
                      <div>
                        <span className="block text-[8px] md:text-[9px] font-mono tracking-[0.2em] uppercase text-gray-300 mb-1 md:mb-2 font-bold">WORK</span>
                        <p className="text-[11px] md:text-xs text-gray-600 leading-relaxed">{selectedOtherType.career.style}</p>
                      </div>
                      <div>
                        <span className="block text-[8px] md:text-[9px] font-mono tracking-[0.2em] uppercase text-gray-300 mb-1 md:mb-2 font-bold">LOVE</span>
                        <p className="text-[11px] md:text-xs text-gray-600 leading-relaxed">{selectedOtherType.relationships.style}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Toast Notification — dynamic message */}
        {showToast && (
          <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[200] fade-in pointer-events-none">
            <div className="bg-black text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 max-w-[90vw]">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-sm font-medium">{toastMsg}</span>
            </div>
          </div>
        )}
      </div>
    </div >
  );
};

export default Result;
