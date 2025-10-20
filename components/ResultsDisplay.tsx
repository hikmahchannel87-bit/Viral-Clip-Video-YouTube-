

import React, { forwardRef, useState, useEffect } from 'react';
import type { ClipFinderResponse, Moment, Audience, ClipDuration, MomentCount, ThumbnailSuggestion } from '../types';
import { MomentCard } from './MomentCard';
import { VideoPlayer, VideoSource } from './VideoPlayer';
import { ExportButtons } from './ExportButtons';
import { TrendChart } from './TrendChart';
import { Timeline } from './Timeline';
import { ReAnalysisForm } from './ReAnalysisForm';
import { ChatIcon } from './icons/ChatIcon';
import { ChatPanel } from './ChatPanel';
import { CampaignStrategist } from './CampaignStrategist';
import { StrategyIcon } from './icons/StrategyIcon';
import { SaveIcon } from './icons/SaveIcon';
import { CheckIcon } from './icons/CheckIcon';
import { ImageIcon } from './icons/ImageIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';

type ThumbnailGenerationStatus = {
    suggestions?: ThumbnailSuggestion[];
    images?: string[];
    isLoading: boolean;
    error?: string | null;
};

interface ResultsDisplayProps {
  results: ClipFinderResponse;
  onSelectMoment: (moment: Moment) => void;
  onPlayClip: (payload: { start: number; end?: number }) => void;
  videoSource: VideoSource | null;
  startTime: number | null;
  endTime: number | null;
  videoTitle: string | null;
  onReAnalysis: (audience: Audience, clipDuration: ClipDuration, momentCount: MomentCount) => void;
  isReAnalysing: boolean;
  currentAudience: Audience;
  currentClipDuration: ClipDuration;
  currentMomentCount: MomentCount;
  formattedTranscript: string | null;
  selectedMomentIds: Set<number>;
  onToggleMomentSelection: (momentId: number) => void;
  onSaveSelections: () => void;
  thumbnailGenerationState: Record<number, ThumbnailGenerationStatus>;
  onGenerateAllThumbnails: () => void;
  onGenerateSingleThumbnail: (moment: Moment) => void;
  isGeneratingAllThumbnails: boolean;
}

const ScoreLegend = () => (
    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 text-xs text-gray-400 space-y-2 mt-4">
      <h4 className="font-semibold text-sm text-gray-300 mb-1">Legenda Skor</h4>
      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-gradient-to-br from-green-400 to-teal-400" /><span>90+: Sangat Viral</span></div>
      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-gradient-to-br from-blue-400 to-purple-500" /><span>85-89: Viral</span></div>
      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-400 to-pink-500" /><span>80-84: Potensi Baik</span></div>
      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500" /><span>&lt;80: Cukup</span></div>
    </div>
  );

const ResultsDisplayWithRef = forwardRef<HTMLDivElement, ResultsDisplayProps>(
    ({ 
        results, onSelectMoment, onPlayClip, videoSource, startTime, endTime, 
        videoTitle, onReAnalysis, isReAnalysing, currentAudience, currentClipDuration, 
        currentMomentCount, formattedTranscript, selectedMomentIds, onToggleMomentSelection, 
        onSaveSelections, thumbnailGenerationState, onGenerateAllThumbnails, isGeneratingAllThumbnails,
        onGenerateSingleThumbnail
    }, ref) => {
    const [activeMomentId, setActiveMomentId] = useState<number | null>(null);
    const [isMounted, setIsMounted] = useState(false);
    const [hoveredMomentId, setHoveredMomentId] = useState<number | null>(null);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [isCampaignModalOpen, setCampaignModalOpen] = useState(false);
    const [isSaved, setIsSaved] = useState(false);

    const moments = results.moments;

    const selectedMoments = React.useMemo(() => {
        return moments.filter(m => selectedMomentIds.has(m.id));
    }, [moments, selectedMomentIds]);

    const totalDuration = moments.length > 0
        ? Math.max(...moments.map(m => m.end_seconds))
        : 0;

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        if (startTime !== null) {
            const activeMoment = moments.find(m => m.start_seconds === startTime);
            if (activeMoment) {
                setActiveMomentId(activeMoment.id);
            }
        }
    }, [startTime, moments]);

    useEffect(() => {
        setIsSaved(false);
    }, [selectedMomentIds]);

    const handleSave = () => {
        onSaveSelections();
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 2500);
    };


    return (
        <div className={`w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-8 transition-opacity duration-1000 ${isMounted ? 'opacity-100' : 'opacity-0'}`}>
            <div className="lg:col-span-3 lg:sticky lg:top-8 self-start">
                 <div ref={ref}>
                    {videoSource && <VideoPlayer source={videoSource} startSeconds={startTime} endSeconds={endTime} />}
                </div>
                {totalDuration > 0 && (
                  <Timeline 
                      moments={moments}
                      totalDuration={totalDuration}
                      onPlay={(moment) => onPlayClip({ start: moment.start_seconds, end: moment.end_seconds })}
                      activeMomentId={activeMomentId}
                  />
                )}
                 <div className="mt-4 hidden lg:block">
                    <h2 className="text-xl font-bold text-white">Video Original</h2>
                    {videoSource?.type === 'youtube' ? (
                        <a href={results.video_url} target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline break-all">
                            {results.video_url}
                        </a>
                    ) : (
                        <p className="text-gray-400">{videoTitle || "Local Video"}</p>
                    )}
                </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
                 <div className="flex justify-between items-center">
                    <h2 className="text-2xl font-bold text-center lg:text-left">Top {results.meta.total} Momen</h2>
                    {formattedTranscript && (
                        <button
                            onClick={() => setIsChatOpen(true)}
                            className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-md transition-all duration-200"
                            title="Buka AI Co-Pilot"
                        >
                            <ChatIcon className="w-5 h-5"/>
                            <span className="hidden sm:inline">AI Co-Pilot</span>
                        </button>
                    )}
                 </div>
                 
                 <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
                     <div className="grid grid-cols-2 gap-4">
                        <button
                            onClick={() => setCampaignModalOpen(true)}
                            disabled={selectedMomentIds.size === 0}
                            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-md transition-all duration-300 transform hover:scale-105"
                        >
                            <StrategyIcon className="w-5 h-5" />
                            <span>Buat Strategi ({selectedMomentIds.size})</span>
                        </button>
                        <button
                            onClick={handleSave}
                            className={`w-full flex items-center justify-center gap-2 font-bold py-2.5 px-4 rounded-md transition-all duration-300
                                ${isSaved 
                                    ? 'bg-green-600 text-white'
                                    : 'bg-gray-700 hover:bg-gray-600 text-white'}`
                            }
                        >
                            {isSaved ? <CheckIcon className="w-5 h-5" /> : <SaveIcon className="w-5 h-5" />}
                            <span>{isSaved ? 'Pilihan Tersimpan!' : 'Simpan Pilihan'}</span>
                        </button>
                     </div>
                     <p className="text-xs text-gray-500 text-center">Pilih klip lalu buat strategi atau simpan pilihan Anda untuk nanti.</p>
                 </div>
                 
                <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
                    <h3 className="text-md font-semibold text-gray-300 flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-yellow-400" />
                        Generator Thumbnail AI
                    </h3>
                    <button
                        onClick={onGenerateAllThumbnails}
                        disabled={isGeneratingAllThumbnails}
                        className="w-full flex items-center justify-center gap-2 bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-md transition-all duration-300"
                    >
                        {isGeneratingAllThumbnails ? <SpinnerIcon className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
                        <span>{isGeneratingAllThumbnails ? 'Membuat Thumbnail...' : `Buat ${results.meta.total} Thumbnail`}</span>
                    </button>
                    <p className="text-xs text-gray-500 text-center">AI akan membuat konsep dan gambar thumbnail untuk setiap momen.</p>
                </div>

                 <ReAnalysisForm
                    initialAudience={currentAudience}
                    initialClipDuration={currentClipDuration}
                    initialMomentCount={currentMomentCount}
                    onReAnalysis={onReAnalysis}
                    isLoading={isReAnalysing}
                 />

                 <TrendChart
                    moments={moments}
                    onBarClick={(moment) => onPlayClip({ start: moment.start_seconds, end: moment.end_seconds })}
                    onBarHover={setHoveredMomentId}
                    activeMomentId={activeMomentId}
                    hoveredMomentId={hoveredMomentId}
                 />
                
                <ScoreLegend />
                 <ExportButtons moments={moments} videoUrl={results.video_url} videoTitle={videoTitle} />

                {moments.length > 0 ? (
                    moments.map((moment, index) => {
                        return (
                            <MomentCard 
                                key={moment.id} 
                                moment={moment} 
                                rank={index + 1}
                                onSelect={onSelectMoment} 
                                onPlay={onPlayClip}
                                isActive={moment.id === activeMomentId}
                                isHovered={moment.id === hoveredMomentId}
                                onMouseEnter={() => setHoveredMomentId(moment.id)}
                                onMouseLeave={() => setHoveredMomentId(null)}
                                isSelected={selectedMomentIds.has(moment.id)}
                                onToggleSelection={onToggleMomentSelection}
                                thumbnailState={thumbnailGenerationState[moment.id]}
                                onGenerateSingleThumbnail={onGenerateSingleThumbnail}
                            />
                        )
                    })
                ) : (
                    <div className="text-center py-10 px-4 bg-gray-800/50 border border-gray-700 rounded-lg">
                        <p className="font-semibold text-gray-300">Tidak ada momen yang ditemukan</p>
                        <p className="text-sm text-gray-500 mt-1">AI tidak dapat menemukan momen yang sesuai dari video ini.</p>
                    </div>
                )}
                 <footer className="text-center text-gray-500 text-sm pt-4">
                    {results.meta?.notes && <p><strong>Catatan:</strong> {results.meta.notes}</p>}
                </footer>
            </div>
             {isChatOpen && formattedTranscript && (
                <ChatPanel
                    transcript={formattedTranscript}
                    onClose={() => setIsChatOpen(false)}
                    onPlayMoment={(time) => onPlayClip({ start: time })}
                />
             )}
             {isCampaignModalOpen && (
                <CampaignStrategist
                    selectedMoments={selectedMoments}
                    onClose={() => setCampaignModalOpen(false)}
                />
             )}
        </div>
    );
    }
);

export const ResultsDisplay = React.memo(ResultsDisplayWithRef);