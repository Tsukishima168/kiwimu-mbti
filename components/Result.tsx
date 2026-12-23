import React, { useEffect, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import ResultCardFlow from './ResultCardFlow';
import ResultLegacyDump from './ResultLegacyDump';
import type { AppUser } from '../types';
import { MbtiResultData, Score } from '../types';
import { getResultData } from '../constants';
import { getVariant } from '../utils/logic';
import { clearFreshResult, isFreshResult } from '../utils/freshResult';
import type { PassportLoginUiOptions } from '../utils/authStorage';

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

const Result: React.FC<ResultProps> = (props) => {
    const { language } = useLanguage();
    const [reveal] = useState(() => isFreshResult() && !props.isSharedView && !props.isArchiveMode);
    useEffect(clearFreshResult, []);
    const revealClass = reveal ? 'kw-reveal' : 'contents';

    // If language is zh, use the legacy V1 design and content
    if (language === 'zh') {
        // Force V1 content from constants.ts to ensure "V1 content" requirement
        const variant = getVariant(props.rawScores);
        const v1Data = getResultData(props.resultData.id, variant);
        return <div className={revealClass}><ResultLegacyDump {...props} resultData={v1Data} isSharedView={props.isSharedView} /></div>;
    }

    // Otherwise, use the new V2 story-like design
    return <div className={revealClass}><ResultCardFlow {...props} /></div>;
};

export default Result;
