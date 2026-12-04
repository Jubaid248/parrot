"use client";

import { useCallback, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import AudioRecorder from "@/components/AudioRecorder";
import { useQuestionSpeech } from "@/lib/speech/useQuestionSpeech";
import { GUEST_MAX_SECONDS, guestQuestionsOf, type GuestKind, type GuestQuestion } from "@/lib/config/guestQuestions";

type Feedback = { score: number; scale: "band" | "outOf10"; strengths: string[]; fixes: string[] };
type Phase = "ready" | "sending" | "done";

const KINDS: [GuestKind, string, string][] = [
  ["ielts", "IELTS Speaking", "A Part 1 question, like the start of the real test"],
  ["interview", "Job interview", "A common question interviewers ask"],
];

function randomQuestion(kind: GuestKind, notId?: string): GuestQuestion {
  const pool = guestQuestionsOf(kind).filter((q) => q.id !== notId);
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function TryPage() {
  const { status } = useSession();
  const [kind, setKind] = useState<GuestKind>("ielts");
  // Picked after mount so the server and browser render the same first question
  const [question, setQuestion] = useState<GuestQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [recorderKey, setRecorderKey] = useState(0);
  const speech = useQuestionSpeech({ preferBritish: kind === "ielts" });

  useEffect(() => {
    setQuestion(randomQuestion(kind));
  }, [kind]);

  const reset = (next?: GuestQuestion) => {
    speech.stop();
    setPhase("ready");
    setError("");
    setTranscript("");
    setFeedback(null);
    setRecorderKey((k) => k + 1);
    if (next) setQuestion(next);
  };

  const onRecordingComplete = useCallback(
    async (audioBase64: string, _duration: number, liveText?: string) => {
      if (!question) return;
      setPhase("sending");
      setError("");
      try {
        const res = await fetch("/api/guest/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Live captions make the audio unnecessary, so it is only sent as a fallback
          body: JSON.stringify(liveText?.trim() ? { questionId: question.id, liveText } : { questionId: question.id, audioBase64 }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Something went wrong. Try again in a moment.");
          if (data.transcript) setTranscript(data.transcript);
          setPhase("ready");
          setRecorderKey((k) => k + 1);
          return;
        }
        setTranscript(data.transcript);
        setFeedback(data.feedback);
        setPhase("done");
      } catch {
        setError(navigator.onLine === false ? "You seem to be offline. Check your connection, then try again." : "Something went wrong. Try again in a moment.");
        setPhase("ready");
        setRecorderKey((k) => k + 1);
      }
    },
    [question]
  );

  const fullPath = kind === "ielts" ? "/ielts" : "/mock-interview";
  const signedIn = status === "authenticated";

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header className="space-y-3">
        <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss">Free try · no sign-in</p>
        <h1 className="font-serif text-5xl leading-[1.02] text-ink">Answer one question out loud.</h1>
        <p className="text-[15px] leading-relaxed text-stone-muted">
          Tota asks, you answer for up to {GUEST_MAX_SECONDS} seconds, and you get quick feedback. Nothing is saved.
        </p>
      </header>

      {phase !== "done" && (
        <div role="radiogroup" aria-label="Kind of question" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {KINDS.map(([k, title, sub]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              disabled={phase === "sending"}
              onClick={() => {
                if (k !== kind) {
                  setKind(k);
                  reset();
                }
              }}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                kind === k ? "border-moss bg-moss/5" : "border-line bg-paper hover:border-moss/40"
              }`}
            >
              <span className="block font-semibold text-ink">{title}</span>
              <span className="block text-sm text-stone-muted">{sub}</span>
            </button>
          ))}
        </div>
      )}

      <section className="space-y-6 rounded-3xl border border-line bg-paper p-5 sm:p-8">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono uppercase tracking-[0.14em] text-stone-muted">Tota asks</span>
            <div className="flex items-center gap-3 text-sm">
              {speech.supported && question && (
                <button
                  type="button"
                  onClick={() => speech.speak(question.text, true)}
                  disabled={phase === "sending"}
                  className="font-semibold text-moss hover:text-moss-deep disabled:opacity-50"
                >
                  {speech.isSpeaking ? "Speaking…" : "▶ Hear it"}
                </button>
              )}
              {phase === "ready" && question && (
                <button type="button" onClick={() => reset(randomQuestion(kind, question.id))} className="text-stone-muted hover:text-ink">
                  Another question
                </button>
              )}
            </div>
          </div>
          <p className="min-h-[3.5rem] font-serif text-2xl leading-snug text-ink sm:text-3xl" aria-live="polite">
            {question ? `“${question.text}”` : " "}
          </p>
        </div>

        {phase !== "done" && (
          <>
            <AudioRecorder
              key={recorderKey}
              mode="practice"
              maxSeconds={GUEST_MAX_SECONDS}
              disabled={phase === "sending" || !question}
              partnerSpeaking={speech.isSpeaking}
              onStartRecording={() => speech.stop()}
              onRecordingComplete={onRecordingComplete}
            />
            {phase === "sending" && (
              <p className="text-center text-sm font-semibold text-moss" role="status">
                Tota is listening back to your answer…
              </p>
            )}
          </>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
            {error}
          </p>
        )}

        {phase === "done" && feedback && (
          <div className="space-y-5">
            <div className="flex items-end gap-3">
              <span className="font-serif text-6xl leading-none text-moss">{feedback.score}</span>
              <span className="pb-1 text-sm text-stone-muted">
                {feedback.scale === "band" ? "rough band estimate from one answer" : "out of 10, from one answer"}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-moss/15 bg-moss/5 p-4">
                <p className="text-xs font-semibold text-moss">What worked</p>
                <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-ink/85">
                  {feedback.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2 rounded-2xl border border-beak/20 bg-beak-soft/60 p-4">
                <p className="text-xs font-semibold text-beak-deep">Try next time</p>
                <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-ink/85">
                  {feedback.fixes.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
            {transcript && (
              <details className="rounded-2xl border border-line bg-white px-4 py-3 text-sm">
                <summary className="cursor-pointer font-semibold text-ink">What Tota heard</summary>
                <p className="mt-2 leading-relaxed text-stone-muted">{transcript}</p>
              </details>
            )}
            {kind === "ielts" && (
              <p className="text-xs text-stone-muted">
                A practice estimate from one short answer, not an official IELTS result. Pronunciation isn&apos;t scored here.
              </p>
            )}
          </div>
        )}
      </section>

      {phase === "done" && (
        <section className="space-y-4 rounded-3xl bg-moss-deep px-6 py-8 text-cream sm:px-8">
          <h2 className="font-serif text-3xl leading-tight">
            {kind === "ielts" ? "Ready for the full Speaking test?" : "Ready for a full mock interview?"}
          </h2>
          <p className="text-sm text-cream/75">
            {kind === "ielts"
              ? "Parts 1, 2 and 3 with real timing, a band for each criterion, and your progress saved over time."
              : "Questions built from your resume and the job, follow-ups when an answer is thin, and a full report you can keep."}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => (signedIn ? (window.location.href = fullPath) : signIn("google", { callbackUrl: fullPath }))}
              className="rounded-xl bg-cream px-6 py-3 font-semibold text-moss-deep hover:translate-y-[1px]"
            >
              {signedIn ? "Start the full practice" : "Sign in with Google, free"}
            </button>
            <button
              type="button"
              onClick={() => reset(randomQuestion(kind, question?.id))}
              className="rounded-xl border border-cream/30 px-5 py-3 font-semibold text-cream hover:bg-cream/10"
            >
              Try another question
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
