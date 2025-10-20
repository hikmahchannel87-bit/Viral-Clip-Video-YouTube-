
import React from 'react';

export const YouTubePlayer: React.FC<{ videoId: string; startSeconds: number | null; endSeconds?: number | null }> = ({ videoId, startSeconds, endSeconds }) => {
  if (!videoId) {
    return null;
  }
  
  let url = `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&controls=1`;
  if (startSeconds !== null) {
      url += `&start=${Math.floor(startSeconds)}&autoplay=1`;
  }
  if (endSeconds !== null && endSeconds !== undefined) {
      url += `&end=${Math.floor(endSeconds)}`;
  }

  const key = `${videoId}-${startSeconds}-${endSeconds}`;

  return (
    <iframe
      key={key}
      src={url}
      title="YouTube video player"
      frameBorder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      className="w-full h-full"
    ></iframe>
  );
};
