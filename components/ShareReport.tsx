"use client";

import { useState } from "react";
import { requestErrorFrom } from "@/lib/friendlyError";

/**
 * Opt-in public scorecard for a report. Only the score, the IELTS criterion bands
 * and one "keep doing" / "work on next" line are shown on the public page.
 */
export default function ShareReport({ sessionId, initialShareId }: { sessionId: string; initialShareId: string | null }) {
  const [shareId, setShareId] = useState<string | null>(initialShareId);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const url = shareId && typeof window !== "undefined" ? `${window.location.origin}/s/${shareId}` : "";
  const text = "Here's my latest speaking practice scorecard from Parrot";

  const call = async (method: "POST" | "DELETE") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/report/${sessionId}/share`, { method });
      if (!res.ok) throw await requestErrorFrom(res);
      setShareId((await res.json()).shareId ?? null);
      setCopied(false);
    } catch (err) {
      console.error("[share]", err);
      setError(method === "POST" ? "Couldn't create a link. Try again in a moment." : "Couldn't stop sharing. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Couldn't copy. Select the link and copy it instead.");
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-cream"
      >
        <svg className="h-4 w-4 text-moss" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M13 4.5a2.5 2.5 0 11.7 1.73L7.9 9.15a2.5 2.5 0 010 1.7l5.8 2.92a2.5 2.5 0 11-.67 1.34l-5.8-2.92a2.5 2.5 0 110-4.38l5.8-2.92A2.5 2.5 0 0113 4.5z" />
        </svg>
        {shareId ? "Shared · manage link" : "Share scorecard"}
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">Share your scorecard</p>
          <p className="text-sm text-stone-muted">
            Anyone with the link sees your score{" "}
            and one &ldquo;keep doing&rdquo; and one &ldquo;work on next&rdquo; note. Never your answers, transcript, resume or job description.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close sharing" className="text-xl leading-none text-stone-muted hover:text-ink">
          ×
        </button>
      </div>

      {shareId ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              readOnly
              value={url}
              aria-label="Share link"
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 font-mono text-xs text-ink"
            />
            <button type="button" onClick={copy} className="rounded-xl bg-moss px-4 py-2 text-sm font-semibold text-cream hover:bg-moss-deep">
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-moss hover:text-moss-deep"
            >
              WhatsApp
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-moss hover:text-moss-deep"
            >
              LinkedIn
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-moss hover:text-moss-deep"
            >
              Facebook
            </a>
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-stone-muted hover:text-ink">
              Preview
            </a>
            <button
              type="button"
              onClick={() => call("DELETE")}
              disabled={busy}
              className="ml-auto text-beak-deep hover:underline disabled:opacity-60"
            >
              {busy ? "Working…" : "Stop sharing"}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => call("POST")}
          disabled={busy}
          className="rounded-xl bg-moss px-4 py-2 text-sm font-semibold text-cream hover:bg-moss-deep disabled:opacity-60"
        >
          {busy ? "Creating link…" : "Create share link"}
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-beak-deep">
          {error}
        </p>
      )}
    </div>
  );
}
