import React, { useState, useCallback } from 'react';
import type { Moment } from '../types';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { CheckIcon } from './icons/CheckIcon';

interface ExportButtonsProps {
  moments: Moment[];
  videoUrl: string;
  videoTitle: string | null;
}

const formatMomentsForCopy = (moments: Moment[]): string => {
  return moments
    .map((m, index) => {
      const breakdown = m.scores.breakdown;
      const scoresText = `Hook: ${breakdown.hook.score}/25 (${breakdown.hook.grade}) | Flow: ${breakdown.flow.score}/25 (${breakdown.flow.grade}) | Value: ${breakdown.value.score}/25 (${breakdown.value.grade}) | Potensi Share: ${breakdown.potensi_share.score}/25 (${breakdown.potensi_share.grade})`;
      const tagsText = m.tags && m.tags.length > 0 ? `\nTags: ${m.tags.join(', ')}` : '';

      return `
Peringkat #${index + 1}: ${m.title}
Timestamp: ${m.start} - ${m.end} (${m.duration_seconds}s)
Skor Viral: ${m.scores.viral_score}/100
Rincian Skor: ${scoresText}
Alasan: ${m.reason}
Kutipan Kunci: "${m.key_quote}"
Draf Postingan:
${m.social_post_text}${tagsText}
      `.trim();
    })
    .join('\n\n---\n\n');
};

const generateWordDocumentHtml = (moments: Moment[], videoUrl: string, videoTitle: string | null): string => {
    const title = videoTitle || 'Analisis Video';
    const styles = `
        body { font-family: Calibri, sans-serif; font-size: 11pt; }
        h1 { color: #1F4E79; font-size: 20pt; }
        h2 { color: #2E75B5; font-size: 16pt; border-bottom: 1px solid #BFBFBF; margin-top: 24pt; padding-bottom: 4pt; }
        h3 { color: #2E75B5; font-size: 12pt; margin-top: 16pt; }
        p, blockquote { margin-bottom: 12pt; line-height: 1.5; }
        blockquote { border-left: 3px solid #BFBFBF; padding-left: 12pt; font-style: italic; color: #595959; }
        .moment-card { page-break-inside: avoid; margin-bottom: 24pt; }
        .video-link { font-size: 10pt; }
        strong { font-weight: bold; }
        .tags { font-style: italic; color: #7F7F7F; }
        .score-table { border-collapse: collapse; width: 100%; margin-bottom: 12pt; font-size: 10pt; }
        .score-table td, .score-table th { border: 1px solid #BFBFBF; padding: 6pt; text-align: left; }
        .score-table th { background-color: #F2F2F2; font-weight: bold; }
        .score-total-label { font-size: 12pt; font-weight: bold; text-align: left; }
        .score-total-value { font-size: 12pt; font-weight: bold; text-align: right; }
        .score-footer-cell { padding: 8pt; background-color: #F2F2F2; }
    `;

    const momentsHtml = moments.map((m, index) => {
        const breakdown = m.scores.breakdown;
        return `
        <div class="moment-card">
            <h2>Peringkat #${index + 1}: ${m.title}</h2>
            <p>
                <strong>Timestamp:</strong> ${m.start} - ${m.end}<br>
                <strong>Durasi:</strong> ${m.duration_seconds} detik
            </p>
            <h3>Rincian Skor</h3>
            <table class="score-table">
                <tr>
                    <th>Faktor</th>
                    <th>Skor</th>
                    <th>Grade</th>
                </tr>
                <tr>
                    <td>Hook</td>
                    <td>${breakdown.hook.score}/25</td>
                    <td>${breakdown.hook.grade}</td>
                </tr>
                <tr>
                    <td>Flow</td>
                    <td>${breakdown.flow.score}/25</td>
                    <td>${breakdown.flow.grade}</td>
                </tr>
                 <tr>
                    <td>Value</td>
                    <td>${breakdown.value.score}/25</td>
                    <td>${breakdown.value.grade}</td>
                </tr>
                 <tr>
                    <td>Potensi Share</td>
                    <td>${breakdown.potensi_share.score}/25</td>
                    <td>${breakdown.potensi_share.grade}</td>
                </tr>
                 <tr>
                    <td colspan="2" class="score-footer-cell score-total-label">
                        <strong>Skor Viral Total</strong>
                    </td>
                    <td class="score-footer-cell score-total-value">
                        <strong>${m.scores.viral_score}/100</strong>
                    </td>
                </tr>
            </table>
            <h3>Alasan Pemilihan</h3>
            <p>${m.reason}</p>
            <h3>Kutipan Kunci</h3>
            <blockquote>"${m.key_quote}"</blockquote>
            <h3>Draf Postingan Media Sosial</h3>
            <p>${m.social_post_text.replace(/\n/g, '<br>')}</p>
            ${m.tags && m.tags.length > 0 ? `
            <h3>Tags</h3>
            <p class="tags">${m.tags.join(', ')}</p>
            ` : ''}
        </div>
    `}).join('');

    return `
        <!DOCTYPE html>
        <html>
            <head>
                <meta charset="UTF-8">
                <title>${title}</title>
                <style>${styles}</style>
            </head>
            <body>
                <h1>Analisis Klip Viral</h1>
                <p class="video-link"><strong>Video:</strong> <a href="${videoUrl}">${videoUrl}</a></p>
                ${momentsHtml}
            </body>
        </html>
    `;
};


export const ExportButtons: React.FC<ExportButtonsProps> = ({ moments, videoUrl, videoTitle }) => {
    const [isCopied, setIsCopied] = useState(false);

    const handleCopy = useCallback(() => {
        const textToCopy = formatMomentsForCopy(moments);
        navigator.clipboard.writeText(textToCopy).then(() => {
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2500);
        });
    }, [moments]);

    const handleExport = useCallback(() => {
        const htmlContent = generateWordDocumentHtml(moments, videoUrl, videoTitle);
        const blob = new Blob(['\ufeff', htmlContent], {
            type: 'application/msword'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = (videoTitle || 'viral-clips-analysis').replace(/[^a-z0-9]/gi, '_').toLowerCase();
        link.href = url;
        link.download = `${safeTitle}.doc`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [moments, videoUrl, videoTitle]);

  return (
    <div className="flex items-center justify-center gap-4 mb-6">
      <button
        onClick={handleCopy}
        className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-md transition-all duration-200"
      >
        {isCopied ? <CheckIcon className="w-5 h-5 text-green-400" /> : <ClipboardIcon className="w-5 h-5" />}
        <span>{isCopied ? 'Tersalin!' : 'Salin Ringkasan'}</span>
      </button>
      <button
        onClick={handleExport}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-md transition-all duration-200"
      >
        <DownloadIcon className="w-5 h-5" />
        <span>Export ke Word</span>
      </button>
    </div>
  );
};