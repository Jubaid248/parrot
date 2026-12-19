"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { friendlyError, requestErrorFrom, RequestError } from "@/lib/friendlyError";
import { GUEST_TEST, testTitle } from "@/lib/config/ieltsTestList";
import { choiceLabel, choiceOf, fetchIeltsHistory, latestAttempt, type IeltsChoice } from "@/lib/ielts/attempts";
import { OUT_OF_CREDITS_URL } from "@/lib/useLaunchTrack";
import type { IeltsAttempt } from "@/lib/store";

const CHOICES: { value: IeltsChoice; time: string; detail: string }[] = [
  { value: "full", time: "11–14 min", detail: "One after the other, at your own pace" },
  { value: 1, time: "4–5 min", detail: "6 short questions about you and everyday topics" },
  { value: 2, time: "3–4 min", detail: "A topic card, one minute to prepare, up to two to talk" },
  { value: 3, time: "4–5 min", detail: "7 wider questions that need longer answers" },
];

/** One numbered test: start all of it or one part, and look back at earlier attempts. */
export default function IeltsTestDetail({ number, name }: { number: number; name: string }) {
  const router = useRouter();
  // Null until we know who is here and what they've done
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<IeltsAttempt[]>([]);
  const [choice, setChoice] = useState<IeltsChoice>("full");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await fetchIeltsHistory();
      const mine = data.attempts.filter((a) => a.test === number);
      setAttempts(mine);
      setSignedIn(data.signedIn);
      // Guests get the parts of one test, so open on the next one they haven't taken
      if (!data.signedIn && number === GUEST_TEST) {
        setChoice(([1, 2, 3] as const).find((p) => latestAttempt(mine, number, p)?.status !== "completed") ?? "full");
      }
    } catch (err) {
      console.error("[ielts]", err);
      setError("We couldn't load this test. Refresh the page to try again.");
    }
  }, [number]);

  useEffect(() => {
    load();
  }, [load]);

  const isGuest = signedIn === false;
  const current = latestAttempt(attempts, number, choice);
  const what = choice === "full" ? "all three parts" : `Part ${choice}`;
  // Guests take each part of one test once; everything else needs an account
  const needsSignIn = isGuest && (number !== GUEST_TEST || choice === "full" || current?.status === "completed");
  const finished = attempts.filter((a) => a.status === "completed");

  const start = async () => {
    if (needsSignIn) {
      signIn("google", { callbackUrl: `/ielts/${number}` });
      return;
    }
    if (current?.status === "in_progress") {
      router.push(`/interview/${current.sessionId}`);
      return;
    }
    setStarting(true);
    setError("");
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: "ielts-speaking", test: number, ...(choice === "full" ? {} : { part: choice }) }),
      });
      if (res.status === 402) {
        router.push(OUT_OF_CREDITS_URL);
        return;
      }
      if (!res.ok) throw await requestErrorFrom(res);
      const data = await res.json();

      localStorage.setItem("currentSessionId", data.sessionId);
      const history = JSON.parse(localStorage.getItem("sessionHistory") || "[]");
      history.unshift({
        sessionId: data.sessionId,
        createdAt: new Date().toISOString(),
        status: "in_progress",
        track: "ielts-speaking",
      });
      localStorage.setItem("sessionHistory", JSON.stringify(history));

      router.push(`/interview/${data.sessionId}`);
    } catch (err) {
      // The free part was already used, e.g. in another tab
      if (err instanceof RequestError && err.status === 403) {
        setError(err.message);
        load();
      } else {
        setError(friendlyError("start-track", err));
      }
      setStarting(false);
    }
  };

  const buttonLabel = starting
    ? "Starting…"
    : needsSignIn
    ? "Sign in with Google to continue"
    : current?.status === "in_progress"
    ? `Continue ${what}`
    : current
    ? `Take ${what} again`
    : `Start ${what}`;

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <Link href="/ielts" className="text-sm text-stone-muted hover:text-ink">
        ← All tests
      </Link>
      <h1 className="mt-4 font-serif text-5xl font-normal leading-tight text-ink">{testTitle(number)}</h1>
      <p className="mt-1 text-lg text-stone-muted">Practice test: {name}</p>

      <fieldset className="mt-6" disabled={starting || signedIn === null}>
        <legend className="mb-2 text-sm font-semibold text-ink">What to practise</legend>
        <div className="overflow-hidden rounded-3xl border border-line bg-white">
          {CHOICES.map((c) => (
            <label
              key={c.value}
              className={`flex cursor-pointer items-center gap-4 border-b border-line px-5 py-4 transition-colors last:border-b-0 focus-within:bg-cream ${
                choice === c.value ? "bg-moss/5" : "hover:bg-cream"
              }`}
            >
              <input
                type="radio"
                name="ielts-choice"
                checked={choice === c.value}
                onChange={() => setChoice(c.value)}
                className="h-4 w-4 shrink-0 accent-moss"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{choiceLabel(c.value)}</span>
                <span className="block text-sm text-stone-muted">{c.detail}</span>
              </span>
              <span className="shrink-0 text-right text-sm text-stone-muted">
                {latestAttempt(attempts, number, c.value)?.status === "in_progress"
                  ? "In progress"
                  : isGuest && number === GUEST_TEST && c.value === "full"
                  ? "Needs sign-in"
                  : c.time}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={start}
        disabled={starting || signedIn === null}
        className="mt-5 w-full rounded-2xl bg-moss px-6 py-4 text-base font-semibold text-cream transition-colors hover:bg-moss-deep disabled:cursor-not-allowed disabled:opacity-60"
      >
        {buttonLabel}
      </button>
      {signedIn && current?.status !== "in_progress" && (
        <p className="mt-2 text-center text-xs text-stone-muted">
          Uses one of your practice sessions. You can take a test as many times as you like.
        </p>
      )}

      {finished.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-ink">Your past scores</h2>
          <ul className="mt-2 divide-y divide-line rounded-3xl border border-line bg-white">
            {finished.map((a) => (
              <li key={a.sessionId} className="flex items-center gap-4 px-5 py-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{choiceLabel(choiceOf(a))}</span>
                  <span className="block text-sm text-stone-muted">
                    {new Date(a.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </span>
                <span className="font-semibold text-moss">{a.band === null ? "Not scored" : `Band ${a.band}`}</span>
                <Link
                  href={`/report/${a.sessionId}`}
                  className="shrink-0 rounded-xl border border-line bg-white px-3 py-1.5 text-sm text-ink hover:bg-cream"
                >
                  Review
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-muted">Scores and reviews are kept for 90 days.</p>
        </section>
      )}
    </div>
  );
}
