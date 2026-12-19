"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { friendlyError, requestErrorFrom } from "@/lib/friendlyError";
import { OUT_OF_CREDITS_URL } from "@/lib/useLaunchTrack";
import type { RealTestAccess } from "@/lib/billing/credits";
import type { IeltsAttempt } from "@/lib/store";

const PARTS = [
  ["Part 1", "6 questions about you", "4–5 min"],
  ["Part 2", "Topic card and a short talk", "3–4 min"],
  ["Part 3", "7 discussion questions", "4–5 min"],
];

const CONDITIONS = [
  "New random questions every time",
  "You hear each question, as in the exam",
  "Full screen, and Tota keeps the time",
];

/** How many past real tests show before "Show all". */
const RECENT = 3;

/** The real test: random questions under test conditions, with past results underneath. */
export default function RealTestPanel({
  signedIn,
  access,
  attempts,
}: {
  /** Null while we find out who is here. */
  signedIn: boolean | null;
  access: RealTestAccess | null;
  /** This user's real tests, newest first. */
  attempts: IeltsAttempt[];
}) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  const open = attempts.find((a) => a.status === "in_progress");
  const finished = attempts.filter((a) => a.status === "completed");

  const start = async () => {
    if (signedIn === false) {
      signIn("google", { callbackUrl: "/ielts" });
      return;
    }
    if (open) {
      router.push(`/interview/${open.sessionId}`);
      return;
    }
    if (access === "buy") {
      router.push("/pricing");
      return;
    }
    setStarting(true);
    setError("");
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: "ielts-speaking", realTest: true }),
      });
      if (res.status === 402) {
        router.push(OUT_OF_CREDITS_URL);
        return;
      }
      if (!res.ok) throw await requestErrorFrom(res);
      router.push(`/interview/${(await res.json()).sessionId}`);
    } catch (err) {
      setError(friendlyError("start-track", err));
      setStarting(false);
    }
  };

  const [label, note] = starting
    ? ["Starting…", ""]
    : signedIn === null
    ? ["Start real test", ""]
    : signedIn === false
    ? ["Sign in to start", "Your first real test is free."]
    : open
    ? ["Continue real test", "You have one in progress."]
    : access === "free"
    ? ["Start real test", "Your first real test is free."]
    : access === "buy"
    ? ["Get more real tests", "You’ve taken your free one. A session pack gives you more."]
    : ["Start real test", "Uses one of your sessions."];

  return (
    <section aria-labelledby="real-test" className="overflow-hidden rounded-3xl bg-moss-deep text-cream">
      <div className="p-6 sm:p-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="real-test" className="font-serif text-4xl font-normal leading-tight">
            Real test
          </h2>
          <span className="text-sm text-cream/80">11–14 min</span>
        </div>
        <p className="mt-1.5 text-[15px] leading-relaxed text-cream/85">Exam conditions, with an estimated band at the end.</p>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
          <ol className="divide-y divide-cream/15 border-y border-cream/15">
            {PARTS.map(([part, what, time]) => (
              <li key={part} className="flex items-center gap-3 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{part}</span>
                  <span className="block text-cream/80">{what}</span>
                </span>
                <span className="shrink-0 text-cream/80">{time}</span>
              </li>
            ))}
          </ol>
          <ul className="space-y-2.5 text-sm text-cream/90">
            {CONDITIONS.map((c) => (
              <li key={c} className="flex gap-2.5">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-tealbird-light" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                  <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {c}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={start}
          disabled={starting || signedIn === null}
          className="mt-6 w-full rounded-2xl bg-cream px-6 py-4 text-base font-semibold text-moss-deep transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {label}
        </button>
        <p className="mt-2.5 min-h-[1.25rem] text-center text-sm text-cream/80">{note}</p>
        {error && (
          <p role="alert" className="mt-2 rounded-xl bg-beak-soft px-4 py-3 text-sm text-ink">
            {error}
          </p>
        )}
      </div>

      {finished.length > 0 && (
        <div className="border-t border-cream/15 px-6 py-5 sm:px-7">
          <h3 className="text-sm font-semibold">Your real test scores</h3>
          <ul className="mt-2 divide-y divide-cream/15">
            {(showAll ? finished : finished.slice(0, RECENT)).map((a) => (
              <li key={a.sessionId} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="w-20 shrink-0 font-semibold">{a.band === null ? "Not scored" : `Band ${a.band}`}</span>
                <span className="min-w-0 flex-1 text-cream/80">
                  {new Date(a.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                </span>
                <Link href={`/report/${a.sessionId}`} className="shrink-0 font-semibold underline underline-offset-4 hover:text-white">
                  Review
                </Link>
              </li>
            ))}
          </ul>
          {!showAll && finished.length > RECENT && (
            <button type="button" onClick={() => setShowAll(true)} className="mt-1 text-sm text-cream/80 underline underline-offset-4 hover:text-white">
              Show all {finished.length}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
