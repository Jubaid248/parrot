/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { cookies } from "next/headers";
import { createInterviewSession, guestInterview, ieltsTestHistory, recentIeltsTopicIds } from "@/lib/store";
import { currentPractitioner, signInRequired } from "@/lib/auth";
import { clientIp, guestRateLimit, rateLimit } from "@/lib/rateLimit";
import { addCredits, claimFreeRealTest, realTestAccess, returnFreeRealTest, spendCredit } from "@/lib/billing/credits";
import { generateInitialQuestions } from "@/lib/ai/llm";
import { getCommunicationBuilderSessionQuestions, QuestionBankItem } from "@/lib/config/questionBank";
import { getIeltsSpeakingSessionQuestions, type IeltsPart } from "@/lib/config/ieltsQuestionBank";
import { getIeltsMockTest, getRandomIeltsTest } from "@/lib/config/ieltsMockTests";
import { GUEST_TEST, isTestNumber } from "@/lib/config/ieltsTestList";
import { GUEST_COOKIE, GUEST_COOKIE_MAX_AGE, guestUserId } from "@/lib/config/guest";
import { getDebateSessionQuestions } from "@/lib/config/debateBank";
import { getNegotiationSessionQuestions } from "@/lib/config/negotiationBank";

// AI calls can be slow; give Vercel functions up to 60s instead of the default
export const maxDuration = 60;

const MAX_RESUME_CHARS = 15_000;
const MAX_JOB_DESCRIPTION_CHARS = 10_000;

const SETUP_FREE_TRACKS = ["communication-builder", "ielts-speaking", "debate-practice", "negotiation-practice"];

type Charge = { userId: string; kind: "credit" | "free-real-test" };

/** Gives back what was taken for a session that never got created. */
async function refund(charge: Charge | null) {
  if (!charge) return;
  try {
    await (charge.kind === "credit" ? addCredits(charge.userId, 1) : returnFreeRealTest(charge.userId));
  } catch (err) {
    console.error("[/api/interview/start] Couldn't refund a session:", err);
  }
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * A visitor who hasn't signed in: one mock interview, and each part of one IELTS practice
 * test once. Coming back to an unfinished one reopens it instead of starting another.
 */
async function startGuestSession(req: NextRequest, body: any, guestId: string | null): Promise<NextResponse> {
  const cookieValue = guestId ? guestId.slice("guest:".length) : uuidv4();
  const create = async (data: Omit<Parameters<typeof createInterviewSession>[0], "sessionId" | "userId">) => {
    const session = await createInterviewSession({
      sessionId: uuidv4(),
      userId: guestUserId(cookieValue) as string,
      ...data,
    });
    cookies().set(GUEST_COOKIE, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: GUEST_COOKIE_MAX_AGE,
    });
    return NextResponse.json({ sessionId: session.sessionId });
  };
  const alreadyUsed = (what: string) =>
    NextResponse.json({ error: `You've already taken your free ${what}. Sign in to take more.`, code: "guest_used" }, { status: 403 });

  if (body.track === "mock-interview") {
    const resumeText = cleanText(body.resumeText, MAX_RESUME_CHARS);
    const jobDescription = cleanText(body.jobDescription, MAX_JOB_DESCRIPTION_CHARS);
    if (!resumeText || !jobDescription) {
      return NextResponse.json({ error: "Add the job description and your resume." }, { status: 400 });
    }
    const earlier = guestId ? await guestInterview(guestId) : null;
    if (earlier?.status === "in_progress") return NextResponse.json({ sessionId: earlier.sessionId });
    if (earlier) return alreadyUsed("interview");
    const limited = await guestRateLimit(clientIp(req.headers), "interview");
    if (limited) return limited;

    const result = await generateInitialQuestions("mock-interview", resumeText, jobDescription);
    if (result.error || !result.questions) {
      console.error("[/api/interview/start] Guest questions failed:", result.error);
      return NextResponse.json({ error: "Failed to start interview session." }, { status: 500 });
    }
    return create({
      jobDescription,
      resumeText,
      questions: result.questions,
      questionDetails: result.details || [],
      track: "mock-interview",
    });
  }

  if (body.track !== "ielts-speaking") return signInRequired();
  if (![1, 2, 3].includes(body.part)) return signInRequired("Sign in to take this test.");
  const part = body.part as IeltsPart;

  const earlier = guestId ? (await ieltsTestHistory(guestId)).find((a) => a.parts.includes(part)) : undefined;
  if (earlier?.status === "in_progress") return NextResponse.json({ sessionId: earlier.sessionId });
  if (earlier) return alreadyUsed(`Part ${part}`);
  const limited = await guestRateLimit(clientIp(req.headers), "ielts-part");
  if (limited) return limited;

  const { questions, details } = getIeltsSpeakingSessionQuestions(getIeltsMockTest(GUEST_TEST), part);
  return create({
    jobDescription: "IELTS Speaking Practice Exam",
    resumeText: "N/A",
    questions,
    questionDetails: details,
    track: "ielts-speaking",
    mockTest: GUEST_TEST,
  });
}

export async function POST(req: NextRequest) {
  // Set once a session is paid for, so any failure below gives it back
  let charge: Charge | null = null;
  try {
    const who = await currentPractitioner();
    if (!who || who.isGuest) return await startGuestSession(req, await req.json(), who?.userId ?? null);
    const userId = who.userId;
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

    // A real IELTS test has random questions; every other IELTS session is a numbered practice test
    const isRealTest = track === "ielts-speaking" && body.realTest === true;
    if (track === "ielts-speaking" && !isRealTest && !isTestNumber(body.test)) {
      return NextResponse.json({ error: "Choose one of the practice tests." }, { status: 400 });
    }

    if (isRealTest) {
      // One real test at a time, so an unfinished one is reopened rather than paid for twice
      const open = (await ieltsTestHistory(userId)).find((a) => a.test === null && a.status === "in_progress");
      if (open) return NextResponse.json({ sessionId: open.sessionId });

      if (await claimFreeRealTest(userId)) {
        charge = { userId, kind: "free-real-test" };
      } else if ((await realTestAccess(userId)) === "buy") {
        return NextResponse.json(
          { error: "You've taken your free real test. Buy a session pack to take more.", code: "real_test_used" },
          { status: 402 }
        );
      }
    }

    // Everything else costs one credit, taken before any AI work starts
    if (!charge && !(await spendCredit(userId))) {
      return NextResponse.json(
        { error: "You've used all your practice sessions. Get more on the pricing page.", code: "no_credits" },
        { status: 402 }
      );
    }
    charge ??= { userId, kind: "credit" };

    const sessionId = uuidv4();
    let questions: string[] = [];
    let questionDetails: any[] = [];

    if (track === "communication-builder") {
      // One small-talk scenario, then 3 prompts that each practice a different speaking method
      questionDetails = getCommunicationBuilderSessionQuestions();
      questions = questionDetails.map((q) => q.promptText);
    } else if (track === "ielts-speaking") {
      // The examiner's script for the full test, or only the part asked for
      const part = !isRealTest && [1, 2, 3].includes(body.part) ? (body.part as IeltsPart) : undefined;
      const ieltsData = getIeltsSpeakingSessionQuestions(
        isRealTest ? getRandomIeltsTest(await recentIeltsTopicIds(userId)) : getIeltsMockTest(body.test),
        part
      );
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
        await refund(charge);
        charge = null;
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
      ...(isRealTest ? { realTest: true } : track === "ielts-speaking" ? { mockTest: body.test } : {}),
    });
    charge = null; // the session exists, so it is paid for

    return NextResponse.json({
      sessionId: session.sessionId,
      questions: session.questions,
      questionDetails: session.questionDetails || questionDetails,
      firstQuestion: session.questions[0],
      totalQuestions: session.questions.length,
      track: session.track || track,
    });
  } catch (error) {
    await refund(charge);
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/interview/start] Error:", error);
    return NextResponse.json(
      { error: `Failed to start interview session: ${errMsg}` },
      { status: 500 }
    );
  }
}
