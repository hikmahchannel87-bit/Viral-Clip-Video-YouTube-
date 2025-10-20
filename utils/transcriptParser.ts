
export const parseTranscriptFile = (content: string, fileName: string): string => {
    const extension = fileName.split('.').pop()?.toLowerCase();
  
    if (extension === 'srt' || extension === 'vtt') {
      const lines = content.split('\n');
      const textLines = lines.filter(line => {
        // Filter out sequence numbers (line is just a number)
        if (/^\d+$/.test(line.trim())) return false;
        // Filter out timestamp lines
        if (line.includes('-->')) return false;
        // Filter out VTT headers and metadata
        if (line.trim().startsWith('WEBVTT') || line.trim().startsWith('Kind:') || line.trim().startsWith('Language:')) return false;
        // Keep the line if it's not empty
        return line.trim() !== '';
      });
      // Join the remaining lines, removing any lingering HTML-like tags and collapsing whitespace
      return textLines.join(' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    // For .txt files, just return the content
    return content;
};

export const formatSecondsToHHMMSS = (totalSeconds: number): string => {
    if (isNaN(totalSeconds) || totalSeconds < 0) {
        return '00:00:00';
    }
    const totalSecs = Math.floor(totalSeconds);
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    return [hours, minutes, seconds]
        .map(v => String(v).padStart(2, '0'))
        .join(':');
};

export const parseHHMMSSToSeconds = (time: string): number => {
    const cleanTime = time.replace(/[\[\]]/g, '');
    const parts = cleanTime.split(':').map(Number);
    if (parts.some(isNaN)) {
        return 0;
    }
    if (parts.length === 3) {
        const [hours, minutes, seconds] = parts;
        return hours * 3600 + minutes * 60 + seconds;
    }
    return 0;
};
