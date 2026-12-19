"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FEATURED_TESTS, GUEST_TEST, IELTS_TEST_LIST, testTitle } from "@/lib/config/ieltsTestList";
import RealTestPanel from "@/components/RealTestPanel";
import { fetchIeltsHistory, testStatus } from "@/lib/ielts/attempts";
import type { RealTestAccess } from "@/lib/billing/credits";
import type { IeltsAttempt } from "@/lib/store";

const ARROW = (
  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
    <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Thin sound waves behind each card's title. */
const WAVES = (
  <svg
    className="pointer-events-none absolute right-0 top-1/4 h-1/2 w-3/4 text-tealbird/25"
    viewBox="0 0 240 90"
    preserveAspectRatio="none"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    {[0, 8, 16, 24, 32].map((y) => (
      <path key={y} d={`M0 ${58 + y}C40 ${24 + y} 90 ${44 + y} 140 ${34 + y}S210 ${14 + y} 240 ${y}`} vectorEffect="non-scaling-stroke" />
    ))}
  </svg>
);

function TestCard({ number, name, badge }: { number: number; name: string; badge: { text: string; done: boolean } | null }) {
  return (
    <li>
      <Link
        href={`/ielts/${number}`}
        className="group relative flex h-full min-h-[176px] flex-col justify-between overflow-hidden rounded-3xl border border-line bg-white p-5 transition-colors hover:border-moss/50"
      >
        {WAVES}
        <span className="relative flex items-start justify-between gap-2">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tealbird/15 text-tealbird-deep">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
            </svg>
          </span>
          {badge && (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                badge.done ? "bg-moss text-cream" : "border border-line bg-cream text-ink"
              }`}
            >
              {badge.text}
            </span>
          )}
        </span>
        <span className="relative mt-6 flex items-end justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-xl font-semibold text-ink">{testTitle(number)}</span>
            <span className="block text-sm text-stone-muted">{name}</span>
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream text-ink transition-colors group-hover:bg-moss group-hover:text-cream">
            {ARROW}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** The real IELTS Speaking test beside the numbered practice tests, with the user's results on each. */
export default function IeltsPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<IeltsAttempt[]>([]);
  const [access, setAccess] = useState<RealTestAccess | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchIeltsHistory()
      .then((data) => {
        setSignedIn(data.signedIn);
        setAttempts(data.attempts);
        setAccess(data.realTest);
      })
      .catch((err) => {
        console.error("[ielts]", err);
        setError("We couldn't load your past scores. Refresh the page to try again.");
      });
  }, []);

  const tests = showAll ? IELTS_TEST_LIST : IELTS_TEST_LIST.slice(0, FEATURED_TESTS);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <h1 className="font-serif text-5xl font-normal leading-tight text-ink">IELTS Speaking</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-stone-muted">
        Practise by topic at your own pace, then take the real test when you feel ready. Tota is your examiner in both.
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-28">
          <RealTestPanel signedIn={signedIn} access={access} attempts={attempts.filter((a) => a.test === null)} />
        </div>

        <section aria-labelledby="practice-tests">
          <h2 id="practice-tests" className="text-2xl font-semibold text-ink">
            Practice tests
          </h2>
          <p className="mt-1 text-[15px] text-stone-muted">
            {signedIn === false
              ? "Pick a topic to start. You can try each part of Test 01 free, with no sign-in."
              : "Pick a topic to start. Open a test to see your past scores or take it again."}
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {tests.map((t) => (
              <TestCard
                key={t.number}
                number={t.number}
                name={t.name}
                badge={
                  testStatus(attempts, t.number) ??
                  (signedIn === false && t.number === GUEST_TEST ? { text: "Free to try", done: false } : null)
                }
              />
            ))}
            {!showAll && (
              <li className="min-[480px]:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-moss/25 bg-moss/10 p-5 text-ink transition-colors hover:border-moss/50"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-moss-deep text-cream">{ARROW}</span>
                  <span className="text-lg font-semibold">View all {IELTS_TEST_LIST.length} tests</span>
                </button>
              </li>
            )}
          </ul>
        </section>
      </div>
      <p className="mt-6 text-center text-xs text-stone-muted">
        Original questions written to the official test format. Bands are practice estimates.
      </p>
    </div>
  );
}
