import React from 'react';
import { CardProps } from './Types';
import { trackAction } from '../../utils/userDataCollector';
import { buildV2ReportPath } from '../../utils/v2Routes';

export const V2UpgradeCard: React.FC<CardProps> = ({
  resultData,
  identitySuffix,
  displayKeywords,
  onPrev,
  onRetest,
  isArchiveMode,
  i18nContent,
  cardText,
}) => {
  const fullType = `${resultData.id}-${identitySuffix}`;

  const handleUpgrade = () => {
    trackAction('v2_upgrade_click', {
      source: 'v1_result_card',
      mbtiType: fullType,
    });

    window.location.assign(`${buildV2ReportPath(fullType)}?source=v1_result_card`);
  };

  return (
    <div className="kw-dark-surface w-full h-full flex flex-col bg-[#0D1C15] text-[#F3EFE2] overflow-hidden pb-16">
      <div className="flex-1 overflow-y-auto no-scrollbar scroll-smooth px-6 pt-16 pb-10">
        <div className="inline-flex items-center rounded-full border border-[#F3EFE2]/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#D7C678]">
          {cardText.v2.badge}
        </div>

        <div className="mt-8 space-y-4">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#F3EFE2]/60">{cardText.v2.done}</p>
          <h2 className="text-4xl font-display font-bold leading-none">{fullType}</h2>
          <p className="text-lg font-serif leading-relaxed text-[#F3EFE2]/80">{i18nContent.summary}</p>
        </div>

        <div className="mt-10 rounded-[20px] border border-[#F3EFE2]/15 bg-[#1B3124] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#D7C678]">{cardText.v2.unlocks}</p>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#F3EFE2]/85">
            {cardText.v2.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-2">
          {displayKeywords.slice(0, 3).map((keyword) => (
            <div key={keyword} className="rounded-xl border border-[#F3EFE2]/15 bg-[#1B3124] px-3 py-4 text-center text-xs font-medium tracking-wide text-[#F3EFE2]/85">
              {keyword}
            </div>
          ))}
        </div>

        <div className="mt-10 space-y-4 rounded-[20px] border border-dashed border-[#F3EFE2]/20 bg-[#12241A] p-6">
          <p className="text-sm leading-relaxed text-[#F3EFE2]/75">
            {cardText.v2.preview}
          </p>
          <p className="text-sm leading-relaxed text-[#D7C678]">{cardText.v2.languageNote}</p>
        </div>
      </div>

      <div className="border-t border-[#F3EFE2]/15 bg-[#12241A] px-6 py-5">
        <button
          onClick={handleUpgrade}
          className="w-full rounded-full bg-[#D7C678] px-6 py-4 text-sm font-black uppercase tracking-[0.18em] text-[#1F2F1F] transition-transform hover:scale-[1.01] active:scale-[0.99]"
        >
          {cardText.v2.cta}
        </button>
        {onPrev && (
          <button
            onClick={onPrev}
            className="mt-3 w-full rounded-full border border-[#F3EFE2]/20 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#F3EFE2]/75 transition-colors hover:bg-[#1B3124]"
          >
            {cardText.v2.back}
          </button>
        )}
        {onRetest && !isArchiveMode && (
          <button onClick={onRetest} className="mt-1 w-full min-h-11 text-xs text-[#F3EFE2]/75 underline underline-offset-4">
            {cardText.retake}
          </button>
        )}
      </div>
    </div>
  );
};
