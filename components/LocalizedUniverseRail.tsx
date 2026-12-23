import React, { useSyncExternalStore } from 'react';
import KiwimuUniverseRail, { type KiwimuUniverseRailProps } from './KiwimuUniverseRail';
import { RAIL_TEXT } from '../i18n/v1CardText';

// KiwimuUniverseRail.tsx 五站必須逐字相同，不能單站改字。這裡只替換它輸出的文字。
type Foreign = 'en' | 'ja' | 'ko';
const CURRENT = /^更多站點，目前在(.+)$/;
const ON_NOW: Record<Foreign, (site: string) => string> = {
  en: (site) => `More sites, now on ${site}`,
  ja: (site) => `その他のサイト（現在：${site}）`,
  ko: (site) => `더 많은 사이트, 현재 ${site}`,
};

const translate = (text: string, language: Foreign): string => {
  const current = text.match(CURRENT);
  if (current) return ON_NOW[language](translate(current[1], language));
  return RAIL_TEXT[text]?.[language] ?? text;
};

const localize = (node: React.ReactNode, language: Foreign): React.ReactNode => {
  if (typeof node === 'string') return translate(node, language);
  if (Array.isArray(node)) return node.map((child) => localize(child, language));
  if (!React.isValidElement<Record<string, unknown>>(node)) return node;
  const { children, 'aria-label': label } = node.props;
  const next: Record<string, unknown> = {};
  if (typeof label === 'string') next['aria-label'] = translate(label, language);
  if (children === undefined) return React.cloneElement(node, next);
  const localized = localize(children as React.ReactNode, language);
  // 陣列要攤開成多個子項，否則 React 會把固定的子項當成清單並警告缺 key。
  return Array.isArray(localized)
    ? React.cloneElement(node, next, ...localized)
    : React.cloneElement(node, next, localized);
};

const subscribe = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
};
const readLanguage = () => document.documentElement.lang;

const LocalizedUniverseRail: React.FC<KiwimuUniverseRailProps> = (props) => {
  const lang = useSyncExternalStore(subscribe, readLanguage);
  // 直接呼叫才拿得到輸出的內容；它的 hooks 每次都會以相同順序執行。
  const rail = KiwimuUniverseRail(props) as React.ReactNode;
  return <>{lang === 'en' || lang === 'ja' || lang === 'ko' ? localize(rail, lang) : rail}</>;
};

export default LocalizedUniverseRail;
