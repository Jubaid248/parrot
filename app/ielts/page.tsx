"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { friendlyError, requestErrorFrom } from "@/lib/friendlyError";
import { OUT_OF_CREDITS_URL } from "@/lib/useLaunchTrack";

type Choice = "full" | 1 | 2 | 3;

const CHOICES: { value: Choice; label: string; time: string; detail: string }[] = [
  { value: "full", label: "Full test", time: "11–14 min", detail: "All three parts in order, like test day" },
  { value: 1, label: "Part 1", time: "4–5 min", detail: "Short questions about you and everyday topics" },
  { value: 2, label: "Part 2", time: "3–4 min", detail: "A topic card, one minute to prepare, up to two to talk" },
  { value: 3, label: "Part 3", time: "4–5 min", detail: "A discussion of wider, more abstract questions" },
];

/** Choose the full IELTS Speaking test or a single part. */
export default function IeltsPage() {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice>("full");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    setStarting(true);
    setError("");
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: "ielts-speaking", ...(choice === "full" ? {} : { part: choice }) }),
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
      setError(friendlyError("start-track", err));
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <h1 className="font-serif text-5xl font-normal leading-tight text-ink">IELTS Speaking</h1>
      <p className="mt-2 text-sm leading-relaxed text-stone-muted">
        Take the whole test with Tota as your examiner, or practise one part on its own. You get new questions each time.
      </p>

      <fieldset className="mt-6 overflow-hidden rounded-3xl border border-line bg-white" disabled={starting}>
        <legend className="sr-only">What to practise</legend>
        {CHOICES.map((c) => (
          <label
            key={c.label}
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
              <span className="block font-semibold text-ink">{c.label}</span>
              <span className="block text-sm text-stone-muted">{c.detail}</span>
            </span>
            <span className="shrink-0 text-sm text-stone-muted">{c.time}</span>
          </label>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={start}
        disabled={starting}
        className="mt-5 w-full rounded-2xl bg-moss px-6 py-4 text-base font-semibold text-cream transition-colors hover:bg-moss-deep disabled:cursor-not-allowed disabled:opacity-60"
      >
        {starting ? "Starting…" : choice === "full" ? "Start full test" : `Start Part ${choice}`}
      </button>
    </div>
  );
}
