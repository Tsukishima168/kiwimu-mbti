import crypto from 'node:crypto';

type LinePayMethod = 'GET' | 'POST';

export type LinePayRequestOptions = {
  method: LinePayMethod;
  apiPath: string;
  queryString?: string;
  data?: unknown;
};

export type LinePayApiResponse<T> = {
  returnCode: string;
  returnMessage: string;
  info?: T;
};

export type LinePayPaymentRequestOptions = {
  extra?: {
    branchName?: string;
    branchId?: string;
  };
};

export type LinePayPaymentRequestInfo = {
  transactionId: string;
  paymentAccessToken?: string;
  paymentUrl?: {
    web?: string;
    app?: string;
  };
};

export const V2_LINE_PAY_ORDER_PATTERN = /^V2-[A-Z]{4}-[AT]-\d+-[0-9a-f]{32}$/;
export const V2_ORDER_COOKIE_NAME = '__Host-kiwimu-v2-order';
export const V2_PENDING_ORDER_COOKIE_NAME = '__Host-kiwimu-v2-pending-order';
export { V2_REPORT_PRICE_TWD, V2_REPORT_CURRENCY } from '../shared/v2Product.js';
// Shown in the LINE Pay merchant console (交易紀錄 → 分店名稱). This LINE Pay
// merchant is shared with shop.kiwimu.com, so the branch tells MBTI orders apart.
export const V2_LINE_PAY_BRANCH_NAME = 'Kiwimu MBTI';
export const V2_LINE_PAY_BRANCH_ID = 'mbti';
const V2_ORDER_COOKIE_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;
const V2_PENDING_ORDER_COOKIE_MAX_AGE_SECONDS = 30 * 60;

function getBaseUrl() {
  return process.env.LINE_PAY_BASE_URL || 'https://sandbox-api-pay.line.me';
}

export function getLinePayConfig() {
  const channelId = process.env.LINE_PAY_CHANNEL_ID;
  const channelSecret = process.env.LINE_PAY_CHANNEL_SECRET;
  const baseUrl = getBaseUrl();
  const apiVersion = process.env.LINE_PAY_API_VERSION || 'v3';

  if (!channelId || !channelSecret) {
    throw new Error('LINE Pay is not configured');
  }

  return {
    channelId,
    channelSecret,
    baseUrl,
    apiVersion,
  };
}

function signLinePayRequest(secret: string, message: string) {
  return crypto.createHmac('sha256', secret).update(message).digest('base64');
}

export async function requestLinePay<T>({
  method,
  apiPath,
  queryString = '',
  data = null,
}: LinePayRequestOptions): Promise<LinePayApiResponse<T>> {
  const { channelId, channelSecret, baseUrl } = getLinePayConfig();
  const nonce = crypto.randomUUID();
  const body = data ? JSON.stringify(data) : '';
  const signaturePayload =
    method === 'GET'
      ? `${channelSecret}${apiPath}${queryString}${nonce}`
      : `${channelSecret}${apiPath}${body}${nonce}`;
  const signature = signLinePayRequest(channelSecret, signaturePayload);
  const url = `${baseUrl}${apiPath}${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-LINE-ChannelId': channelId,
      'X-LINE-Authorization-Nonce': nonce,
      'X-LINE-Authorization': signature,
    },
    body: method === 'POST' ? body : undefined,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LINE Pay HTTP ${response.status}: ${text}`);
  }

  return parseLinePayApiResponse<T>(await response.text());
}

export function buildLinePayApiPath(pathname: string) {
  const { apiVersion } = getLinePayConfig();
  return `/${apiVersion}${pathname}`;
}

export function buildV2LinePayOrderId(mbtiType: string) {
  const normalizedType = mbtiType.toUpperCase();
  const stamp = Date.now();
  // The order id is also the anonymous buyer's proof when loading paid content.
  // Keep 128 bits of entropy so a timestamp does not reduce it to a guessable key.
  const suffix = crypto.randomBytes(16).toString('hex');
  return `V2-${normalizedType}-${stamp}-${suffix}`;
}

export function parseMbtiTypeFromOrderId(orderId?: string | null) {
  if (!orderId) return null;
  const match = orderId.match(/^V2-([A-Z]{4}-[AT])-/);
  return match ? match[1] : null;
}

function readV2Cookie(cookieHeader: string | string[] | null | undefined, cookieName: string) {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join(';') : cookieHeader || '';
  const encodedValue = raw
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  if (!encodedValue) return '';

  try {
    const orderId = decodeURIComponent(encodedValue);
    return V2_LINE_PAY_ORDER_PATTERN.test(orderId) ? orderId : '';
  } catch {
    return '';
  }
}

export function readV2OrderIdCookie(cookieHeader?: string | string[] | null) {
  return readV2Cookie(cookieHeader, V2_ORDER_COOKIE_NAME);
}

export function readV2PendingOrderIdCookie(cookieHeader?: string | string[] | null) {
  return readV2Cookie(cookieHeader, V2_PENDING_ORDER_COOKIE_NAME);
}

export function buildV2OrderCookie(orderId: string) {
  if (!V2_LINE_PAY_ORDER_PATTERN.test(orderId)) {
    throw new Error('Invalid V2 LINE Pay order id');
  }
  // __Host- cookies require Path=/ and no Domain attribute. The broader path is
  // the price of browser-enforced host scoping; HttpOnly keeps the proof out of JS.
  return `${V2_ORDER_COOKIE_NAME}=${encodeURIComponent(orderId)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${V2_ORDER_COOKIE_MAX_AGE_SECONDS}`;
}

export function buildV2PendingOrderCookie(orderId: string) {
  if (!V2_LINE_PAY_ORDER_PATTERN.test(orderId)) {
    throw new Error('Invalid V2 LINE Pay order id');
  }
  return `${V2_PENDING_ORDER_COOKIE_NAME}=${encodeURIComponent(orderId)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${V2_PENDING_ORDER_COOKIE_MAX_AGE_SECONDS}`;
}

export function clearV2PendingOrderCookie() {
  return `${V2_PENDING_ORDER_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

const DEFAULT_APP_BASE_URL = 'https://kiwimu.com';

function isAllowedAppOrigin(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    if (isLocalHost && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      return parsed.origin;
    }
    if (parsed.protocol !== 'https:') return null;
    if (host === 'kiwimu.com' || host.endsWith('.kiwimu.com')) {
      return parsed.origin;
    }
    const vercelHost = process.env.VERCEL_URL?.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
    if (vercelHost && host === vercelHost) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildAppBaseUrl(requestOrigin?: string) {
  const configured = process.env.APP_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const safeOrigin = typeof requestOrigin === 'string' ? isAllowedAppOrigin(requestOrigin.trim()) : null;
  return safeOrigin || DEFAULT_APP_BASE_URL;
}

export function isLinePaySuccessCode(returnCode: string) {
  return returnCode === '0000';
}

export function parseLinePayApiResponse<T>(text: string): LinePayApiResponse<T> {
  const bigintSafeText = text.replace(/:\s*(\d{16,})(?=\s*[,}\]])/g, ': "$1"');
  return JSON.parse(bigintSafeText) as LinePayApiResponse<T>;
}
