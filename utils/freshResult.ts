// 只有「剛做完測驗」才播揭曉動態；重看、分享連結與存檔都不播。
let fresh = false;

export const markFreshResult = () => { fresh = true; };
export const isFreshResult = () => fresh;
export const clearFreshResult = () => { fresh = false; };
