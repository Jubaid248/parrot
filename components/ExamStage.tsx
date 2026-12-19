"use client";

import type { ReactNode } from "react";
import FlyingParrot from "@/components/FlyingParrot";

interface ExamStageProps {
  isSpeaking: boolean;
  isListening: boolean;
  isProcessing: boolean;
  /** The question in writing, only when it can't be heard (no voice in this browser). */
  questionText?: string;
  /** Part 2 preparation: the time left, and starting early. */
  prep: { secondsLeft: number; onStart: () => void } | null;
  /** Part 2 task card; the last point is the "and explain" line. */
  card: { prompt: string; bullets: string[] } | null;
  notes: string;
  onNotesChange: (value: string) => void;
  /** Asks the question again; missing when the examiner wouldn't repeat it. */
  onRepeat?: () => void;
  /** The answer recorder. */
  children: ReactNode;
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

/** The IELTS real test screen: the examiner, one instruction at a time, the task card and the recorder. */
export default function ExamStage({
  isSpeaking,
  isListening,
  isProcessing,
  questionText,
  prep,
  card,
  notes,
  onNotesChange,
  onRepeat,
  children,
}: ExamStageProps) {
  const instruction = isProcessing
    ? "Please wait"
    : isSpeaking
    ? "Listen"
    : prep
    ? "Prepare"
    : isListening
    ? "Speak now"
    : "Get ready";

  return (
    <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col items-center justify-center gap-6 px-4 py-6">
      <div className={`flex items-center gap-5 ${card ? "flex-row" : "flex-col text-center"}`}>
        <div className={`relative shrink-0 ${card ? "h-20 w-20" : "h-40 w-40 sm:h-48 sm:w-48"}`} aria-hidden="true">
          <FlyingParrot
            mouth={isSpeaking ? 0.5 : 0}
            speaking={isSpeaking}
            flapSeconds={isSpeaking ? 0.8 : 1.2}
            className="absolute inset-0 h-full w-full"
          />
        </div>
        <div>
          <p role="status" className="font-serif text-4xl leading-tight text-ink sm:text-5xl">
            {instruction}
            {prep && !isSpeaking && <span className="ml-3 tabular-nums text-moss">{clock(prep.secondsLeft)}</span>}
          </p>
          {questionText && <p className="mt-3 max-w-2xl text-xl leading-snug text-ink">{questionText}</p>}
        </div>
      </div>

      {card && (
        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="rounded-xl border-2 border-ink/80 bg-white px-5 py-4 text-ink">
            <p className="text-base font-semibold leading-snug">{card.prompt}</p>
            <p className="mt-3 text-[15px]">You should say:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-6 text-[15px] leading-snug">
              {card.bullets.slice(0, -1).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="mt-1.5 text-[15px] leading-snug">{card.bullets[card.bullets.length - 1]}.</p>
          </div>
          <div className="flex flex-col">
            <label htmlFor="exam-notes" className="text-sm font-semibold text-ink">
              Notes
            </label>
            <textarea
              id="exam-notes"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              spellCheck={false}
              className="mt-1.5 min-h-[8rem] flex-1 select-text resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] leading-relaxed text-ink focus:border-moss focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="w-full max-w-md">{children}</div>

      <div className="flex min-h-[44px] items-center">
        {prep && !isSpeaking ? (
          <button
            type="button"
            onClick={prep.onStart}
            className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-moss/50"
          >
            Start speaking
          </button>
        ) : (
          onRepeat &&
          !isSpeaking &&
          !isProcessing && (
            <button
              type="button"
              onClick={onRepeat}
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-moss/50"
            >
              Repeat question
            </button>
          )
        )}
      </div>
    </div>
  );
}
