import { IELTS_PART1_TOPICS } from "@/lib/config/ieltsQuestions";

/**
 * Questions for the no-sign-in trial. The server only accepts these ids, so a guest
 * can't send their own prompt to the AI.
 */

export type GuestKind = "ielts" | "interview";

export interface GuestQuestion {
  id: string;
  kind: GuestKind;
  text: string;
}

// The opening question of each Part 1 topic: short, everyday, answerable cold
const IELTS: GuestQuestion[] = IELTS_PART1_TOPICS.map((t) => ({
  id: `ielts:${t.id}`,
  kind: "ielts" as const,
  text: t.questions[0].text,
}));

const INTERVIEW: GuestQuestion[] = [
  { id: "job:about-you", text: "Tell me a little about yourself and what you're looking for in your next role." },
  { id: "job:challenge", text: "Tell me about a time you faced a difficult problem at work or university. What did you do?" },
  { id: "job:teamwork", text: "Describe a time you disagreed with someone on your team. How did you handle it?" },
  { id: "job:proud", text: "What is something you've worked on that you're proud of, and why?" },
  { id: "job:mistake", text: "Tell me about a mistake you made and what you learned from it." },
].map((q) => ({ ...q, kind: "interview" as const }));

export const GUEST_QUESTIONS: GuestQuestion[] = [...IELTS, ...INTERVIEW];

export function guestQuestionById(id: unknown): GuestQuestion | null {
  return typeof id === "string" ? GUEST_QUESTIONS.find((q) => q.id === id) ?? null : null;
}

export function guestQuestionsOf(kind: GuestKind): GuestQuestion[] {
  return GUEST_QUESTIONS.filter((q) => q.kind === kind);
}

/** Longest answer a guest can record. */
export const GUEST_MAX_SECONDS = 90;
