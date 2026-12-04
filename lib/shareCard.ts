import { cache } from "react";
import { getSharedScorecard } from "@/lib/store";

export const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{16}$/;

export const SHARE_TRACK_TITLES: Record<string, string> = {
  "mock-interview": "Mock interview",
  "ielts-speaking": "IELTS Speaking practice",
  "communication-builder": "Communication practice",
  "debate-practice": "Debate practice",
  "negotiation-practice": "Negotiation practice",
};

export const SHARE_BANDS: { key: string; label: string }[] = [
  { key: "fluencyCoherence", label: "Fluency & coherence" },
  { key: "lexicalResource", label: "Vocabulary" },
  { key: "grammaticalRange", label: "Grammar" },
  { key: "pronunciation", label: "Pronunciation" },
];

/** One lookup per request, shared by the page, its metadata and its OG image. */
export const loadSharedScorecard = cache(async (shareId: string) =>
  SHARE_ID_PATTERN.test(shareId) ? getSharedScorecard(shareId) : null
);

export function scoreText(track: string, overall: number | null): string {
  if (overall === null) return "Scored";
  return track === "ielts-speaking" ? `Band ${overall}` : `${overall}/10`;
}
