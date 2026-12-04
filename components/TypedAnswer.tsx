"use client";

import { useEffect, useRef, useState } from "react";

const MAX_CHARS = 6000;

/**
 * Typed replacement for the recorder in typed-answer mode. The parent remounts it
 * (via `key`) for each new question, so a failed send keeps what was written.
 */
export default function TypedAnswer({
  onSubmit,
  disabled,
  isFollowUp,
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  isFollowUp?: boolean;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const canSend = !disabled && words > 0;

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  const send = () => {
    if (canSend) onSubmit(text.trim());
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <label htmlFor="typed-answer" className="sr-only">
        {isFollowUp ? "Your answer to the follow-up" : "Your answer"}
      </label>
      <textarea
        id="typed-answer"
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            send();
          }
        }}
        rows={7}
        placeholder="Write your answer as you would say it…"
        className="w-full resize-y rounded-2xl border border-line bg-white p-4 text-[15px] leading-relaxed text-ink placeholder:text-stone-soft focus:border-moss focus:outline-none focus:ring-2 focus:ring-moss/20"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-stone-muted">
          {words} word{words === 1 ? "" : "s"} · Ctrl+Enter to send
        </span>
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          className="rounded-xl bg-moss px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-moss-deep disabled:cursor-not-allowed disabled:opacity-40"
        >
          {disabled ? "Sending…" : "Send answer"}
        </button>
      </div>
    </div>
  );
}
