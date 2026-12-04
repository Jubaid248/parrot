/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { createInterviewSession, recentIeltsTopicIds } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { addCredits, spendCredit } from "@/lib/billing/credits";
import { generateInitialQuestions } from "@/lib/ai/llm";
import { getCommunicationBuilderSessionQuestions, QuestionBankItem } from "@/lib/config/questionBank";
import { getIeltsSpeakingSessionQuestions, type IeltsPart } from "@/lib/config/ieltsQuestionBank";
import { getDebateSessionQuestions } from "@/lib/config/debateBank";
import { getNegotiationSessionQuestions } from "@/lib/config/negotiationBank";

// AI calls can be slow; give Vercel functions up to 60s instead of the default
export const maxDuration = 60;

const MAX_RESUME_CHARS = 15_000;
const MAX_JOB_DESCRIPTION_CHARS = 10_000;

const SETUP_FREE_TRACKS = ["communication-builder", "ielts-speaking", "debate-practice", "negotiation-practice"];

/** Gives back the credit for a session that never got created. */
async function refund(userId: string | null) {
  if (!userId) return;
  try {
    await addCredits(userId, 1);
  } catch (err) {
    console.error("[/api/interview/start] Couldn't refund a credit:", err);
  }
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(req: NextRequest) {
  // Set once a credit is taken, so any failure below gives it back
  let chargedUser: string | null = null;
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const userId = user.value;
    const limited = await rateLimit(userId, "startHourly", "startDaily");
    if (limited) return limited;

    const body = await req.json();
    const track: string = typeof body.track === "string" ? body.track : "mock-interview";
    // Keep prompts (and AI spend) bounded: a long CV is ~6k characters, so these
    // limits only trim pasted junk, never a real resume or job post
    const resumeText = cleanText(body.resumeText, MAX_RESUME_CHARS);
    const jobDescription = cleanText(body.jobDescription, MAX_JOB_DESCRIPTION_CHARS);

    // Any other track runs the mock-interview path below, which needs both texts
    if (!SETUP_FREE_TRACKS.includes(track) && (!resumeText || !jobDescription)) {
      return NextResponse.json(
        { error: "Both resumeText and jobDescription are required for mock interview." },
        { status: 400 }
      );
    }

    // Every session costs one credit, taken before any AI work starts
    if (!(await spendCredit(userId))) {
      return NextResponse.json(
        { error: "You've used all your practice sessions. Get more on the pricing page.", code: "no_credits" },
        { status: 402 }
      );
    }
    chargedUser = userId;

    const sessionId = uuidv4();
    let questions: string[] = [];
    let questionDetails: any[] = [];

    if (track === "communication-builder") {
      // One small-talk scenario, then 3 prompts that each practice a different speaking method
      questionDetails = getCommunicationBuilderSessionQuestions();
      questions = questionDetails.map((q) => q.promptText);
    } else if (track === "ielts-speaking") {
      // The examiner's script for the full test, or only the part asked for
      const part = [1, 2, 3].includes(body.part) ? (body.part as IeltsPart) : undefined;
      const ieltsData = getIeltsSpeakingSessionQuestions(part, await recentIeltsTopicIds(userId));
      questions = ieltsData.questions;
      questionDetails = ieltsData.details;
    } else if (track === "debate-practice") {
      // Random motion and side: opening, evidence round, closing
      const debate = getDebateSessionQuestions();
      questions = debate.questions;
      questionDetails = debate.details;
    } else if (track === "negotiation-practice") {
      // Random role-play scenario: opening, objection, conditional offer under pressure, close
      const negotiation = getNegotiationSessionQuestions();
      questions = negotiation.questions;
      questionDetails = negotiation.details;
    } else {
      const result = await generateInitialQuestions(track, resumeText, jobDescription);

      if (result.error || !result.questions) {
        await refund(chargedUser);
        chargedUser = null;
        return NextResponse.json(
          { error: `Failed to start interview session: ${result.error || "No questions generated"}` },
          { status: 500 }
        );
      }

      questions = result.questions;
      // Stage, competency, anchor and lookFor per question; used by follow-ups and feedback
      questionDetails = result.details || [];
    }

    // Create session (uses MongoDB if running, or in-memory fallback)
    const defaultJob =
      track === "ielts-speaking"
        ? "IELTS Speaking Practice Exam"
        : track === "debate-practice"
        ? "Debate Practice"
        : track === "negotiation-practice"
        ? "Negotiation Practice"
        : "Communication Builder Practice";

    const session = await createInterviewSession({
      sessionId,
      userId,
      jobDescription: jobDescription || defaultJob,
      resumeText: resumeText || "N/A",
      questions,
      questionDetails,
      track,
    });
    chargedUser = null; // the session exists, so the credit is spent

    return NextResponse.json({
      sessionId: session.sessionId,
      questions: session.questions,
      questionDetails: session.questionDetails || questionDetails,
      firstQuestion: session.questions[0],
      totalQuestions: session.questions.length,
      track: session.track || track,
    });
  } catch (error) {
    await refund(chargedUser);
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/interview/start] Error:", error);
    return NextResponse.json(
      { error: `Failed to start interview session: ${errMsg}` },
      { status: 500 }
    );
  }
}
