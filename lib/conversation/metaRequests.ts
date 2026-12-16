import { isRepeatRequest } from "@/lib/ielts/examiner";

/**
 * Things a candidate says to the interviewer that aren't answers: asking for the question
 * again, asking what it means, or asking for a moment to think. A real interviewer
 * responds to these instead of treating them as the answer.
 */
export type MetaRequest = "repeat" | "clarify" | "think";

const normalise = (text: string) =>
  text.toLowerCase().replace(/’/g, "'").replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
const wordCount = (text: string) => (text ? text.split(" ").length : 0);

const CLARIFY = [
  /\bwhat do you mean\b/,
  /\b(could|can|would) you (please )?(clarify|explain) (that|the question|what you mean|a bit more|it)\b/,
  /\bwhat (exactly )?(are you|is the question) (asking|looking for)\b/,
  /\bi('m| am) not (sure|clear) what you('re| are)? (mean|asking|mean by that)\b/,
  /\bi don't (quite )?understand (the|your) question\b/,
  /\bdo you mean\b/,
  /\bin what (sense|way) do you mean\b/,
];

const THINK = [
  /\b(can|could|may) i (have|take) (a|one|just a) (moment|minute|second|sec)\b/,
  /\bgive me (a|one|just a) (moment|minute|second|sec)\b/,
  /\b(let me|i need to|i'd like to|i want to) (think|gather my thoughts)( about (it|that))?( for a (moment|second|minute))?$/,
  /\bjust a (moment|second|sec|minute)\b/,
  /\b(can|could|may) i think (about it|for a (moment|second|minute))\b/,
];

/** What the candidate is asking for, or null when it's an answer. Only short utterances count. */
export function detectMetaRequest(transcript: string): MetaRequest | null {
  const text = normalise(transcript);
  const words = wordCount(text);
  if (!words || words > 16) return null;
  if (isRepeatRequest(transcript)) return "repeat";
  if (CLARIFY.some((re) => re.test(text))) return "clarify";
  if (words <= 12 && THINK.some((re) => re.test(text))) return "think";
  return null;
}

const ACKS = ["Sure.", "Of course.", "No problem.", "Sure thing."];
const THINK_LINES = ["Of course, take your time.", "Sure, take a moment.", "No rush, take your time."];

/** A short spoken acknowledgement, varied so Tota doesn't repeat itself word for word. */
export function pickLine(kind: "ack" | "think", seed: number): string {
  const list = kind === "ack" ? ACKS : THINK_LINES;
  return list[Math.abs(seed) % list.length];
}

// ─── Moving between questions ────────────────────────────────────────────────

const TRANSITIONS = [
  "Thanks for walking me through that.",
  "Okay, thank you.",
  "Got it, thanks.",
  "Thanks, that gives me a good picture.",
  "Alright, thank you.",
  "Understood, thanks.",
];

/**
 * What a mock-interview interviewer says before the next question: a short, neutral
 * acknowledgement (never praise), plus a signpost when the interview changes gear.
 */
export function interviewTransition(nextIndex: number, total: number, nextStage?: string): string {
  const ack = TRANSITIONS[nextIndex % TRANSITIONS.length];
  if (nextIndex === total - 1) return `${ack} I have one last question for you.`;
  if (nextStage?.startsWith("Behavioral") && nextStage.endsWith("people")) {
    return `${ack} I'd like to move on to how you work with other people.`;
  }
  if (nextStage?.startsWith("Role competency 1")) return `${ack} Let's talk about the role itself.`;
  return ack;
}

export const INTERVIEW_CLOSING =
  "That's all my questions. Thanks for your time today, it was good talking with you. Your feedback will be ready in a moment.";
