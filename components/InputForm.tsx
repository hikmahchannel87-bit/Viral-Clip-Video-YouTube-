import React, { useState, useEffect } from 'react';
import type { Audience, ClipDuration, TranscriptLanguage, MomentCount, AnalysisRecommendations } from '../types';
import { UploadIcon } from './icons/UploadIcon';
import { parseTranscriptFile } from '../utils/transcriptParser';
import { ClipDurationSelector } from './ClipDurationSelector';
import { LightbulbIcon } from './icons/LightbulbIcon';

interface InputFormProps {
  inputMode: 'url' | 'upload';
  setInputMode: (mode: 'url' | 'upload') => void;
  videoUrl: string;
  setVideoUrl: (url: string) => void;
  audience: Audience;
  setAudience: (audience: Audience) => void;
  clipDuration: ClipDuration;
  setClipDuration: (duration: ClipDuration) => void;
  momentCount: MomentCount;
  setMomentCount: (count: MomentCount) => void;
  onSubmit: (e: React.FormEvent) => void;
  isLoading: boolean;
  onUrlBlur: () => void;
  isFetchingTitle: boolean;
  videoTitle: string | null;
  isFetchingTranscript: boolean;
  transcriptLoaded: boolean;
  transcriptError: string | null;
  manualTranscript: string;
  setManualTranscript: (transcript: string) => void;
  showManualTranscript: boolean;
  videoFile: File | null;
  setVideoFile: (file: File | null) => void;
  availableLanguages: TranscriptLanguage[];
  selectedLanguage: string | null;
  onLanguageChange: (langCode: string) => void;
  isFetchingRecommendations: boolean;
  recommendations: AnalysisRecommendations | null;
  recommendationsError: string | null;
}

export const InputForm: React.FC<InputFormProps> = ({
  inputMode,
  setInputMode,
  videoUrl,
  setVideoUrl,
  audience,
  setAudience,
  clipDuration,
  setClipDuration,
  momentCount,
  setMomentCount,
  onSubmit,
  isLoading,
  onUrlBlur,
  isFetchingTitle,
  videoTitle,
  isFetchingTranscript,
  transcriptLoaded,
  transcriptError,
  manualTranscript,
  setManualTranscript,
  showManualTranscript,
  videoFile,
  setVideoFile,
  availableLanguages,
  selectedLanguage,
  onLanguageChange,
  isFetchingRecommendations,
  recommendations,
  recommendationsError,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [transcriptFileStatus, setTranscriptFileStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isUrlMode = inputMode === 'url';
  const isUploadMode = inputMode === 'upload';
  const isManualTranscriptProvided = manualTranscript.trim().length > 0;

  let isFormValid = false;
  if (isUrlMode) {
    // The form is valid as long as there is any transcript to process.
    isFormValid = transcriptLoaded || isManualTranscriptProvided;
  } else if (isUploadMode) {
    isFormValid = !!videoFile && isManualTranscriptProvided;
  }

  const isButtonDisabled = isLoading || isFetchingTranscript || isFetchingRecommendations || !isFormValid;


  const handleTranscriptFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setTranscriptFileStatus(null);
    const reader = new FileReader();

    reader.onload = (e) => {
        try {
            const text = e.target?.result as string;
            if (typeof text !== 'string' || text.trim().length === 0) {
                throw new Error("File kosong atau tidak dapat dibaca.");
            }
            const parsedText = parseTranscriptFile(text, file.name);
            setManualTranscript(parsedText);
            setTranscriptFileStatus({ type: 'success', message: `File "${file.name}" berhasil diurai.` });
            setTimeout(() => setTranscriptFileStatus(null), 4000);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Gagal mengurai file. Pastikan formatnya benar.";
            setTranscriptFileStatus({ type: 'error', message: errorMessage });
        }
    };

    reader.onerror = () => {
         setTranscriptFileStatus({ type: 'error', message: "Gagal membaca file." });
    };

    reader.readAsText(file);
    event.target.value = '';
  };

  const handleFileSelect = (file: File | null) => {
    setFileError(null);
    if (file) {
      if (file.type === "video/mp4") {
        setVideoFile(file);
      } else {
        setVideoFile(null);
        setFileError("Hanya file format MP4 yang diperbolehkan.");
      }
    } else {
      setVideoFile(null);
    }
  };

  const handleVideoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(event.target.files?.[0] ?? null);
  };

  const handleDragEvents = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    handleDragEvents(e);
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    handleDragEvents(e);
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    handleDragEvents(e);
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const TabButton: React.FC<{active: boolean, onClick: () => void, children: React.ReactNode}> = ({ active, onClick, children }) => (
    <button
      type="button"
      onClick={onClick}
      className={`px-6 py-2.5 text-sm font-semibold rounded-t-md transition-colors focus:outline-none ${
        active 
          ? 'bg-gray-700/50 border-b-2 border-purple-500 text-white' 
          : 'text-gray-400 hover:text-white'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex border-b border-gray-700 mb-6">
        <TabButton active={isUrlMode} onClick={() => setInputMode('url')}>YouTube URL</TabButton>
        <TabButton active={isUploadMode} onClick={() => setInputMode('upload')}>Upload Video</TabButton>
      </div>
      <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6 md:p-8 shadow-2xl shadow-purple-900/10">
        <form onSubmit={onSubmit} className="space-y-6">
          {isUrlMode && (
            <div>
              <label htmlFor="videoUrl" className="block text-sm font-medium text-gray-300 mb-2">
                YouTube Video URL
              </label>
              <input
                type="url"
                id="videoUrl"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                onBlur={onUrlBlur}
                placeholder="https://www.youtube.com/watch?v=..."
                required
                className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white placeholder-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
              />
            </div>
          )}
          
          {isUrlMode && availableLanguages.length > 1 && (
             <div>
                <label htmlFor="language" className="block text-sm font-medium text-gray-300 mb-2">
                  Bahasa Transkrip
                </label>
                <select
                  id="language"
                  value={selectedLanguage || ''}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
                  disabled={isFetchingTranscript}
                >
                  {availableLanguages.map(lang => (
                    <option key={lang.language_code} value={lang.language_code}>{lang.language}</option>
                  ))}
                </select>
              </div>
          )}

          {isUploadMode && (
             <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Video File
                </label>
                {!videoFile ? (
                    <>
                        <div 
                            className="flex items-center justify-center w-full"
                            onDrop={handleDrop}
                            onDragOver={handleDragEnter}
                            onDragEnter={handleDragEnter}
                            onDragLeave={handleDragLeave}
                        >
                            <label htmlFor="video-file-upload" className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${isDragging ? 'border-purple-500 bg-gray-700' : 'border-gray-600 bg-gray-700/50 hover:bg-gray-700/80'}`}>
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    <UploadIcon className="w-8 h-8 mb-4 text-gray-500" />
                                    <p className="mb-2 text-sm text-gray-400"><span className="font-semibold">Klik untuk mengunggah</span> atau seret dan lepas</p>
                                    <p className="text-xs text-gray-500">MP4 format</p>
                                </div>
                                <input id="video-file-upload" type="file" className="hidden" accept=".mp4" onChange={handleVideoFileChange} />
                            </label>
                        </div>
                        {fileError && <p className="text-red-400 text-sm mt-2">{fileError}</p>}
                    </>
                ) : (
                    <div className="flex items-center justify-between bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5">
                        <p className="text-white truncate font-mono text-sm">{videoFile.name}</p>
                        <button type="button" onClick={() => handleFileSelect(null)} className="text-red-400 hover:text-red-300 text-sm font-semibold">Ganti</button>
                    </div>
                )}
            </div>
          )}
          
          <div className="h-5 mt-2 text-sm">
             {isFetchingTitle && <p className="text-gray-400">Mengambil judul...</p>}
             {videoTitle && <p className="font-semibold text-purple-300 truncate">Judul: {videoTitle}</p>}
             {isFetchingTranscript && <p className="text-gray-400">Mengambil transkrip...</p>}
             {transcriptLoaded && <p className="text-green-400">Transkrip berhasil dimuat.</p>}
             {transcriptError && !showManualTranscript && <p className="text-red-400">{transcriptError}</p>}
           </div>
          
          {(showManualTranscript || isUploadMode) && (
            <div className="pt-2">
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="manualTranscript" className="block text-sm font-medium text-gray-300">
                  Transkrip Manual
                </label>
                <label htmlFor="transcript-file-upload" className="cursor-pointer text-sm text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-1.5 transition-colors">
                  <UploadIcon className="w-4 h-4" />
                  <span>Pilih File</span>
                </label>
                <input
                  id="transcript-file-upload"
                  type="file"
                  className="hidden"
                  accept=".txt,.srt,.vtt"
                  onChange={handleTranscriptFileChange}
                  aria-label="Upload transcript file"
                />
              </div>
               {transcriptFileStatus && (
                <div className={`text-sm mb-2 p-3 rounded-md transition-opacity ${
                    transcriptFileStatus.type === 'success' 
                        ? 'bg-green-500/20 text-green-300' 
                        : 'bg-red-500/20 text-red-300'
                }`}>
                    {transcriptFileStatus.message}
                </div>
              )}
              <textarea
                id="manualTranscript"
                rows={6}
                value={manualTranscript}
                onChange={(e) => setManualTranscript(e.target.value)}
                placeholder={isUploadMode ? "Tempel transkrip untuk video yang diunggah di sini..." : "Karena transkrip otomatis gagal dimuat, silakan tempel transkrip atau unggah file di sini..."}
                className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white placeholder-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
              />
              <p className="mt-2 text-xs text-gray-500">Anda dapat menempelkan transkrip, atau mengunggah file (.txt, .srt, .vtt).</p>
            </div>
          )}
          
           {isUrlMode && (
            <>
                {isFetchingRecommendations && (
                    <div className="text-center p-4 bg-gray-700/50 rounded-lg mt-4">
                        <p className="text-purple-300 font-semibold flex items-center justify-center gap-2">
                            <LightbulbIcon className="w-5 h-5 animate-pulse" />
                            AI sedang memikirkan strategi terbaik...
                        </p>
                    </div>
                )}

                {recommendationsError && (
                    <div className="text-center p-4 bg-red-900/50 rounded-lg mt-4">
                        <p className="text-red-300">{recommendationsError}</p>
                        <p className="text-sm text-gray-400 mt-1">Silakan atur parameter analisis secara manual di bawah ini.</p>
                    </div>
                )}

                {recommendations && (
                    <div className="p-5 bg-gradient-to-br from-purple-900/40 to-gray-800 border border-purple-700/50 rounded-lg mt-4 space-y-4">
                        <h3 className="text-lg font-bold flex items-center gap-2 text-gray-100">
                            <LightbulbIcon className="w-6 h-6 text-purple-400"/>
                            Saran Strategi dari AI
                        </h3>
                        <p className="text-sm text-gray-300 italic">"{recommendations.rationale}"</p>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                            <div className="bg-gray-700/50 p-3 rounded-md">
                                <p className="text-xs text-gray-400 font-semibold uppercase">Target Audiens</p>
                                <p className="text-white font-bold capitalize">{recommendations.audience.replace(/_/g, ' ')}</p>
                            </div>
                            <div className="bg-gray-700/50 p-3 rounded-md">
                                <p className="text-xs text-gray-400 font-semibold uppercase">Panjang Klip</p>
                                <p className="text-white font-bold">{recommendations.clipDuration}</p>
                            </div>
                            <div className="bg-gray-700/50 p-3 rounded-md">
                                <p className="text-xs text-gray-400 font-semibold uppercase">Jumlah Momen</p>
                                <p className="text-white font-bold">{recommendations.momentCount}</p>
                            </div>
                        </div>
                    </div>
                )}
            </>
          )}

          <div className="pt-6 border-t border-gray-700">
              <h3 className="text-lg font-semibold text-gray-200 mb-4">Pengaturan Analisis</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="clipDuration" className="block text-sm font-medium text-gray-300 mb-2">
                      Panjang Klip
                    </label>
                    <ClipDurationSelector
                      value={clipDuration}
                      onChange={setClipDuration}
                    />
                  </div>
                  <div>
                    <label htmlFor="audience" className="block text-sm font-medium text-gray-300 mb-2">
                      Target Audiens
                    </label>
                    <select
                      id="audience"
                      value={audience}
                      onChange={(e) => setAudience(e.target.value as Audience)}
                      className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
                    >
                      <option value="auto">Otomatis (Rekomendasi AI)</option>
                      <option value="pemburu_komedi">Pemburu Komedi & Hiburan</option>
                      <option value="pencari_inspirasi">Pencari Inspirasi & Nasihat</option>
                      <option value="generasi_penasaran">Generasi Penasaran (Gen Z)</option>
                      <option value="netizen_debat">Netizen Debat & Opini</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="momentCount" className="block text-sm font-medium text-gray-300 mb-2">
                      Jumlah Momen
                    </label>
                    <select
                      id="momentCount"
                      value={momentCount}
                      onChange={(e) => setMomentCount(Number(e.target.value) as MomentCount)}
                      className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
                    >
                      <option value={5}>Top 5</option>
                      <option value={10}>Top 10</option>
                      <option value={15}>Top 15</option>
                      <option value={20}>Top 20</option>
                    </select>
                  </div>
              </div>
            </div>

          <div>
            <button
              type="submit"
              disabled={isButtonDisabled}
              className="w-full flex justify-center items-center bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-md transition-all duration-300 ease-in-out shadow-lg hover:shadow-purple-500/30 transform hover:scale-[1.02]"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Menganalisis...
                </>
              ) : (
                'Temukan Klip Viral'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
