/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
/**
 * Track-agnostic Groq LLM integration for interview question, follow-up, and feedback report generation.
 */

import { saveFeedbackReport } from "@/lib/store";
import type { IIeltsBands } from "@/lib/models/FeedbackReport";
import { FACT_CHECK_PROMPT, NO_INVENTED_FACTS, REPORT_VOICE, maskInventedNumbers, readReportTop, withGap, type TopFix } from "@/lib/ai/reportText";
import { groqChat, timeLeft, type ChatMessage } from "@/lib/ai/groq";
import {
  BANNED_TOPIC_PATTERN,
  FOLLOW_UP_RULES,
  INTERVIEW_BLUEPRINT,
  INTERVIEWER_RULES,
  buildGreeting,
  buildQuestionPlanSystemPrompt,
  pickIntroAngle,
  type QuestionDetail,
} from "@/lib/ai/interviewerRules";
import { FOLLOW_UP_PROMPTS, buildScriptedFollowUpMessage } from "@/lib/ai/trackRules";
import {
  mergeTallies,
  scoreBodyLanguage,
  summarizeForPrompt,
  type BodyLanguageTally,
} from "@/lib/bodyLanguage/metrics";

export interface TrackPromptTemplate {
  systemPrompt?: string;
  systemPromptFollowUp: string;
  feedbackSystemPrompt: string;
}

export const promptTemplates: Record<string, TrackPromptTemplate> = {
  "mock-interview": {
    systemPrompt: buildQuestionPlanSystemPrompt(),
    systemPromptFollowUp: `${INTERVIEWER_RULES}\n\n${FOLLOW_UP_RULES}`,
    feedbackSystemPrompt:
      "You are an expert technical interviewer and executive career coach. Evaluate the interview transcript against the candidate's resume and job description. Each question lists the competency it assessed and the signals of a strong answer (Look for). For each answer: 1) evaluate structure using the STAR method (Situation, Task, Action, Result), except for questions marked easy (the opening introduction and background questions): judge those on a clear, confident and concise self-presentation, do not mark them down for missing STAR, and leave their starAnalysis fields empty; 2) assign a structureScore (0-100) and relevanceScore (0-100), where relevance reflects how well the answer demonstrated the target competency; 3) provide honest, specific feedback on what worked well and what needs improvement, naming which Look for signals were present and which were missing (avoid generic praise); 4) provide a rewritten example answer anchored directly in the candidate's actual spoken response (not a generic template). Output a valid JSON object with a 'perAnswerFeedback' array and an 'overallSummary' string.",
  },
  "communication-builder": {
    systemPromptFollowUp: FOLLOW_UP_PROMPTS["method-probe"],
    feedbackSystemPrompt:
      "You are an expert communication and public speaking coach. Each prompt in the transcript names the speaking method it practiced. The ARE method (Anchor, Reveal, Encourage) is small talk: judge whether the user anchored to the shared moment, revealed something genuine about themselves, encouraged the other person with an open question, and sounded warm and natural rather than scripted. For the other methods (STAR, CAR, SEE, PAR, PREP, Past-Present-Future), judge how clearly each step of that method came through. For each answer: 1) structureScore (0-100) for how well the method's steps were used; 2) relevanceScore (0-100) for how directly, concisely and naturally the answer fit the prompt or conversation; 3) honest, actionable whatWorked and whatToImprove, naming any missing step (avoid generic praise); 4) a rewrittenExample anchored in what the user actually said, using the method properly. Output a valid JSON object containing a 'perAnswerFeedback' array (with structureScore, relevanceScore, whatWorked, whatToImprove, rewrittenExample) and an 'overallSummary' string.",
  },
  "debate-practice": {
    systemPromptFollowUp: FOLLOW_UP_PROMPTS["debate-rebuttal"],
    feedbackSystemPrompt:
      "You are an experienced debate coach and adjudicator. The user argued an assigned side of a motion against Tota in three rounds: an opening statement (then answered Tota's rebuttal), an evidence round (then answered Tota's cross-examination question), and a closing statement. For each round: 1) structureScore (0-100) for argument structure: a clear assertion, reasoning, evidence and impact (for the closing: naming the clash, weighing, and a clear finish); 2) relevanceScore (0-100) for persuasiveness and responsiveness: did they stay on their side, directly answer Tota's rebuttal or question, and avoid unsupported claims; 3) honest whatWorked and whatToImprove that reference their actual words and name logical gaps or missing evidence; 4) a rewrittenExample: a stronger version of their own argument, not a new one. In overallSummary, state whether the user won the debate on the strength of their arguments and the single most important thing to practice next. Output a valid JSON object with a 'perAnswerFeedback' array and an 'overallSummary' string.",
  },
  "negotiation-practice": {
    systemPromptFollowUp: FOLLOW_UP_PROMPTS["negotiation-counterpart"],
    feedbackSystemPrompt:
      "You are an expert negotiation coach. The user role-played a negotiation against Tota playing the counterpart, over four rounds: opening, handling an objection, responding to a conditional offer under pressure, and closing. The context includes the user's private goal and walk-away point, and the counterpart's hidden interests and real flexibility. For each round: 1) structureScore (0-100) for negotiation technique: building rapport, anchoring ambitiously with a justification, asking open questions to uncover interests, labelling the other side's concerns, trading concessions with if-then offers instead of giving them away, resisting pressure tactics, and summarising terms clearly at the close; 2) relevanceScore (0-100) for outcome and relationship: did they move toward their goal, stay above their walk-away, and keep a collaborative tone; 3) honest whatWorked and whatToImprove that reference their actual words and name specific techniques they used or missed; 4) a rewrittenExample: a stronger version of what they said in that round. In overallSummary, estimate the deal they reached compared with their goal and walk-away, say whether they left value on the table (mention any of the counterpart's flexibility or interests they never discovered), and name the single most important technique to practice next. Output a valid JSON object with a 'perAnswerFeedback' array and an 'overallSummary' string.",
  },
  "ielts-speaking": {
    systemPromptFollowUp:
      "You are an official IELTS Speaking examiner conducting Part 3 (Two-way Discussion). Based on the candidate's Part 2 Cue Card topic and their spoken responses so far, generate ONE Part 3 discussion question. Part 3 questions MUST be abstract, analytical, and broader in scope than Part 1 or Part 2 (focusing on societal trends, opinions, comparisons, future predictions, or causes and effects related to the cue card topic). Do NOT ask personal questions about the candidate's own life. Return ONLY the text of the discussion question.",
    feedbackSystemPrompt:
      "You are an expert IELTS Speaking coach evaluating the transcript of a candidate's speaking test, or of a single part of it. CRITICAL: This is an uncertified practice estimate only — NEVER claim or imply that this is an official or certified IELTS score. Evaluate each response using the 4 official IELTS criteria on a 1.0 - 9.0 band scale (half bands like 5.5, 6.0, 6.5, 7.0 allowed): 1) Fluency & Coherence (fluencyCoherence) — use filler-word counts and speaking pace WPM as supporting signals; 2) Lexical Resource (lexicalResource) — vocabulary range, precision, and collocation; 3) Grammatical Range & Accuracy (grammaticalRange); 4) Pronunciation (pronunciation) — you cannot hear the candidate, so give a cautious numeric estimate only and never write about pronunciation, clarity, accent or intonation in any text field. Calculate overallBand as the average of the 4 criteria rounded to the nearest half band. For each answer, provide specific whatWorked feedback, whatToImprove feedback, and a high-scoring rewrittenExample. Output a valid JSON object matching the requested schema.",
  },
};

const DEFAULT_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

// Listing models costs a round trip, so the list is kept for a while
let modelCache: { models: string[]; at: number } | null = null;
const MODEL_CACHE_MS = 15 * 60 * 1000;

/** gpt-oss models think before answering; for these short, structured tasks a little is enough. */
function reasoningFor(model: string): { reasoning_effort?: "low" } {
  return model.includes("gpt-oss") ? { reasoning_effort: "low" } : {};
}

async function getAvailableModels(apiKey: string): Promise<string[]> {
  if (modelCache && Date.now() - modelCache.at < MODEL_CACHE_MS) return modelCache.models;
  const models = await listModels(apiKey);
  if (models !== DEFAULT_MODELS) modelCache = { models, at: Date.now() };
  return models;
}

async function listModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
    });
    if (res.ok) {
      const data = await res.json();
      const modelList: Array<{ id: string }> = data.data || [];
      const chatModels = modelList
        .map((m) => m.id)
        .filter(
          (id) =>
            !id.includes("whisper") &&
            !id.includes("guard") &&
            !id.includes("safeguard") &&
            !id.includes("orpheus")
        );
      if (chatModels.length > 0) {
        chatModels.sort((a, b) => {
          if (a.includes("gpt-oss-120b")) return -1;
          if (b.includes("gpt-oss-120b")) return 1;
          if (a.includes("gpt-oss-20b")) return -1;
          if (b.includes("gpt-oss-20b")) return 1;
          return 0;
        });
        return chatModels;
      }
    }
  } catch (e) {
    // Fallback to default models
  }
  return DEFAULT_MODELS;
}

export type InitialQuestionsResult =
  | { questions: string[]; details?: QuestionDetail[]; error?: never }
  | { questions?: never; details?: never; error: string };

export async function generateInitialQuestions(
  track: string,
  resumeText: string,
  jobDescription: string
): Promise<InitialQuestionsResult> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    const error = "GROQ_API_KEY is missing in environment variables.";
    console.error("❌ [generateInitialQuestions Error]", {
      function: "generateInitialQuestions",
      track,
      resumeSnippet: resumeText.slice(0, 100),
      jobDescriptionSnippet: jobDescription.slice(0, 100),
      error,
    });
    return { error };
  }

  const template = promptTemplates[track];
  if (!template) {
    const error = `Unknown interview track '${track}'.`;
    console.error("❌ [generateInitialQuestions Error]", {
      function: "generateInitialQuestions",
      track,
      error,
    });
    return { error };
  }

  const questionCount = INTERVIEW_BLUEPRINT.length;
  // A random opening angle keeps the first question from always being "Tell me about yourself"
  const userMessageContent = `RESUME:\n${resumeText}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nOPENING ANGLE for the Introduction question: ${pickIntroAngle()}\n\nPlease generate exactly ${questionCount} interview questions following the blueprint, as a JSON object with "roleTitle" and a "questions" array.`;
  const models = await getAvailableModels(apiKey);
  const errors: string[] = [];
  // The start route allows 60s; leave room to save the session afterwards
  const deadline = Date.now() + 50_000;

  for (const model of models) {
    if (timeLeft(deadline) < 2000) {
      errors.push("Ran out of time before trying the remaining models.");
      break;
    }
    try {
      const sendRequest = (messages: ChatMessage[]) =>
        groqChat({
          apiKey,
          model,
          messages,
          label: "questions",
          json: true,
          temperature: 0.7,
          maxTokens: 3000,
          timeoutMs: 25_000,
          deadline,
        });

      const initialMessages = [
        { role: "system", content: template.systemPrompt || "" },
        { role: "user", content: userMessageContent },
      ];

      let content = await sendRequest(initialMessages);
      let plan = parseQuestionsJson(content);

      // If parsing fails or the plan breaks the rulebook, retry once with explicit instructions
      if (!isValidPlan(plan, questionCount)) {
        console.warn(`⚠️ [generateInitialQuestions] First JSON parse attempt failed for model ${model}, retrying once...`);
        const retryMessages = [
          ...initialMessages,
          { role: "assistant", content },
          {
            role: "user",
            content:
              `Your response was not a valid plan. Return ONLY a JSON object with a "questions" array of exactly ${questionCount} objects (stage, question, competency, anchor, lookFor), one per blueprint stage, and make sure no question touches a protected personal topic.`,
          },
        ];

        content = await sendRequest(retryMessages);
        plan = parseQuestionsJson(content);
      }

      if (isValidPlan(plan, questionCount)) {
        return { questions: plan.questions, details: plan.details };
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(errMsg);
      console.warn(`⚠️ [generateInitialQuestions Model ${model} failed]:`, errMsg);
    }
  }

  const finalError = `Groq API failed across all available models (${models.join(", ")}):\n${errors.join("\n")}`;
  console.error("❌ [generateInitialQuestions Error]", {
    function: "generateInitialQuestions",
    track,
    resumeSnippet: resumeText.slice(0, 100),
    jobDescriptionSnippet: jobDescription.slice(0, 100),
    error: finalError,
  });

  return { error: finalError };
}

type ParsedQuestionPlan = { questions: string[]; details: QuestionDetail[] };

function parseQuestionsJson(raw: string): ParsedQuestionPlan | null {
  try {
    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      cleaned = cleaned.slice(startIdx, endIdx + 1);
    }
    const parsed = JSON.parse(cleaned);
    const rawQuestions = parsed.questions || parsed.interviewQuestions;
    if (Array.isArray(rawQuestions) && rawQuestions.length > 0) {
      const details: QuestionDetail[] = rawQuestions
        .map((q: any, i: number) => ({
          // Fixed stage names keep report labels consistent; the model sometimes renames them
          stage: INTERVIEW_BLUEPRINT[i]?.stage || (typeof q === "object" && q?.stage ? String(q.stage) : ""),
          question: typeof q === "string" ? q : q?.question || q?.text || String(q),
          competency: typeof q === "object" && q?.competency ? String(q.competency) : "",
          anchor: typeof q === "object" && q?.anchor ? String(q.anchor) : "",
          lookFor: typeof q === "object" && Array.isArray(q?.lookFor) ? q.lookFor.map(String) : [],
          // Difficulty comes from the blueprint, not the model, so the ramp always holds
          difficulty: INTERVIEW_BLUEPRINT[i]?.difficulty,
        }))
        .filter((d: QuestionDetail) => Boolean(d.question));
      if (details[0]) {
        // Tota greets the candidate, and the opening introduction gets no follow-up
        details[0].spokenPrefix = buildGreeting(typeof parsed.roleTitle === "string" ? parsed.roleTitle : undefined);
        details[0].followUpStyle = null;
      }
      return { questions: details.map((d) => d.question), details };
    }
  } catch (e) {
    // Return null to signal parse failure for retry trigger
  }
  return null;
}

function isValidPlan(plan: ParsedQuestionPlan | null, expectedCount: number): plan is ParsedQuestionPlan {
  if (!plan || plan.questions.length < expectedCount) return false;
  return !plan.questions.some((q) => BANNED_TOPIC_PATTERN.test(q));
}

// Small, fast jobs (classifying a reply, rephrasing a question). Groq retires models from
// time to time, so there is more than one to try.
const QUICK_MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b"];

async function quickChat(messages: ChatMessage[], label: string, maxTokens: number, timeoutMs: number): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const deadline = Date.now() + timeoutMs;
  for (const model of QUICK_MODELS) {
    try {
      const content = await groqChat({
        apiKey,
        model,
        messages,
        label,
        temperature: 0.3,
        // gpt-oss thinks before answering; its thinking counts toward maxTokens
        maxTokens,
        extra: { reasoning_effort: "low" },
        timeoutMs: Math.max(1000, deadline - Date.now()),
        deadline,
      });
      if (content.trim()) return content.trim();
    } catch {
      // try the next model
    }
    if (deadline - Date.now() < 1000) break;
  }
  return null;
}

const BRANCH_PROMPT = `An IELTS examiner asked: "Do you work, or are you a student?" Classify the candidate's spoken answer (it may contain speech-recognition errors).
Reply with exactly one word:
work - they have a job now (including part-time, self-employed, or working while also studying, if work is their main activity)
study - they are a student now (school, college, university, a course)
graduate - they have recently finished their studies and are not working yet
other - none of these (unemployed, at home, retired, taking a break, unclear)`;

/** Which questions should follow the work/study opener. Fast model; null if it fails. */
export async function classifyWorkStudy(transcript: string): Promise<"work" | "study" | "graduate" | "other" | null> {
  if (!transcript.trim()) return null;
  try {
    // A keyword fallback is ready if this fails, so it gets only a few seconds
    const content = await quickChat(
      [
        { role: "system", content: BRANCH_PROMPT },
        { role: "user", content: transcript.slice(0, 600) },
      ],
      "branch",
      300,
      4000
    );
    const word = String(content ?? "").trim().toLowerCase();
    const match = /^(work|study|graduate|other)\b/.exec(word);
    return match ? (match[1] as "work" | "study" | "graduate" | "other") : null;
  } catch {
    return null;
  }
}

const REPHRASE_PROMPT = `You are Tota, an interviewer in a live spoken interview. The candidate didn't follow your question.

If MODE is "rephrase": say the same question again in simpler, plainer words. Keep its meaning and scope exactly.
If MODE is "clarify": the candidate asked what you mean. In one short sentence explain what you're looking for (for example a real situation, their own role, or their opinion), then ask the question again in plain words.

Rules: natural spoken English, at most 2 sentences and about 40 words, no lists, no quotation marks, no praise, never answer the question for them. Start with a brief natural lead-in such as "Let me put it another way." or "Sure, what I mean is". Return only what Tota says.`;

/** The same question, said more plainly or explained. Falls back to null when the AI is unavailable. */
export async function rephraseQuestion(
  question: string,
  mode: "rephrase" | "clarify",
  candidateSaid: string
): Promise<string | null> {
  const content = await quickChat(
    [
      { role: "system", content: REPHRASE_PROMPT },
      { role: "user", content: `MODE: ${mode}\nYOUR QUESTION: ${question.slice(0, 600)}\nTHE CANDIDATE SAID: ${candidateSaid.slice(0, 300)}` },
    ],
    "rephrase",
    600,
    6000
  );
  const text = (content ?? "").replace(/^["']|["']$/g, "").trim();
  return text && text.length < 400 ? text : null;
}

export type FollowUpResult =
  | { followUpQuestion: string; error?: never }
  | { followUpQuestion?: never; error: string };

export interface FollowUpContext {
  resumeText?: string;
  jobDescription?: string;
  /** The current question's detail; its followUpStyle picks the follow-up persona. */
  detail?: any;
  /** Earlier turns of the conversation, for role-plays that must stay consistent (negotiation). */
  history?: string;
}

const CONTEXT_CHAR_LIMIT = 3000;

function buildFollowUpUserMessage(
  currentQuestion: string,
  userAnswerTranscript: string,
  context?: FollowUpContext
): string {
  const base = `INTERVIEW QUESTION ASKED:\n${currentQuestion}\n\nCANDIDATE'S TRANSCRIBED ANSWER:\n${userAnswerTranscript}`;
  if (!context) return `${base}\n\nPlease generate ONE natural, specific follow-up question.`;

  const { detail, resumeText, jobDescription } = context;
  const intent = detail
    ? `\n\nQUESTION INTENT:\nStage: ${detail.stage || "N/A"}\nDifficulty: ${detail.difficulty || "medium"}\nCompetency: ${detail.competency || "N/A"}\nAnchor: ${detail.anchor || "N/A"}\nLook for: ${(detail.lookFor || []).join("; ") || "N/A"}`
    : "";
  const cv = resumeText ? `\n\nCANDIDATE CV (excerpt):\n${resumeText.slice(0, CONTEXT_CHAR_LIMIT)}` : "";
  const jd = jobDescription ? `\n\nJOB DESCRIPTION (excerpt):\n${jobDescription.slice(0, CONTEXT_CHAR_LIMIT)}` : "";

  // Models lean toward probing, so spell out the light touch the opening questions need
  const ask =
    detail?.difficulty === "easy"
      ? "This is an easy opening question. Generate ONE light, friendly follow-up out of curiosity about something the candidate just mentioned, like a person getting to know them. Do NOT ask for examples, impact, results, metrics or proof."
      : "Judge the answer against the question intent, then generate ONE follow-up question following the follow-up rules.";
  return `${base}${intent}${cv}${jd}\n\n${ask}`;
}

export async function generateFollowUp(
  track: string,
  currentQuestion: string,
  userAnswerTranscript: string,
  context?: FollowUpContext
): Promise<FollowUpResult> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    const error = "GROQ_API_KEY is missing in environment variables.";
    console.error("❌ [generateFollowUp Error]", {
      function: "generateFollowUp",
      track,
      currentQuestion,
      userAnswerSnippet: userAnswerTranscript.slice(0, 100),
      error,
    });
    return { error };
  }

  const template = promptTemplates[track];
  if (!template) {
    const error = `Unknown interview track '${track}'.`;
    console.error("❌ [generateFollowUp Error]", {
      function: "generateFollowUp",
      track,
      error,
    });
    return { error };
  }

  // Scripted tracks pick a persona per question (examiner probe, small-talk partner, coach, debate opponent)
  const style = context?.detail?.followUpStyle;
  const scriptedStyle: keyof typeof FOLLOW_UP_PROMPTS | null =
    style && style !== "interview" && style in FOLLOW_UP_PROMPTS ? style : null;

  const models = await getAvailableModels(apiKey);
  const errors: string[] = [];
  // The candidate is waiting for Tota to speak; if no model answers quickly the route moves on without a follow-up
  const deadline = Date.now() + 15_000;

  for (const model of models) {
    if (timeLeft(deadline) < 2000) {
      errors.push("Ran out of time before trying the remaining models.");
      break;
    }
    try {
      const content = await groqChat({
          apiKey,
          model,
          label: "follow-up",
          timeoutMs: 8000,
          deadline,
          temperature: 0.7,
          // Reasoning tokens count toward this, so it is generous for a one-line question
          maxTokens: 1000,
          extra: reasoningFor(model),
          messages: [
            { role: "system", content: scriptedStyle ? FOLLOW_UP_PROMPTS[scriptedStyle] : template.systemPromptFollowUp },
            {
              role: "user",
              content: scriptedStyle
                ? buildScriptedFollowUpMessage(scriptedStyle, currentQuestion, userAnswerTranscript, context?.detail, context?.history)
                : buildFollowUpUserMessage(currentQuestion, userAnswerTranscript, context),
            },
          ],
      });

      let followUpQuestion = content;
      followUpQuestion = followUpQuestion.trim().replace(/^["']|["']$/g, "").trim();

      if (followUpQuestion) {
        return { followUpQuestion };
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(errMsg);
      console.warn(`⚠️ [generateFollowUp Model ${model} failed]:`, errMsg);
    }
  }

  const finalError = `Groq API failed across models (${models.join(", ")}):\n${errors.join("\n")}`;
  console.error("❌ [generateFollowUp Error]", {
    function: "generateFollowUp",
    track,
    currentQuestion,
    userAnswerSnippet: userAnswerTranscript.slice(0, 100),
    error: finalError,
  });

  return { error: finalError };
}

const FILLER_WORDS = [
  "um", "uh", "like", "you know", "basically", "actually", "sort of", "kind of"
];

function detectFillerWords(text: string): { word: string; position: number }[] {
  if (!text) return [];
  const fillers: { word: string; position: number }[] = [];
  const lowerText = text.toLowerCase();

  for (const filler of FILLER_WORDS) {
    let startIndex = 0;
    while (true) {
      const idx = lowerText.indexOf(filler, startIndex);
      if (idx === -1) break;

      const before = idx === 0 ? " " : lowerText[idx - 1];
      const after =
        idx + filler.length >= lowerText.length
          ? " "
          : lowerText[idx + filler.length];

      if (/[\s,.]/.test(before) && /[\s,.]/.test(after)) {
        fillers.push({ word: filler, position: idx });
      }
      startIndex = idx + filler.length;
    }
  }

  return fillers.sort((a, b) => a.position - b.position);
}

function calculateSpeakingPace(text: string, durationSeconds: number): number {
  if (!durationSeconds || durationSeconds <= 0) return 0;
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = durationSeconds / 60;
  return Math.round(wordCount / minutes);
}

export async function generateFeedbackReport(track: string, session: any): Promise<any> {
  const sessionId = session.sessionId;
  const answers: any[] = session.answers || [];

  // 1. Non-LLM calculations first (pure JS, no API call)
  let totalFillerCount = 0;
  let totalPace = 0;
  let paceCount = 0;

  let totalEyeContact = 0;
  let eyeContactCount = 0;
  const movementCounts: Record<string, number> = { low: 0, moderate: 0, high: 0 };
  const sessionTallies: { tally: BodyLanguageTally; q: number }[] = [];

  const perAnswerMetrics = answers.map((answer, answerIdx) => {
    const mainTranscript = answer.answerTranscript || "";
    const followUpTranscript = answer.followUpTranscript || "";
    const combinedTranscript = `${mainTranscript} ${followUpTranscript}`.trim();

    // Typed answers have no voice, so filler words and pace aren't measured for them
    const typed = answer.inputMode === "typed";
    const mainFillers = typed ? [] : detectFillerWords(mainTranscript);
    const followUpFillers = followUpTranscript && !typed ? detectFillerWords(followUpTranscript) : [];
    const allFillers = [...mainFillers, ...followUpFillers];
    const fillerCount = allFillers.length;
    totalFillerCount += fillerCount;

    // The transcript below includes the follow-up, so its time has to count too
    const duration =
      (answer.audioDurationSeconds || answer.audioDuration || 0) + (followUpTranscript ? answer.followUpAudioDuration || 0 : 0);
    const pace = typed ? 0 : calculateSpeakingPace(combinedTranscript, duration);
    if (pace > 0) {
      totalPace += pace;
      paceCount++;
    }

    // Main answer + follow-up eye-movement/posture tallies, scored together
    // Numbered as the report lists them: IELTS sessions skip some questions
    const q = answerIdx + 1;
    const blTally = mergeTallies([
      { tally: answer.bodyLanguage, q },
      { tally: answer.followUpBodyLanguage, q },
    ]);
    if (blTally) sessionTallies.push({ tally: blTally, q });
    const bodyLanguage = blTally ? scoreBodyLanguage(blTally) : null;

    const eyeContact = bodyLanguage
      ? bodyLanguage.stats.eyeContactPercent
      : typeof answer.eyeContactPercent === "number"
      ? answer.eyeContactPercent
      : null;
    const movement = bodyLanguage ? bodyLanguage.stats.headMovement : answer.movementScore || null;
    if (eyeContact !== null) {
      totalEyeContact += eyeContact;
      eyeContactCount++;
    }
    if (movement && movementCounts[movement] !== undefined) {
      movementCounts[movement]++;
    }

    return {
      questionIndex: typeof answer.questionIndex === "number" ? answer.questionIndex : answerIdx,
      speakingSeconds: Math.round(duration),
      questionText: answer.questionText,
      answerTranscript: mainTranscript,
      followUpText: answer.followUpText || null,
      followUpTranscript: followUpTranscript || null,
      fillerWordCount: fillerCount,
      fillerWords: allFillers,
      speakingPace: pace,
      inputMode: typed ? ("typed" as const) : ("voice" as const),
      eyeContactPercent: eyeContact,
      movementScore: movement,
      bodyLanguage: bodyLanguage
        ? { scores: bodyLanguage.scores, stats: bodyLanguage.stats, insights: bodyLanguage.insights.slice(0, 4), moments: bodyLanguage.moments }
        : null,
    };
  });

  const sessionTally = mergeTallies(sessionTallies);
  const readingInQuestions = perAnswerMetrics
    .map((m, i) => (m.bodyLanguage?.stats.readingDetected ? i + 1 : null))
    .filter((q): q is number => q !== null);
  const bodyLanguageReport = sessionTally ? scoreBodyLanguage(sessionTally, { readingInQuestions }) : null;

  const avgPace = paceCount > 0 ? Math.round(totalPace / paceCount) : 0;

  // 2. LLM Call to Groq (wrapped in try/catch)
  let llmFeedbackList: any[] = [];
  let overallSummary = "";
  let headline = "";
  let topFix: TopFix | null = null;
  // Rewritten answers on these tracks are about the person's own experience, so no made-up facts
  const fromOwnExperience = track === "mock-interview" || track === "communication-builder";
  let ieltsBands: IIeltsBands | null = null;

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY is missing in environment variables.");
    }

    const template = promptTemplates[track];
    if (!template) {
      throw new Error(`Unknown interview track '${track}'.`);
    }

    const isIelts = track === "ielts-speaking";

    const fullTranscript = perAnswerMetrics
      .map((m, i) => {
        const detail = session.questionDetails?.[m.questionIndex] || {};
        const ieltsKind = detail.kind === "cue-card" ? " cue card" : detail.kind === "rounding-off" ? " rounding-off question" : "";
        const frameworkName = isIelts
          ? `IELTS Part ${detail.part || (i < 2 ? 1 : i === 2 ? 2 : 3)}${ieltsKind}${detail.topic ? `, ${detail.topic}` : ""}`
          : detail.framework || (track === "communication-builder" ? "Communication Framework" : "STAR Framework");
        const intent = detail.competency
          ? `\nCompetency: ${detail.competency}${detail.lookFor?.length ? `\nLook for: ${detail.lookFor.join("; ")}` : ""}`
          : "";
        const label =
          track === "mock-interview"
            ? `${detail.stage || frameworkName}${detail.difficulty ? `, ${detail.difficulty}` : ""}`
            : frameworkName;
        // IELTS marks language only, so the examiner never sees the webcam measurements
        const blLine = m.bodyLanguage && !isIelts ? `\n${summarizeForPrompt(m.bodyLanguage as any)}` : "";
        return `Q${i + 1} (${label}): ${m.questionText}${intent}${blLine}\nCandidate Answer: ${m.answerTranscript}\n${
          m.inputMode === "typed"
            ? "(Typed answer, not spoken: judge content and structure only; do not comment on pace, filler words or delivery)"
            : `(Filler Words: ${m.fillerWordCount}, Pace: ${m.speakingPace} WPM${isIelts ? `, Spoke for: ${m.speakingSeconds} seconds` : ""})`
        }${
          m.followUpText
            ? `\nFollow-up: ${m.followUpText}\nFollow-up Answer: ${m.followUpTranscript || "(not answered)"}`
            : ""
        }`;
      })
      .join("\n\n---\n\n");

    // Role-play tracks need their brief (motion and side, or goal, walk-away and hidden interests) to be judged fairly
    const first = session.questionDetails?.[0] || {};
    const trackBrief =
      track === "debate-practice"
        ? `DEBATE BRIEF:\nMotion: ${first.motion || "N/A"}\nUser argued: ${first.side || "N/A"} the motion\n\n`
        : track === "negotiation-practice"
        ? `NEGOTIATION BRIEF:\nScenario: ${first.scenarioTitle || "N/A"}\nUser's role: ${first.yourRole || "N/A"}\nSituation: ${first.situation || "N/A"}\nUser's goal: ${first.yourGoal || "N/A"}\nUser's walk-away point: ${first.yourWalkAway || "N/A"}\nCounterpart: ${first.counterpart || "N/A"}\nCounterpart's hidden interests: ${(first.counterpartInterests || []).join(" | ")}\nCounterpart's real flexibility: ${first.counterpartFlexibility || "N/A"}\n\n`
        : "";
    const feedbackContext = `${trackBrief}JOB DESCRIPTION:\n${session.jobDescription || "N/A"}\n\nRESUME:\n${session.resumeText || "N/A"}\n\nFULL TRANSCRIPT:\n${fullTranscript}`;

    const numAnswers = answers.length;
    const bodyLanguageNote = bodyLanguageReport && !isIelts
      ? `\n\nSome answers include a "Body language" line measured from the webcam (eye contact, look-aways, reading from notes, blinking, posture, face touching). Mention body language in whatToImprove only when it is a notable problem for that answer, and leave it out of the headline, overallSummary and topFix: the report shows it separately.`
      : "";
    const feedbackUserPrompt = isIelts
      ? `You are an IELTS Speaking examiner. Evaluate EACH answer using the 4 official IELTS criteria. Assign REAL, differentiated band scores (1.0–9.0, half bands allowed: 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0). DO NOT default all fields to 6.5 — give honest scores that reflect actual response quality. Compute overallBand per answer as the arithmetic mean of its 4 criteria, rounded to nearest 0.5.

Judge each answer by what its part asks for. Part 1 answers and rounding-off answers are meant to be short: two or three natural sentences are a full answer, and one sentence is fine for rounding-off. Part 2 is a long turn: a strong candidate speaks for close to two minutes and covers the card; under a minute limits Fluency and Coherence. Part 3 needs developed, general answers with reasons, comparisons or speculation, not personal stories. "(no answer)" scores 0–2. The examiner may have stopped a long answer, so an unfinished final sentence is not a fault. Ignore punctuation, capital letters and obvious speech-recognition errors.

Then give "criteriaBands": one WHOLE band (0–9, no halves) per criterion, judged holistically over everything the candidate said, as a real examiner does. These are not averages of the answers: give most weight to the longer Part 2 and Part 3 answers where there are any. Use the public band descriptors:
- Fluency: 5 = usually keeps going but relies on repetition, self-correction or slow speech; 6 = willing to speak at length but sometimes loses coherence; 7 = speaks at length without noticeable effort, flexible connectives; 8 = fluent with only occasional hesitation.
- Lexical: 5 = manages topics with limited flexibility; 6 = enough vocabulary to discuss topics at length, meaning clear despite errors; 7 = flexible, some less common and idiomatic items, paraphrases well; 8 = wide, precise and skilful.
- Grammar: 5 = basic forms fairly accurate, few complex structures; 6 = mix of simple and complex with frequent errors in complex ones; 7 = frequent error-free sentences; 8 = wide range, most sentences error-free.
- Pronunciation: only a transcript is available, so give a cautious estimate, normally within one band of the other three. Never praise or criticise pronunciation, accent, clarity of speech or intonation in any comment, because you have not heard the candidate.

Return ONLY a valid JSON object (no markdown, no code fences):
{
  "perAnswerFeedback": [
    {
      "fluencyCoherence": <REAL score 1.0-9.0>,
      "lexicalResource": <REAL score 1.0-9.0>,
      "grammaticalRange": <REAL score 1.0-9.0>,
      "pronunciation": <REAL score 1.0-9.0>,
      "overallBand": <mean of above 4, nearest 0.5>,
      "whatWorked": "<specific praise quoting their own words>",
      "whatToImprove": "<specific, actionable feedback quoting their own words>",
      "rewrittenExample": "<a high-scoring rewrite of the candidate's own answer>"
    }
  ],
  "criteriaBands": { "fluencyCoherence": <whole band>, "lexicalResource": <whole band>, "grammaticalRange": <whole band>, "pronunciation": <whole band> },
  "overallSummary": "<on fluency, vocabulary, grammar and how fully the questions were answered; do not mention pronunciation or clarity of speech>",
  "headline": "...",
  "topFix": { "title": "...", "why": "...", "tip": "..." }
}

The perAnswerFeedback array MUST contain exactly ${numAnswers} object(s), in transcript order. Keep whatWorked and whatToImprove to one sentence each and rewrittenExample under 45 words, spoken naturally and in the length that part calls for. Do not include any text outside the JSON.

${REPORT_VOICE}`
      : `Evaluate the interview session transcript above. Return ONLY a valid JSON object matching this schema:
{
  "perAnswerFeedback": [
    {
      "structureScore": 85,
      "relevanceScore": 90,
      "whatWorked": "...",
      "whatToImprove": "...",
      "rewrittenExample": "..."${
        track === "mock-interview"
          ? `,
      "starAnalysis": { "situation": "...", "task": "...", "action": "...", "result": "..." }`
          : ""
      }
    }
  ],
  "headline": "...",
  "overallSummary": "...",
  "topFix": { "title": "...", "why": "...", "tip": "..." }
}

The perAnswerFeedback array MUST contain exactly ${numAnswers} entry/entries, in transcript order. Keep whatWorked and whatToImprove to one sentence each and rewrittenExample under 90 words.${
        track === "mock-interview"
          ? ' In "starAnalysis", sum up in at most 12 words what they really said for each step, taken only from the transcript and never from your rewrite. Use "" for a step they left out.'
          : ""
      } Do not include markdown formatting or extraneous text.${bodyLanguageNote}\n\n${REPORT_VOICE}${fromOwnExperience ? NO_INVENTED_FACTS : ""}`;

    const models = await getAvailableModels(apiKey);
    let rawLlmOutput = "";
    // The end route allows 60s; leave room to save the report afterwards
    const deadline = Date.now() + 55_000;

    for (const model of models) {
      if (timeLeft(deadline) < 3000) {
        console.warn("⚠️ [generateFeedbackReport] Ran out of time before trying the remaining models.");
        break;
      }
      try {
        const sendRequest = (messages: ChatMessage[]) =>
          groqChat({
            apiKey,
            model,
            messages,
            label: isIelts ? "feedback-ielts" : "feedback",
            json: true,
            temperature: 0.3,
            extra: reasoningFor(model),
            // A full IELTS test can run to about twenty answers, and interviews include a STAR breakdown
            maxTokens: 6000,
            timeoutMs: 45_000,
            deadline,
          });

        const initialMessages = [
          { role: "system", content: template.feedbackSystemPrompt },
          { role: "user", content: `${feedbackUserPrompt}\n\nCONTEXT:\n${feedbackContext}` },
        ];

        rawLlmOutput = await sendRequest(initialMessages);
        let parsed = parseFeedbackJson(rawLlmOutput);

        // Retry once when the output can't be parsed or doesn't cover every answer
        if (!isCompleteFeedback(parsed, numAnswers, isIelts)) {
          console.warn(`⚠️ [generateFeedbackReport] First JSON parse attempt failed for model ${model}, retrying once...`);
          const retryMessages = [
            ...initialMessages,
            { role: "assistant", content: rawLlmOutput },
            {
              role: "user",
              content:
                `Your response was not usable. Return ONLY a valid JSON object with an 'overallSummary' string and a 'perAnswerFeedback' array of exactly ${numAnswers} entries, one per answer in order, each with 'whatToImprove' and ${isIelts ? "the four band scores" : "'relevanceScore'"}.`,
            },
          ];

          rawLlmOutput = await sendRequest(retryMessages);
          parsed = parseFeedbackJson(rawLlmOutput);
        }

        if (parsed && isCompleteFeedback(parsed, numAnswers, isIelts)) {
          llmFeedbackList = parsed.perAnswerFeedback as any[];
          overallSummary = typeof parsed.overallSummary === "string" ? parsed.overallSummary : "";
          ({ headline, topFix } = readReportTop(parsed));
          if (fromOwnExperience) {
            const checked = await checkRewrites(
              apiKey,
              perAnswerMetrics.map((m, i) => ({
                question: m.questionText,
                said: [m.answerTranscript, m.followUpTranscript].filter(Boolean).join(" "),
                rewrite: textOrEmpty(llmFeedbackList[i]?.rewrittenExample),
                advice: textOrEmpty(llmFeedbackList[i]?.whatToImprove),
              })),
              session.resumeText,
              deadline
            );
            llmFeedbackList = llmFeedbackList.map((item, i) => ({ ...item, rewrittenExample: checked[i] ?? "" }));
          }
          if (isIelts) ieltsBands = toIeltsBands(parsed.criteriaBands);
          break;
        }
      } catch (err) {
        console.warn(`⚠️ [generateFeedbackReport Model ${model} failed]:`, err);
      }
    }

    if (llmFeedbackList.length === 0) {
      throw new Error("Groq API failed to return complete feedback across all models.");
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("❌ [generateFeedbackReport Error]", {
      function: "generateFeedbackReport",
      track,
      sessionId,
      error: errMsg,
    });
    // Nothing is saved, so the session stays open and the user can try again.
    // A report with placeholder scores would look real, which is worse than none.
    throw new FeedbackUnavailableError();
  }

  // 3. Merge non-LLM metrics with qualitative feedback
  const isIeltsTrack = track === "ielts-speaking";
  let totalBands = 0;
  let bandCount = 0;

  // Every entry here passed isCompleteFeedback, so the scores are the AI's own;
  // optional text the AI left out stays empty rather than being filled with stock phrases
  const perAnswerFeedback = perAnswerMetrics.map((metric, idx) => {
    const llmItem = llmFeedbackList[idx] || {};
    const whatWorked = textOrEmpty(llmItem.whatWorked);
    const whatToImprove = textOrEmpty(llmItem.whatToImprove);
    const rewritten = textOrEmpty(llmItem.rewrittenExample);
    const rewrittenExample = fromOwnExperience
      ? maskInventedNumbers(
          rewritten,
          [metric.questionText, metric.answerTranscript, metric.followUpText, metric.followUpTranscript, session.resumeText].join(" ")
        )
      : rewritten;

    if (isIeltsTrack) {
      const fluencyCoherence = toBand(llmItem.fluencyCoherence) as number;
      const lexicalResource = toBand(llmItem.lexicalResource) as number;
      const grammaticalRange = toBand(llmItem.grammaticalRange) as number;
      const pronunciation = toBand(llmItem.pronunciation) as number;
      const overallBand =
        toBand(llmItem.overallBand) ??
        (toBand((fluencyCoherence + lexicalResource + grammaticalRange + pronunciation) / 4) as number);

      totalBands += overallBand;
      bandCount++;

      return {
        ...metric,
        fluencyCoherence,
        lexicalResource,
        grammaticalRange,
        pronunciation,
        overallBand,
        structureScore: Math.round(overallBand * 10),
        relevanceScore: Math.round(overallBand * 10),
        whatWorked,
        whatToImprove,
        rewrittenExample,
        relevanceNotes: whatWorked,
        suggestions: [whatToImprove, ...(rewrittenExample ? [`Band 8+ Rewritten Answer: ${rewrittenExample}`] : [])].filter(Boolean),
      };
    }

    const relevanceScore = toScore(llmItem.relevanceScore) as number;
    const structureScore = toScore(llmItem.structureScore);
    const star = llmItem.starAnalysis && typeof llmItem.starAnalysis === "object" ? llmItem.starAnalysis : null;

    return {
      ...metric,
      ...(structureScore !== undefined ? { structureScore } : {}),
      relevanceScore,
      whatWorked,
      whatToImprove,
      rewrittenExample,
      ...(star
        ? {
            starAnalysis: {
              situation: textOrEmpty(star.situation),
              task: textOrEmpty(star.task),
              action: textOrEmpty(star.action),
              result: textOrEmpty(star.result),
            },
          }
        : {}),
      relevanceNotes: whatWorked,
      suggestions: [whatToImprove, ...(rewrittenExample ? [`Rewritten Example: ${rewrittenExample}`] : [])].filter(Boolean),
    };
  });

  // One band for the whole performance, as in the real test: the mean of the four criteria,
  // rounded down to a half band. Falls back to the answers' average if the AI left them out.
  const computedOverallBand = ieltsBands
    ? Math.floor(((ieltsBands.fluencyCoherence + ieltsBands.lexicalResource + ieltsBands.grammaticalRange + ieltsBands.pronunciation) / 4) * 2) / 2
    : bandCount > 0
    ? Math.round((totalBands / bandCount) * 2) / 2
    : undefined;

  const avgEyeContactPercent = eyeContactCount > 0 ? Math.round(totalEyeContact / eyeContactCount) : null;
  let overallMovementScore: "low" | "moderate" | "high" | null = null;
  const totalMovementAnswers = movementCounts.low + movementCounts.moderate + movementCounts.high;
  if (totalMovementAnswers > 0) {
    if (movementCounts.high >= movementCounts.moderate && movementCounts.high >= movementCounts.low) {
      overallMovementScore = "high";
    } else if (movementCounts.moderate >= movementCounts.low) {
      overallMovementScore = "moderate";
    } else {
      overallMovementScore = "low";
    }
  }

  // 4. Save to FeedbackReport model in Mongo / store
  const reportData = {
    sessionId,
    perAnswerFeedback,
    fillerWordCount: totalFillerCount,
    totalFillerWordCount: totalFillerCount,
    avgPace,
    overallSummary,
    headline,
    topFix,
    overallBand: computedOverallBand,
    ieltsBands,
    avgEyeContactPercent: bodyLanguageReport ? bodyLanguageReport.stats.eyeContactPercent : avgEyeContactPercent,
    overallMovementScore: bodyLanguageReport ? bodyLanguageReport.stats.headMovement : overallMovementScore,
    bodyLanguageReport,
  };

  const report = await saveFeedbackReport(sessionId, reportData);

  return {
    perAnswerFeedback: report.perAnswerFeedback || perAnswerFeedback,
    fillerWordCount: totalFillerCount,
    totalFillerWordCount: totalFillerCount,
    avgPace: report.avgPace ?? avgPace,
    overallSummary: report.overallSummary || overallSummary,
    overallBand: report.overallBand ?? computedOverallBand,
    avgEyeContactPercent: report.avgEyeContactPercent ?? avgEyeContactPercent,
    overallMovementScore: report.overallMovementScore ?? overallMovementScore,
    bodyLanguageReport: report.bodyLanguageReport ?? bodyLanguageReport,
  };
}

// Tried in this order: the small model first, since Groq limits each model separately and the
// large one has just written the report
const FACT_CHECK_MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile"];

/**
 * Takes claims the person never made out of their rewritten answers. If no model can check
 * them they come back empty: no example is better than one that tells people to say
 * something untrue in an interview.
 */
async function checkRewrites(
  apiKey: string,
  items: { question: string; said: string; rewrite: string; advice: string }[],
  resumeText: string,
  deadline: number
): Promise<string[]> {
  if (!items.some((i) => i.rewrite)) return items.map(() => "");
  const available = await getAvailableModels(apiKey);
  for (const model of FACT_CHECK_MODELS.filter((m) => available.includes(m))) {
    if (timeLeft(deadline) < 4000) break;
    try {
      const raw = await groqChat({
        apiKey,
        model,
        label: "feedback-fact-check",
        json: true,
        temperature: 0,
        extra: reasoningFor(model),
        maxTokens: 3000,
        timeoutMs: 12_000,
        deadline,
        messages: [
          { role: "system", content: FACT_CHECK_PROMPT },
          {
            role: "user",
            content: `RESUME:\n${resumeText || "N/A"}\n\n${items
              .map((i, n) => `ITEM ${n + 1}\nQUESTION: ${i.question}\nSAID: ${i.said}\nREWRITE: ${i.rewrite || "(none)"}\nADVICE: ${i.advice}`)
              .join("\n\n")}`,
          },
        ],
      });
      const checked = JSON.parse(cleanJsonString(raw))?.items;
      if (!Array.isArray(checked) || checked.length !== items.length) throw new Error("Wrong number of rewrites");
      return items.map((i, n) => (i.rewrite ? withGap(textOrEmpty(checked[n]?.rewrite), textOrEmpty(checked[n]?.missing)) : ""));
    } catch (err) {
      console.warn(`⚠️ [checkRewrites ${model} failed]:`, err instanceof Error ? err.message.slice(0, 200) : err);
    }
  }
  return items.map(() => "");
}

/** Thrown when no model produced usable feedback; the end route answers 503 and saves nothing. */
export class FeedbackUnavailableError extends Error {
  constructor() {
    super("Feedback could not be generated right now.");
    this.name = "FeedbackUnavailableError";
  }
}

function finite(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}

/** An IELTS band clamped to 0–9 and rounded to the nearest half band. */
function toBand(value: unknown): number | undefined {
  const n = finite(value);
  return n === undefined ? undefined : Math.round(Math.min(9, Math.max(0, n)) * 2) / 2;
}

/** The four criterion bands for a whole IELTS test (examiners award whole bands), or null if any is missing. */
function toIeltsBands(value: any): IIeltsBands | null {
  const whole = (v: unknown) => {
    const n = finite(v);
    return n === undefined ? undefined : Math.round(Math.min(9, Math.max(0, n)));
  };
  const fluencyCoherence = whole(value?.fluencyCoherence);
  const lexicalResource = whole(value?.lexicalResource);
  const grammaticalRange = whole(value?.grammaticalRange);
  const pronunciation = whole(value?.pronunciation);
  if (fluencyCoherence === undefined || lexicalResource === undefined || grammaticalRange === undefined || pronunciation === undefined) return null;
  return { fluencyCoherence, lexicalResource, grammaticalRange, pronunciation };
}

/** A 0–100 score (relevance may also come back out of 10; the report handles both). */
function toScore(value: unknown): number | undefined {
  const n = finite(value);
  return n === undefined ? undefined : Math.round(Math.min(100, Math.max(0, n)));
}

function textOrEmpty(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * True when the AI gave one entry per answer, each with advice and the scores
 * the report shows: the four IELTS bands, or a relevance score for other tracks.
 */
function isCompleteFeedback(
  parsed: { perAnswerFeedback?: any[] } | null,
  numAnswers: number,
  isIelts: boolean
): boolean {
  const list = parsed?.perAnswerFeedback;
  if (!Array.isArray(list) || list.length < numAnswers) return false;
  return list.slice(0, numAnswers).every((item) => {
    if (!item || typeof item !== "object" || !textOrEmpty(item.whatToImprove)) return false;
    if (isIelts) {
      return [item.fluencyCoherence, item.lexicalResource, item.grammaticalRange, item.pronunciation].every(
        (v) => toBand(v) !== undefined
      );
    }
    return toScore(item.relevanceScore) !== undefined;
  });
}

function parseFeedbackJson(raw: string): { perAnswerFeedback?: any[]; overallSummary?: string; headline?: unknown; topFix?: unknown; criteriaBands?: any } | null {
  try {
    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      cleaned = cleaned.slice(startIdx, endIdx + 1);
    }
    const parsed = JSON.parse(cleaned);
    if (parsed && (Array.isArray(parsed.perAnswerFeedback) || parsed.overallSummary)) {
      return parsed;
    }
  } catch (e) {
    // Return null to trigger retry
  }
  return null;
}

/**
 * General LLM caller preserved for backwards compatibility.
 */
export async function callLLM(
  prompt: string,
  context?: string
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing in .env.local");
  }

  const cleanKey = apiKey.trim();
  const models = await getAvailableModels(cleanKey);
  const errors: string[] = [];

  const deadline = Date.now() + 50_000;

  for (const model of models) {
    if (timeLeft(deadline) < 2000) break;
    try {
      const content = await groqChat({
        apiKey: cleanKey,
        model,
        label: "call-llm",
        messages: [
          {
            role: "system",
            content:
              "You are an expert technical interviewer and career coach. IMPORTANT: Output ONLY raw valid JSON. No markdown, no backticks, no explanations outside JSON. Your entire response must be parseable by JSON.parse().",
          },
          {
            role: "user",
            content: context ? `${prompt}\n\nCONTEXT:\n${context}` : prompt,
          },
        ],
        temperature: 0.3,
        maxTokens: 4096,
        timeoutMs: 25_000,
        deadline,
      });
      return cleanJsonString(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`[${model} exception]: ${msg}`);
    }
  }

  throw new Error(`Groq LLM API failed across models:\n${errors.join("\n")}`);
}

function cleanJsonString(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json/, "").replace(/```$/, "").trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```/, "").replace(/```$/, "").trim();
  }
  return cleaned;
}

export type GuestFeedback = {
  score: number;
  /** "band" for IELTS (out of 9), "outOf10" otherwise. */
  scale: "band" | "outOf10";
  strengths: string[];
  fixes: string[];
};

const GUEST_SYSTEM = {
  ielts: `You are a friendly IELTS Speaking examiner giving quick practice feedback on ONE Part 1 answer (a speech-recognition transcript, so ignore punctuation and small transcription errors).
Judge fluency and coherence, vocabulary and grammar from the text. Do not judge pronunciation.
Return ONLY JSON: {"score": <estimated band 4.0-9.0 in steps of 0.5>, "strengths": [two short sentences], "fixes": [two short, specific sentences, each saying exactly what to do next time]}.
Speak to the candidate as "you". Keep each sentence under 25 words. If the answer is very short or off-topic, say so in a fix and score accordingly.`,
  interview: `You are a friendly interview coach giving quick feedback on ONE spoken answer to a common interview question (a speech-recognition transcript, so ignore punctuation and small transcription errors).
Judge relevance, structure (for stories: situation, action, result), specifics and clarity.
Return ONLY JSON: {"score": <integer 1-10>, "strengths": [two short sentences], "fixes": [two short, specific sentences, each saying exactly what to do next time]}.
Speak to the candidate as "you". Keep each sentence under 25 words. If the answer is very short or off-topic, say so in a fix and score accordingly.`,
};

/** Short feedback on one trial answer. Uses at most a few cheap calls and gives up within ~20s. */
export async function generateGuestFeedback(
  kind: "ielts" | "interview",
  question: string,
  transcript: string
): Promise<GuestFeedback | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const deadline = Date.now() + 20_000;
  // Only the first few models: a guest answer isn't worth walking the whole list
  const models = (await getAvailableModels(apiKey)).slice(0, 3);

  for (const model of models) {
    if (timeLeft(deadline) < 2000) break;
    try {
      const content = await groqChat({
        apiKey,
        model,
        label: "guest",
        json: true,
        temperature: 0.3,
        maxTokens: 900,
        timeoutMs: 12_000,
        deadline,
        extra: reasoningFor(model),
        messages: [
          { role: "system", content: GUEST_SYSTEM[kind] },
          { role: "user", content: `QUESTION:\n${question}\n\nANSWER TRANSCRIPT:\n${transcript}` },
        ],
      });
      const parsed = JSON.parse(cleanJsonString(content));
      const strings = (v: unknown) =>
        Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && !!s.trim()).map((s) => s.trim().slice(0, 300)).slice(0, 2) : [];
      const raw = Number(parsed.score);
      if (!Number.isFinite(raw)) continue;
      const score = kind === "ielts" ? Math.min(9, Math.max(1, Math.round(raw * 2) / 2)) : Math.min(10, Math.max(1, Math.round(raw)));
      const strengths = strings(parsed.strengths);
      const fixes = strings(parsed.fixes);
      if (!fixes.length) continue;
      return { score, scale: kind === "ielts" ? "band" : "outOf10", strengths, fixes };
    } catch (err) {
      console.warn(`⚠️ [generateGuestFeedback ${model}]`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}
