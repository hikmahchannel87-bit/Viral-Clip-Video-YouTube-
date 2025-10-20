

import React, { useCallback, useRef, useReducer, useEffect, useMemo } from 'react';
import { findViralClips, determineAudience, getAnalysisRecommendations, generateThumbnailSuggestions, generateImageFromSuggestion } from './services/geminiService';
import type { Audience, ClipFinderResponse, Moment, ClipDuration, TranscriptLine, HistoryItem, TranscriptLanguage, MomentCount, AnalysisRecommendations, ThumbnailSuggestion } from './types';
import { InputForm } from './components/InputForm';
import { ResultsDisplay } from './components/ResultsDisplay';
import { Loader } from './components/Loader';
import { ErrorMessage } from './components/ErrorMessage';
import { MomentDetail } from './components/MomentDetail';
import { HistoryPanel } from './components/HistoryPanel';
import type { VideoSource } from './components/VideoPlayer';
import { recalculateScoresForMoment } from './utils/scoring';

const LOCAL_STORAGE_KEY = 'viralClipVideoYouTubeHistory';

const extractVideoId = (url: string): string | null => {
  if (!url) return null;
  const regex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
};

const formatTimeForTranscript = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

const formatTranscriptWithTimestamps = (transcript: TranscriptLine[]): string => {
  return transcript.map(line => `[${formatTimeForTranscript(line.start)}] ${line.text}`).join('\n');
};

type ThumbnailGenerationStatus = {
    suggestions?: ThumbnailSuggestion[];
    images?: string[];
    isLoading: boolean;
    error?: string | null;
};

type State = {
  status: 'idle' | 'fetching_metadata' | 'fetching_transcript' | 'loading_clips' | 'success' | 'error';
  inputMode: 'url' | 'upload';
  videoUrl: string;
  audience: Audience;
  clipDuration: ClipDuration;
  momentCount: MomentCount;
  error: string | null;
  results: ClipFinderResponse | null;
  selectedMoment: Moment | null;
  videoSource: VideoSource | null;
  startTime: number | null;
  endTime: number | null;
  videoTitle: string | null;
  fetchedTranscript: string | null;
  structuredTranscript: TranscriptLine[] | null;
  transcriptError: string | null;
  manualTranscript: string;
  showManualTranscript: boolean;
  videoFile: File | null;
  history: HistoryItem[];
  availableLanguages: TranscriptLanguage[];
  selectedLanguage: string | null;
  isFetchingRecommendations: boolean;
  recommendations: AnalysisRecommendations | null;
  recommendationsError: string | null;
  selectedMomentIds: Set<number>;
  activeHistoryId: string | null;
  thumbnailGenerationState: Record<number, ThumbnailGenerationStatus>;
  isGeneratingAllThumbnails: boolean;
};

type Action =
  | { type: 'SET_VIDEO_URL'; payload: string }
  | { type: 'SET_AUDIENCE'; payload: Audience }
  | { type: 'SET_CLIP_DURATION'; payload: ClipDuration }
  | { type: 'SET_MOMENT_COUNT'; payload: MomentCount }
  | { type: 'SET_MANUAL_TRANSCRIPT'; payload: string }
  | { type: 'FETCH_METADATA_START' }
  | { type: 'FETCH_TITLE_SUCCESS'; payload: string }
  | { type: 'FETCH_TITLE_ERROR' }
  | { type: 'FETCH_LANGUAGES_SUCCESS'; payload: TranscriptLanguage[] }
  | { type: 'SET_SELECTED_LANGUAGE'; payload: string }
  | { type: 'FETCH_TRANSCRIPT_START' }
  | { type: 'FETCH_TRANSCRIPT_SUCCESS'; payload: TranscriptLine[] }
  | { type: 'FETCH_TRANSCRIPT_ERROR'; payload: string }
  | { type: 'FIND_CLIPS_START' }
  | { type: 'FIND_CLIPS_SUCCESS'; payload: { results: ClipFinderResponse; videoSource: VideoSource; audienceUsed: Audience } }
  | { type: 'FIND_CLIPS_ERROR'; payload: string }
  | { type: 'SELECT_MOMENT'; payload: Moment | null }
  | { type: 'PLAY_CLIP'; payload: { start: number; end?: number } | null }
  | { type: 'SET_MOMENT_FEEDBACK'; payload: { momentId: number; feedback: 'good' | 'bad' } }
  | { type: 'RESET' }
  | { type: 'SET_INPUT_MODE'; payload: 'url' | 'upload' }
  | { type: 'SET_VIDEO_FILE'; payload: File | null }
  | { type: 'LOAD_HISTORY'; payload: HistoryItem[] }
  | { type: 'LOAD_FROM_HISTORY'; payload: string }
  | { type: 'DELETE_HISTORY_ITEM'; payload: string }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'FETCH_RECOMMENDATIONS_START' }
  | { type: 'FETCH_RECOMMENDATIONS_SUCCESS'; payload: AnalysisRecommendations }
  | { type: 'FETCH_RECOMMENDATIONS_ERROR'; payload: string }
  | { type: 'TOGGLE_MOMENT_SELECTION'; payload: number }
  | { type: 'UPDATE_HISTORY_ITEM_SELECTIONS'; payload: { id: string; selectedMomentIds: number[] } }
  | { type: 'GENERATE_ALL_THUMBNAILS_START' }
  | { type: 'GENERATE_ALL_THUMBNAILS_FINISH' }
  | { type: 'GENERATE_THUMBNAILS_FOR_MOMENT_START'; payload: { momentId: number } }
  | { type: 'GENERATE_THUMBNAILS_FOR_MOMENT_SUCCESS'; payload: { momentId: number; suggestions: ThumbnailSuggestion[]; images: string[] } }
  | { type: 'GENERATE_THUMBNAILS_FOR_MOMENT_ERROR'; payload: { momentId: number; error: string } };


const initialState: State = {
  status: 'idle',
  inputMode: 'url',
  videoUrl: '',
  audience: 'auto',
  clipDuration: 'auto',
  momentCount: 10,
  error: null,
  results: null,
  selectedMoment: null,
  videoSource: null,
  startTime: null,
  endTime: null,
  videoTitle: null,
  fetchedTranscript: null,
  structuredTranscript: null,
  transcriptError: null,
  manualTranscript: '',
  showManualTranscript: false,
  videoFile: null,
  history: [],
  availableLanguages: [],
  selectedLanguage: null,
  isFetchingRecommendations: false,
  recommendations: null,
  recommendationsError: null,
  selectedMomentIds: new Set(),
  activeHistoryId: null,
  thumbnailGenerationState: {},
  isGeneratingAllThumbnails: false,
};

function appReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_INPUT_MODE':
        if (action.payload === state.inputMode) return state;
        return {
            ...initialState,
            history: state.history,
            inputMode: action.payload,
        };
    case 'SET_VIDEO_FILE':
        return {
            ...state,
            videoFile: action.payload,
            videoTitle: action.payload?.name || null,
            showManualTranscript: !!action.payload,
            transcriptError: null,
            fetchedTranscript: null,
            manualTranscript: '',
            structuredTranscript: null,
        };
    case 'SET_VIDEO_URL':
      return { ...state, videoUrl: action.payload };
    case 'SET_AUDIENCE':
      return { ...state, audience: action.payload };
    case 'SET_CLIP_DURATION':
      return { ...state, clipDuration: action.payload };
    case 'SET_MOMENT_COUNT':
      return { ...state, momentCount: action.payload };
    case 'SET_MANUAL_TRANSCRIPT':
        return { ...state, manualTranscript: action.payload };
    case 'FETCH_METADATA_START':
      return { 
        ...state, 
        status: 'fetching_metadata', 
        transcriptError: null, 
        showManualTranscript: false, 
        structuredTranscript: null, 
        fetchedTranscript: null, 
        videoTitle: null, 
        availableLanguages: [], 
        selectedLanguage: null, 
        recommendations: null, 
        recommendationsError: null, 
        isFetchingRecommendations: false 
      };
    case 'FETCH_TITLE_SUCCESS':
      return { ...state, videoTitle: action.payload };
    case 'FETCH_TITLE_ERROR':
      return { ...state, videoTitle: 'Gagal mengambil judul video.' };
    case 'FETCH_LANGUAGES_SUCCESS':
      return { ...state, availableLanguages: action.payload };
    case 'SET_SELECTED_LANGUAGE':
      return { ...state, selectedLanguage: action.payload };
    case 'FETCH_TRANSCRIPT_START':
      return { ...state, status: 'fetching_transcript', fetchedTranscript: null, transcriptError: null };
    case 'FETCH_TRANSCRIPT_SUCCESS':
      const fullTranscript = action.payload.map(line => line.text).join(' ');
      return { 
        ...state, 
        status: 'idle', 
        fetchedTranscript: fullTranscript, 
        structuredTranscript: action.payload,
        showManualTranscript: false,
        recommendations: null,
        isFetchingRecommendations: false,
        recommendationsError: null,
      };
    case 'FETCH_TRANSCRIPT_ERROR':
      return { ...state, status: 'idle', transcriptError: action.payload, showManualTranscript: true, structuredTranscript: null };
    case 'FETCH_RECOMMENDATIONS_START':
      return { ...state, isFetchingRecommendations: true, recommendations: null, recommendationsError: null };
    case 'FETCH_RECOMMENDATIONS_SUCCESS':
      return {
          ...state,
          isFetchingRecommendations: false,
          recommendations: action.payload,
          audience: action.payload.audience,
          clipDuration: action.payload.clipDuration,
          momentCount: action.payload.momentCount,
      };
    case 'FETCH_RECOMMENDATIONS_ERROR':
      return { ...state, isFetchingRecommendations: false, recommendationsError: action.payload };
    case 'FIND_CLIPS_START':
      return { ...state, status: 'loading_clips', error: null, results: null, videoSource: null, startTime: null, endTime: null, selectedMomentIds: new Set(), thumbnailGenerationState: {} };
    case 'FIND_CLIPS_SUCCESS':
      const { results, videoSource, audienceUsed } = action.payload;
      const newHistoryItem: HistoryItem = {
        id: `${new Date().getTime()}-${results.video_url || state.videoFile?.name}`,
        videoUrlOrFileName: results.video_url || state.videoFile!.name,
        videoTitle: state.videoTitle || 'Analisis Tanpa Judul',
        results: results,
        videoSource: videoSource.type === 'youtube' 
            ? { type: 'youtube', videoId: videoSource.videoId }
            : { type: 'local', fileName: state.videoFile!.name },
        structuredTranscript: state.structuredTranscript,
        audience: audienceUsed,
        clipDuration: state.clipDuration,
        momentCount: state.momentCount,
        timestamp: Date.now(),
        selectedMomentIds: [],
      };
      const newHistory = [newHistoryItem, ...state.history];
      return { 
          ...state, 
          status: 'success', 
          results: results, 
          videoSource: videoSource,
          history: newHistory,
          audience: audienceUsed,
          selectedMomentIds: new Set(),
          activeHistoryId: newHistoryItem.id,
       };
    case 'FIND_CLIPS_ERROR':
      return { ...state, status: 'error', error: action.payload };
    case 'SELECT_MOMENT':
      return { ...state, selectedMoment: action.payload };
    case 'PLAY_CLIP': {
      const payload = action.payload;
      return {
        ...state,
        startTime: payload ? payload.start : null,
        endTime: payload ? payload.end ?? null : null,
      };
    }
    case 'SET_MOMENT_FEEDBACK': {
      if (!state.results) return state;
      const { momentId, feedback } = action.payload;

      const newMoments = state.results.moments.map(moment => {
        if (moment.id === momentId) {
          const newFeedback = moment.feedback === feedback ? undefined : feedback;
          return { ...moment, feedback: newFeedback };
        }
        return moment;
      });
      const newResults = { ...state.results, moments: newMoments };
      const newSelectedMoment = state.selectedMoment?.id === momentId
          ? newMoments.find(m => m.id === momentId) || null
          : state.selectedMoment;
      return { ...state, results: newResults, selectedMoment: newSelectedMoment };
    }
    case 'TOGGLE_MOMENT_SELECTION': {
        const newSelectedIds = new Set(state.selectedMomentIds);
        if (newSelectedIds.has(action.payload)) {
            newSelectedIds.delete(action.payload);
        } else {
            newSelectedIds.add(action.payload);
        }
        return { ...state, selectedMomentIds: newSelectedIds };
    }
    case 'RESET':
      // Reset the view but keep the history
      return {
        ...initialState,
        history: state.history,
      };
    case 'LOAD_HISTORY':
      return { ...state, history: action.payload };
    case 'LOAD_FROM_HISTORY': {
        const historyItem = state.history.find(item => item.id === action.payload);
        if (!historyItem) return state;

        let source: VideoSource;
        if (historyItem.videoSource.type === 'youtube') {
            source = { type: 'youtube', videoId: historyItem.videoSource.videoId };
        } else {
            source = { type: 'local', url: null, fileName: historyItem.videoSource.fileName };
        }

        return {
            ...state,
            status: 'success',
            results: historyItem.results,
            videoSource: source,
            videoUrl: historyItem.videoSource.type === 'youtube' ? historyItem.results.video_url : '',
            videoFile: null,
            videoTitle: historyItem.videoTitle,
            structuredTranscript: historyItem.structuredTranscript,
            audience: historyItem.audience,
            clipDuration: historyItem.clipDuration,
            momentCount: historyItem.momentCount || 10,
            selectedMoment: null,
            startTime: null,
            endTime: null,
            error: null,
            selectedMomentIds: new Set(historyItem.selectedMomentIds || []),
            activeHistoryId: action.payload,
            thumbnailGenerationState: {},
        };
    }
    case 'DELETE_HISTORY_ITEM': {
        const updatedHistory = state.history.filter(item => item.id !== action.payload);
        return { 
            ...state, 
            history: updatedHistory,
            activeHistoryId: state.activeHistoryId === action.payload ? null : state.activeHistoryId,
        };
    }
    case 'CLEAR_HISTORY':
        return { ...state, history: [], activeHistoryId: null };
    case 'UPDATE_HISTORY_ITEM_SELECTIONS': {
      const { id, selectedMomentIds } = action.payload;
      const updatedHistory = state.history.map(item =>
        item.id === id ? { ...item, selectedMomentIds } : item
      );
      return { ...state, history: updatedHistory };
    }
     case 'GENERATE_ALL_THUMBNAILS_START':
        return { ...state, isGeneratingAllThumbnails: true };
    case 'GENERATE_ALL_THUMBNAILS_FINISH':
        return { ...state, isGeneratingAllThumbnails: false };
    case 'GENERATE_THUMBNAILS_FOR_MOMENT_START':
        return {
            ...state,
            thumbnailGenerationState: {
                ...state.thumbnailGenerationState,
                [action.payload.momentId]: { isLoading: true, error: null }
            }
        };
    case 'GENERATE_THUMBNAILS_FOR_MOMENT_SUCCESS':
        return {
            ...state,
            thumbnailGenerationState: {
                ...state.thumbnailGenerationState,
                [action.payload.momentId]: {
                    isLoading: false,
                    suggestions: action.payload.suggestions,
                    images: action.payload.images,
                    error: null
                }
            }
        };
    case 'GENERATE_THUMBNAILS_FOR_MOMENT_ERROR':
        return {
            ...state,
            thumbnailGenerationState: {
                ...state.thumbnailGenerationState,
                [action.payload.momentId]: {
                    isLoading: false,
                    error: action.payload.error,
                    suggestions: [],
                    images: []
                }
            }
        };
    default:
      return state;
  }
}

const App: React.FC = () => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const {
    status, videoUrl, audience, clipDuration, momentCount, error, results, selectedMoment, startTime, endTime,
    videoTitle, fetchedTranscript, transcriptError, manualTranscript, showManualTranscript,
    inputMode, videoFile, videoSource, structuredTranscript, history, availableLanguages, selectedLanguage,
    isFetchingRecommendations, recommendations, recommendationsError, selectedMomentIds, activeHistoryId,
    thumbnailGenerationState, isGeneratingAllThumbnails
  } = state;
  
  const playerContainerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    try {
        const savedHistoryJSON = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (savedHistoryJSON) {
            const savedHistory = JSON.parse(savedHistoryJSON);
            if (Array.isArray(savedHistory)) {
                dispatch({ type: 'LOAD_HISTORY', payload: savedHistory });
            }
        }
    } catch (e) {
        console.error("Gagal memuat riwayat dari localStorage", e);
        localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }, []);
  
  useEffect(() => {
      try {
          if (history.length > 0) {
              const historyToSave = JSON.stringify(history);
              localStorage.setItem(LOCAL_STORAGE_KEY, historyToSave);
          } else {
              localStorage.removeItem(LOCAL_STORAGE_KEY);
          }
      } catch (e) {
          console.error("Gagal menyimpan riwayat ke localStorage", e);
      }
  }, [history]);

  useEffect(() => {
    let objectUrl: string | null = null;
    if (videoSource?.type === 'local' && videoSource.url) {
      objectUrl = videoSource.url;
    }

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [videoSource]);

  useEffect(() => {
    const fetchRecommendations = async () => {
        if (structuredTranscript && status === 'idle' && !results) {
            dispatch({ type: 'FETCH_RECOMMENDATIONS_START' });
            try {
                const transcriptText = structuredTranscript.map(line => line.text).join(' ');
                const recs = await getAnalysisRecommendations(transcriptText);
                dispatch({ type: 'FETCH_RECOMMENDATIONS_SUCCESS', payload: recs });
            } catch (err) {
                const message = err instanceof Error ? err.message : 'Gagal mendapatkan saran AI.';
                dispatch({ type: 'FETCH_RECOMMENDATIONS_ERROR', payload: message });
            }
        }
    };
    
    if(inputMode === 'url') {
        fetchRecommendations();
    }
  }, [structuredTranscript, status, results, inputMode]);

  const fetchTranscript = useCallback(async (videoId: string, langCode?: string) => {
    dispatch({ type: 'FETCH_TRANSCRIPT_START' });
    try {
        const targetUrl = langCode
            ? `https://www.youtube-transcript.com/api/transcript/${videoId}?lang=${langCode}`
            : `https://www.youtube-transcript.com/api/transcript/${videoId}`;
        
        const apiUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
            
        const transcriptResponse = await fetch(apiUrl);
        if (!transcriptResponse.ok) throw new Error(`Transkrip tidak tersedia atau gagal dimuat (status: ${transcriptResponse.status}).`);
        
        const allOriginsData = await transcriptResponse.json();
        if (!allOriginsData.contents) {
            throw new Error("Respons dari proxy CORS tidak valid.");
        }
        const responseText = allOriginsData.contents;

        let rawTranscriptData: any[];
        try {
            rawTranscriptData = JSON.parse(responseText);
        } catch (parseError) {
            console.error("Failed to parse transcript response as JSON:", responseText);
            throw new Error("Gagal memuat transkrip. Server memberikan respons yang tidak valid.");
        }
        
        const transcriptData: TranscriptLine[] = rawTranscriptData.map(line => ({
            text: line.text,
            start: line.offset / 1000,
            duration: line.duration / 1000,
        }));
        
        if (!Array.isArray(transcriptData) || transcriptData.length === 0) {
             throw new Error("Transkrip tidak ditemukan untuk video ini atau formatnya tidak dikenali.");
        }

        dispatch({ type: 'FETCH_TRANSCRIPT_SUCCESS', payload: transcriptData });
    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : "Kesalahan tidak diketahui saat mengambil transkrip.";
        dispatch({ type: 'FETCH_TRANSCRIPT_ERROR', payload: errorMessage });
    }
  }, []);

  const handleUrlBlur = useCallback(async () => {
    if (!videoUrl || inputMode !== 'url') return;

    if (!videoUrl.includes('youtube.com') && !videoUrl.includes('youtu.be')) {
      dispatch({ type: 'FETCH_TRANSCRIPT_ERROR', payload: 'URL harus berasal dari YouTube.' });
      return;
    }

    const currentVideoId = extractVideoId(videoUrl);
    if (!currentVideoId) {
        dispatch({ type: 'FETCH_TRANSCRIPT_ERROR', payload: 'URL YouTube tidak valid atau format tidak didukung.' });
        return;
    }
    
    dispatch({ type: 'FETCH_METADATA_START' });

    try {
        const response = await fetch(`https://noembed.com/embed?url=${videoUrl}`);
        if (!response.ok) throw new Error("Video not found");
        const data = await response.json();
        dispatch({ type: 'FETCH_TITLE_SUCCESS', payload: data.title || "Judul tidak ditemukan" });
    } catch (e) {
        dispatch({ type: 'FETCH_TITLE_ERROR' });
    }

    try {
        const targetUrl = `https://www.youtube-transcript.com/api/languages/${currentVideoId}`;
        const apiUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
        const langResponse = await fetch(apiUrl);
        if (!langResponse.ok) {
          throw new Error(`Gagal mengambil daftar bahasa (status: ${langResponse.status}).`);
        }
        
        const allOriginsData = await langResponse.json();
        if (!allOriginsData.contents) {
            throw new Error("Respons dari proxy CORS tidak valid.");
        }
        const responseText = allOriginsData.contents;
        
        let languagesData: any;
        try {
            languagesData = JSON.parse(responseText);
        } catch (parseError) {
            console.error("Failed to parse language list response as JSON:", responseText);
            throw new Error("Gagal memuat daftar bahasa. Server memberikan respons yang tidak valid.");
        }
        
        const languagesRaw = languagesData;
        
        if (Array.isArray(languagesRaw) && languagesRaw.length > 0) {
            const languages: TranscriptLanguage[] = languagesRaw.map((lang: any) => ({
                language: lang.name,
                language_code: lang.code
            }));

            dispatch({ type: 'FETCH_LANGUAGES_SUCCESS', payload: languages });
            
            const defaultLang = languages.find(l => l.language_code === 'id') || languages.find(l => l.language_code.startsWith('en')) || languages[0];
            
            if (defaultLang) {
                dispatch({ type: 'SET_SELECTED_LANGUAGE', payload: defaultLang.language_code });
                await fetchTranscript(currentVideoId, defaultLang.language_code);
            } else {
                 await fetchTranscript(currentVideoId);
            }
        } else {
            // If the language list is empty, just try to fetch the default transcript
            await fetchTranscript(currentVideoId);
        }
    } catch (langError) {
        console.warn("Tidak dapat mengambil daftar bahasa, mencoba transkrip default.", langError);
        // This is a critical fallback
        await fetchTranscript(currentVideoId);
    }
  }, [videoUrl, inputMode, fetchTranscript]);
  
  const handleLanguageChange = useCallback((langCode: string) => {
    dispatch({ type: 'SET_SELECTED_LANGUAGE', payload: langCode });
    const videoId = extractVideoId(videoUrl);
    if (videoId) {
        fetchTranscript(videoId, langCode);
    }
  }, [videoUrl, fetchTranscript]);

  const handlePlayClip = useCallback((payload: { start: number, end?: number }) => {
    dispatch({ type: 'PLAY_CLIP', payload: null });
    setTimeout(() => {
        dispatch({ type: 'PLAY_CLIP', payload });
        if (window.innerWidth < 1024) {
             playerContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, 50);
  }, []);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    dispatch({ type: 'FIND_CLIPS_START' });
    
    try {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        let response: ClipFinderResponse;
        let source: VideoSource;
        let audienceToUse: Audience = audience;

        const transcriptToUse = manualTranscript.trim().length > 0
            ? manualTranscript
            : (structuredTranscript && structuredTranscript.length > 0
                ? formatTranscriptWithTimestamps(structuredTranscript)
                : "");

        if (!transcriptToUse.trim()) {
            throw new Error('Transkrip harus ada untuk analisis.');
        }

        if (audienceToUse === 'auto') {
            console.log("Menentukan audiens secara otomatis...");
            // FIX: Replaced Omit with Exclude for string literal union type. Omit is for object properties, not union members.
            const determinedAudience: Exclude<Audience, 'auto'> = await determineAudience(transcriptToUse);
            audienceToUse = determinedAudience;
            console.log("AI merekomendasikan audiens:", audienceToUse);
        }

        if (inputMode === 'upload' && videoFile) {
            if (!manualTranscript.trim()) {
                throw new Error('Transkrip manual harus diisi untuk video yang diunggah.');
            }
            const objectUrl = URL.createObjectURL(videoFile);
            source = { type: 'local', url: objectUrl, fileName: videoFile.name };
            response = await findViralClips(videoFile.name, transcriptToUse, audienceToUse as Exclude<Audience, 'auto'>, clipDuration, momentCount);

        } else if (inputMode === 'url') {
            const currentVideoId = extractVideoId(videoUrl);
            if (!currentVideoId) {
                throw new Error('URL YouTube tidak valid. Mohon periksa kembali.');
            }
            source = { type: 'youtube', videoId: currentVideoId };
            response = await findViralClips(videoUrl, transcriptToUse, audienceToUse as Exclude<Audience, 'auto'>, clipDuration, momentCount);
        } else {
            throw new Error("Input tidak valid. Silakan berikan URL atau unggah file.");
        }

        // Recalculate scores for consistency and apply weighted logic
        const moments = Array.isArray(response.moments) ? response.moments : [];
        const momentsWithRecalculatedScores = moments.map(recalculateScoresForMoment);
        // Re-sort moments based on the new viral score, descending
        momentsWithRecalculatedScores.sort((a, b) => b.scores.viral_score - a.scores.viral_score);
        const recalculatedResponse = { ...response, moments: momentsWithRecalculatedScores };

        dispatch({ type: 'FIND_CLIPS_SUCCESS', payload: { results: recalculatedResponse, videoSource: source, audienceUsed: audienceToUse } });

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan yang tidak diketahui.";
      dispatch({ type: 'FIND_CLIPS_ERROR', payload: errorMessage });
    }
  }, [videoUrl, manualTranscript, audience, clipDuration, momentCount, inputMode, videoFile, structuredTranscript]);

  const handleReAnalysis = useCallback(async (newAudience: Audience, newClipDuration: ClipDuration, newMomentCount: MomentCount) => {
    dispatch({ type: 'SET_AUDIENCE', payload: newAudience });
    dispatch({ type: 'SET_CLIP_DURATION', payload: newClipDuration });
    dispatch({ type: 'SET_MOMENT_COUNT', payload: newMomentCount });

    dispatch({ type: 'FIND_CLIPS_START' });
    
    try {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        let audienceToUse: Audience = newAudience;
        const transcriptToUse = (structuredTranscript && structuredTranscript.length > 0)
            ? formatTranscriptWithTimestamps(structuredTranscript)
            : manualTranscript;

        if (!transcriptToUse.trim()) {
          throw new Error('Transkrip tidak ditemukan untuk dianalisis ulang.');
        }

        if (audienceToUse === 'auto') {
            console.log("Menentukan audiens secara otomatis untuk analisis ulang...");
            const determinedAudience: Exclude<Audience, 'auto'> = await determineAudience(transcriptToUse);
            audienceToUse = determinedAudience;
            console.log("AI merekomendasikan audiens:", audienceToUse);
        }

        const videoUrlOrFileName = inputMode === 'url' ? videoUrl : (videoFile ? videoFile.name : '');
        if (!videoUrlOrFileName) {
            throw new Error("Sumber video tidak ditemukan untuk dianalisis ulang.");
        }
        
        const response = await findViralClips(videoUrlOrFileName, transcriptToUse, audienceToUse as Exclude<Audience, 'auto'>, newClipDuration, newMomentCount);

        const moments = Array.isArray(response.moments) ? response.moments : [];
        const momentsWithRecalculatedScores = moments.map(recalculateScoresForMoment);
        momentsWithRecalculatedScores.sort((a, b) => b.scores.viral_score - a.scores.viral_score);
        const recalculatedResponse = { ...response, moments: momentsWithRecalculatedScores };

        if (!videoSource) {
            throw new Error('Sumber video tidak valid untuk ditampilkan.');
        }

        dispatch({ type: 'FIND_CLIPS_SUCCESS', payload: { results: recalculatedResponse, videoSource: videoSource, audienceUsed: audienceToUse } });

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan yang tidak diketahui.";
      dispatch({ type: 'FIND_CLIPS_ERROR', payload: errorMessage });
    }
  }, [videoUrl, manualTranscript, inputMode, videoFile, structuredTranscript, videoSource]);
  
  const handleGenerateAllThumbnails = useCallback(async () => {
    if (!results) return;

    dispatch({ type: 'GENERATE_ALL_THUMBNAILS_START' });

    const generationPromises = results.moments.map(async (moment) => {
        dispatch({ type: 'GENERATE_THUMBNAILS_FOR_MOMENT_START', payload: { momentId: moment.id } });
        try {
            const suggestions = await generateThumbnailSuggestions(moment);
            if (!suggestions || suggestions.length === 0) {
                throw new Error("Tidak ada saran yang dihasilkan.");
            }

            // Generate image only for the first suggestion
            const firstSuggestion = suggestions[0];
            const imageBytes = await generateImageFromSuggestion(firstSuggestion);
            
            dispatch({
                type: 'GENERATE_THUMBNAILS_FOR_MOMENT_SUCCESS',
                payload: {
                    momentId: moment.id,
                    suggestions: suggestions,
                    images: [imageBytes]
                }
            });

        } catch (err) {
            const message = err instanceof Error ? err.message : "Gagal membuat thumbnail.";
            dispatch({
                type: 'GENERATE_THUMBNAILS_FOR_MOMENT_ERROR',
                payload: { momentId: moment.id, error: message }
            });
        }
    });

    await Promise.all(generationPromises);

    dispatch({ type: 'GENERATE_ALL_THUMBNAILS_FINISH' });
  }, [results]);
  
  const handleGenerateSingleThumbnail = useCallback(async (moment: Moment) => {
    dispatch({ type: 'GENERATE_THUMBNAILS_FOR_MOMENT_START', payload: { momentId: moment.id } });
    try {
        const suggestions = await generateThumbnailSuggestions(moment);
        if (!suggestions || suggestions.length === 0) {
            throw new Error("AI tidak memberikan saran thumbnail.");
        }
        const firstSuggestion = suggestions[0];
        const imageBytes = await generateImageFromSuggestion(firstSuggestion);
        dispatch({
            type: 'GENERATE_THUMBNAILS_FOR_MOMENT_SUCCESS',
            payload: {
                momentId: moment.id,
                suggestions: suggestions,
                images: [imageBytes]
            }
        });
    } catch (err) {
            const message = err instanceof Error ? err.message : "Gagal membuat thumbnail.";
            dispatch({
            type: 'GENERATE_THUMBNAILS_FOR_MOMENT_ERROR',
            payload: { momentId: moment.id, error: message }
            });
    }
  }, []);

  const resetApp = () => {
    dispatch({ type: 'RESET' });
    window.scrollTo(0, 0);
  };

  const handleFeedback = useCallback((momentId: number, feedback: 'good' | 'bad') => {
    dispatch({ type: 'SET_MOMENT_FEEDBACK', payload: { momentId, feedback } });
  }, []);

  const handleToggleMomentSelection = useCallback((momentId: number) => {
    dispatch({ type: 'TOGGLE_MOMENT_SELECTION', payload: momentId });
  }, []);

  const handleSaveSelections = useCallback(() => {
    if (activeHistoryId) {
        dispatch({
            type: 'UPDATE_HISTORY_ITEM_SELECTIONS',
            payload: {
                id: activeHistoryId,
                selectedMomentIds: Array.from(selectedMomentIds)
            }
        });
    }
  }, [activeHistoryId, selectedMomentIds]);

  const isLoading = status === 'loading_clips';

  const selectedMomentRank = selectedMoment && results
    ? results.moments.findIndex(m => m.id === selectedMoment.id) + 1
    : null;

  const formattedTranscript = useMemo(() => {
    return structuredTranscript ? formatTranscriptWithTimestamps(structuredTranscript) : null;
  }, [structuredTranscript]);

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans">
      <main className="container mx-auto px-4 py-8">
       
        {results && (
            <div className="flex justify-between items-center mb-8">
                 <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
                    Viral Clip Video YouTube
                </h1>
                <button 
                    onClick={resetApp}
                    className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-5 rounded-md transition"
                >
                    Mulai Analisis Baru
                </button>
            </div>
        )}

       {!results && (
        <header className="text-center mb-10 mt-4 md:mt-8">
            <h1 className="text-4xl md:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
                Viral Clip Video YouTube
            </h1>
            <p className="mt-4 text-lg text-gray-400 max-w-2xl mx-auto">
                AI akan menemukan momen-momen paling viral dari video YouTube & membuatkan draf postingan untuk Anda.
            </p>
            <div className="mt-8 max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                <div className="bg-gray-800/40 border border-gray-700/80 rounded-lg p-4">
                    <h3 className="font-semibold text-base text-gray-200 flex items-center gap-2">
                        <span className="text-xl">🎯</span>
                        Untuk Siapa?
                    </h3>
                    <p className="mt-2 text-sm text-gray-400">
                        Untuk content creator, admin podcast, dan para fans yang ingin menemukan & membagikan momen paling berkesan.
                    </p>
                </div>
                <div className="bg-gray-800/40 border border-gray-700/80 rounded-lg p-4">
                    <h3 className="font-semibold text-base text-gray-200 flex items-center gap-2">
                        <span className="text-xl">✨</span>
                        Kekuatan Utama
                    </h3>
                    <p className="mt-2 text-sm text-gray-400">
                        Fokus pada konten Bahasa Indonesia. AI dilatih khusus dengan dataset lokal untuk memahami konteks dan nuansa yang relevan.
                    </p>
                </div>
                <div className="bg-gray-800/40 border border-gray-700/80 rounded-lg p-4">
                    <h3 className="font-semibold text-base text-gray-200 flex items-center gap-2">
                        <span className="text-xl">📈</span>
                        Analisis Cerdas
                    </h3>
                    <p className="mt-2 text-sm text-gray-400">
                        Mengidentifikasi momen viral, menilai skor, dan membantu menentukan target audiens yang paling cocok untuk setiap klip.
                    </p>
                </div>
            </div>
        </header>
       )}
        
        {!results && !isLoading && status !== 'error' && (
            <>
            <InputForm
                inputMode={inputMode}
                setInputMode={(mode) => dispatch({ type: 'SET_INPUT_MODE', payload: mode })}
                videoUrl={videoUrl}
                setVideoUrl={(url) => dispatch({ type: 'SET_VIDEO_URL', payload: url })}
                audience={audience}
                setAudience={(aud) => dispatch({ type: 'SET_AUDIENCE', payload: aud })}
                clipDuration={clipDuration}
                setClipDuration={(duration) => dispatch({ type: 'SET_CLIP_DURATION', payload: duration })}
                momentCount={momentCount}
                setMomentCount={(count) => dispatch({ type: 'SET_MOMENT_COUNT', payload: count })}
                onSubmit={handleSubmit}
                isLoading={isLoading}
                onUrlBlur={handleUrlBlur}
                isFetchingTitle={status === 'fetching_metadata'}
                videoTitle={videoTitle}
                isFetchingTranscript={status === 'fetching_transcript'}
                transcriptLoaded={!!fetchedTranscript}
                transcriptError={transcriptError}
                manualTranscript={manualTranscript}
                setManualTranscript={(text) => dispatch({ type: 'SET_MANUAL_TRANSCRIPT', payload: text })}
                showManualTranscript={showManualTranscript}
                videoFile={videoFile}
                setVideoFile={(file) => dispatch({ type: 'SET_VIDEO_FILE', payload: file })}
                availableLanguages={availableLanguages}
                selectedLanguage={selectedLanguage}
                onLanguageChange={handleLanguageChange}
                isFetchingRecommendations={isFetchingRecommendations}
                recommendations={recommendations}
                recommendationsError={recommendationsError}
            />
            {history.length > 0 && (
                <HistoryPanel
                    history={history}
                    onLoad={(id) => dispatch({ type: 'LOAD_FROM_HISTORY', payload: id })}
                    onDelete={(id) => dispatch({ type: 'DELETE_HISTORY_ITEM', payload: id })}
                    onClear={() => dispatch({ type: 'CLEAR_HISTORY' })}
                />
            )}
            </>
        )}

        {isLoading && <Loader />}
        
        {status === 'error' && error && <ErrorMessage message={error} />}

        {results && (
            <ResultsDisplay 
                ref={playerContainerRef}
                results={results} 
                onSelectMoment={(moment) => dispatch({ type: 'SELECT_MOMENT', payload: moment })}
                onPlayClip={handlePlayClip}
                videoSource={videoSource}
                startTime={startTime}
                endTime={endTime}
                videoTitle={videoTitle}
                onReAnalysis={handleReAnalysis}
                isReAnalysing={isLoading}
                currentAudience={audience}
                currentClipDuration={clipDuration}
                currentMomentCount={momentCount}
                formattedTranscript={formattedTranscript}
                selectedMomentIds={selectedMomentIds}
                onToggleMomentSelection={handleToggleMomentSelection}
                onSaveSelections={handleSaveSelections}
                thumbnailGenerationState={thumbnailGenerationState}
                onGenerateAllThumbnails={handleGenerateAllThumbnails}
                onGenerateSingleThumbnail={handleGenerateSingleThumbnail}
                isGeneratingAllThumbnails={isGeneratingAllThumbnails}
             />
        )}
      </main>
      
      <MomentDetail 
        moment={selectedMoment} 
        rank={selectedMomentRank}
        onClose={() => dispatch({ type: 'SELECT_MOMENT', payload: null })}
        onPlay={handlePlayClip} 
        onFeedback={handleFeedback}
        audience={audience}
        transcript={structuredTranscript}
        videoSource={videoSource}
      />
      
      {!results && (
         <footer className="text-center py-6 text-sm text-gray-600">
            <p>Powered by Gemini API</p>
        </footer>
      )}
    </div>
  );
};

export default App;