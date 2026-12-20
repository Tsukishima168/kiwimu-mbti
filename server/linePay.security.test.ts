import { afterEach, describe, expect, it } from 'vitest';
import {
  buildAppBaseUrl,
  buildV2LinePayOrderId,
  buildV2OrderCookie,
  buildV2PendingOrderCookie,
  clearV2PendingOrderCookie,
  parseLinePayApiResponse,
  parseMbtiTypeFromOrderId,
  readV2PendingOrderIdCookie,
  readV2OrderIdCookie,
} from './linePay';

describe('V2 LINE Pay order proof', () => {
  it('uses a type-bound 128-bit random suffix', () => {
    const orderId = buildV2LinePayOrderId('infj-a');

    expect(orderId).toMatch(/^V2-INFJ-A-\d+-[0-9a-f]{32}$/);
    expect(parseMbtiTypeFromOrderId(orderId)).toBe('INFJ-A');
  });

  it('does not repeat across independent orders', () => {
    expect(buildV2LinePayOrderId('ESTJ-T')).not.toBe(buildV2LinePayOrderId('ESTJ-T'));
  });

  it('round-trips the order proof through a scoped HttpOnly cookie', () => {
    const orderId = buildV2LinePayOrderId('INFJ-T');
    const cookie = buildV2OrderCookie(orderId);

    expect(cookie).toContain('__Host-kiwimu-v2-order=');
    expect(cookie).toContain('Path=/;');
    expect(cookie).toContain('Max-Age=7776000');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(readV2OrderIdCookie(cookie)).toBe(orderId);
  });

  it('round-trips the pending order proof through a short-lived HttpOnly cookie', () => {
    const orderId = buildV2LinePayOrderId('ENFP-A');
    const cookie = buildV2PendingOrderCookie(orderId);

    expect(cookie).toContain('__Host-kiwimu-v2-pending-order=');
    expect(cookie).toContain('Path=/;');
    expect(cookie).toContain('Max-Age=1800');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(readV2PendingOrderIdCookie(cookie)).toBe(orderId);
    expect(clearV2PendingOrderCookie()).toContain('Max-Age=0');
  });

  it('keeps LINE Pay transaction ids as exact strings', () => {
    const payload = parseLinePayApiResponse<{ transactionId: string }>(
      '{"returnCode":"0000","returnMessage":"OK","info":{"transactionId":2026090902381099110}}',
    );

    expect(payload.info?.transactionId).toBe('2026090902381099110');
  });
});

describe('buildAppBaseUrl origin allowlist', () => {
  const originalBaseUrl = process.env.APP_BASE_URL;
  const originalVercelUrl = process.env.VERCEL_URL;

  afterEach(() => {
    if (originalBaseUrl === undefined) {
      delete process.env.APP_BASE_URL;
    } else {
      process.env.APP_BASE_URL = originalBaseUrl;
    }
    if (originalVercelUrl === undefined) {
      delete process.env.VERCEL_URL;
    } else {
      process.env.VERCEL_URL = originalVercelUrl;
    }
  });

  it('prefers APP_BASE_URL and trims trailing slashes', () => {
    process.env.APP_BASE_URL = 'https://kiwimu.com/';
    expect(buildAppBaseUrl('https://evil.example')).toBe('https://kiwimu.com');
  });

  it('accepts trusted kiwimu, matching VERCEL_URL preview, and localhost origins when APP_BASE_URL is unset', () => {
    delete process.env.APP_BASE_URL;
    process.env.VERCEL_URL = 'kiwimu-preview-123.vercel.app';
    expect(buildAppBaseUrl('https://kiwimu.com')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl('https://www.kiwimu.com')).toBe('https://www.kiwimu.com');
    expect(buildAppBaseUrl('https://kiwimu-preview-123.vercel.app')).toBe('https://kiwimu-preview-123.vercel.app');
    expect(buildAppBaseUrl('http://localhost:5173')).toBe('http://localhost:5173');
    expect(buildAppBaseUrl('http://127.0.0.1:4173')).toBe('http://127.0.0.1:4173');
  });

  it('rejects untrusted or forged origins including unrelated vercel apps', () => {
    delete process.env.APP_BASE_URL;
    process.env.VERCEL_URL = 'kiwimu-preview-123.vercel.app';
    expect(buildAppBaseUrl('https://evil.example')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl('https://attacker.vercel.app')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl('https://kiwimu.com.evil.example')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl('http://kiwimu.com')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl('javascript:alert(1)')).toBe('https://kiwimu.com');
    expect(buildAppBaseUrl(undefined)).toBe('https://kiwimu.com');
  });
});
