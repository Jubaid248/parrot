/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from "next/server";
import {
  updateInterviewSession,
  createAnswerRecord,
  updateAnswerRecord,
  getAnswersForSession,
  findAnswerRecord,
  lockTurn,
  releaseTurn,
} from "@/lib/store";
import { sanitizeTally } from "@/lib/bodyLanguage/metrics";
import { transcribeAudio } from "@/lib/ai/transcribe";
import { requirePractitioner, requireOwnedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { classifyWorkStudy, generateFollowUp, rephraseQuestion } from "@/lib/ai/llm";
import { detectMetaRequest, interviewTransition, pickLine } from "@/lib/conversation/metaRequests";
import type { FollowUpStyle } from "@/lib/config/sessionScript";
import { MAX_REPEATS, NO_ANSWER, detectBranch, isBareWhy, longTurnPrompt, needsPart3Probe, nextIeltsIndex, topicTimeIsUp } from "@/lib/ielts/examiner";

/**
 * Which follow-up (if any) Tota asks after a main answer. Scripted tracks set
 * followUpStyle per question; mock interviews probe once on every question
 * except the opening introduction, which sets followUpStyle to null.
 */
function resolveFollowUpStyle(track: string, detail: any): FollowUpStyle | null {
  if (detail && "followUpStyle" in detail) return detail.followUpStyle ?? null;
  if (track === "ielts-speaking") return null;
  return "interview";
}

const MOVEMENT_SCORES = new Set(["low", "moderate", "high"]);

// Role-plays where the counterpart must remember what was already said
const CONVERSATIONAL_TRACKS = new Set(["negotiation-practice"]);

// About 3 MB of audio: twice what the longest allowed answer produces
const MAX_AUDIO_BASE64_CHARS = 4_000_000;
// About 800 words: longer than any spoken answer the recorder allows
const MAX_TYPED_CHARS = 6000;

function formatHistory(answers: any[]): string {
  return [...answers]
    .sort((a, b) => a.questionIndex - b.questionIndex)
    .map((a) =>
      [
        `Tota: ${a.questionText}`,
        `User: ${a.answerTranscript || "(no answer)"}`,
        a.followUpText ? `Tota: ${a.followUpText}` : "",
        a.followUpTranscript ? `User: ${a.followUpTranscript}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    )
    .join("\n");
}

// AI calls can be slow; give Vercel functions up to 60s instead of the default
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  // Set once this request holds the session's turn lock, so a failure can release it
  let lockedSessionId: string | null = null;
  try {
    const user = await requirePractitioner();
    if (!user.ok) return user.response;
    const limited = await rateLimit(user.value, "answer");
    if (limited) return limited;

    const {
      sessionId,
      audioBase64,
      audioDuration,
      questionIndex: clientQuestionIndex,
      isFollowUp: clientIsFollowUp,
      liveText,
      repeatCount,
      track = "mock-interview",
      eyeContactPercent,
      movementScore,
      bodyLanguage,
      inputMode: rawInputMode,
    } = await req.json();
    const typed = rawInputMode === "typed";

    const blData = {
      eyeContactPercent:
        typeof eyeContactPercent === "number" && Number.isFinite(eyeContactPercent)
          ? Math.min(100, Math.max(0, eyeContactPercent))
          : null,
      movementScore: MOVEMENT_SCORES.has(movementScore) ? (movementScore as "low" | "moderate" | "high") : null,
    };
    // Full eye-movement and posture tally for this recording (counts only, never video).
    // It comes from the browser, so only known numeric fields and a capped list of moments are kept.
    const blTally = sanitizeTally(bodyLanguage);
    const duration =
      typeof audioDuration === "number" && Number.isFinite(audioDuration) ? Math.min(3600, Math.max(0, audioDuration)) : 0;

    if (typeof sessionId !== "string" || !sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }
    // A typed answer carries its text in liveText and has no recording
    if (typed) {
      if (typeof liveText !== "string" || !liveText.trim()) {
        return NextResponse.json({ error: "Type an answer before sending." }, { status: 400 });
      }
      if (liveText.length > MAX_TYPED_CHARS) {
        return NextResponse.json({ error: "That answer is too long. Keep it under about 800 words." }, { status: 413 });
      }
    } else if (typeof audioBase64 !== "string" || !audioBase64) {
      return NextResponse.json({ error: "sessionId and audioBase64 are required." }, { status: 400 });
    }
    // The recorder caps answers at 4 minutes at 32 kbps (about 1.3 MB of base64); anything far
    // bigger is not a normal answer. Vercel also refuses request bodies over 4.5 MB.
    if (typeof audioBase64 === "string" && audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
      return NextResponse.json(
        { error: "That recording is too long. Keep answers under about 4 minutes." },
        { status: 413 }
      );
    }

    // Find the session; only its owner may answer
    const owned = await requireOwnedSession(sessionId, user.value);
    if (!owned.ok) return owned.response;
    const session = owned.value;
    // IELTS Speaking is a speaking test, so it is always answered out loud
    if (typed && session.track === "ielts-speaking") {
      return NextResponse.json({ error: "IELTS Speaking answers have to be spoken." }, { status: 400 });
    }

    // The server's copy of the session decides which question this answer belongs to.
    // A retry that arrives after the session already moved on is rejected rather than
    // being saved against the wrong question.
    const idx: number = session.currentQuestionIndex;
    const totalQuestions: number = session.questions.length;
    if (session.status === "completed" || idx >= totalQuestions) {
      return NextResponse.json(
        { error: "This practice session is already finished.", resync: true },
        { status: 409 }
      );
    }
    const isFollowUp = Boolean(session.awaitingFollowUp);
    if (
      (typeof clientQuestionIndex === "number" && clientQuestionIndex !== idx) ||
      (typeof clientIsFollowUp === "boolean" && clientIsFollowUp !== isFollowUp)
    ) {
      return NextResponse.json(
        { error: "This answer was already received.", resync: true },
        { status: 409 }
      );
    }

    let questionText: string = session.questions[idx];
    if (isFollowUp) {
      const record = await findAnswerRecord(sessionId, idx);
      if (!record?.followUpText) {
        return NextResponse.json(
          { error: "This answer was already received.", resync: true },
          { status: 409 }
        );
      }
      questionText = record.followUpText;
    }

    // Two overlapping sends (e.g. "Send again" while the first is still waiting on the AI)
    // would both pass the checks above; only the one that claims the turn goes ahead
    if (!(await lockTurn(sessionId, idx, isFollowUp))) {
      return NextResponse.json(
        { error: "Your last answer is still being processed." },
        { status: 423 }
      );
    }
    lockedSessionId = sessionId;

    // Transcribe the audio (use live speech-to-text transcript if provided, with safe fallback)
    let transcript = "";
    if (typeof liveText === "string" && liveText.trim().length > 0) {
      // Several minutes of speech is well under this; it only stops oversized payloads
      transcript = liveText.trim().slice(0, 20_000);
    } else {
      try {
        const trResult = await transcribeAudio(audioBase64);
        transcript = trResult.text || "";
      } catch (err) {
        // Saving "no response" here would throw the answer away; free the turn so the
        // candidate can send the same recording again instead
        console.warn("[Answer API] transcribeAudio failed:", err);
        await releaseTurn(sessionId);
        lockedSessionId = null;
        return NextResponse.json(
          { error: "Transcription is unavailable right now.", retryable: true },
          { status: 503 }
        );
      }
    }

    const effectiveTrack = session.track || track || "mock-interview";
    const isIelts = effectiveTrack === "ielts-speaking";
    const ieltsDetails: any[] = isIelts && Array.isArray(session.questionDetails) ? session.questionDetails : [];

    // "Sorry, could you repeat that?", "What do you mean?", "Can I have a moment?" or silence:
    // the interviewer responds the way a person would instead of counting it as the answer.
    // After a couple of these the next reply is taken as the answer, so nobody gets stuck.
    const isLongTurn = isIelts && !isFollowUp && ieltsDetails[idx]?.kind === "cue-card";
    const repeats = typeof repeatCount === "number" && Number.isFinite(repeatCount) ? Math.max(0, repeatCount) : 0;
    if (!isLongTurn && repeats < MAX_REPEATS) {
      const heardNothing = !typed && (!transcript.trim() || transcript === "No response detected.");
      const request = heardNothing && repeats === 0 ? "repeat" : detectMetaRequest(transcript);
      if (request) {
        // An IELTS examiner may only repeat a question, not explain it; elsewhere Tota
        // repeats, then rephrases, or explains what it is asking for
        let say: string;
        if (request === "think") {
          say = pickLine("think", idx + repeats);
        } else if (isIelts) {
          say = request === "clarify" && (isFollowUp || ieltsDetails[idx]?.part === 3)
            ? (await rephraseQuestion(questionText, "rephrase", transcript)) ?? questionText
            : questionText;
        } else if (heardNothing) {
          say = `Sorry, I didn't catch that. ${questionText}`;
        } else if (request === "repeat" && repeats === 0) {
          say = `${pickLine("ack", idx)} ${questionText}`;
        } else {
          say = (await rephraseQuestion(questionText, request === "clarify" ? "clarify" : "rephrase", transcript))
            ?? `${pickLine("ack", idx + 1)} ${questionText}`;
        }
        await releaseTurn(sessionId);
        lockedSessionId = null;
        return NextResponse.json({
          repeat: true,
          request,
          say,
          transcript,
          questionIndex: idx,
          totalQuestions,
          isFollowUp,
        });
      }
    }
    if (!transcript.trim()) transcript = NO_ANSWER;

    const isConversational = CONVERSATIONAL_TRACKS.has(effectiveTrack);
    const loadHistory = async () =>
      isConversational ? formatHistory(await getAnswersForSession(sessionId)) : undefined;

    // Moves the session to the next scripted question, or marks it complete
    const advance = async (lastLineSaid: string) => {
      // The IELTS examiner keeps to time and skips questions that don't apply
      const nextIndex =
        ieltsDetails.length === totalQuestions
          ? nextIeltsIndex(ieltsDetails, await getAnswersForSession(sessionId), idx)
          : idx + 1;

      if (nextIndex >= totalQuestions) {
        await updateInterviewSession(sessionId, {
          currentQuestionIndex: nextIndex,
          awaitingFollowUp: false,
          turnLockedAt: null,
        });
        return NextResponse.json({
          transcript,
          isComplete: true,
          message: "All questions answered. Ready to generate feedback.",
        });
      }

      // Mid-role-play beats are written live so they fit what has already been said;
      // the scripted line stays as a fallback
      let nextQuestion: string = session.questions[nextIndex];
      const nextDetail = session.questionDetails?.[nextIndex];
      const updates: Record<string, any> = { currentQuestionIndex: nextIndex, awaitingFollowUp: false, turnLockedAt: null };
      if (nextDetail?.beat) {
        const result = await generateFollowUp(effectiveTrack, lastLineSaid, transcript, {
          detail: { ...nextDetail, followUpStyle: "negotiation-beat" },
          history: await loadHistory(),
        });
        if (result.followUpQuestion) {
          nextQuestion = result.followUpQuestion;
          const questions = [...session.questions];
          questions[nextIndex] = nextQuestion;
          updates.questions = questions;
        } else {
          console.warn("[Answer API] Beat generation failed, using scripted line:", result.error);
        }
      }

      await updateInterviewSession(sessionId, updates);

      // A mock interviewer acknowledges the answer before moving on, like a person would
      const transition =
        effectiveTrack === "mock-interview" && !nextDetail?.spokenPrefix
          ? interviewTransition(nextIndex, totalQuestions, nextDetail?.stage)
          : undefined;

      return NextResponse.json({
        transcript,
        nextQuestion,
        ...(transition ? { transition } : {}),
        questionIndex: nextIndex,
        totalQuestions,
        isFollowUp: false,
      });
    };

    if (isFollowUp) {
      // Follow-up answer — update existing answer record
      await updateAnswerRecord(sessionId, idx, {
        followUpTranscript: transcript,
        followUpAudioDuration: duration,
        ...(blData.eyeContactPercent !== null ? { eyeContactPercent: blData.eyeContactPercent } : {}),
        ...(blData.movementScore !== null ? { movementScore: blData.movementScore } : {}),
        ...(blTally ? { followUpBodyLanguage: blTally } : {}),
      } as any);
      return advance(questionText);
    }

    const detail = session.questionDetails?.[idx];

    // The examiner checks who you are, but your name isn't part of the test, so it isn't kept
    if (detail?.kind === "identity") {
      transcript = "";
      return advance(questionText);
    }

    let style = resolveFollowUpStyle(effectiveTrack, detail);

    let followUpQuestion: string | null = null;
    if (isIelts && detail) {
      const earlier = await getAnswersForSession(sessionId);
      const soFar = [
        ...earlier,
        { questionIndex: idx, answerTranscript: transcript, audioDuration: duration },
      ];
      const outOfTime = topicTimeIsUp(ieltsDetails, soFar, detail.group);
      if (detail.kind === "cue-card") followUpQuestion = longTurnPrompt(duration, transcript);
      // No probing once the topic's time is up, when there was no answer to probe, or when
      // the answer was already developed or this theme has had its follow-up: then the next scripted question follows
      if (outOfTime || transcript === NO_ANSWER || !needsPart3Probe(transcript, ieltsDetails, earlier, detail.group)) style = null;
    }

    if (style) {
      // Mock interviews also give the interviewer the CV and JD so it can verify claims
      const result = await generateFollowUp(effectiveTrack, questionText, transcript, {
        detail,
        history: await loadHistory(),
        ...(effectiveTrack === "mock-interview"
          ? { resumeText: session.resumeText, jobDescription: session.jobDescription }
          : {}),
      });
      if (result.followUpQuestion) {
        if (!isIelts || !isBareWhy(result.followUpQuestion)) followUpQuestion = result.followUpQuestion;
      } else {
        // Keep the conversation moving rather than stopping the session on an LLM hiccup
        console.warn("[Answer API] Follow-up generation failed, moving on:", result.error);
      }
    }

    // "Do you work, or are you a student?" decides which questions come next
    const branch = detail?.branchOpener ? (await classifyWorkStudy(transcript)) ?? detectBranch(transcript) : null;

    await createAnswerRecord({
      sessionId,
      questionIndex: idx,
      questionText,
      answerTranscript: transcript,
      audioDuration: duration,
      ...(branch ? { branch } : {}),
      ...(followUpQuestion ? { followUpText: followUpQuestion } : {}),
      ...blData,
      bodyLanguage: blTally as unknown as Record<string, unknown> | null,
      ...(typed ? { inputMode: "typed" as const } : {}),
    });

    if (!followUpQuestion) return advance(questionText);

    await updateInterviewSession(sessionId, { awaitingFollowUp: true, turnLockedAt: null });

    return NextResponse.json({
      transcript,
      followUpQuestion,
      questionIndex: idx,
      totalQuestions,
      isFollowUp: true,
    });
  } catch (error) {
    // Free the turn so the user can send again straight away; the lock's staleness
    // timeout covers the case where this release fails too
    if (lockedSessionId) {
      await releaseTurn(lockedSessionId).catch((e) => console.error("[/api/interview/answer] Lock release failed:", e));
    }
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/interview/answer] Error:", error);
    return NextResponse.json(
      { error: `Failed to process answer: ${errMsg}` },
      { status: 500 }
    );
  }
}
