/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { getPromptLabel } from "@/components/FeedbackCard";
import { answerScore as scoreOfAnswer, overallScore, stickyNotes } from "@/lib/reportScore";
import ShareReport from "@/components/ShareReport";
import { BodyLanguageReportCard } from "@/components/BodyLanguageReport";
import { AnswerRow, KeepDoing, ScoreCard, TopFixCard, type ScoreStat } from "@/components/report/ReportParts";
import type { TopFix } from "@/lib/ai/reportText";
import { friendlyError, requestErrorFrom } from "@/lib/friendlyError";
import { IIeltsBands, IPerAnswerFeedback } from "@/lib/models/FeedbackReport";

interface ReportData {
  session: {
    sessionId: string;
    jobDescription: string;
    resumeText: string;
    questions: string[];
    questionDetails?: any[];
    track?: string;
    mockTest?: number | null;
    realTest?: boolean;
    status: string;
    createdAt: string;
  };
  answers: {
    questionIndex: number;
    questionText: string;
    answerTranscript: string;
    audioDuration: number;
    followUpText: string | null;
    followUpTranscript: string | null;
    followUpAudioDuration: number | null;
    timestamp: string;
  }[];
  report: {
    perAnswerFeedback: IPerAnswerFeedback[];
    totalFillerWordCount: number;
    avgPace: number;
    overallSummary: string;
    headline?: string | null;
    topFix?: TopFix | null;
    overallBand?: number;
    ieltsBands?: IIeltsBands | null;
    avgEyeContactPercent?: number | null;
    overallMovementScore?: "low" | "moderate" | "high" | null;
    bodyLanguageReport?: any;
    shareId?: string | null;
  } | null;
}

const IELTS_CRITERIA = [
  { label: "Fluency", key: "fluencyCoherence" },
  { label: "Vocabulary", key: "lexicalResource" },
  { label: "Grammar", key: "grammaticalRange" },
  { label: "Pronunciation", key: "pronunciation" },
] as const;

function scoreCaption(ratio: number) {
  if (ratio >= 0.8) return "Strong all round.";
  if (ratio >= 0.65) return "Solid, with a few gaps to close.";
  if (ratio >= 0.5) return "Getting there. Some answers need work.";
  return "Plenty to work on. Keep practising.";
}

export default function ReportPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = params.sessionId as string;
  // Someone who took a free session without an account
  const isGuest = useSession().status === "unauthenticated";

  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const res = await fetch(`/api/interview/${sessionId}`);
        if (!res.ok) throw await requestErrorFrom(res);
        setData(await res.json());
      } catch (err) {
        setError(friendlyError("load-report", err));
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [sessionId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4 glass-card p-8 rounded-3xl border border-line">
          <svg className="animate-spin h-10 w-10 text-moss" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-ink/80 text-sm font-semibold">Loading your report…</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-lg mx-auto mt-12 px-4">
        <div className="glass-card border border-beak/30 rounded-3xl p-8 text-center space-y-4">
          <p className="text-ink font-medium">{error || "We can't find this report. The practice session may have expired."}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-moss hover:bg-moss-deep text-cream text-sm font-semibold transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => router.push("/mock-interview")}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-cream border border-line text-ink text-sm font-semibold transition-colors"
            >
              Start a new one
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Empty state: the session exists but nothing has been answered yet
  if (!data.report && data.answers.length === 0) {
    return (
      <div className="max-w-lg mx-auto mt-12 px-4">
        <div className="rounded-3xl bg-paper border border-line p-8 text-center space-y-4">
          <h1 className="font-serif text-4xl text-ink">No answers yet</h1>
          <p className="text-sm text-stone-muted">Answer at least one question to get feedback.</p>
          <button
            onClick={() => router.push(`/interview/${sessionId}`)}
            className="px-5 py-2.5 rounded-xl bg-moss hover:bg-moss-deep text-cream text-sm font-semibold transition-colors"
          >
            Back to practice
          </button>
        </div>
      </div>
    );
  }

  const { report, answers } = data;
  const track = data.session.track;
  const isIelts = track === "ielts-speaking";
  const isDebate = track === "debate-practice";
  const isCommBuilder = track === "communication-builder";
  const isNegotiation = track === "negotiation-practice";
  const details = data.session.questionDetails || [];
  const ieltsParts = isIelts ? Array.from(new Set(details.map((d: any) => d?.part).filter((p: any) => typeof p === "number"))) : [];
  const onlyPart = ieltsParts.length === 1 ? ieltsParts[0] : null;

  const context = isDebate ? details[0]?.motion : isNegotiation ? details[0]?.scenarioTitle : null;

  // Back to the same practice test, where earlier attempts are listed
  const practiceAgainUrl = !isIelts ? "/mock-interview" : data.session.mockTest ? `/ielts/${data.session.mockTest}` : "/ielts";

  const header = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push(practiceAgainUrl)}
          className="inline-flex items-center gap-1.5 text-sm text-stone-muted hover:text-ink transition-colors"
        >
          {isIelts ? "← Practise IELTS Speaking again" : "← Start a new interview"}
        </button>
        <span className="text-xs text-stone-soft">
          {data.session.realTest ? "Real test" : data.session.mockTest ? `Practice Test ${data.session.mockTest}` : `Session ${sessionId.slice(0, 8)}`}
        </span>
      </div>
      <h1 className="pt-2 font-serif text-4xl font-normal leading-tight text-ink sm:text-5xl">
        {isIelts
          ? onlyPart
            ? `Your Part ${onlyPart} report`
            : data.session.realTest
            ? "Your real test report"
            : "Your Speaking report"
          : isDebate
          ? "Your debate report"
          : isNegotiation
          ? "Your negotiation report"
          : isCommBuilder
          ? "Your communication report"
          : "Your interview report"}
      </h1>
      {context && <p className="max-w-[60ch] text-[15px] leading-relaxed text-stone-muted">{context}</p>}
    </div>
  );

  if (!report) {
    // Feedback isn't ready yet, so just show what was said
    return (
      <div className="max-w-3xl mx-auto space-y-8 px-4 sm:px-6 pt-10 sm:pt-14 pb-16">
        {header}
        <div className="glass-card rounded-3xl px-5 sm:px-6">
          {answers.map((answer, idx) => (
            <div key={idx} className="space-y-2 border-t border-line py-4 first:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink">
                  {idx + 1}. {answer.questionText}
                </p>
                <span className="text-xs font-mono text-stone-muted">{answer.audioDuration}s</span>
              </div>
              <p className="text-sm text-ink/80 leading-relaxed">{answer.answerTranscript}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const feedback = report.perAnswerFeedback;
  const maxScore = isIelts ? 9 : 10;
  const answerScore = (fb: IPerAnswerFeedback): number | null => scoreOfAnswer(fb, isIelts);
  // Typed-answer sessions have no voice, so there is no pace or filler words to show
  const allTyped = feedback.length > 0 && feedback.every((f) => f.inputMode === "typed");
  // Shared with the progress chart so both always show the same number
  const overall = overallScore(report, isIelts);
  // Shared with the public scorecard so it quotes the same notes
  const { keepDoing, workOnNext } = stickyNotes(report, isIelts);
  // Older reports have no top fix, so they show the advice from the weakest answer
  const topFix = report.topFix ?? (workOnNext[0] ? { title: workOnNext[0], why: "", tip: "" } : null);

  const labelFor = (i: number) => {
    // IELTS sessions skip some questions, so each answer carries its own position
    const raw = getPromptLabel(i + 1, track, details[feedback[i]?.questionIndex ?? i]);
    return isIelts && raw ? raw.split(" · ").slice(0, 2).join(" · ") : raw || undefined;
  };

  const fillers = report.totalFillerWordCount;
  const paceNote = report.avgPace > 160 ? "a little fast" : report.avgPace < 120 ? "a little slow" : "steady";
  const stats: ScoreStat[] = isIelts
    ? IELTS_CRITERIA.map(({ label, key }) => {
        const vals = feedback.map((f) => f[key]).filter((v): v is number => typeof v === "number");
        const band =
          report.ieltsBands?.[key] ??
          (vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 2) / 2 : null);
        if (band === null) return { label, ratio: null, text: "Not scored" };
        // Estimated from the transcript alone, so it doesn't get a bar like the others
        if (key === "pronunciation") return { label, ratio: null, text: `${band}, a rough guide only` };
        return { label, ratio: band / 9, text: String(band) };
      })
    : [
        {
          label: "Answers",
          ratio: overall === null ? null : overall / 10,
          text: overall === null ? "Not scored" : `${overall} out of 10`,
        },
        ...(allTyped
          ? [{ label: "Delivery", ratio: null, text: "Not scored, because you typed" }]
          : [
              ...(report.avgPace > 0
                ? [
                    {
                      label: "Pace",
                      // Full between 120 and 160 words a minute, shorter the further outside it goes
                      ratio: 1 - Math.min(0.9, Math.max(0, 120 - report.avgPace, report.avgPace - 160) / 60),
                      text: `${report.avgPace} words a minute, ${paceNote}`,
                    },
                  ]
                : []),
              {
                label: "Filler words",
                ratio: 1 - Math.min(0.9, Math.max(0, fillers - 5) / 20),
                text: `${fillers}, ${fillers <= 5 ? "nice and clean" : "a little high"}`,
              },
            ]),
      ];
  const ieltsNote = [
    report.avgPace > 0 &&
      `You spoke at ${report.avgPace} words a minute and used ${fillers} filler word${fillers === 1 ? "" : "s"}.`,
    onlyPart && `This band is for Part ${onlyPart} alone; the real test scores all three parts together.`,
    "This is a practice estimate, not an official IELTS score. Parrot is not affiliated with the IELTS partners.",
  ]
    .filter(Boolean)
    .join(" ");

  const hasOldBodyLanguage = typeof report.avgEyeContactPercent === "number" || !!report.overallMovementScore;
  // Open the weakest answer first: that's where the most useful feedback is
  const scores = feedback.map((fb) => answerScore(fb) ?? 0);
  const weakest = scores.indexOf(Math.min(...scores));

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      {header}
      {isGuest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-5 py-4">
          <p className="text-sm text-ink">
            Sign in to save this report to your account and {isIelts ? "take the full practice tests" : "take more interviews"}.
          </p>
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: `/report/${sessionId}` })}
            className="rounded-xl bg-moss px-4 py-2 text-sm font-semibold text-cream hover:bg-moss-deep"
          >
            Sign in with Google
          </button>
        </div>
      )}

      <ScoreCard
        score={overall}
        max={maxScore}
        unit={isIelts ? "estimated band" : "out of 10"}
        headline={report.headline || (overall === null ? "Here’s how you did" : scoreCaption(overall / maxScore))}
        summary={report.overallSummary}
        stats={stats}
        note={isIelts ? ieltsNote : undefined}
      />
      {topFix && <TopFixCard fix={topFix} />}
      {keepDoing.length > 0 && <KeepDoing items={keepDoing} />}

      <section className="rounded-2xl border border-line bg-white px-5 pb-1 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold text-ink">Your answers</h2>
        <p className="text-sm text-stone-muted">Open one to see what you said beside a better version.</p>
        <div className="mt-3">
          {feedback.map((fb, i) => (
            <AnswerRow
              key={i}
              number={i + 1}
              label={labelFor(i)}
              feedback={fb}
              score={answerScore(fb)}
              max={maxScore}
              startOpen={i === weakest}
              betterTitle={isIelts ? "A band 8 version" : "Try it like this"}
              showStar={track === "mock-interview"}
              showCamera={!isIelts}
              ownStory={track === "mock-interview" || isCommBuilder}
            />
          ))}
        </div>
      </section>

      {/* IELTS is marked on speech alone, so it has no camera review */}
      {isIelts ? null : report.bodyLanguageReport ? (
        <details>
          <summary className="cursor-pointer rounded-2xl border border-line bg-white px-5 py-4 font-semibold text-ink hover:bg-paper sm:px-6">
            Eye contact and body language
          </summary>
          <div className="mt-3">
            <BodyLanguageReportCard
              report={report.bodyLanguageReport}
              perQuestion={feedback
                .map((f: any, i: number) => ({ q: i + 1, label: labelFor(i), data: f.bodyLanguage }))
                .filter((row: any) => row.data)}
            />
          </div>
        </details>
      ) : hasOldBodyLanguage ? (
        // Older sessions only stored average eye contact and head movement
        <div className="grid grid-cols-2 gap-3">
          {typeof report.avgEyeContactPercent === "number" && (
            <Stat
              label="Eye contact"
              value={`${report.avgEyeContactPercent}%`}
              color={report.avgEyeContactPercent >= 70 ? "text-moss" : report.avgEyeContactPercent >= 50 ? "text-amber-800" : "text-beak-deep"}
            />
          )}
          {report.overallMovementScore && (
            <Stat
              label="Head movement"
              value={report.overallMovementScore}
              color={report.overallMovementScore === "high" ? "text-amber-800" : "text-ink"}
            />
          )}
        </div>
      ) : (
        <p className="text-center text-sm text-stone-muted">
          Turn on your camera next time to get feedback on eye contact and posture.
        </p>
      )}

      <div className="flex flex-col items-center gap-4 pt-4">
        <button
          onClick={() => router.push(practiceAgainUrl)}
          className="rounded-2xl bg-moss px-6 py-3.5 text-[15px] font-semibold text-cream transition-colors hover:bg-moss-deep"
        >
          Practice again
        </button>
        {!isGuest && <ShareReport sessionId={sessionId} initialShareId={report.shareId ?? null} />}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, color = "text-ink" }: { label: string; value: string; hint?: string; color?: string }) {
  return (
    <div className="glass-card rounded-2xl p-3 sm:p-4">
      <p className="text-xs text-stone-muted">{label}</p>
      <p className={`font-serif text-2xl sm:text-3xl whitespace-nowrap capitalize ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-stone-soft">{hint}</p>}
    </div>
  );
}
