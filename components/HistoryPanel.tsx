
import React, { useState } from 'react';
import type { HistoryItem } from '../types';
import { HistoryIcon } from './icons/HistoryIcon';
import { TrashIcon } from './icons/TrashIcon';
import { YouTubeIcon } from './icons/YouTubeIcon';
import { VideoIcon } from './icons/VideoIcon';

interface HistoryPanelProps {
  history: HistoryItem[];
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

const formatRelativeTime = (timestamp: number): string => {
  const now = new Date();
  const past = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - past.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return "beberapa detik yang lalu";
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} menit yang lalu`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} jam yang lalu`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${diffInDays} hari yang lalu`;
  }

  return past.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, onLoad, onDelete, onClear }) => {
  const [showConfirm, setShowConfirm] = useState(false);

  const handleClear = () => {
    onClear();
    setShowConfirm(false);
  };
  
  return (
    <div className="w-full max-w-2xl mx-auto mt-12">
       <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6 md:p-8 shadow-2xl shadow-purple-900/10">
         <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-gray-200">
                <HistoryIcon className="w-7 h-7 text-purple-400" />
                Riwayat Analisis
            </h2>
            {history.length > 0 && (
                <button
                    onClick={() => setShowConfirm(true)}
                    className="text-sm font-semibold text-red-400 hover:text-red-300 transition-colors"
                    >
                    Bersihkan Riwayat
                </button>
            )}
         </div>
         <div className="space-y-4">
            {history.map(item => (
                <div key={item.id} className="bg-gray-700/50 rounded-lg p-4 flex items-center justify-between transition-colors hover:bg-gray-700/80">
                    <div className="flex items-center gap-4 flex-grow overflow-hidden">
                        <div className="flex-shrink-0 text-purple-400">
                           {item.videoSource.type === 'youtube' ? <YouTubeIcon className="w-8 h-8"/> : <VideoIcon className="w-8 h-8"/>}
                        </div>
                        <div className="flex-grow overflow-hidden">
                            <p className="font-semibold text-white truncate" title={item.videoTitle}>{item.videoTitle}</p>
                            <p className="text-sm text-gray-400">{formatRelativeTime(item.timestamp)}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                        <button
                            onClick={() => onLoad(item.id)}
                            className="bg-purple-600 text-white px-4 py-1.5 rounded-md text-sm font-semibold hover:bg-purple-700 transition-colors"
                        >
                            Muat
                        </button>
                        <button
                             onClick={() => onDelete(item.id)}
                             className="text-gray-500 hover:text-red-400 p-2 rounded-md transition-colors"
                             title="Hapus item ini"
                             aria-label="Delete history item"
                        >
                           <TrashIcon className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            ))}
         </div>
       </div>
       {showConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-sm" onClick={() => setShowConfirm(false)}>
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 shadow-xl max-w-sm w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white mb-2">Konfirmasi</h3>
            <p className="text-gray-300 mb-6">Apakah Anda yakin ingin menghapus seluruh riwayat analisis? Tindakan ini tidak dapat diurungkan.</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white font-semibold rounded-md transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleClear}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-md transition-colors"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
