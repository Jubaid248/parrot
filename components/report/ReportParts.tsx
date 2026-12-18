/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ReactNode } from "react";
import { BodyLanguageAnswerPanel } from "@/components/BodyLanguageReport";
import type { TopFix } from "@/lib/ai/reportText";
import type { IPerAnswerFeedback } from "@/lib/models/FeedbackReport";

const tone = (ratio: number) =>
  ratio >= 0.7
    ? { text: "text-moss", bar: "bg-moss" }
    : ratio >= 0.55
    ? { text: "text-amber-800", bar: "bg-amber-600" }
    : { text: "text-beak-deep", bar: "bg-beak" };

function Bar({ ratio }: { ratio: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
      <span
        className={`block h-full rounded-full ${tone(ratio).bar}`}
        style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%` }}
      />
    </span>
  );
}

export interface ScoreStat {
  label: string;
  /** 0 to 1, or null to show the text without a bar. */
  ratio: number | null;
  text: string;
}

/** The score, a one-line verdict and the few numbers behind it. */
export function ScoreCard({
  score,
  max,
  unit,
  headline,
  summary,
  stats,
  note,
}: {
  score: number | null;
  max: number;
  unit: string;
  headline: string;
  summary: string;
  stats: ScoreStat[];
  note?: string;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-7">
        {score !== null && (
          <div className="shrink-0 sm:min-w-[110px] sm:text-center">
            <p className={`text-6xl font-semibold leading-none ${tone(score / max).text}`}>{score}</p>
            <p className="mt-1.5 text-sm text-stone-muted">{unit}</p>
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold leading-snug text-ink">{headline}</h2>
          {summary && <p className="mt-1.5 text-[15px] leading-relaxed text-stone-muted">{summary}</p>}
        </div>
      </div>
      <dl className={`mt-5 grid gap-5 border-t border-line pt-5 ${stats.length > 3 ? "grid-cols-2 sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-sm font-semibold text-ink">{s.label}</dt>
            <dd className="mt-1.5 space-y-1.5 text-sm text-stone-muted">
              {s.ratio !== null && <Bar ratio={s.ratio} />}
              <span className="block">{s.text}</span>
            </dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-5 text-xs leading-relaxed text-stone-muted">{note}</p>}
    </section>
  );
}

export function TopFixCard({ fix }: { fix: TopFix }) {
  return (
    <section className="rounded-2xl border border-moss/25 bg-moss/10 p-5 sm:p-6">
      <p className="text-sm font-semibold text-moss">Fix this first</p>
      <h2 className="mt-1 text-xl font-semibold leading-snug text-ink">{fix.title}</h2>
      {fix.why && <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{fix.why}</p>}
      {fix.tip && (
        <p className="mt-3 text-[15px] leading-relaxed text-ink">
          <span className="font-semibold">Next time:</span> {fix.tip}
        </p>
      )}
    </section>
  );
}

export function KeepDoing({ items }: { items: string[] }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-ink">Keep doing</h2>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
            <span className="font-semibold text-moss" aria-hidden="true">
              ✓
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What was said, with the filler words marked. */
function Transcript({ text, fillerWords }: { text: string; fillerWords?: { word: string; position: number }[] }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const f of [...(fillerWords ?? [])].sort((a, b) => a.position - b.position)) {
    const said = text.slice(f.position, f.position + f.word.length);
    // Follow-up fillers share this list with positions of their own, so check the word is really here
    if (f.position < last || said.toLowerCase() !== f.word.toLowerCase()) continue;
    parts.push(text.slice(last, f.position));
    parts.push(
      <mark key={f.position} className="rounded bg-beak-soft px-0.5 text-beak-deep">
        {said}
      </mark>
    );
    last = f.position + f.word.length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Shows gaps like "[what improved]" as blanks for the person to fill in. */
function WithGaps({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).map((part, i) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <span key={i} className="border-b-2 border-dashed border-moss/50 font-semibold text-moss">
            add: {part.slice(1, -1)}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}

const STAR_STEPS = [
  ["situation", "Situation"],
  ["task", "Task"],
  ["action", "Action"],
  ["result", "Result"],
] as const;

/** One question: a score at a glance, and the details when opened. */
export function AnswerRow({
  number,
  label,
  feedback: fb,
  score,
  max,
  startOpen,
  betterTitle,
  showStar,
  showCamera,
  ownStory,
}: {
  number: number;
  label?: string;
  feedback: IPerAnswerFeedback;
  score: number | null;
  max: number;
  startOpen: boolean;
  betterTitle: string;
  showStar: boolean;
  showCamera: boolean;
  /** The rewrite is about the person's real experience, so it has to stay true. */
  ownStory: boolean;
}) {
  // With fewer than two parts the answer wasn't meant as a story, so a list of missing parts would mislead
  const storyParts = STAR_STEPS.filter(([k]) => fb.starAnalysis?.[k]?.trim()).length;
  const star = showStar && storyParts >= 2 ? fb.starAnalysis : null;
  const hasGaps = /\[[^\]]+\]/.test(fb.rewrittenExample ?? "");
  const camera = showCamera ? (fb as any).bodyLanguage : null;

  return (
    <details open={startOpen} className="group border-t border-line">
      <summary className="flex cursor-pointer list-none items-center gap-3 py-4 hover:bg-paper sm:gap-4 [&::-webkit-details-marker]:hidden">
        <span className="w-5 shrink-0 text-sm text-stone-muted">{number}</span>
        <span className="min-w-0 flex-1">
          {label && <span className="block text-xs text-stone-muted">{label}</span>}
          <span className="block text-[15px] leading-snug text-ink">{fb.questionText.split("\n")[0]}</span>
        </span>
        {score !== null && (
          <>
            <span className="hidden w-24 shrink-0 sm:block">
              <Bar ratio={score / max} />
            </span>
            <span className={`w-8 shrink-0 text-right font-semibold ${tone(score / max).text}`}>
              <span className="sr-only">Score </span>
              {score}
            </span>
          </>
        )}
        <svg
          className="h-4 w-4 shrink-0 text-stone-muted transition-transform group-open:rotate-180"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      <div className="space-y-4 pb-5 text-[15px] leading-relaxed text-ink">
        {fb.whatToImprove && (
          <p>
            <span className="font-semibold">To improve:</span> {fb.whatToImprove}
          </p>
        )}
        <div className={`grid gap-3 ${fb.rewrittenExample ? "md:grid-cols-2" : ""}`}>
          <div className="rounded-xl bg-cream p-4">
            <p className="mb-1 text-sm text-stone-muted">You said</p>
            <p>
              <Transcript text={fb.answerTranscript} fillerWords={fb.fillerWords} />
            </p>
            {fb.followUpText && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-sm text-stone-muted">Follow-up: {fb.followUpText}</p>
                {fb.followUpTranscript && <p className="mt-1">{fb.followUpTranscript}</p>}
              </div>
            )}
          </div>
          {fb.rewrittenExample && (
            <div className="rounded-xl bg-moss/10 p-4">
              <p className="mb-1 text-sm font-semibold text-moss">{betterTitle}</p>
              <p>
                <WithGaps text={fb.rewrittenExample} />
              </p>
              {ownStory && (
                <p className="mt-2 text-sm text-stone-muted">
                  {hasGaps ? "Replace the underlined part with your own words. " : ""}Only say what is true for you.
                </p>
              )}
            </div>
          )}
        </div>
        {star && (
          <div>
            <p className="text-sm font-semibold text-ink">Parts of your story</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {STAR_STEPS.map(([key, name]) => {
                const said = star[key]?.trim();
                return (
                  <li
                    key={key}
                    className={`rounded-xl border px-3.5 py-2.5 text-sm ${said ? "border-line" : "border-dashed border-beak/50"}`}
                  >
                    <span className="font-semibold">{name}: </span>
                    {said ? (
                      <span className="text-stone-muted">{said}</span>
                    ) : (
                      <span className="text-beak-deep">missing, so add this</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {camera && (
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-moss">On camera in this answer</summary>
            <div className="mt-2">
              <BodyLanguageAnswerPanel data={camera} />
            </div>
          </details>
        )}
      </div>
    </details>
  );
}
