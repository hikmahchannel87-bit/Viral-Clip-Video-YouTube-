import React, { useState, useEffect } from 'react';

const loadingMessages = [
  "Menganalisis video...",
  "Menentukan audiens terbaik...",
  "Mengidentifikasi momen kunci...",
  "Menilai potensi viral...",
  "Menghitung skor klip...",
  "Menyusun peringkat klip...",
  "Hampir selesai, finalisasi hasil...",
];

export const Loader: React.FC = () => {
  const [messageIndex, setMessageIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const messageInterval = setInterval(() => {
      setMessageIndex((prevIndex) => (prevIndex + 1) % loadingMessages.length);
    }, 2000);

    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 98) {
          clearInterval(progressInterval);
          return 98;
        }
        // Simulate slower progress towards the end
        const increment = prev > 80 ? Math.random() * 2 : Math.random() * 10;
        return Math.min(prev + increment, 98);
      });
    }, 500);


    return () => {
      clearInterval(messageInterval);
      clearInterval(progressInterval);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center space-y-6 py-16 max-w-xl mx-auto">
        <div className="w-full text-center">
            <p className="text-lg font-semibold text-purple-300 transition-opacity duration-500 mb-3">
                {loadingMessages[messageIndex]}
            </p>
            <div className="w-full bg-gray-700/50 rounded-full h-2.5">
                <div 
                    className="bg-gradient-to-r from-purple-500 to-pink-500 h-2.5 rounded-full transition-all duration-500 ease-linear" 
                    style={{ width: `${progress}%` }}
                ></div>
            </div>
             <p className="text-sm text-gray-400 mt-2 font-mono">{Math.floor(progress)}%</p>
        </div>
    </div>
  );
};