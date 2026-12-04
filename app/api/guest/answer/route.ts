import { NextResponse } from "next/server";
import { guestQuestionById } from "@/lib/config/guestQuestions";
import { generateGuestFeedback } from "@/lib/ai/llm";
import { transcribeAudio } from "@/lib/ai/transcribe";
import { clientIp, guestRateLimit } from "@/lib/rateLimit";

export const maxDuration = 45;

const MAX_TRANSCRIPT_CHARS = 3000;
// 90 seconds at 32 kbps is about 480k base64 characters; this leaves headroom, nothing more
const MAX_AUDIO_BASE64_CHARS = 700_000;
const MIN_WORDS = 5;

/**
 * The no-sign-in trial: one answer to a fixed question, short feedback back.
 * Nothing is stored. Limited per IP per day and across all guests.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const question = guestQuestionById(body?.questionId);
    if (!question) return NextResponse.json({ error: "Pick one of the trial questions." }, { status: 400 });

    const liveText = typeof body?.liveText === "string" ? body.liveText.trim().slice(0, MAX_TRANSCRIPT_CHARS) : "";
    const audioBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64 : "";
    if (!liveText && !audioBase64) return NextResponse.json({ error: "No answer was recorded." }, { status: 400 });
    if (!liveText && audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
      return NextResponse.json({ error: "That recording is too long. Keep trial answers under 90 seconds." }, { status: 413 });
    }

    const tooShort = (text: string) => text.split(/\s+/).filter(Boolean).length < MIN_WORDS;
    const tooShortResponse = (text: string) =>
      NextResponse.json(
        { error: "We only caught a few words. Check your microphone and answer in a few full sentences.", transcript: text },
        { status: 422 }
      );
    // A live-caption answer that is clearly too short costs nothing to reject, so it doesn't use up a try
    if (liveText && tooShort(liveText)) return tooShortResponse(liveText);

    // Checked after validation, so a malformed request doesn't use up a try
    const limited = await guestRateLimit(clientIp(req.headers));
    if (limited) return limited;

    let transcript = liveText;
    if (!transcript) {
      try {
        transcript = (await transcribeAudio(audioBase64)).text.slice(0, MAX_TRANSCRIPT_CHARS);
      } catch (err) {
        console.warn("[/api/guest/answer] Transcription failed:", err);
        return NextResponse.json({ error: "We couldn't hear that recording. Try again in a moment." }, { status: 503 });
      }
    }

    if (tooShort(transcript)) return tooShortResponse(transcript);

    const feedback = await generateGuestFeedback(question.kind, question.text, transcript);
    if (!feedback) {
      return NextResponse.json({ error: "Tota is busy right now. Try again in a moment." }, { status: 503 });
    }
    return NextResponse.json({ transcript, feedback });
  } catch (error) {
    console.error("[/api/guest/answer] Error:", error);
    return NextResponse.json({ error: "Something went wrong. Try again in a moment." }, { status: 500 });
  }
}
