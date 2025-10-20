
export type ClipDuration = "auto" | "<30" | "30-60" | "60-90" | "90-180";
export type Grade = "A" | "B" | "C" | "D" | "E";
export type Audience = "auto" | "pemburu_komedi" | "pencari_inspirasi" | "generasi_penasaran" | "netizen_debat";
export type MomentCount = 5 | 10 | 15 | 20;

export interface ScoreDetail {
  score: number;
  grade: Grade;
}

export interface ScoreBreakdown {
  hook: ScoreDetail;
  flow: ScoreDetail;
  value: ScoreDetail;
  potensi_share: ScoreDetail;
}

export interface Scores {
  viral_score: number;
  breakdown: ScoreBreakdown;
}

export interface Factors {
  relatability: number;
  discussion: number;
  humor: number;
  emotion: number;
  notes: string;
}

export interface EnhancementSuggestions {
  alternative_hooks: string[];
  cta_suggestions: string[];
  visual_ideas: string[];
  audio_ideas: string[];
  hashtag_strategy: string;
}

export interface ThumbnailSuggestion {
  concept_name: string;
  text_overlay: string;
  visual_description: string;
  color_palette: string;
}

export interface Moment {
  id: number;
  start: string;
  end: string;
  start_seconds: number;
  end_seconds: number;
  duration_seconds: number;
  title: string;
  reason: string;
  key_quote: string;
  scores: Scores;
  factors?: Factors;
  tags?: string[];
  social_post_text: string;
  feedback?: 'good' | 'bad';
}

export interface Meta {
  total: number;
  ordered_by: string;
  notes: string;
}

export interface ClipFinderResponse {
  video_url: string;
  moments: Moment[];
  meta: Meta;
}

export interface TranscriptLine {
  text: string;
  start: number;
  duration: number;
}

export interface TranscriptLanguage {
  language: string;
  language_code: string;
}

export interface HistoryItem {
  id: string;
  videoUrlOrFileName: string;
  videoTitle: string;
  results: ClipFinderResponse;
  videoSource: { type: 'youtube'; videoId: string } | { type: 'local'; fileName: string };
  structuredTranscript: TranscriptLine[] | null;
  audience: Audience;
  clipDuration: ClipDuration;
  momentCount: MomentCount;
  timestamp: number;
  selectedMomentIds?: number[];
}

export interface ReevaluationResponse {
  new_scores: Scores;
  critique: string;
}

export interface AnalysisRecommendations {
  audience: Exclude<Audience, 'auto'>;
  clipDuration: ClipDuration;
  momentCount: MomentCount;
  rationale: string;
}

export interface CampaignPost {
  day: number;
  moment_title: string;
  platform_suggestion: string;
  time_suggestion: string;
  strategic_reason: string;
  refined_post_text: string;
  engagement_tip: string;
}

export interface ContentCampaign {
  campaign_theme: string;
  primary_goal: string;
  posting_schedule: CampaignPost[];
}

export interface PlatformOptimization {
  revised_title: string;
  adapted_post_text: string;
  strategy_and_editing_notes: string;
}

export interface MultiPlatformOptimizationResponse {
  tiktok: PlatformOptimization;
  youtube_shorts: PlatformOptimization;
  linkedin: PlatformOptimization;
}