/** 結果分享連結。from 讓來源紀錄分得出是從哪種分享進來的；r 由 App 讀取，直接打開該型結果。 */
export const resultShareUrl = (code: string, from: 'mbti_result_share' | 'mbti_line_share', origin = window.location.origin) =>
  `${origin}/?r=${code}&from=${from}`;
