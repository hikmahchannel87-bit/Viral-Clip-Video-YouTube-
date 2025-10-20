
import React, { useState } from 'react';
import type { Audience, ClipDuration, MomentCount } from '../types';
import { ClipDurationSelector } from './ClipDurationSelector';
import { RefreshIcon } from './icons/RefreshIcon';

interface ReAnalysisFormProps {
    initialAudience: Audience;
    initialClipDuration: ClipDuration;
    initialMomentCount: MomentCount;
    onReAnalysis: (audience: Audience, clipDuration: ClipDuration, momentCount: MomentCount) => void;
    isLoading: boolean;
}

export const ReAnalysisForm: React.FC<ReAnalysisFormProps> = ({
    initialAudience,
    initialClipDuration,
    initialMomentCount,
    onReAnalysis,
    isLoading,
}) => {
    const [audience, setAudience] = useState<Audience>(initialAudience);
    const [clipDuration, setClipDuration] = useState<ClipDuration>(initialClipDuration);
    const [momentCount, setMomentCount] = useState<MomentCount>(initialMomentCount);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onReAnalysis(audience, clipDuration, momentCount);
    };

    const isUnchanged = audience === initialAudience && clipDuration === initialClipDuration && momentCount === initialMomentCount;

    return (
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 my-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <RefreshIcon className="w-5 h-5 text-purple-400"/>
                Uji Ulang Analisis
            </h3>
            <p className="text-sm text-gray-400 mb-4">Perbaiki hasil dengan menyesuaikan target audiens atau panjang klip, lalu jalankan analisis lagi tanpa perlu mengambil ulang transkrip.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="reanalysis-audience" className="block text-sm font-medium text-gray-300 mb-2">
                            Target Audiens
                        </label>
                        <select
                            id="reanalysis-audience"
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
                        <label htmlFor="reanalysis-clipDuration" className="block text-sm font-medium text-gray-300 mb-2">
                            Panjang Klip
                        </label>
                        <ClipDurationSelector
                            value={clipDuration}
                            onChange={setClipDuration}
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label htmlFor="reanalysis-momentCount" className="block text-sm font-medium text-gray-300 mb-2">
                            Jumlah Momen
                        </label>
                        <select
                            id="reanalysis-momentCount"
                            value={momentCount}
                            onChange={(e) => setMomentCount(Number(e.target.value) as MomentCount)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-md px-4 py-2.5 text-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
                        >
                            <option value={5}>Top 5</option>
                            <option value={10}>Top 10 (Default)</option>
                            <option value={15}>Top 15</option>
                            <option value={20}>Top 20</option>
                        </select>
                    </div>
                </div>
                <button
                    type="submit"
                    disabled={isLoading || isUnchanged}
                    className="w-full flex justify-center items-center bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-md transition-all duration-300"
                >
                    {isLoading ? (
                        <>
                           <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Menganalisis Ulang...
                        </>
                    ) : (
                        <>
                            <RefreshIcon className="w-5 h-5 mr-2" />
                            Jalankan Analisis Ulang
                        </>
                    )}
                </button>
            </form>
        </div>
    );
};