
import React from 'react';
import type { Moment } from '../types';
import { formatSecondsToHHMMSS } from '../utils/transcriptParser';

interface TimelineProps {
  moments: Moment[];
  totalDuration: number;
  onPlay: (moment: Moment) => void;
  activeMomentId: number | null;
}

const getScoreGradient = (score: number) => {
    if (score >= 90) return 'bg-gradient-to-r from-green-500 to-teal-400';
    if (score >= 85) return 'bg-gradient-to-r from-blue-500 to-purple-500';
    if (score >= 80) return 'bg-gradient-to-r from-purple-500 to-pink-500';
    return 'bg-gradient-to-r from-yellow-500 to-orange-500';
}

const formatTime = (seconds: number): string => {
    const date = new Date(0);
    date.setSeconds(seconds);
    const timeString = date.toISOString().substr(11, 8);
    // For videos longer than 24 hours, this would be an issue, but it's fine for YouTube.
    return timeString;
};

export const Timeline: React.FC<TimelineProps> = ({ moments, totalDuration, onPlay, activeMomentId }) => {
  if (totalDuration === 0) return null;

  return (
    <div className="w-full my-6">
        <div className="text-sm font-mono flex justify-between text-gray-400 mb-2 px-1">
            <span>00:00:00</span>
            <span>{formatTime(totalDuration)}</span>
        </div>
      <div className="relative w-full h-4 bg-gray-700 rounded-full group">
        {moments.map((moment) => {
          const left = (moment.start_seconds / totalDuration) * 100;
          const width = (moment.duration_seconds / totalDuration) * 100;
          const isActive = moment.id === activeMomentId;

          return (
            <div
              key={moment.id}
              className="group/moment absolute top-0 h-4 rounded-full cursor-pointer transition-all duration-200"
              style={{
                left: `${left}%`,
                width: `${Math.max(width, 0.5)}%`, // min width for visibility
              }}
              onClick={(e) => { e.stopPropagation(); onPlay(moment); }}
              title={`#${moment.id} ${moment.title}`}
            >
              <div className={`w-full h-full rounded-full ${getScoreGradient(moment.scores.viral_score)} ${isActive ? 'ring-2 ring-offset-2 ring-offset-gray-800 ring-white' : ''} group-hover/moment:scale-y-150 transform origin-bottom transition-transform`}></div>
              <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-max max-w-xs bg-black text-white text-xs rounded py-1 px-2 opacity-0 group-hover/moment:opacity-100 transition-opacity pointer-events-none z-10">
                <span className="font-bold">#${moment.id} {moment.title}</span>
                <span className="block text-gray-300">{formatSecondsToHHMMSS(moment.start_seconds)} - {formatSecondsToHHMMSS(moment.end_seconds)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
