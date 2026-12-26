import React, { useState, useEffect } from 'react';
import type { AppUser } from '../types';
import { TestRun } from '../types';
import { useCloudSync } from '../hooks/useCloudSync';
import { trackButtonClick } from '../utils/analytics';
import { buildMoonMapLink, trackOutboundClick } from '../utils/utmTracking';
import { useLanguage } from '../contexts/LanguageContext';
import RunTimeline from './RunTimeline';
import RunDetail from './RunDetail';
import Comparison from './Comparison';
import TestStats from './TestStats';
import UserSettings from './UserSettings';
import ExploreMore from './ExploreMore';

interface MyArchiveProps {
    user: AppUser;
    onBack?: () => void;
}

type ViewMode = 'timeline' | 'comparison' | 'detail' | 'stats' | 'settings' | 'explore';

export const MyArchive: React.FC<MyArchiveProps> = ({ user, onBack }) => {
    const [testRuns, setTestRuns] = useState<TestRun[]>([]);
    const [selectedRun, setSelectedRun] = useState<TestRun | null>(null);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<ViewMode>('timeline');

    const { getUserTestRuns } = useCloudSync(user);
    const { t } = useLanguage();

    useEffect(() => {
        const loadTestRuns = async () => {
            setLoading(true);
            const runs = await getUserTestRuns();
            setTestRuns(runs);
            setLoading(false);
        };

        if (user) {
            loadTestRuns();
        }
    }, [user]);

    const handleSelectRun = (run: TestRun) => {
        setSelectedRun(run);
        setViewMode('detail');
    };

    const handleBackToTimeline = () => {
        setSelectedRun(null);
        setViewMode('timeline');
    };

    const handleViewChange = (view: ViewMode) => {
        setViewMode(view);
        setSelectedRun(null);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-kiwi-paper flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block w-8 h-8 border-2 border-kiwi-dark border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-gray-600 font-mono text-sm tracking-wider">{t('archive_loading')}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-kiwi-paper">
            {/* Settings View */}
            {viewMode === 'settings' && (
                <UserSettings user={user} onBack={() => handleViewChange('timeline')} />
            )}

            {/* Detail View */}
            {viewMode === 'detail' && selectedRun ? (
                <RunDetail run={selectedRun} onBack={handleBackToTimeline} />
            ) : viewMode !== 'settings' ? (
                <>
                    {/* Cross-link between V1 Archive and V2 Report Library */}
                    <nav aria-label="紀錄切換" className="max-w-4xl mx-auto px-6 pt-8 pb-2 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center min-h-11 px-4 border border-[#1F2F1F] bg-[#1F2F1F] text-[#F5F0E8] text-sm font-medium">
                                {t('my_archive')}
                            </span>
                            <a
                                href="/read/library"
                                onClick={() => trackButtonClick('archive_to_v2_library', 'archive_header', '/read/library')}
                                className="inline-flex items-center gap-1.5 min-h-11 px-4 border border-[#1A1A1A]/20 bg-white/70 text-[#1F2F1F] hover:border-[#1F2F1F] hover:bg-white text-sm font-medium transition-colors"
                            >
                                <span>V2 我的報告</span>
                                <span aria-hidden="true">→</span>
                            </a>
                        </div>
                        <a
                            href="/read"
                            onClick={() => trackButtonClick('archive_to_v2_entry', 'archive_header', '/read')}
                            className="inline-flex items-center gap-1 min-h-11 px-2 text-sm text-[#5F6856] hover:text-[#1F2F1F] underline underline-offset-4 transition-colors"
                        >
                            <span>探索 V2 深度報告</span>
                            <span aria-hidden="true">→</span>
                        </a>
                    </nav>

                    {/* Moon Island Cross-Site Link */}
                    {testRuns.length > 0 && (
                        <div className="max-w-4xl mx-auto px-6 pt-6 pb-6">
                            <div className="kw-dark-surface bg-[#1F2F1F] text-[#F5F0E8] border border-[#1A1A1A] p-6 md:p-8">
                                <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#D7C678] flex-shrink-0" aria-hidden="true">
                                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                                            </svg>
                                            <h3 className="text-xl md:text-2xl font-serif font-bold text-[#F5F0E8]">{t('island_link_title')}</h3>
                                        </div>
                                        <p className="text-sm md:text-base text-[#D8D7C4] mb-2">
                                            {t('island_link_synced')}
                                        </p>
                                        <p className="text-xs md:text-sm text-[#D8D7C4]/90">
                                            {t('island_link_desc')}
                                        </p>
                                    </div>
                                    <a
                                        href={buildMoonMapLink(testRuns[0]?.mbtiType || testRuns[0]?.resultType || '', 'archive_island_link')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => trackOutboundClick('MOON_MAP', 'navigation', {
                                            entry_surface: 'archive_island_link',
                                            destination_type: 'map_explore',
                                            url: buildMoonMapLink(testRuns[0]?.mbtiType || testRuns[0]?.resultType || '', 'archive_island_link'),
                                        })}
                                        className="inline-flex items-center justify-center gap-2 min-h-12 px-7 py-3 bg-[#D7C678] hover:bg-[#e2d38a] text-[#1F2F1F] font-bold text-sm md:text-base rounded-full transition-colors whitespace-nowrap"
                                    >
                                        <span>{t('island_link_btn')}</span>
                                        <span aria-hidden="true">↗</span>
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Tab Navigation */}
                    {testRuns.length > 0 && (
                        <div className="max-w-4xl mx-auto px-6 pt-6 pb-6">
                            <div className="flex gap-2 border-b border-black/15 overflow-x-auto">
                                <button
                                    onClick={() => { trackButtonClick('timeline', 'archive_tabs'); handleViewChange('timeline'); }}
                                    className={`flex-shrink-0 min-h-11 px-6 py-3 font-serif text-lg font-medium transition-colors ${viewMode === 'timeline'
                                        ? 'text-[#1F2F1F] border-b-2 border-[#1F2F1F]'
                                        : 'text-[#5F6856] hover:text-[#1F2F1F]'
                                        }`}
                                >
                                    {t('tab_timeline')}
                                </button>
                                <button
                                    onClick={() => { trackButtonClick('comparison', 'archive_tabs'); handleViewChange('comparison'); }}
                                    disabled={testRuns.length < 2}
                                    className={`flex-shrink-0 min-h-11 px-6 py-3 font-serif text-lg font-medium transition-colors ${viewMode === 'comparison'
                                        ? 'text-[#1F2F1F] border-b-2 border-[#1F2F1F]'
                                        : testRuns.length < 2
                                            ? 'text-[#5F6856]/50 cursor-not-allowed'
                                            : 'text-[#5F6856] hover:text-[#1F2F1F]'
                                        }`}
                                >
                                    {t('tab_comparison')}
                                    {testRuns.length < 2 && (
                                        <span className="ml-2 text-xs">{t('tab_comparison_min')}</span>
                                    )}
                                </button>
                                <button
                                    onClick={() => { trackButtonClick('stats', 'archive_tabs'); handleViewChange('stats'); }}
                                    className={`flex-shrink-0 min-h-11 px-6 py-3 font-serif text-lg font-medium transition-colors ${viewMode === 'stats'
                                        ? 'text-[#1F2F1F] border-b-2 border-[#1F2F1F]'
                                        : 'text-[#5F6856] hover:text-[#1F2F1F]'
                                        }`}
                                >
                                    {t('tab_stats')}
                                </button>
                                <button
                                    onClick={() => { trackButtonClick('settings', 'archive_tabs'); handleViewChange('settings'); }}
                                    className="flex-shrink-0 min-h-11 px-6 py-3 font-serif text-lg font-medium text-[#5F6856] hover:text-[#1F2F1F] transition-colors ml-auto"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="inline-block mr-1" aria-hidden="true">
                                        <circle cx="12" cy="12" r="3" />
                                        <path d="M12 1v6m0 6v6" />
                                        <path d="m4.93 4.93 4.24 4.24m5.66 5.66 4.24 4.24" />
                                        <path d="M1 12h6m6 0h6" />
                                        <path d="m4.93 19.07 4.24-4.24m5.66-5.66 4.24-4.24" />
                                    </svg>
                                    {t('tab_settings')}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Content Area */}
                    <div className="max-w-4xl mx-auto px-6 py-8">
                        {viewMode === 'stats' && <TestStats testRuns={testRuns} />}
                        {viewMode === 'explore' && <ExploreMore />}
                        {viewMode === 'timeline' && <RunTimeline runs={testRuns} onSelect={handleSelectRun} onBack={onBack} user={user} />}
                        {viewMode === 'comparison' && <Comparison runs={testRuns} />}
                    </div>
                </>
            ) : null}
        </div>
    );
};

export default MyArchive;
