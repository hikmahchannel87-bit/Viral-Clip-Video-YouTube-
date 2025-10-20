
import React, { useRef, useEffect } from 'react';

export const LocalVideoPlayer: React.FC<{ src: string | null; fileName?: string; startSeconds: number | null; endSeconds?: number | null }> = ({ src, fileName, startSeconds, endSeconds }) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    // Effect for seeking and starting playback
    useEffect(() => {
        if (videoRef.current && startSeconds !== null && src) {
            videoRef.current.currentTime = startSeconds;
            videoRef.current.play().catch(error => {
              // Autoplay is often blocked, especially if not muted.
              console.warn("Autoplay was prevented:", error);
            });
        }
    }, [startSeconds, src]);

    // Effect for stopping at endSeconds
    useEffect(() => {
        const video = videoRef.current;
        if (!video || endSeconds == null) return;

        const handleTimeUpdate = () => {
            if (video.currentTime >= endSeconds) {
                video.pause();
                video.currentTime = endSeconds; // Ensure it stops exactly at the end time
                video.removeEventListener('timeupdate', handleTimeUpdate);
            }
        };

        video.addEventListener('timeupdate', handleTimeUpdate);
        return () => {
            if (video) {
              video.removeEventListener('timeupdate', handleTimeUpdate);
            }
        };
    }, [endSeconds, src]);

    if (!src) {
        return (
            <div className="w-full h-full bg-black flex flex-col items-center justify-center text-center p-4">
                <p className="font-semibold text-lg text-white">Video Tidak Tersedia</p>
                <p className="text-gray-400 text-sm mt-2">
                    Untuk memutar klip dari riwayat analisis "{fileName}", Anda perlu mengunggah ulang file video aslinya.
                </p>
            </div>
        );
    }

    return (
        <video 
            ref={videoRef} 
            src={src} 
            key={src} 
            controls
            muted 
            autoPlay 
            className="w-full h-full bg-black" 
        />
    );
};
