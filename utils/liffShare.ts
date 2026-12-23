// LIFF may read sessionStorage while its module is evaluated. Load this
// optional share integration inside a guarded action so it cannot blank the site.
const loadLiff = async () => (await import('@line/liff')).default;

const liffId = import.meta.env.VITE_LINE_LIFF_ID;

// 初始化成功才會有值。按下分享時靠它當場判斷要走 LIFF 還是一般連結，不能先 await。
let readyLiff: Awaited<ReturnType<typeof loadLiff>> | null = null;

export const initLiff = async () => {
    if (!liffId) {
        console.warn('VITE_LINE_LIFF_ID is not set in environment variables');
        return false;
    }
    try {
        const liff = await loadLiff();
        await liff.init({ liffId });
        readyLiff = liff;
        console.log('LIFF initialized successfully.');
        return true;
    } catch {
        console.warn('LIFF initialization unavailable in this browser.');
        return false;
    }
};

const canUseSharePicker = (liff: NonNullable<typeof readyLiff>): boolean => {
    try {
        return liff.isLoggedIn() && liff.isApiAvailable('shareTargetPicker');
    } catch {
        return false;
    }
};

// 沒有 LIFF 時的退回方式：開 LINE 的文字分享頁（與結果頁解鎖視窗的 LINE 分享同一種連結與文字）。
const lineTextShareUrl = (mbtiType: string, dessertTitle: string): string => {
    const shareUrl = `${window.location.origin}?r=${mbtiType}`;
    const text = `我在 Kiwimu 測出了靈魂甜點「${dessertTitle}」！你是哪種甜點？👉 ${shareUrl}`;
    return `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
};

/**
 * Triggers the LINE Share Target Picker, or LINE's text share page when LIFF is
 * missing or fails. A dismissed picker stays silent.
 * @param {string} mbtiType - The user's MBTI result (e.g., INFP)
 * @param {string} dessertTitle - The recommended dessert name
 * @param {string} foreignText - Ready-made share text for the en / ja / ko pages
 * @returns {Promise<boolean>} - True only if shared through the picker.
 */
export const shareResultToLine = async (mbtiType: string, dessertTitle: string, foreignText?: string): Promise<boolean> => {
    const fallbackUrl = foreignText
        ? `https://line.me/R/msg/text/?${encodeURIComponent(foreignText)}`
        : lineTextShareUrl(mbtiType, dessertTitle);
    // 外語介面改用文字分享：分享卡片的內容只有中文。
    const liff = foreignText ? null : readyLiff;
    if (!liff || !canUseSharePicker(liff)) {
        // 必須在點擊當下同步開啟：iPhone Safari 會擋掉 await 之後的 window.open。被擋就改在本頁開。
        if (!window.open(fallbackUrl)) window.location.href = fallbackUrl;
        return false;
    }

    // R7: mbti.kiwimu.com does not resolve (no DNS record) — link to the real,
    // existing kiwimu.com route instead. `from` lets the landing site's
    // kw_attr cookie (R4) record that this visit came from a LINE share.
    const siteUrl = 'https://kiwimu.com/?from=mbti_line_share';

    const flexMessage = {
        type: "flex" as const,
        altText: `我測出了專屬的靈魂甜點，你也來試試！`,
        contents: {
            type: "bubble" as const,
            size: "kilo" as const,
            hero: {
                type: "image" as const,
                // R7: /assets/og-image-mbti.png does not exist (SPA fallback returns
                // index.html, not an image) — reuse index.html's working og:image.
                url: "https://res.cloudinary.com/dvizdsv4m/image/upload/v1771485556/index-image-2_prd43w.png",
                size: "full" as const,
                aspectRatio: "20:13" as const,
                aspectMode: "cover" as const,
                action: {
                    type: "uri" as const,
                    label: "Open Link",
                    uri: siteUrl
                }
            },
            body: {
                type: "box" as const,
                layout: "vertical" as const,
                contents: [
                    {
                        type: "text" as const,
                        text: `我的專屬甜點是`,
                        weight: "bold" as const,
                        color: "#888888",
                        size: "sm" as const
                    },
                    {
                        type: "text" as const,
                        text: dessertTitle,
                        weight: "bold" as const,
                        size: "xl" as const,
                        margin: "md" as const,
                        wrap: true
                    },
                    {
                        type: "text" as const,
                        text: `MBTI: ${mbtiType}`,
                        size: "sm" as const,
                        color: "#aaaaaa",
                        wrap: true,
                        margin: "sm" as const
                    }
                ]
            },
            footer: {
                type: "box" as const,
                layout: "vertical" as const,
                spacing: "sm" as const,
                contents: [
                    {
                        type: "button" as const,
                        style: "primary" as const,
                        color: "#dbb589",
                        height: "sm" as const,
                        action: {
                            type: "uri" as const,
                            label: "我也要測測看",
                            uri: siteUrl
                        }
                    }
                ],
                flex: 0
            }
        }
    };

    try {
        const res = await liff.shareTargetPicker([flexMessage]);
        if (res) {
            console.log('Flex message sent successfully');
            return true;
        } else {
            console.log('User cancelled share target picker');
            return false;
        }
    } catch {
        console.warn('LINE sharing unavailable in this browser.');
        // 這裡已在 await 之後，開新視窗會被擋，改用不會被擋的導頁。
        window.location.href = fallbackUrl;
        return false;
    }
};
