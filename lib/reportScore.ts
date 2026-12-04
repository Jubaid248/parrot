import type { IIeltsBands } from "@/lib/models/FeedbackReport";

/** 0–10 relevance; older reports stored it out of 100. */
export function relevanceOutOf10(score: number): number {
  return score > 10 ? Math.round(score / 10) : Math.round(score);
}

const tidy = (n: number) => Math.round(n * 10) / 10;

type ScorableAnswer = { overallBand?: number | null; relevanceScore?: number | null };
type ScorableReport = {
  overallBand?: number | null;
  perAnswerFeedback?: ScorableAnswer[];
};

/** One answer's score: its band for IELTS, relevance out of 10 for everything else. */
export function answerScore(fb: ScorableAnswer, isIelts: boolean): number | null {
  if (isIelts) return typeof fb.overallBand === "number" ? fb.overallBand : null;
  return typeof fb.relevanceScore === "number" ? relevanceOutOf10(fb.relevanceScore) : null;
}

/**
 * The headline score shown on a report: the overall band (rounded to a half band)
 * for IELTS, or the average answer score out of 10 for other tracks.
 */
export function overallScore(report: ScorableReport, isIelts: boolean): number | null {
  const scored = (report.perAnswerFeedback ?? [])
    .map((fb) => answerScore(fb, isIelts))
    .filter((s): s is number => s !== null);
  const mean = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  if (isIelts) return report.overallBand ?? (mean === null ? null : Math.round(mean * 2) / 2);
  return mean === null ? null : tidy(mean);
}

/** "Keep doing" from the strongest answers and "work on next" from the weakest, as the report shows them. */
export function stickyNotes(
  report: { perAnswerFeedback?: (ScorableAnswer & { whatWorked?: string; whatToImprove?: string })[] },
  isIelts: boolean
): { keepDoing: string[]; workOnNext: string[] } {
  const byScore = (report.perAnswerFeedback ?? []).map((fb) => ({ fb, s: answerScore(fb, isIelts) ?? 0 }));
  return {
    keepDoing: [...byScore].sort((a, b) => b.s - a.s).map((x) => x.fb.whatWorked).filter((s): s is string => !!s).slice(0, 3),
    workOnNext: [...byScore].sort((a, b) => a.s - b.s).map((x) => x.fb.whatToImprove).filter((s): s is string => !!s).slice(0, 3),
  };
}

export type TrendPoint = {
  sessionId: string;
  track: string;
  createdAt: string;
  /** Band (out of 9) for IELTS, score out of 10 otherwise. */
  overall: number;
  ieltsBands?: IIeltsBands | null;
};
