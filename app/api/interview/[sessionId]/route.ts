import { NextRequest, NextResponse } from "next/server";
import { requirePractitioner, requireOwnedSession } from "@/lib/auth";
import {
  getAnswersForSession,
  getFeedbackReport,
} from "@/lib/store";

export async function GET(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { sessionId } = params;

    const user = await requirePractitioner();
    if (!user.ok) return user.response;
    const owned = await requireOwnedSession(sessionId, user.value);
    if (!owned.ok) return owned.response;
    const session = owned.value;

    const answers = await getAnswersForSession(sessionId);
    const report = await getFeedbackReport(sessionId);

    return NextResponse.json({
      session: {
        sessionId: session.sessionId,
        jobDescription: session.jobDescription,
        resumeText: session.resumeText,
        questions: session.questions,
        questionDetails: session.questionDetails,
        track: session.track,
        mockTest: session.mockTest ?? null,
        realTest: Boolean(session.realTest),
        status: session.status,
        currentQuestionIndex: session.currentQuestionIndex,
        awaitingFollowUp: session.awaitingFollowUp,
        createdAt: session.createdAt,
      },
      answers: answers.map((a) => ({
        questionIndex: a.questionIndex,
        questionText: a.questionText,
        answerTranscript: a.answerTranscript,
        audioDuration: a.audioDuration,
        followUpText: a.followUpText,
        followUpTranscript: a.followUpTranscript,
        followUpAudioDuration: a.followUpAudioDuration,
        timestamp: a.createdAt,
      })),
      report: report
        ? {
            perAnswerFeedback: report.perAnswerFeedback,
            totalFillerWordCount: report.totalFillerWordCount,
            avgPace: report.avgPace,
            overallSummary: report.overallSummary,
            headline: report.headline || null,
            topFix: report.topFix ?? null,
            overallBand: report.overallBand,
            ieltsBands: report.ieltsBands ?? null,
            avgEyeContactPercent: report.avgEyeContactPercent ?? null,
            overallMovementScore: report.overallMovementScore ?? null,
            bodyLanguageReport: report.bodyLanguageReport ?? null,
            shareId: report.shareId ?? null,
          }
        : null,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/interview/:sessionId] Error:", error);
    return NextResponse.json(
      { error: `Failed to fetch session data: ${errMsg}` },
      { status: 500 }
    );
  }
}
