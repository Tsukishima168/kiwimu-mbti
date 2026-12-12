/**
 * 只帶追蹤參數的網址（?from=、utm_*）內容與乾淨網址相同，靠 canonical 合併即可，不該標 noindex。
 * 帶其他參數（登入回傳、結果、語言等）仍視為不收錄。
 */
const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_id',
  'utm_source_platform',
  'utm_creative_format',
  'utm_marketing_tactic',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'fbclid',
  'igsh',
  'igshid',
  'msclkid',
  'ttclid',
  'twclid',
  'li_fat_id',
  'srsltid',
  'from',
  'source',
  'source_site',
  'origin_path',
  'entry_surface',
  'destination_type',
]);

export const hasNonTrackingQuery = (search: string): boolean =>
  Array.from(new URLSearchParams(search).keys()).some((key) => !TRACKING_PARAMS.has(key));
