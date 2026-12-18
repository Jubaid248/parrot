"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { friendlyError, requestErrorFrom, RequestError } from "@/lib/friendlyError";
import { GUEST_TEST, IELTS_TEST_COUNT } from "@/lib/config/ieltsMockTests";
import { OUT_OF_CREDITS_URL } from "@/lib/useLaunchTrack";
import type { IeltsAttempt } from "@/lib/store";

type Choice = "full" | 1 | 2 | 3;

const CHOICES: { value: Choice; label: string; time: string; detail: string }[] = [
  { value: "full", label: "Full test", time: "11–14 min", detail: "All three parts in order, like test day" },
  { value: 1, label: "Part 1", time: "4–5 min", detail: "Short questions about you and everyday topics" },
  { value: 2, label: "Part 2", time: "3–4 min", detail: "A topic card, one minute to prepare, up to two to talk" },
  { value: 3, label: "Part 3", time: "4–5 min", detail: "A discussion of wider, more abstract questions" },
];

const TEST_NUMBERS = Array.from({ length: IELTS_TEST_COUNT }, (_, i) => i + 1);

const choiceOf = (a: IeltsAttempt): Choice => (a.parts.length === 1 ? (a.parts[0] as Choice) : "full");

/** The newest attempt at this test and part, if any. `attempts` is newest first. */
const latest = (attempts: IeltsAttempt[], test: number, choice: Choice) =>
  attempts.find((a) => a.test === test && choiceOf(a) === choice);

/** One short line for a test's tile, and whether the whole test has been done. */
function testStatus(attempts: IeltsAttempt[], test: number): { text: string; done: boolean } {
  const mine = attempts.filter((a) => a.test === test);
  const full = mine.find((a) => choiceOf(a) === "full" && a.status === "completed");
  if (full) return { text: full.band === null ? "Done" : `Band ${full.band}`, done: true };
  const parts = [1, 2, 3].filter((p) => mine.some((a) => choiceOf(a) === p && a.status === "completed"));
  if (parts.length === 3) return { text: "Done", done: true };
  if (parts.length > 0) return { text: `Part${parts.length > 1 ? "s" : ""} ${parts.join(", ")}`, done: false };
  return { text: mine.length > 0 ? "Started" : "New", done: false };
}

/** Choose a numbered IELTS Speaking test, then the whole test or a single part. */
export default function IeltsPage() {
  const router = useRouter();
  // Null until we know who is here and what they've done
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<IeltsAttempt[]>([]);
  const [test, setTest] = useState(GUEST_TEST);
  const [choice, setChoice] = useState<Choice>("full");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ielts/tests", { cache: "no-store" });
      if (!res.ok) throw await requestErrorFrom(res);
      const data: { signedIn: boolean; attempts: IeltsAttempt[] } = await res.json();
      setAttempts(data.attempts);
      setSignedIn(data.signedIn);
      if (data.signedIn) {
        // Open on the next test they haven't finished
        setTest(TEST_NUMBERS.find((n) => !testStatus(data.attempts, n).done) ?? 1);
      } else {
        // Guests get the parts, so open on the next one they haven't taken
        setChoice(([1, 2, 3] as const).find((p) => latest(data.attempts, GUEST_TEST, p)?.status !== "completed") ?? "full");
      }
    } catch (err) {
      console.error("[ielts]", err);
      setError("We couldn't load your practice tests. Refresh the page to try again.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isGuest = signedIn === false;
  const current = latest(attempts, test, choice);
  const what = choice === "full" ? "full test" : `Part ${choice}`;
  // Guests take each part once, and the full test needs an account
  const needsSignIn = isGuest && (choice === "full" || current?.status === "completed");

  const start = async () => {
    if (needsSignIn) {
      signIn("google", { callbackUrl: "/ielts" });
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
        body: JSON.stringify({ track: "ielts-speaking", test, ...(choice === "full" ? {} : { part: choice }) }),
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
    <div className="mx-auto max-w-xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <h1 className="font-serif text-5xl font-normal leading-tight text-ink">IELTS Speaking</h1>
      <p className="mt-2 text-sm leading-relaxed text-stone-muted">
        {isGuest
          ? `Try each part once, free, with no sign-in. Sign in to take full tests and choose from all ${IELTS_TEST_COUNT}.`
          : "Pick a practice test, then take all of it or one part. Tota is your examiner."}
      </p>

      {signedIn && (
        <fieldset className="mt-6" disabled={starting}>
          <legend className="mb-2 text-sm font-semibold text-ink">Practice tests</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {TEST_NUMBERS.map((n) => {
              const status = testStatus(attempts, n);
              return (
                <label
                  key={n}
                  className={`cursor-pointer rounded-2xl border px-2 py-2.5 text-center transition-colors focus-within:ring-2 focus-within:ring-moss ${
                    test === n ? "border-moss bg-moss/10" : "border-line bg-white hover:border-moss/40"
                  }`}
                >
                  <input type="radio" name="ielts-test" checked={test === n} onChange={() => setTest(n)} className="sr-only" />
                  <span className="block text-sm font-semibold text-ink">Test {n}</span>
                  <span className={`block text-xs ${status.done ? "font-semibold text-moss" : "text-stone-muted"}`}>{status.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <fieldset className="mt-6" disabled={starting || signedIn === null}>
        <legend className="mb-2 text-sm font-semibold text-ink">{signedIn ? `Test ${test}` : "What to practise"}</legend>
        <div className="overflow-hidden rounded-3xl border border-line bg-white">
          {CHOICES.map((c) => {
            const attempt = latest(attempts, test, c.value);
            return (
              <div
                key={c.label}
                className={`flex items-center gap-4 border-b border-line pr-5 transition-colors last:border-b-0 focus-within:bg-cream ${
                  choice === c.value ? "bg-moss/5" : "hover:bg-cream"
                }`}
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 py-4 pl-5">
                  <input
                    type="radio"
                    name="ielts-choice"
                    checked={choice === c.value}
                    onChange={() => setChoice(c.value)}
                    className="h-4 w-4 shrink-0 accent-moss"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{c.label}</span>
                    <span className="block text-sm text-stone-muted">{c.detail}</span>
                  </span>
                </label>
                <span className="shrink-0 text-right text-sm text-stone-muted">
                  {attempt?.status === "completed" ? (
                    <>
                      {attempt.band !== null && <span className="block font-semibold text-moss">Band {attempt.band}</span>}
                      <Link href={`/report/${attempt.sessionId}`} className="underline underline-offset-2 hover:text-ink">
                        View report
                      </Link>
                    </>
                  ) : attempt ? (
                    "In progress"
                  ) : isGuest && c.value === "full" ? (
                    "Needs sign-in"
                  ) : (
                    c.time
                  )}
                </span>
              </div>
            );
          })}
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
      <p className="mt-3 text-center text-xs text-stone-muted">
        Original questions written to the official test format. Bands are practice estimates.
      </p>
    </div>
  );
}
