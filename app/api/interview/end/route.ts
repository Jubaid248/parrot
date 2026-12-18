/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from "next/server";
import {
  updateInterviewSession,
  getAnswersForSession,
  getFeedbackReport,
} from "@/lib/store";
import { generateFeedbackReport, FeedbackUnavailableError } from "@/lib/ai/llm";
import { requirePractitioner, requireOwnedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";

// AI calls can be slow; give Vercel functions up to 60s instead of the default
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const user = await requirePractitioner();
    if (!user.ok) return user.response;
    const limited = await rateLimit(user.value, "end");
    if (limited) return limited;

    const { sessionId, track = "mock-interview" } = await req.json();

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required." },
        { status: 400 }
      );
    }

    const owned = await requireOwnedSession(sessionId, user.value);
    if (!owned.ok) return owned.response;
    const session = owned.value;

    // The page asks for the report as soon as the last answer is in; a second request
    // (the user pressing the button) gets that report instead of a new one
    if (session.status === "completed") {
      const existing = await getFeedbackReport(sessionId);
      if (existing) return NextResponse.json({ sessionId, report: existing });
    }

    const answers = await getAnswersForSession(sessionId);
    if (answers.length === 0) {
      return NextResponse.json(
        { error: "No answers found for this session." },
        { status: 400 }
      );
    }

    // Call generateFeedbackReport which calculates metrics, calls Groq LLM, merges, and saves to Mongo
    const effectiveTrack = session.track || track || "mock-interview";
    const report = await generateFeedbackReport(effectiveTrack, {
      sessionId: session.sessionId,
      jobDescription: session.jobDescription,
      resumeText: session.resumeText,
      // So each IELTS answer is marked as the part it belongs to
      ...(effectiveTrack === "ielts-speaking" ? { questionDetails: session.questionDetails } : {}),
      answers,
    });

    await updateInterviewSession(sessionId, { status: "completed" });

    return NextResponse.json({
      sessionId,
      report,
    });
  } catch (error) {
    // The session stays in progress, so the user can ask for the report again
    if (error instanceof FeedbackUnavailableError) {
      return NextResponse.json(
        { error: "Feedback couldn't be generated right now. Your answers are saved, so try again in a minute." },
        { status: 503, headers: { "Retry-After": "30" } }
      );
    }
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/interview/end] Error:", error);
    return NextResponse.json(
      { error: `Failed to generate feedback report: ${errMsg}` },
      { status: 500 }
    );
  }
}
