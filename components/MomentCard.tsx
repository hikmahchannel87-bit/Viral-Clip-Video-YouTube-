
import React from 'react';
import type { Moment, ThumbnailSuggestion } from '../types';
import { ClockIcon } from './icons/ClockIcon';
import { InfoIcon } from './icons/InfoIcon';
import { formatSecondsToHHMMSS } from '../utils/transcriptParser';
import { CheckIcon } from './icons/CheckIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { SparklesIcon } from './icons/SparklesIcon';

type ThumbnailState = {
    suggestions?: ThumbnailSuggestion[];
    images?: string[];
    isLoading: boolean;
    error?: string | null;
};

interface MomentCardProps {
  moment: Moment;
  onSelect: (moment: Moment) => void;
  onPlay: (payload: { start: number; end: number; }) => void;
  isActive: boolean;
  rank: number;
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  isSelected: boolean;
  onToggleSelection: (momentId: number) => void;
  thumbnailState?: ThumbnailState;
  onGenerateSingleThumbnail: (moment: Moment) => void;
}

const getScoreRingColor = (score: number) => {
    if (score >= 90) return 'from-green-400 to-teal-400';
    if (score >= 85) return 'from-blue-400 to-purple-500';
    if (score >= 80) return 'from-purple-400 to-pink-500';
    return 'from-yellow-400 to-orange-500';
}

export const MomentCard: React.FC<MomentCardProps> = ({ 
    moment, 
    onSelect, 
    onPlay, 
    isActive, 
    rank, 
    isHovered, 
    onMouseEnter, 
    onMouseLeave,
    isSelected,
    onToggleSelection,
    thumbnailState,
    onGenerateSingleThumbnail
}) => {
  return (
    <div 
      className={`group bg-gray-800/50 border rounded-lg p-4 flex flex-col gap-4 transition-all duration-300 shadow-lg ${
        isSelected
          ? 'border-purple-500 scale-[1.02] shadow-purple-500/20'
          : isActive 
          ? 'border-purple-500/50 scale-[1.01]' 
          : isHovered 
          ? 'border-gray-500 scale-[1.01]'
          : 'border-gray-700 hover:border-gray-600'
      }`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div 
        className="flex gap-4 cursor-pointer"
        onClick={() => onPlay({ start: moment.start_seconds, end: moment.end_seconds })}
      >
        {/* Checkbox */}
        <div 
          className="absolute top-3 right-3 z-10"
          onClick={(e) => {
              e.stopPropagation();
              onToggleSelection(moment.id);
          }}
        >
          <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all duration-200 cursor-pointer
            ${isSelected 
              ? 'bg-purple-600 border-purple-500' 
              : 'bg-gray-900/50 border-gray-600 group-hover:border-gray-400'}
          `}>
            {isSelected && <CheckIcon className="w-4 h-4 text-white" />}
          </div>
        </div>

        <div className="flex-shrink-0">
            <div className={`w-20 h-20 rounded-full flex flex-col items-center justify-center bg-gray-800 p-1 bg-gradient-to-br ${getScoreRingColor(moment.scores.viral_score)}`}>
              <div className="w-full h-full bg-gray-800 rounded-full flex flex-col items-center justify-center">
                <span className="text-xs text-gray-400 -mb-1">SKOR</span>
                <span className="text-3xl font-bold text-white">{moment.scores.viral_score}</span>
              </div>
            </div>
        </div>
        <div className="flex-grow flex flex-col justify-between min-w-0 pr-8">
          <div>
              <h3 className="text-md font-bold text-gray-100 line-clamp-1 group-hover:text-white">#{rank} {moment.title}</h3>
              <p className="text-gray-400 mt-2 text-sm italic line-clamp-2">"{moment.key_quote}"</p>
          </div>
          <div className="flex items-center justify-between mt-3">
               <div className="flex items-center space-x-3 text-gray-400">
                  <div className="flex items-center space-x-1.5">
                      <ClockIcon className="w-4 h-4" />
                      <span className="text-xs font-mono">{moment.duration_seconds}s</span>
                  </div>
                  <span className="text-xs font-mono">{formatSecondsToHHMMSS(moment.start_seconds)}</span>
              </div>
              <button
                  onClick={(e) => {
                      e.stopPropagation();
                      onSelect(moment);
                  }}
                  className="text-gray-500 hover:text-purple-400 transition-colors"
                  aria-label="Show details"
                  title="Show details"
              >
                  <InfoIcon className="w-5 h-5" />
              </button>
          </div>
        </div>
      </div>

       <div className="mt-2 pt-3 border-t border-gray-700/50">
          {(() => {
              if (thumbnailState?.isLoading) {
                  return (
                      <div className="flex flex-col items-center justify-center h-24 bg-gray-900/50 rounded-md">
                          <SpinnerIcon className="w-6 h-6 text-purple-400" />
                          <p className="text-xs text-gray-400 mt-2">Membuat thumbnail...</p>
                      </div>
                  );
              }
              if (thumbnailState?.error) {
                    return (
                      <div className="h-24 bg-red-900/30 rounded-md flex flex-col items-center justify-center text-center p-2">
                          <p className="text-xs text-red-300 font-semibold">Gagal membuat thumbnail.</p>
                          <button 
                              onClick={() => onGenerateSingleThumbnail(moment)} 
                              className="mt-2 text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded-md"
                          >
                              Coba Lagi
                          </button>
                      </div>
                    );
              }
              if (thumbnailState?.images && thumbnailState.images[0]) {
                  return (
                      <div className="relative group/thumb cursor-pointer" onClick={() => onSelect(moment)}>
                          <img
                              src={`data:image/jpeg;base64,${thumbnailState.images[0]}`}
                              alt="AI generated thumbnail"
                              className="rounded-md w-full h-auto"
                          />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                              <p className="text-white font-bold text-sm text-center px-2">Klik untuk Detail & Unduh</p>
                          </div>
                      </div>
                  );
              }
              return (
                  <button 
                      onClick={(e) => {
                          e.stopPropagation();
                          onGenerateSingleThumbnail(moment);
                      }}
                      className="w-full flex items-center justify-center gap-2 bg-purple-600/80 hover:bg-purple-600 text-white font-semibold py-2 px-4 rounded-md transition-all"
                  >
                      <SparklesIcon className="w-5 h-5" />
                      <span>Buat Thumbnail AI</span>
                  </button>
              );
          })()}
      </div>
    </div>
  );
};
