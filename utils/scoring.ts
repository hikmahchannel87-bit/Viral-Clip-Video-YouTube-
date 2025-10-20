
import type { Moment, Grade, ScoreDetail, Scores } from '../types';

const WEIGHTS = {
  hook: 0.25,
  flow: 0.20,
  value: 0.25,
  potensi_share: 0.30,
};

/**
 * Calculates a letter grade (A-E) for a given score out of 25.
 * @param score The score to grade.
 * @returns A letter grade.
 */
export const getGradeForBreakdownScore = (score: number): Grade => {
    if (score >= 22) return 'A';
    if (score >= 18) return 'B';
    if (score >= 14) return 'C';
    if (score >= 10) return 'D';
    return 'E';
};

/**
 * Recalculates the viral score and grades for a scores object based on a weighted average.
 * @param scores The original scores object from the model.
 * @returns A new scores object with recalculated values.
 */
export const recalculateScores = (scores: Scores): Scores => {
    const { breakdown } = scores;
    
    const hookScore = breakdown.hook.score;
    const flowScore = breakdown.flow.score;
    const valueScore = breakdown.value.score;
    const potensiShareScore = breakdown.potensi_share.score;

    // Recalculate grades for each breakdown component for consistency
    const newBreakdown = {
        hook: { score: hookScore, grade: getGradeForBreakdownScore(hookScore) },
        flow: { score: flowScore, grade: getGradeForBreakdownScore(flowScore) },
        value: { score: valueScore, grade: getGradeForBreakdownScore(valueScore) },
        potensi_share: { score: potensiShareScore, grade: getGradeForBreakdownScore(potensiShareScore) },
    };
    
    // Calculate weighted score based on breakdown scores (each out of 25)
    const weightedScore =
        newBreakdown.hook.score * WEIGHTS.hook +
        newBreakdown.flow.score * WEIGHTS.flow +
        newBreakdown.value.score * WEIGHTS.value +
        newBreakdown.potensi_share.score * WEIGHTS.potensi_share;

    // Scale the weighted score (which is out of 25) to a final viral score out of 100
    const viralScore = Math.round(weightedScore * 4);

    return {
        viral_score: viralScore,
        breakdown: newBreakdown,
    };
};

/**
 * Takes a full moment object and returns a new one with recalculated scores.
 * @param moment The original moment object.
 * @returns A new moment object with updated scores.
 */
export const recalculateScoresForMoment = (moment: Moment): Moment => {
    return {
        ...moment,
        scores: recalculateScores(moment.scores),
    };
};
