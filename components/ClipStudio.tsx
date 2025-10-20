
import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { Moment, EnhancementSuggestions } from '../types';
import { VideoPlayer, VideoSource } from './VideoPlayer';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { CheckIcon } from './icons/CheckIcon';
import { ClapperboardIcon } from './icons/ClapperboardIcon';
import { FilmIcon } from './icons/FilmIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { MusicIcon } from './icons/MusicIcon';
import { audioLibrary } from './AudioLibrary';

interface ClipStudioProps {
  moment: Moment;
  videoSource: VideoSource;
  enhancementSuggestions: EnhancementSuggestions;
  onClose: () => void;
}

type TextPosition = 'atas' | 'tengah' | 'bawah';
type TextSize = 'S' | 'M' | 'L';

const positionClasses: Record<TextPosition, string> = {
    atas: 'justify-start pt-8',
    tengah: 'justify-center',
    bawah: 'justify-end pb-8',
};

const sizeClasses: Record<TextSize, string> = {
    S: 'text-2xl md:text-3xl',
    M: 'text-3xl md:text-5xl',
    L: 'text-4xl md:text-6xl',
};

export const ClipStudio: React.FC<ClipStudioProps> = ({ moment, videoSource, enhancementSuggestions, onClose }) => {
    const [selectedIdea, setSelectedIdea] = useState<string | null>(enhancementSuggestions.visual_ideas[0] || null);
    const [overlayText, setOverlayText] = useState(moment.key_quote);
    const [textPosition, setTextPosition] = useState<TextPosition>('tengah');
    const [textSize, setTextSize] = useState<TextSize>('M');
    const [copied, setCopied] = useState(false);

    const [selectedMusicUrl, setSelectedMusicUrl] = useState<string>('');
    const [backgroundVolume, setBackgroundVolume] = useState(0.5);

    const [isRendering, setIsRendering] = useState(false);
    const [renderProgress, setRenderProgress] = useState(0);
    const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
    const [renderError, setRenderError] = useState<string | null>(null);
    const [isAudioLoading, setIsAudioLoading] = useState(false);

    const isLocalVideo = videoSource.type === 'local' && videoSource.url;
    
    const animationFrameRef = useRef<number>();
    const audioContextRef = useRef<AudioContext | null>(null);

    useEffect(() => {
        // Cleanup for the generated video object URL to prevent memory leaks.
        return () => {
            if (generatedVideoUrl) {
                URL.revokeObjectURL(generatedVideoUrl);
            }
        };
    }, [generatedVideoUrl]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
          if (event.key === 'Escape') {
            onClose();
          }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
          document.removeEventListener('keydown', handleKeyDown);
           if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close();
            }
        };
      }, [onClose]);

    const handleCopy = useCallback(() => {
        const guide = `
Panduan Editing untuk Momen "#${moment.id}: ${moment.title}"
Timestamp: ${moment.start} - ${moment.end}
--------------------------------------------------

### Visual
- Ide: ${selectedIdea || 'Teks overlay kustom'}
- Teks untuk Ditampilkan: "${overlayText}"
- Posisi Teks: ${textPosition}
- Ukuran Teks: ${textSize} (Relatif)

### Audio
- Musik Latar: ${audioLibrary.find(t => t.url === selectedMusicUrl)?.name || 'Tanpa Musik'}
- Volume Musik: ${Math.round(backgroundVolume * 100)}%

### Postingan Media Sosial
${moment.social_post_text}
        `.trim();

        navigator.clipboard.writeText(guide).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        });
    }, [moment, selectedIdea, overlayText, textPosition, textSize, selectedMusicUrl, backgroundVolume]);
    
    const handleRenderVideo = useCallback(async () => {
        if (!isLocalVideo) return;
    
        setIsRendering(true);
        setRenderProgress(0);
        setGeneratedVideoUrl(null);
        setRenderError(null);
    
        try {
            const videoElement = document.createElement('video');
            videoElement.crossOrigin = "anonymous";
            videoElement.src = videoSource.url!;
    
            await new Promise<void>((resolve, reject) => {
                videoElement.onloadedmetadata = () => resolve();
                videoElement.onerror = () => reject(new Error("Gagal memuat metadata video."));
                videoElement.load();
            });
    
            const canvas = document.createElement('canvas');
            canvas.width = videoElement.videoWidth;
            canvas.height = videoElement.videoHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error("Tidak dapat membuat konteks canvas 2D.");
    
            // --- Audio Setup ---
            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            audioContextRef.current = audioContext;

            const audioDestination = audioContext.createMediaStreamDestination();
    
            // Original Video Audio
            const videoAudioSource = audioContext.createMediaElementSource(videoElement);
            const videoGain = audioContext.createGain();
            videoGain.gain.value = 1.0; // Keep original audio at full volume
            videoAudioSource.connect(videoGain).connect(audioDestination);
    
            // Background Music
            let musicSource: AudioBufferSourceNode | null = null;
            if (selectedMusicUrl) {
                setIsAudioLoading(true);
                const response = await fetch(selectedMusicUrl);
                const audioData = await response.arrayBuffer();
                const audioBuffer = await audioContext.decodeAudioData(audioData);
                setIsAudioLoading(false);
                
                musicSource = audioContext.createBufferSource();
                musicSource.buffer = audioBuffer;

                const musicGain = audioContext.createGain();
                musicGain.gain.value = backgroundVolume;
                musicSource.connect(musicGain).connect(audioDestination);
            }

            // --- Stream & Recorder Setup ---
            const videoStream = canvas.captureStream(30); // 30 FPS
            const audioStream = audioDestination.stream;
            const combinedStream = new MediaStream([
                ...videoStream.getVideoTracks(),
                ...audioStream.getAudioTracks()
            ]);
    
            const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm; codecs=vp9,opus' });
            const chunks: Blob[] = [];
    
            recorder.ondataavailable = e => chunks.push(e.data);
            recorder.onstop = () => {
                if (audioContext.state !== 'closed') {
                    audioContext.close();
                }
                const blob = new Blob(chunks, { type: 'video/webm' });
                const url = URL.createObjectURL(blob);
                setGeneratedVideoUrl(url);
                setIsRendering(false);
            };
    
            // --- Rendering Logic ---
            const startTime = moment.start_seconds;
            const endTime = moment.end_seconds;
            const duration = endTime - startTime;
            
            const drawFrame = () => {
                if (videoElement.paused || videoElement.ended) return;
                ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
                drawText();
                setRenderProgress(((videoElement.currentTime - startTime) / duration) * 100);
                if (videoElement.currentTime < endTime) {
                    animationFrameRef.current = requestAnimationFrame(drawFrame);
                } else {
                    stopRendering();
                }
            };

            const stopRendering = () => {
                videoElement.pause();
                recorder.stop();
                musicSource?.stop();
                if (animationFrameRef.current) {
                    cancelAnimationFrame(animationFrameRef.current);
                }
            };
    
            const drawText = () => {
                const finalFontSize = Number(getComputedStyle(document.documentElement).fontSize.slice(0, -2)) * (textSize === 'S' ? 2 : textSize === 'M' ? 3 : 4) * (canvas.width / 1280);
                ctx.font = `bold ${finalFontSize}px Inter, sans-serif`;
                ctx.fillStyle = 'white';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0,0,0,0.8)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetX = 2;
                ctx.shadowOffsetY = 2;
    
                let x = canvas.width / 2;
                let y;
                if (textPosition === 'atas') y = canvas.height * 0.15;
                else if (textPosition === 'bawah') y = canvas.height * 0.85;
                else y = canvas.height / 2;
    
                const lines = overlayText.split('\n');
                lines.forEach((line, index) => {
                    ctx.fillText(line, x, y + (index * finalFontSize * 1.2));
                });
            };

            recorder.start();
            videoElement.currentTime = startTime;
            videoElement.play();
            musicSource?.start(0, startTime); // Start music, offset by clip start time
            animationFrameRef.current = requestAnimationFrame(drawFrame);
            
            setTimeout(stopRendering, duration * 1000 + 500); // Failsafe timeout

        } catch (error) {
            console.error("Gagal merender video:", error);
            const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
            setRenderError(`Gagal merender video: ${errorMessage}`);
            setIsRendering(false);
            setIsAudioLoading(false);
        }
    
    }, [videoSource, moment, overlayText, textPosition, textSize, isLocalVideo, selectedMusicUrl, backgroundVolume]);


    return (
        <div 
            className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[60] backdrop-blur-lg"
            onClick={onClose}
        >
            <div 
                className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col md:flex-row overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Video Preview */}
                <div className="w-full md:w-1/2 lg:w-3/5 bg-black relative">
                   <div className="aspect-video w-full">
                     <VideoPlayer 
                        source={videoSource} 
                        startSeconds={moment.start_seconds} 
                        endSeconds={moment.end_seconds}
                     />
                   </div>
                   {/* Text Overlay */}
                   <div className={`absolute inset-0 p-4 flex items-center pointer-events-none text-center ${positionClasses[textPosition]}`}>
                        <p 
                            className={`w-full font-extrabold text-white break-words ${sizeClasses[textSize]}`}
                            style={{ textShadow: '2px 2px 8px rgba(0,0,0,0.8)' }}
                        >
                          {overlayText}
                        </p>
                   </div>
                </div>

                {/* Controls */}
                <div className="w-full md:w-1/2 lg:w-2/5 p-6 overflow-y-auto flex flex-col">
                    <div className="flex-grow">
                        <div className="flex justify-between items-start mb-4">
                            <h2 className="text-xl font-bold flex items-center gap-2 text-cyan-300">
                                <ClapperboardIcon className="w-6 h-6"/>
                                Studio Klip
                            </h2>
                             <button onClick={onClose} className="text-gray-500 hover:text-white text-3xl leading-none" aria-label="Close modal">&times;</button>
                        </div>
                       
                        <div className="space-y-5">
                            <div>
                                <h3 className="text-lg font-semibold text-gray-200 mb-3 border-b border-gray-700 pb-2">Peningkat Visual</h3>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Pilih Ide Visual</label>
                                <select 
                                    value={selectedIdea || ''}
                                    onChange={e => setSelectedIdea(e.target.value)}
                                    className="w-full bg-gray-800 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-cyan-500 transition"
                                >
                                    {enhancementSuggestions.visual_ideas.map((idea, i) => (
                                        <option key={i} value={idea}>{idea}</option>
                                    ))}
                                </select>
                            </div>
                             <div>
                                <label htmlFor="overlayText" className="block text-sm font-medium text-gray-300 mb-2">Teks Overlay</label>
                                <textarea
                                    id="overlayText"
                                    rows={3}
                                    value={overlayText}
                                    onChange={(e) => setOverlayText(e.target.value)}
                                    className="w-full bg-gray-800 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-cyan-500 transition"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Posisi Teks</label>
                                    <div className="flex gap-2">
                                        {(['atas', 'tengah', 'bawah'] as TextPosition[]).map(pos => (
                                            <button key={pos} onClick={() => setTextPosition(pos)} className={`w-full py-2 text-sm rounded-md transition ${textPosition === pos ? 'bg-cyan-600 text-white font-semibold' : 'bg-gray-700 hover:bg-gray-600'}`}>{pos.charAt(0).toUpperCase() + pos.slice(1)}</button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Ukuran Teks</label>
                                    <div className="flex gap-2">
                                        {(['S', 'M', 'L'] as TextSize[]).map(size => (
                                            <button key={size} onClick={() => setTextSize(size)} className={`w-full py-2 text-sm rounded-md transition ${textSize === size ? 'bg-cyan-600 text-white font-semibold' : 'bg-gray-700 hover:bg-gray-600'}`}>{size}</button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="pt-4 border-t border-gray-700/50">
                                <h3 className="text-lg font-semibold text-gray-200 mb-3 flex items-center gap-2"><MusicIcon className="w-5 h-5"/> Peningkat Audio</h3>
                                <div>
                                    <label htmlFor="musicSelect" className="block text-sm font-medium text-gray-300 mb-2">Musik Latar</label>
                                    <select 
                                        id="musicSelect"
                                        value={selectedMusicUrl}
                                        onChange={e => setSelectedMusicUrl(e.target.value)}
                                        className="w-full bg-gray-800 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-2 focus:ring-cyan-500 transition"
                                    >
                                        <option value="">Tanpa Musik</option>
                                        {audioLibrary.map((track) => (
                                            <option key={track.url} value={track.url}>{track.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="mt-4">
                                    <label htmlFor="volume" className="block text-sm font-medium text-gray-300 mb-2">Volume Musik ({Math.round(backgroundVolume*100)}%)</label>
                                    <input
                                        type="range"
                                        id="volume"
                                        min="0"
                                        max="1"
                                        step="0.05"
                                        value={backgroundVolume}
                                        onChange={e => setBackgroundVolume(parseFloat(e.target.value))}
                                        disabled={!selectedMusicUrl}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer range-thumb-purple disabled:opacity-50 disabled:cursor-not-allowed"
                                    />
                                </div>
                            </div>
                             
                             {/* Clip Generation Section */}
                             <div className="pt-4 border-t border-gray-700/50">
                                {isRendering ? (
                                    <div className="text-center">
                                        <p className="text-sm text-gray-300 mb-2">
                                            {isAudioLoading ? 'Mengunduh audio...' : `Membuat klip... ${Math.round(renderProgress)}%`}
                                        </p>
                                        <div className="w-full bg-gray-700 rounded-full h-2.5">
                                            <div className="bg-cyan-500 h-2.5 rounded-full" style={{ width: `${isAudioLoading ? 0 : renderProgress}%` }}></div>
                                        </div>
                                    </div>
                                ) : generatedVideoUrl ? (
                                    <div className="space-y-3">
                                        <p className="text-sm font-semibold text-green-400 text-center">Klip berhasil dibuat!</p>
                                        <video src={generatedVideoUrl} controls className="w-full rounded-md" />
                                        <a
                                            href={generatedVideoUrl}
                                            download={`clip_${moment.id}.webm`}
                                            className="w-full flex justify-center items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 px-4 rounded-md transition-all"
                                        >
                                            <DownloadIcon className="w-5 h-5" />
                                            <span>Unduh Klip</span>
                                        </a>
                                    </div>
                                ) : (
                                    <div>
                                        <button
                                            onClick={handleRenderVideo}
                                            disabled={!isLocalVideo}
                                            className="w-full flex justify-center items-center gap-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-md transition-all"
                                        >
                                            <FilmIcon className="w-5 h-5" />
                                            <span>Buat Klip Video</span>
                                        </button>
                                        {!isLocalVideo && <p className="text-xs text-gray-500 mt-2 text-center">Fitur ini hanya tersedia untuk video yang diunggah.</p>}
                                        {renderError && <p className="text-xs text-red-400 mt-2 text-center">{renderError}</p>}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="mt-6 pt-6 border-t border-gray-700">
                         <button
                            onClick={handleCopy}
                            className="w-full flex justify-center items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-md transition-all duration-300"
                        >
                            {copied ? <CheckIcon className="w-5 h-5 text-white" /> : <ClipboardIcon className="w-5 h-5" />}
                            <span>{copied ? 'Panduan Tersalin!' : 'Salin Panduan Editing'}</span>
                        </button>
                        <p className="text-xs text-gray-500 mt-3 text-center">Salin instruksi ini untuk digunakan di software video editor Anda.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};
