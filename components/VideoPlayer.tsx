
import React from 'react';
import { YouTubePlayer } from './YouTubePlayer';
import { LocalVideoPlayer } from './LocalVideoPlayer';

export type VideoSource = 
  | { type: 'youtube'; videoId: string }
  | { type: 'local'; url: string | null; fileName?: string };

interface VideoPlayerProps {
  source: VideoSource;
  startSeconds: number | null;
  endSeconds?: number | null;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ source, startSeconds, endSeconds }) => {
    return (
        <div className="aspect-video w-full rounded-xl overflow-hidden shadow-2xl shadow-purple-900/20 border-2 border-gray-700">
            {source.type === 'youtube' ? (
                <YouTubePlayer videoId={source.videoId} startSeconds={startSeconds} endSeconds={endSeconds} />
            ) : (
                <LocalVideoPlayer src={source.url} fileName={source.fileName} startSeconds={startSeconds} endSeconds={endSeconds} />
            )}
        </div>
    );
};
