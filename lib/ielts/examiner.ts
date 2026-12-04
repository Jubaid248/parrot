/**
 * How the IELTS examiner runs the test: what to ask next, when to ask "Why?", when to
 * repeat a question, and how long answers may run. Pure functions, shared by the answer
 * API and the interview page.
 */

export type IeltsBranch = "work" | "study" | "graduate" | "other";
export const IELTS_BRANCHES: readonly IeltsBranch[] = ["work", "study", "graduate", "other"];

interface TurnDetail {
  part?: number;
  kind?: string;
  group?: string;
  groupBudgetSec?: number;
  why?: boolean;
  branchOpener?: boolean;
  branch?: string;
  onlyAfterShortTurn?: boolean;
}

interface TurnAnswer {
  questionIndex: number;
  /** For the work/study opener: which set of questions the answer led to. */
  branch?: IeltsBranch;
  answerTranscript?: string;
  audioDuration?: number;
  followUpText?: string | null;
  followUpAudioDuration?: number | null;
}

/** Roughly how long the examiner takes to ask each question. */
const EXAMINER_TURN_SEC = 5;
/** Every topic gets at least this many questions, however long the answers are. */
const MIN_QUESTIONS_PER_GROUP = 2;
/** A long turn under this many seconds earns a prompt to say more. */
const SHORT_LONG_TURN_SEC = 45;
/** With a long turn under this, there's time for a second rounding-off question. */
const ROOM_FOR_SECOND_QUESTION_SEC = 80;

export const CUE_CARD_PREP_SECONDS = 60;
export const CUE_CARD_START_LINE =
  "All right? Remember, you have one to two minutes for this, so don't worry if I stop you. I'll tell you when the time is up. Can you start speaking now, please?";
export const NO_ANSWER = "(no answer)";
/** How often the examiner will repeat one question before moving on. */
export const MAX_REPEATS = 2;

/** The bubble and the voice both introduce the topic with this line; the points stay on the card. */
export function cueCardLine(mainPrompt: string): string {
  return `I'd like you to ${mainPrompt.charAt(0).toLowerCase()}${mainPrompt.slice(1)}`;
}

export function greetingFor(hour: number): string {
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function endLine(parts: readonly number[]): string {
  return parts.length === 1 ? `Thank you. That's the end of Part ${parts[0]}.` : "Thank you. That is the end of the speaking test.";
}

export interface TurnLimits {
  /** The examiner stops the answer here. */
  maxSeconds: number;
  /** A pause this long after speaking ends the answer (hands-free mode only). */
  silenceMs: number;
  /** Saying nothing at all for this long ends the turn (hands-free mode only). */
  noSpeechSeconds: number;
}

/**
 * Recording limits for one turn. In the real test the examiner stops long answers and
 * doesn't jump in at every pause, so the silence that ends an answer grows with the part.
 */
export function turnLimits(kind: string | undefined, isFollowUp = false): TurnLimits {
  switch (kind) {
    case "cue-card":
      if (isFollowUp) return { maxSeconds: 75, silenceMs: 4000, noSpeechSeconds: 20 };
      return { maxSeconds: 120, silenceMs: 6000, noSpeechSeconds: 30 };
    case "part3":
      return { maxSeconds: 80, silenceMs: 3000, noSpeechSeconds: 20 };
    case "identity":
      return { maxSeconds: 15, silenceMs: 1500, noSpeechSeconds: 12 };
    default:
      return { maxSeconds: 50, silenceMs: 2200, noSpeechSeconds: 15 };
  }
}

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

// ─── Repeating a question ───────────────────────────────────────────────────

const REPEAT_REQUEST = [
  /\b(could|can|would|will) you (please |just )?repeat\b/i,
  /\b(could|can|would|will) you (please |just )?(say|ask)\b.*\bagain\b/i,
  /\b(could|can|would|will) you (please |just )?rephrase\b/i,
  /^(sorry |please |pardon )*(repeat|say) (that|it|the question)( again)?( please)?$/i,
  /\b(didn't|did not|couldn't) (quite )?(catch|hear|get) (that|you|it|the question|what you)/i,
  /^(i'm |i am |oh )?(sorry|pardon|excuse me)( pardon| pardon me| me| what| what was that| come again)?$/i,
  /\bwhat (was|is) the question\b/i,
];

/** True for "Sorry, could you repeat that?" and similar, but not for real answers that use those words. */
export function isRepeatRequest(transcript: string): boolean {
  const text = transcript.replace(/’/g, "'").replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
  if (!text || wordCount(text) > 14) return false;
  return REPEAT_REQUEST.some((re) => re.test(text));
}

// ─── "Why?" and "Why not?" ──────────────────────────────────────────────────

const REASON_MARKERS =
  /\b(because|cause|cos|since|so that|that's why|the reason|due to|thanks to|it (helps|makes|means|allows|lets|gives))\b/i;
const NEGATIVE_OPENING =
  /^((well|um+|uh+|oh|actually|honestly|to be honest|hmm+) )*(no|not|nope|never|hardly|rarely|i (don't|do not|didn't|did not|wouldn't|haven't|can't|couldn't|never)|i'm not)\b/i;

/** Real examiners use "Why?" sparingly: once in Part 1 at most. */
export const MAX_WHY_PROMPTS = 1;
/** Only a bare answer like "Yes, I do." gets one; a couple of sentences already counts as an answer. */
const WHY_MAX_WORDS = 8;

export function isWhyPrompt(text: string | null | undefined): boolean {
  return text === "Why?" || text === "Why not?";
}

/**
 * The printed "Why? / Why not?" prompt, or null. Asked only after a very short answer that
 * gave no reason, and only if the examiner hasn't used it already (`alreadyAsked`).
 */
export function whyPrompt(transcript: string, alreadyAsked = 0): "Why?" | "Why not?" | null {
  if (alreadyAsked >= MAX_WHY_PROMPTS) return null;
  const text = transcript.replace(/’/g, "'").replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
  const count = wordCount(text);
  if (count === 0 || transcript === NO_ANSWER) return null;
  if (REASON_MARKERS.test(text) || count > WHY_MAX_WORDS) return null;
  return NEGATIVE_OPENING.test(text) ? "Why not?" : "Why?";
}

/** After a very short long turn, the examiner encourages the candidate to keep going. */
export function longTurnPrompt(durationSec: number, transcript: string): string | null {
  if (transcript === NO_ANSWER) return "Can you tell me something about the topic on your card?";
  return durationSec < SHORT_LONG_TURN_SEC ? "Can you tell me anything more about that?" : null;
}

// ─── What to ask next ───────────────────────────────────────────────────────

/**
 * Which set of questions follows "Do you work, or are you a student?", from keywords.
 * The answer API asks the AI first and only falls back to this.
 */
export function detectBranch(transcript: string): IeltsBranch {
  const text = transcript.toLowerCase().replace(/’/g, "'");
  // "I've just graduated, so I'm neither a student nor working"
  if (/\b(graduated|finished (my )?(studies|studying|degree|university|college|school)|completed my (degree|studies))\b/.test(text)) {
    const working = /\b(i work|i'm working|i am working|now working|my job|have a job|got a job|employed at|work as)\b/.test(text) && !/\bneither\b/.test(text);
    return working ? "work" : "graduate";
  }
  if (/\bneither\b/.test(text)) return "other";
  const notWorking =
    /\b(don't|do not|not|no longer|never) (really |currently )?(work|working|have a job)\b|\bunemployed\b|\bbetween jobs\b|\blooking for (a |some )?(job|work)\b/.test(text);
  const notStudying = /\b(not|no longer) (a |an )?(student|studying)\b|\bused to be a student\b|\bgraduated\b|\bfinished (my )?(studies|studying|degree|university)\b/.test(text);
  const studies =
    !notStudying && /\b(student|studying|i study|undergraduate|postgraduate|doing (a|my) (degree|masters?|phd))\b/.test(text);
  const works =
    !notWorking && /\b(i work|i'm working|i am working|currently working|my job|have a job|full[- ]time job|employed|my own business|freelanc\w+)\b/.test(text);
  // Plenty of people do both, so go with whichever they mentioned first
  if (studies && works) return text.search(/stud|undergrad|postgrad|degree|master|phd/) < text.search(/work|job|employ|business|freelanc/) ? "study" : "work";
  if (studies) return "study";
  if (works) return "work";
  // "I'm a nurse", "As an engineer"
  if (!notWorking && /\b(i'm|i am|as) an? (?!student|little|bit|lot)\w+/.test(text)) return "work";
  return !notWorking && /\bwork\b/.test(text) ? "work" : "other";
}

function groupUsage(details: readonly TurnDetail[], answers: readonly TurnAnswer[], group: string) {
  let seconds = 0;
  let asked = 0;
  for (const a of answers) {
    if (details[a.questionIndex]?.group !== group) continue;
    asked += 1;
    seconds += (a.audioDuration ?? 0) + EXAMINER_TURN_SEC;
    if (a.followUpText) seconds += (a.followUpAudioDuration ?? 0) + EXAMINER_TURN_SEC;
  }
  return { seconds, asked };
}

/** True when a topic's time is gone, so the latest answer shouldn't be pushed any further. */
export function topicTimeIsUp(details: readonly TurnDetail[], answers: readonly TurnAnswer[], group: string | undefined): boolean {
  const budget = group ? details.find((d) => d.group === group)?.groupBudgetSec : undefined;
  return Boolean(group && budget && groupUsage(details, answers, group).seconds >= budget);
}

/**
 * The next question to ask after `index`, skipping the work/study questions that don't
 * apply, topics whose time is up, and the spare rounding-off question. Returns
 * `details.length` when the test is over. `answers` must include the latest answer.
 */
export function nextIeltsIndex(details: readonly TurnDetail[], answers: readonly TurnAnswer[], index: number): number {
  const openerIdx = details.findIndex((d) => d.branchOpener);
  const opener = answers.find((a) => a.questionIndex === openerIdx);
  const branch = (opener as { branch?: IeltsBranch } | undefined)?.branch ?? (opener ? detectBranch(opener.answerTranscript ?? "") : "other");

  const cardIdx = details.findIndex((d) => d.kind === "cue-card");
  const card = answers.find((a) => a.questionIndex === cardIdx);
  const longTurnSec = (card?.audioDuration ?? 0) + (card?.followUpAudioDuration ?? 0);

  for (let i = index + 1; i < details.length; i++) {
    const d = details[i];
    if (d.branch && d.branch !== branch) continue;
    if (
      d.group &&
      topicTimeIsUp(details, answers, d.group) &&
      groupUsage(details, answers, d.group).asked >= MIN_QUESTIONS_PER_GROUP
    ) {
      continue;
    }
    if (d.onlyAfterShortTurn && longTurnSec >= ROOM_FOR_SECOND_QUESTION_SEC) continue;
    return i;
  }
  return details.length;
}
