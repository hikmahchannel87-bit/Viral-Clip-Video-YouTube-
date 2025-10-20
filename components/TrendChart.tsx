
import React, { useState } from 'react';
import type { Moment } from '../types';

interface TrendChartProps {
  moments: Moment[];
  onBarClick: (moment: Moment) => void;
  onBarHover: (momentId: number | null) => void;
  activeMomentId: number | null;
  hoveredMomentId: number | null;
}

const getScoreColor = (score: number): string => {
    // Trend score is 0-25
    if (score >= 20) return '#4ade80'; // green-400
    if (score >= 15) return '#60a5fa'; // blue-400
    if (score >= 10) return '#facc15'; // yellow-400
    return '#f87171'; // red-400
};


export const TrendChart: React.FC<TrendChartProps> = ({ moments, onBarClick, onBarHover, activeMomentId, hoveredMomentId }) => {
  const [tooltip, setTooltip] = useState<{ visible: boolean; content: string; x: number; y: number; }>({ visible: false, content: '', x: 0, y: 0 });

  const chartHeight = 150;
  const chartWidth = 500; // SVG viewbox width
  const maxScore = 25;
  const barPadding = 2;

  // Find the original rank mapping before filtering
  const originalRanks = new Map<number, number>();
  moments.forEach((moment, index) => {
    // This isn't the true original rank, but the rank within the filtered list.
    // Let's pass the full moment list to determine original rank if needed, but for now, index is fine.
    originalRanks.set(moment.id, index + 1);
  });
  
  const barWidth = moments.length > 0 ? (chartWidth / moments.length) - barPadding : 0;
  
  const yAxisLabels = [0, 5, 10, 15, 20, 25];

  const handleMouseMove = (e: React.MouseEvent, moment: Moment) => {
    setTooltip({
        visible: true,
        content: `Potensi Share: ${moment.scores.breakdown.potensi_share.score}/25 - ${moment.title}`,
        x: e.clientX,
        y: e.clientY
    });
  };

  if (moments.length === 0) {
    return null;
  }

  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 relative">
      <h3 className="text-md font-semibold text-gray-300 mb-1">Visualisasi Potensi Share</h3>
      <p className="text-xs text-gray-500 mb-3">Warna bar menunjukkan skor dari Hijau (tinggi) ke Merah (rendah).</p>
      <div className="relative" onMouseLeave={() => onBarHover(null)}>
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto" aria-labelledby="chart-title">
          <title id="chart-title">Grafik Batang Potensi Share</title>
          
          {/* Y-axis Lines and Labels */}
          <g>
            {yAxisLabels.map(label => {
                const y = chartHeight - (label / maxScore) * chartHeight;
                return (
                <g key={`label-${label}`}>
                    <line x1="20" y1={y} x2={chartWidth} y2={y} stroke="#4b5563" strokeWidth="0.5" strokeDasharray="2 2" />
                    <text x="0" y={y + 3} fill="#9ca3af" fontSize="10" textAnchor="start">{label}</text>
                </g>
                )
            })}
          </g>

          {/* Bars */}
          <g>
            {moments.map((moment, index) => {
                const score = moment.scores.breakdown.potensi_share.score;
                const barHeight = Math.max((score / maxScore) * chartHeight, 1);
                const x = 20 + index * (barWidth + barPadding);
                const y = chartHeight - barHeight;
                const isHovered = moment.id === hoveredMomentId;
                const isActive = moment.id === activeMomentId;

                return (
                <rect
                    key={moment.id}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    fill={getScoreColor(score)}
                    onClick={() => onBarClick(moment)}
                    onMouseEnter={() => onBarHover(moment.id)}
                    onMouseMove={(e) => handleMouseMove(e, moment)}
                    onMouseLeave={() => setTooltip({ ...tooltip, visible: false })}
                    className={`cursor-pointer transition-opacity duration-200 ${isHovered || isActive ? 'opacity-100' : 'opacity-75'} hover:opacity-100`}
                    style={{
                    stroke: isActive ? '#fff' : (isHovered ? '#a855f7' : 'none'),
                    strokeWidth: 1.5,
                    }}
                />
                );
            })}
          </g>
        </svg>
      </div>
      {tooltip.visible && (
          <div className="fixed p-2 text-xs bg-black/80 backdrop-blur-sm rounded-md text-white shadow-lg pointer-events-none z-50 transform -translate-y-full -translate-x-1/2" style={{ top: tooltip.y - 10, left: tooltip.x, maxWidth: '200px' }}>
              {tooltip.content}
          </div>
      )}
    </div>
  );
};
