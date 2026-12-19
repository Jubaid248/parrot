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
  ["Part 1", "6 questions", "4–5 min"],
  ["Part 2", "Topic card", "3–4 min"],
  ["Part 3", "7 questions", "4–5 min"],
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
    ? ["Start test", ""]
    : signedIn === false
    ? ["Sign in to start", "First test free"]
    : open
    ? ["Continue test", ""]
    : access === "free"
    ? ["Start test", "First test free"]
    : access === "buy"
    ? ["Get more tests", "Free test used"]
    : ["Start test", "Uses 1 session"];

  return (
    <section aria-labelledby="real-test" className="overflow-hidden rounded-3xl bg-moss-deep text-cream">
      <div className="p-6 sm:p-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="real-test" className="font-serif text-4xl font-normal leading-tight">
            Real test
          </h2>
          <span className="text-sm text-cream/80">11–14 min</span>
        </div>
        <ol className="mt-5 divide-y divide-cream/15 border-y border-cream/15">
          {PARTS.map(([part, what, time]) => (
            <li key={part} className="flex items-baseline gap-3 py-3 text-sm">
              <span className="shrink-0 font-semibold">{part}</span>
              <span className="min-w-0 flex-1 text-cream/80">{what}</span>
              <span className="shrink-0 text-cream/80">{time}</span>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={start}
          disabled={starting || signedIn === null}
          className="mt-6 w-full rounded-2xl bg-cream px-6 py-4 text-base font-semibold text-moss-deep transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {label}
        </button>
        {note && <p className="mt-2.5 text-center text-sm text-cream/80">{note}</p>}
        {error && (
          <p role="alert" className="mt-2 rounded-xl bg-beak-soft px-4 py-3 text-sm text-ink">
            {error}
          </p>
        )}
      </div>

      {finished.length > 0 && (
        <div className="border-t border-cream/15 px-6 py-5 sm:px-7">
          <h3 className="text-sm font-semibold">Past scores</h3>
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
