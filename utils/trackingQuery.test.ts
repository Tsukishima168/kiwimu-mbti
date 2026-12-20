import { describe, expect, it } from 'vitest';
import { hasNonTrackingQuery } from './trackingQuery';

describe('hasNonTrackingQuery', () => {
  it.each(['', '?', '?utm_id=abc&fbclid=x', '?igsh=x&gclid=y', '?srsltid=x', '?ttclid=x&msclkid=y', '?from=map_universe_rail', '?utm_source=ig&utm_medium=social&from=x'])('可收錄：%s', (search) => {
    expect(hasNonTrackingQuery(search)).toBe(false);
  });

  it.each(['?code=abc', '?fbclid=x&code=y', '?gclid=x&access_token=y', '?igsh=x&state=y', '?from=x&lang=en', '?mbti=INFP', '?order_id=1&utm_source=ig'])('不收錄：%s', (search) => {
    expect(hasNonTrackingQuery(search)).toBe(true);
  });
});
