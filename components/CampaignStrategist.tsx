
import React, { useState, useEffect, useCallback } from 'react';
import type { Moment, ContentCampaign } from '../types';
import { createContentStrategy } from '../services/geminiService';
import { StrategyIcon } from './icons/StrategyIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { XIcon } from './icons/XIcon';
import { CheckIcon } from './icons/CheckIcon';
import { ClipboardIcon } from './icons/ClipboardIcon';

interface CampaignStrategistProps {
  selectedMoments: Moment[];
  onClose: () => void;
}

export const CampaignStrategist: React.FC<CampaignStrategistProps> = ({ selectedMoments, onClose }) => {
  const [campaign, setCampaign] = useState<ContentCampaign | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    const generateStrategy = async () => {
      if (selectedMoments.length === 0) return;
      setIsLoading(true);
      setError(null);
      try {
        const result = await createContentStrategy(selectedMoments);
        setCampaign(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Terjadi kesalahan yang tidak diketahui.";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    };

    generateStrategy();
  }, [selectedMoments]);
  
  const handleCopyToClipboard = useCallback(() => {
    if (!campaign) return;

    const textToCopy = `
# Strategi Kampanye Konten

**Tema Kampanye:** ${campaign.campaign_theme}
**Tujuan Utama:** ${campaign.primary_goal}

---

${campaign.posting_schedule.map(post => `
## Hari ${post.day}: ${post.moment_title}

- **Waktu & Platform:** ${post.time_suggestion} di ${post.platform_suggestion}
- **Alasan Strategis:** ${post.strategic_reason}
- **Tips Interaksi:** ${post.engagement_tip}

**Teks Postingan:**
${post.refined_post_text}
`).join('\n---\n')}
    `.trim();

    navigator.clipboard.writeText(textToCopy).then(() => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2500);
    });

  }, [campaign]);


  return (
    <div 
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-strategist-title"
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between p-4 border-b border-gray-700 flex-shrink-0">
          <h2 id="campaign-strategist-title" className="text-lg font-bold flex items-center gap-2 text-white">
            <StrategyIcon className="w-6 h-6 text-purple-400" />
            AI Content Campaign Strategist
          </h2>
          <button onClick={onClose} className="p-1 text-gray-500 hover:text-white rounded-full hover:bg-gray-700 transition-colors" aria-label="Tutup">
            <XIcon className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-grow p-6 overflow-y-auto">
          {isLoading && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <SpinnerIcon className="w-8 h-8 text-purple-400 mb-4" />
              <p className="font-semibold text-lg text-gray-200">AI sedang menyusun strategi...</p>
              <p className="text-sm text-gray-400">Ini bisa memakan waktu beberapa saat.</p>
            </div>
          )}
          {error && (
            <div className="flex flex-col items-center justify-center h-full text-center bg-red-900/50 p-4 rounded-lg">
              <p className="font-semibold text-lg text-red-300">Terjadi Kesalahan</p>
              <p className="text-sm text-red-300 mt-2">{error}</p>
            </div>
          )}
          {campaign && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold uppercase text-purple-300 tracking-wider">Tema Kampanye</h3>
                <p className="text-2xl font-bold text-white mt-1">{campaign.campaign_theme}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold uppercase text-purple-300 tracking-wider">Tujuan Utama</h3>
                <p className="text-lg text-gray-300 mt-1">{campaign.primary_goal}</p>
              </div>
              
              <div className="pt-4 border-t border-gray-700">
                <h3 className="text-xl font-bold text-white mb-4">Jadwal Posting</h3>
                <div className="space-y-4">
                    {campaign.posting_schedule.map(post => (
                        <div key={post.day} className="bg-gray-900/50 border border-gray-700 rounded-lg p-4">
                            <h4 className="font-bold text-lg text-gray-100">Hari {post.day}: <span className="text-purple-400">{post.moment_title}</span></h4>
                            <div className="text-xs font-semibold text-gray-400 mt-1 mb-3">{post.time_suggestion} @ {post.platform_suggestion}</div>

                            <div className="space-y-3 text-sm">
                                <p><strong className="text-gray-300">Alasan Strategis:</strong> <span className="text-gray-400">{post.strategic_reason}</span></p>
                                <p><strong className="text-gray-300">Tips Interaksi:</strong> <span className="text-gray-400">{post.engagement_tip}</span></p>
                                <div>
                                    <p className="text-gray-300 font-semibold mb-1">Teks Postingan:</p>
                                    <div className="bg-gray-800 p-3 rounded-md whitespace-pre-wrap text-gray-300">{post.refined_post_text}</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
        
        {campaign && (
            <footer className="p-4 border-t border-gray-700 flex-shrink-0">
                <button
                    onClick={handleCopyToClipboard}
                    className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 px-4 rounded-md transition-all"
                >
                    {isCopied ? <CheckIcon className="w-5 h-5"/> : <ClipboardIcon className="w-5 h-5"/>}
                    <span>{isCopied ? 'Strategi Tersalin!' : 'Salin Seluruh Strategi'}</span>
                </button>
            </footer>
        )}
      </div>
    </div>
  );
};
