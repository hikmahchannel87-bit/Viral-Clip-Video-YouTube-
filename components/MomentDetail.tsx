
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import type { Moment, Audience, EnhancementSuggestions, TranscriptLine, ThumbnailSuggestion, ReevaluationResponse, MultiPlatformOptimizationResponse, PlatformOptimization } from '../types';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { CheckIcon } from './icons/CheckIcon';
import { PlayIcon } from './icons/PlayIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { generateAlternativeTitles, enhanceMoment, generateThumbnailSuggestions, reevaluateMoment, generateImageFromSuggestion, optimizeMomentForPlatforms } from '../services/geminiService';
import { ThumbUpIcon } from './icons/ThumbUpIcon';
import { ThumbDownIcon } from './icons/ThumbDownIcon';
import { MagicWandIcon } from './icons/MagicWandIcon';
import { ImageIcon } from './icons/ImageIcon';
import { ReevaluateIcon } from './icons/ReevaluateIcon';
import { formatSecondsToHHMMSS } from '../utils/transcriptParser';
import { recalculateScores } from '../utils/scoring';
import { DownloadIcon } from './icons/DownloadIcon';
import { VideoSource } from './VideoPlayer';
import { ClipStudio } from './ClipStudio';
import { ClapperboardIcon } from './icons/ClapperboardIcon';
import { MusicIcon } from './icons/MusicIcon';
import { OptimizeIcon } from './icons/OptimizeIcon';
import { TikTokIcon } from './icons/TikTokIcon';
import { YouTubeIcon } from './icons/YouTubeIcon';
import { LinkedInIcon } from './icons/LinkedInIcon';


interface MomentDetailProps {
  moment: Moment | null;
  onClose: () => void;
  onPlay: (payload: { start: number; end: number }) => void;
  rank: number | null;
  onFeedback: (momentId: number, feedback: 'good' | 'bad') => void;
  audience: Audience;
  transcript: TranscriptLine[] | null;
  videoSource: VideoSource | null;
}

const gradeToColor = (grade: string) => {
  switch (grade) {
    case 'A': return 'text-green-400';
    case 'B': return 'text-blue-400';
    case 'C': return 'text-yellow-400';
    case 'D': return 'text-orange-400';
    case 'E': return 'text-red-400';
    default: return 'text-gray-400';
  }
};

const gradeToBgColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'bg-green-500';
      case 'B': return 'bg-blue-500';
      case 'C': return 'bg-yellow-500';
      case 'D': return 'bg-orange-500';
      case 'E': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

const ScoreDisplay: React.FC<{ label: string; score: number; grade: string }> = ({ label, score, grade }) => {
    const barWidth = Math.max((score / 25) * 100, 2); // Ensure a minimum visible width

    return (
        <div className="flex flex-col justify-between bg-gray-700/50 p-3 rounded-lg h-full">
            <div>
                <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-gray-300 font-semibold">{label}</span>
                    <span className={`text-lg font-bold ${gradeToColor(grade)}`}>{score}<span className="text-xs text-gray-500">/25</span></span>
                </div>
                <div className="w-full bg-gray-600/50 rounded-full h-1.5" title={`Score: ${score} out of 25`}>
                    <div 
                        className={`h-1.5 rounded-full transition-all duration-500 ${gradeToBgColor(grade)}`} 
                        style={{ width: `${barWidth}%` }}
                        role="progressbar"
                        aria-valuenow={score}
                        aria-valuemin={0}
                        aria-valuemax={25}
                        aria-label={`${label} score: ${score}`}
                    ></div>
                </div>
            </div>
            <span className={`text-xs font-bold ${gradeToColor(grade)} mt-2 text-right`}>Grade: {grade}</span>
        </div>
    );
};

// Consolidated Copy Button
const CopyButton: React.FC<{ textToCopy: string; children?: React.ReactNode; isIconOnly?: boolean; className?: string }> = ({ textToCopy, children, isIconOnly = false, className = '' }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        navigator.clipboard.writeText(textToCopy).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    }, [textToCopy]);

    const baseClasses = "transition";
    const iconOnlyClasses = `p-1 rounded-md text-gray-400 hover:text-white hover:bg-gray-700 ${className}`;
    const textClasses = `flex items-center space-x-2 text-sm text-purple-300 hover:text-purple-100 ${className}`;
    
    return (
        <button 
            onClick={handleCopy} 
            className={`${baseClasses} ${isIconOnly ? iconOnlyClasses : textClasses}`}
            aria-label={`Copy ${isIconOnly ? 'content' : 'text'}`}
            title={`Copy`}
        >
            {children}
            {copied 
                ? <CheckIcon className="w-4 h-4 text-green-400" /> 
                : <ClipboardIcon className="w-4 h-4" />}
        </button>
    );
};


export const MomentDetail: React.FC<MomentDetailProps> = ({ moment, onClose, onPlay, rank, onFeedback, audience, transcript, videoSource }) => {
  const [showViralScore, setShowViralScore] = useState(true);
  const [alternativeTitles, setAlternativeTitles] = useState<string[]>([]);
  const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const [enhancementSuggestions, setEnhancementSuggestions] = useState<EnhancementSuggestions | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhancementError, setEnhancementError] = useState<string | null>(null);

  const [thumbnailSuggestions, setThumbnailSuggestions] = useState<ThumbnailSuggestion[]>([]);
  const [isGeneratingThumbnails, setIsGeneratingThumbnails] = useState(false);
  const [thumbnailError, setThumbnailError] = useState<string | null>(null);

  const [reevaluationResult, setReevaluationResult] = useState<ReevaluationResponse | null>(null);
  const [isReevaluating, setIsReevaluating] = useState(false);
  const [reevaluationError, setReevaluationError] = useState<string | null>(null);

  const [optimizations, setOptimizations] = useState<MultiPlatformOptimizationResponse | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationError, setOptimizationError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'tiktok' | 'youtube' | 'linkedin'>('tiktok');

  const [generatedThumbnails, setGeneratedThumbnails] = useState<Record<number, { loading: boolean; image: string | null; error: string | null }>>({});

  const [isStudioOpen, setIsStudioOpen] = useState(false);


  const transcriptSnippet = useMemo(() => {
    if (!moment || !transcript) {
        return null;
    }

    const snippetLines = transcript.filter(line => {
        const lineStart = line.start;
        const lineEnd = line.start + line.duration;
        // Check for any overlap between the line's time range and the moment's time range
        return lineStart < moment.end_seconds && lineEnd > moment.start_seconds;
    });

    if (snippetLines.length === 0) {
        return null;
    }

    return snippetLines.map(line => line.text).join(' ').trim();
  }, [moment, transcript]);


  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    
    if (moment) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moment, onClose]);

  useEffect(() => {
      if (moment) {
          // Reset state for new moment
          setShowViralScore(true);
          setAlternativeTitles([]);
          setIsGeneratingTitles(false);
          setGenerationError(null);
          setEnhancementSuggestions(null);
          setIsEnhancing(false);
          setEnhancementError(null);
          setThumbnailSuggestions([]);
          setIsGeneratingThumbnails(false);
          setThumbnailError(null);
          setReevaluationResult(null);
          setIsReevaluating(false);
          setReevaluationError(null);
          setOptimizations(null);
          setIsOptimizing(false);
          setOptimizationError(null);
          setGeneratedThumbnails({});
          setIsStudioOpen(false);
      }
  }, [moment]);

  const handleGenerateTitles = async () => {
      if (!moment || isGeneratingTitles) return;
      setIsGeneratingTitles(true);
      setGenerationError(null);
      setAlternativeTitles([]);
      try {
        const titles = await generateAlternativeTitles(moment.title, moment.key_quote, moment.reason);
        setAlternativeTitles(titles);
      } catch (error) {
        setGenerationError(error instanceof Error ? error.message : "Terjadi kesalahan.");
      } finally {
        setIsGeneratingTitles(false);
      }
    };
  
  const handleEnhanceMoment = async () => {
    if (!moment || isEnhancing) return;
    setIsEnhancing(true);
    setEnhancementError(null);
    setEnhancementSuggestions(null);
    try {
      const suggestions = await enhanceMoment(moment, audience);
      setEnhancementSuggestions(suggestions);
    } catch (error) {
      setEnhancementError(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setIsEnhancing(false);
    }
  };
  
  const handleGenerateThumbnails = async () => {
    if (!moment || isGeneratingThumbnails) return;
    setIsGeneratingThumbnails(true);
    setThumbnailError(null);
    setThumbnailSuggestions([]);
    try {
      const suggestions = await generateThumbnailSuggestions(moment);
      setThumbnailSuggestions(suggestions);
    } catch (error) {
      setThumbnailError(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setIsGeneratingThumbnails(false);
    }
  };

  const handleReevaluateMoment = async () => {
    if (!moment || isReevaluating || !transcript) return;
    setIsReevaluating(true);
    setReevaluationError(null);
    setReevaluationResult(null);
    try {
      const fullTranscript = transcript.map(line => line.text).join(' ');
      const result = await reevaluateMoment(moment, fullTranscript);
      
      // Apply consistent scoring logic to the re-evaluation result
      const recalculatedNewScores = recalculateScores(result.new_scores);
      const finalResult = { ...result, new_scores: recalculatedNewScores };

      setReevaluationResult(finalResult);
    } catch (error) {
      setReevaluationError(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setIsReevaluating(false);
    }
  };

  const handleOptimizeMoment = async () => {
    if (!moment || isOptimizing) return;
    setIsOptimizing(true);
    setOptimizationError(null);
    setOptimizations(null);
    try {
      const result = await optimizeMomentForPlatforms(moment);
      setOptimizations(result);
    } catch (error) {
      setOptimizationError(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleGenerateImage = async (suggestion: ThumbnailSuggestion, index: number) => {
    if (!moment) return;
    setGeneratedThumbnails(prev => ({
        ...prev,
        [index]: { loading: true, image: null, error: null }
    }));
    try {
        const imageBytes = await generateImageFromSuggestion(suggestion);
        setGeneratedThumbnails(prev => ({
            ...prev,
            [index]: { loading: false, image: imageBytes, error: null }
        }));
    } catch (error) {
        setGeneratedThumbnails(prev => ({
            ...prev,
            [index]: { loading: false, image: null, error: error instanceof Error ? error.message : 'Gagal membuat gambar.' }
        }));
    }
  };

  if (!moment) return null;

  const formattedStart = formatSecondsToHHMMSS(moment.start_seconds);
  const formattedEnd = formatSecondsToHHMMSS(moment.end_seconds);

  const PlatformContent: React.FC<{ optimization: PlatformOptimization }> = ({ optimization }) => (
    <div className="space-y-4 pt-4">
        <div>
            <h4 className="font-semibold text-gray-300 mb-1 flex justify-between items-center text-sm">
                Judul yang Direvisi
                <CopyButton textToCopy={optimization.revised_title}><span>Salin</span></CopyButton>
            </h4>
            <p className="text-gray-200 text-sm bg-gray-800/60 p-2 rounded">{optimization.revised_title}</p>
        </div>
        <div>
            <h4 className="font-semibold text-gray-300 mb-1 flex justify-between items-center text-sm">
                Teks Postingan yang Diadaptasi
                <CopyButton textToCopy={optimization.adapted_post_text}><span>Salin</span></CopyButton>
            </h4>
            <p className="text-gray-300 text-sm whitespace-pre-wrap bg-gray-800/60 p-2 rounded">{optimization.adapted_post_text}</p>
        </div>
        <div>
            <h4 className="font-semibold text-gray-300 mb-1 text-sm">Catatan Strategi & Editing</h4>
            <p className="text-gray-400 text-sm">{optimization.strategy_and_editing_notes}</p>
        </div>
    </div>
  );

  const TabButton: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; onClick: () => void }> = ({ icon, label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
            isActive
                ? 'border-blue-400 text-white'
                : 'border-transparent text-gray-400 hover:text-white hover:border-gray-500'
        }`}
    >
        {icon}
        {label}
    </button>
  );

  return (
    <>
    <div 
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="moment-detail-title"
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 md:p-8">
          <div className="flex justify-between items-start">
            <div className="flex-grow pr-4">
              <div className="flex items-center gap-2">
                 <h2 id="moment-detail-title" className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">#{rank} {moment.title}</h2>
                 <CopyButton textToCopy={`#${rank} ${moment.title}`} isIconOnly />
                <div className="flex items-center border border-gray-700 rounded-lg p-0.5 ml-1">
                    <button 
                        onClick={handleGenerateTitles} 
                        disabled={isGeneratingTitles}
                        className="p-1.5 rounded-md text-purple-400 hover:text-white hover:bg-gray-700 transition disabled:text-gray-500 disabled:cursor-not-allowed"
                        title="Buat judul alternatif"
                        aria-label="Generate alternative titles"
                    >
                        {isGeneratingTitles ? <SpinnerIcon className="w-4 h-4" /> : <SparklesIcon className="w-4 h-4" />} 
                    </button>
                    <div className="w-px h-4 bg-gray-600"></div>
                     <button 
                        onClick={handleEnhanceMoment} 
                        disabled={isEnhancing}
                        className="p-1.5 rounded-md text-cyan-400 hover:text-white hover:bg-gray-700 transition disabled:text-gray-500 disabled:cursor-not-allowed"
                        title="Tingkatkan klip dengan AI"
                        aria-label="Enhance this clip with AI"
                    >
                        {isEnhancing ? <SpinnerIcon className="w-4 h-4" /> : <MagicWandIcon className="w-4 h-4" />} 
                    </button>
                    <div className="w-px h-4 bg-gray-600"></div>
                     <button 
                        onClick={handleGenerateThumbnails} 
                        disabled={isGeneratingThumbnails}
                        className="p-1.5 rounded-md text-yellow-400 hover:text-white hover:bg-gray-700 transition disabled:text-gray-500 disabled:cursor-not-allowed"
                        title="Buat saran thumbnail"
                        aria-label="Generate thumbnail suggestions"
                    >
                        {isGeneratingThumbnails ? <SpinnerIcon className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />} 
                    </button>
                     <div className="w-px h-4 bg-gray-600"></div>
                     <button 
                        onClick={handleReevaluateMoment} 
                        disabled={isReevaluating || !transcript}
                        className="p-1.5 rounded-md text-orange-400 hover:text-white hover:bg-gray-700 transition disabled:text-gray-500 disabled:cursor-not-allowed"
                        title={!transcript ? "Transkrip tidak tersedia untuk penilaian ulang" : "Nilai ulang momen ini"}
                        aria-label="Re-evaluate this moment"
                    >
                        {isReevaluating ? <SpinnerIcon className="w-4 h-4" /> : <ReevaluateIcon className="w-4 h-4" />} 
                    </button>
                    <div className="w-px h-4 bg-gray-600"></div>
                    <button 
                        onClick={handleOptimizeMoment} 
                        disabled={isOptimizing}
                        className="p-1.5 rounded-md text-blue-400 hover:text-white hover:bg-gray-700 transition disabled:text-gray-500 disabled:cursor-not-allowed"
                        title="Optimalkan untuk berbagai platform"
                        aria-label="Optimize for multi-platform"
                    >
                        {isOptimizing ? <SpinnerIcon className="w-4 h-4" /> : <OptimizeIcon className="w-4 h-4" />} 
                    </button>
                </div>
              </div>
               <div className="flex items-center space-x-4 mt-2">
                <div className="flex items-center gap-2 text-lg font-mono text-gray-300 bg-gray-700/40 border border-gray-600/50 rounded-lg px-3 py-1">
                    <div className="flex items-center gap-1">
                        <span className="tracking-wider">{formattedStart}</span>
                        <CopyButton textToCopy={formattedStart} isIconOnly />
                    </div>
                    <span className="text-gray-600">-</span>
                    <div className="flex items-center gap-1">
                        <span className="tracking-wider">{formattedEnd}</span>
                        <CopyButton textToCopy={formattedEnd} isIconOnly />
                    </div>
                </div>
                <button 
                  onClick={() => onPlay({ start: moment.start_seconds, end: moment.end_seconds })}
                  className="flex items-center space-x-2 bg-purple-600 hover:bg-purple-700 text-white font-bold py-1 px-3 rounded-md transition-transform transform hover:scale-105"
                >
                    <PlayIcon className="w-4 h-4" />
                    <span>Play Clip</span>
                </button>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-500 hover:text-white text-3xl leading-none" aria-label="Close modal">&times;</button>
          </div>

          <div className="mt-4 space-y-2">
             {isGeneratingTitles && (
                <div className="flex items-center justify-center gap-2 text-sm text-gray-400 p-2">
                    <SpinnerIcon className="w-4 h-4" />
                    <span>Membuat judul alternatif...</span>
                </div>
            )}
            {generationError && <p className="text-sm text-red-400 p-2 bg-red-900/50 rounded-md">Error: {generationError}</p>}
            {alternativeTitles.length > 0 && (
                <div>
                    <h4 className="font-semibold text-gray-300 text-sm mb-2">Saran Judul Lain dari AI:</h4>
                    <ul className="space-y-2">
                        {alternativeTitles.map((title, index) => (
                            <li key={index} className="flex items-center justify-between bg-gray-900/50 p-2.5 rounded-md text-sm group">
                                <span className="text-gray-300 flex-grow pr-2">{title}</span>
                                <CopyButton textToCopy={title} isIconOnly className="opacity-50 group-hover:opacity-100" />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
          </div>

          {showViralScore && (
             <div className="relative mt-6 p-4 rounded-lg border border-purple-700/50 bg-gradient-to-br from-purple-900/30 to-gray-800 shadow-lg">
                <div className="flex justify-between items-center mb-2">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                        <span className="text-xl">✨</span>
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">Viral Score</span>
                    </h3>
                    <p className="text-4xl font-bold text-white">
                        {moment.scores.viral_score}
                        <span className="text-lg text-gray-400">/100</span>
                    </p>
                </div>
                <p className="text-gray-300 text-sm leading-relaxed">{moment.reason}</p>
                <button 
                    onClick={() => setShowViralScore(false)} 
                    className="absolute bottom-3 right-4 text-xs text-gray-500 hover:text-white transition-colors font-semibold"
                >
                    Hide
                </button>
            </div>
          )}

           {isEnhancing && (
                <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400 p-2">
                    <SpinnerIcon className="w-4 h-4" />
                    <span>AI sedang meracik ide viral...</span>
                </div>
            )}
            {enhancementError && <p className="mt-6 text-sm text-red-400 p-3 bg-red-900/50 rounded-md">Error: {enhancementError}</p>}
            {enhancementSuggestions && (
                <div className="mt-6 p-4 rounded-lg border border-cyan-700/50 bg-gray-900/30 space-y-5">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-cyan-300">
                        <MagicWandIcon className="w-5 h-5" />
                        Saran Peningkatan dari AI
                    </h3>
                    
                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2">🚀 Hook Alternatif</h4>
                        <ul className="space-y-2">
                            {enhancementSuggestions.alternative_hooks.map((hook, i) => (
                                <li key={`hook-${i}`} className="flex items-start justify-between bg-gray-800/50 p-2 rounded-md text-sm group">
                                    <span className="text-gray-300 flex-grow pr-2 italic">"{hook}"</span>
                                    <CopyButton textToCopy={hook} isIconOnly className="opacity-50 group-hover:opacity-100" />
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2">💬 Saran Call-to-Action</h4>
                         <ul className="space-y-2">
                            {enhancementSuggestions.cta_suggestions.map((cta, i) => (
                                <li key={`cta-${i}`} className="flex items-start justify-between bg-gray-800/50 p-2 rounded-md text-sm group">
                                    <span className="text-gray-300 flex-grow pr-2">"{cta}"</span>
                                    <CopyButton textToCopy={cta} isIconOnly className="opacity-50 group-hover:opacity-100" />
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2">🎬 Ide Visual</h4>
                         <ul className="space-y-2">
                            {enhancementSuggestions.visual_ideas.map((idea, i) => (
                                <li key={`idea-${i}`} className="flex items-start justify-between bg-gray-800/50 p-2 rounded-md text-sm group">
                                    <span className="text-gray-300 flex-grow pr-2">{idea}</span>
                                    <CopyButton textToCopy={idea} isIconOnly className="opacity-50 group-hover:opacity-100" />
                                </li>
                            ))}
                        </ul>
                    </div>

                    {enhancementSuggestions.audio_ideas && enhancementSuggestions.audio_ideas.length > 0 && (
                        <div>
                            <h4 className="font-semibold text-gray-300 mb-2 flex items-center gap-2">
                                <MusicIcon className="w-4 h-4" />
                                Ide Audio
                            </h4>
                            <ul className="space-y-2">
                                {enhancementSuggestions.audio_ideas.map((idea, i) => (
                                    <li key={`audio-${i}`} className="flex items-start justify-between bg-gray-800/50 p-2 rounded-md text-sm group">
                                        <span className="text-gray-300 flex-grow pr-2">{idea}</span>
                                        <CopyButton textToCopy={idea} isIconOnly className="opacity-50 group-hover:opacity-100" />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    
                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2 flex justify-between items-center">
                            # Strategi Hashtag
                           <CopyButton textToCopy={enhancementSuggestions.hashtag_strategy}><span>Salin</span></CopyButton>
                        </h4>
                        <p className="text-gray-400 whitespace-pre-line text-sm">{enhancementSuggestions.hashtag_strategy}</p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-cyan-700/50">
                        <button
                            onClick={() => setIsStudioOpen(true)}
                            className="flex items-center justify-center gap-2 w-full bg-cyan-600/80 hover:bg-cyan-600 text-white font-semibold py-2 px-4 rounded-md transition-all"
                        >
                            <ClapperboardIcon className="w-5 h-5" />
                            <span>Buka Studio Klip</span>
                        </button>
                    </div>
                </div>
            )}
          
            {isGeneratingThumbnails && (
                <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400 p-2">
                    <SpinnerIcon className="w-4 h-4" />
                    <span>AI sedang mendesain ide thumbnail...</span>
                </div>
            )}
            {thumbnailError && <p className="mt-6 text-sm text-red-400 p-3 bg-red-900/50 rounded-md">Error: {thumbnailError}</p>}
            {thumbnailSuggestions.length > 0 && (
                <div className="mt-6 p-4 rounded-lg border border-yellow-700/50 bg-gray-900/30 space-y-5">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-yellow-300">
                        <ImageIcon className="w-5 h-5" />
                        Saran Thumbnail dari AI
                    </h3>
                    
                    {thumbnailSuggestions.map((suggestion, i) => {
                        const generationState = generatedThumbnails[i];
                        return (
                            <div key={`thumb-${i}`} className="bg-gray-800/50 p-3 rounded-md space-y-3">
                                <h4 className="font-bold text-gray-200">{i + 1}. {suggestion.concept_name}</h4>
                                
                                <div>
                                    <h5 className="font-semibold text-gray-400 text-sm mb-1 flex justify-between items-center">
                                        Teks Overlay
                                        <CopyButton textToCopy={suggestion.text_overlay}><span>Salin</span></CopyButton>
                                    </h5>
                                    <p className="text-gray-300 text-sm italic bg-gray-900/50 p-2 rounded">"{suggestion.text_overlay}"</p>
                                </div>
                                
                                 <div>
                                    <h5 className="font-semibold text-gray-400 text-sm mb-1 flex justify-between items-center">
                                        Deskripsi Visual
                                        <CopyButton textToCopy={suggestion.visual_description}><span>Salin</span></CopyButton>
                                    </h5>
                                    <p className="text-gray-300 text-sm">{suggestion.visual_description}</p>
                                </div>

                                 <div>
                                    <h5 className="font-semibold text-gray-400 text-sm mb-1 flex justify-between items-center">
                                        Palet Warna
                                        <CopyButton textToCopy={suggestion.color_palette}><span>Salin</span></CopyButton>
                                    </h5>
                                    <p className="text-gray-300 text-sm">{suggestion.color_palette}</p>
                                </div>

                                <div className="mt-3 pt-3 border-t border-gray-700/50">
                                    <button 
                                        onClick={() => handleGenerateImage(suggestion, i)}
                                        disabled={generationState?.loading}
                                        className="flex items-center justify-center gap-2 w-full bg-yellow-600/80 hover:bg-yellow-600 text-white font-semibold py-2 px-4 rounded-md transition-all duration-200 disabled:bg-gray-600 disabled:cursor-not-allowed"
                                    >
                                        {generationState?.loading ? <SpinnerIcon className="w-5 h-5" /> : <SparklesIcon className="w-5 h-5" />}
                                        <span>{generationState?.loading ? 'Membuat gambar...' : 'Buat Gambar dengan AI'}</span>
                                    </button>
                                </div>
    
                                {generationState && (
                                    <div className="mt-3">
                                        {generationState.loading && (
                                            <div className="flex items-center justify-center p-4 bg-gray-900/50 rounded-md">
                                                <SpinnerIcon className="w-6 h-6 text-yellow-400" />
                                            </div>
                                        )}
                                        {generationState.error && (
                                             <div className="p-3 bg-red-900/50 rounded-md text-sm text-red-300">
                                                 <p className="font-semibold">Gagal Membuat Gambar</p>
                                                 <p>{generationState.error}</p>
                                             </div>
                                        )}
                                        {generationState.image && (
                                            <div className="space-y-3">
                                                <div className="bg-gray-900/50 p-2 rounded-lg flex justify-center">
                                                    <img
                                                        src={`data:image/jpeg;base64,${generationState.image}`}
                                                        alt={`AI generated thumbnail for ${suggestion.concept_name}`}
                                                        className="rounded-md border-2 border-yellow-500 max-h-[480px] w-auto"
                                                    />
                                                </div>
                                                 <a
                                                    href={`data:image/jpeg;base64,${generationState.image}`}
                                                    download={`thumbnail_${moment.id}_${i + 1}.jpeg`}
                                                    className="flex items-center justify-center gap-2 w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-md transition-all"
                                                >
                                                    <DownloadIcon className="w-5 h-5" />
                                                    Unduh Thumbnail
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            {isReevaluating && (
                <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400 p-2">
                    <SpinnerIcon className="w-4 h-4" />
                    <span>Analis senior sedang meninjau ulang...</span>
                </div>
            )}
            {reevaluationError && <p className="mt-6 text-sm text-red-400 p-3 bg-red-900/50 rounded-md">Error: {reevaluationError}</p>}
            {reevaluationResult && (
                <div className="mt-6 p-4 rounded-lg border border-orange-600/50 bg-gray-900/30 space-y-4">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-orange-300">
                        <ReevaluateIcon className="w-5 h-5" />
                        Hasil Penilaian Ulang AI
                    </h3>
                    
                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2">Kritik & Analisis Senior</h4>
                        <p className="text-gray-400 text-sm">{reevaluationResult.critique}</p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-gray-300 mb-2 flex justify-between items-center">
                            Skor Baru
                            <p className="text-2xl font-bold text-white">
                                {reevaluationResult.new_scores.viral_score}
                                <span className="text-base text-gray-400">/100</span>
                            </p>
                        </h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                            <ScoreDisplay label="Hook" {...reevaluationResult.new_scores.breakdown.hook} />
                            <ScoreDisplay label="Flow" {...reevaluationResult.new_scores.breakdown.flow} />
                            <ScoreDisplay label="Value" {...reevaluationResult.new_scores.breakdown.value} />
                            <ScoreDisplay label="Potensi Share" {...reevaluationResult.new_scores.breakdown.potensi_share} />
                        </div>
                    </div>
                </div>
            )}

            {isOptimizing && (
                <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400 p-2">
                    <SpinnerIcon className="w-4 h-4" />
                    <span>AI sedang mengoptimalkan untuk berbagai platform...</span>
                </div>
            )}
            {optimizationError && <p className="mt-6 text-sm text-red-400 p-3 bg-red-900/50 rounded-md">Error: {optimizationError}</p>}
            {optimizations && (
                <div className="mt-6 p-4 rounded-lg border border-blue-700/50 bg-gray-900/30 space-y-2">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-blue-300">
                        <OptimizeIcon className="w-5 h-5" />
                        Optimasi Multi-Platform
                    </h3>
                    <div className="flex border-b border-gray-700">
                        <TabButton icon={<TikTokIcon className="w-5 h-5" />} label="TikTok/Reels" isActive={activeTab === 'tiktok'} onClick={() => setActiveTab('tiktok')} />
                        <TabButton icon={<YouTubeIcon className="w-5 h-5" />} label="Shorts" isActive={activeTab === 'youtube'} onClick={() => setActiveTab('youtube')} />
                        <TabButton icon={<LinkedInIcon className="w-5 h-5" />} label="LinkedIn" isActive={activeTab === 'linkedin'} onClick={() => setActiveTab('linkedin')} />
                    </div>
                    <div className="min-h-[200px]">
                        {activeTab === 'tiktok' && <PlatformContent optimization={optimizations.tiktok} />}
                        {activeTab === 'youtube' && <PlatformContent optimization={optimizations.youtube_shorts} />}
                        {activeTab === 'linkedin' && <PlatformContent optimization={optimizations.linkedin} />}
                    </div>
                </div>
            )}


          <div className="mt-6">
            <h3 className="font-semibold text-lg mb-2 text-gray-300">Rincian Skor (Awal)</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <ScoreDisplay label="Hook" {...moment.scores.breakdown.hook} />
              <ScoreDisplay label="Flow" {...moment.scores.breakdown.flow} />
              <ScoreDisplay label="Value" {...moment.scores.breakdown.value} />
              <ScoreDisplay label="Potensi Share" {...moment.scores.breakdown.potensi_share} />
            </div>
          </div>

          <div className="mt-6 space-y-4">
             <div>
                <h3 className="font-semibold text-lg mb-2 text-gray-300 flex justify-between items-center">
                    Kutipan Kunci
                    <CopyButton textToCopy={moment.key_quote}><span>Salin</span></CopyButton>
                </h3>
                <blockquote className="border-l-4 border-purple-500 pl-4 text-gray-300 italic">
                    "{moment.key_quote}"
                </blockquote>
            </div>

            {transcriptSnippet && (
              <div>
                <h3 className="font-semibold text-lg mb-2 text-gray-300 flex justify-between items-center">
                    Potongan Transkrip
                    <CopyButton textToCopy={transcriptSnippet}><span>Salin</span></CopyButton>
                </h3>
                <p className="text-gray-400 whitespace-pre-line bg-gray-900/50 p-3 rounded-md text-sm max-h-32 overflow-y-auto">
                    {transcriptSnippet}
                </p>
              </div>
            )}

             <div>
                <h3 className="font-semibold text-lg mb-2 text-gray-300 flex justify-between items-center">
                    Postingan Media Sosial
                    <CopyButton textToCopy={moment.social_post_text}><span>Salin</span></CopyButton>
                </h3>
                <p className="text-gray-400 whitespace-pre-line">{moment.social_post_text}</p>
            </div>
            {moment.factors?.notes && (
              <div>
                <h3 className="font-semibold text-lg mb-2 text-gray-300">Faktor Analisis</h3>
                <p className="text-gray-400">{moment.factors.notes}</p>
              </div>
            )}
             <div>
              <h3 className="font-semibold text-lg mb-2 text-gray-300">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {(moment.tags || []).map(tag => (
                    <span key={tag} className="px-3 py-1 bg-gray-700 text-sm text-gray-300 rounded-full">{tag}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-700">
            <h3 className="font-semibold text-lg mb-3 text-center text-gray-300">Apakah saran ini membantu?</h3>
            <div className="flex justify-center items-center gap-4">
              <button
                onClick={() => onFeedback(moment.id, 'good')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 border-2 ${
                  moment.feedback === 'good'
                    ? 'bg-green-500/20 border-green-500 text-green-300'
                    : 'bg-gray-700/50 border-gray-600 text-gray-400 hover:border-green-500 hover:text-white'
                }`}
                aria-pressed={moment.feedback === 'good'}
              >
                <ThumbUpIcon className="w-5 h-5" />
                <span>Bagus</span>
              </button>
              <button
                onClick={() => onFeedback(moment.id, 'bad')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 border-2 ${
                  moment.feedback === 'bad'
                    ? 'bg-red-500/20 border-red-500 text-red-300'
                    : 'bg-gray-700/50 border-gray-600 text-gray-400 hover:border-red-500 hover:text-white'
                }`}
                aria-pressed={moment.feedback === 'bad'}
              >
                <ThumbDownIcon className="w-5 h-5" />
                <span>Kurang</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
    {isStudioOpen && videoSource && enhancementSuggestions && (
        <ClipStudio
            moment={moment}
            videoSource={videoSource}
            enhancementSuggestions={enhancementSuggestions}
            onClose={() => setIsStudioOpen(false)}
        />
    )}
    </>
  );
};
