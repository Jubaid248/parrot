"use client";

import { useEffect, useState } from "react";

interface Progress {
  todayMinutes: number;
  streak: number;
  week: boolean[];
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Today's speaking minutes and the week's streak, in Growth Sage. Reloads when `refreshKey` changes. */
export default function PracticeProgress({ refreshKey }: { refreshKey?: string }) {
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/progress?tz=${new Date().getTimezoneOffset()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (!cancelled && p && Array.isArray(p.week)) setProgress(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (!progress) return null;
  const today = (new Date().getDay() + 6) % 7;
  const streakText = `${progress.streak}-day streak`;
  const label = `${progress.todayMinutes} minutes practised today, ${streakText}`;

  // Full on wide screens, just minutes and streak on medium ones (phones have no room)
  return (
    <>
      <span className="items-center gap-1 rounded-full bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage hidden sm:inline-flex lg:hidden" aria-label={label}>
        {progress.todayMinutes} min
        <span aria-hidden="true">·</span>
        {progress.streak}d streak
      </span>
    <div className="hidden lg:flex items-center gap-3 rounded-full border border-sage/20 bg-sage-soft px-3 py-1.5 text-xs" aria-label={label} role="group">
      <span className="font-semibold text-sage">
        {progress.todayMinutes} min <span className="font-normal text-stone-muted">today</span>
      </span>
      <span className="h-3.5 w-px bg-sage/25" aria-hidden="true" />
      <ul className="flex items-center gap-1" aria-hidden="true">
        {progress.week.map((done, i) => (
          <li
            key={DAYS[i]}
            title={`${DAYS[i]}: ${done ? "practised" : "not practised"}`}
            className={`h-2 w-2 rounded-full ${done ? "bg-sage" : "bg-sage/15"} ${i === today ? "ring-2 ring-sage/30 ring-offset-1 ring-offset-sage-soft" : ""}`}
          />
        ))}
      </ul>
      <span className="font-semibold text-sage">{streakText}</span>
    </div>
    </>
  );
}
