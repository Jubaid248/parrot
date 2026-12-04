"use client";

import { useState } from "react";
import { requestErrorFrom } from "@/lib/friendlyError";

type Method = "bkash" | "nagad";
const LABEL: Record<Method, string> = { bkash: "bKash", nagad: "Nagad" };

export default function ManualPaymentForm({
  orderId,
  amount,
  numbers,
}: {
  orderId: string;
  amount: number;
  numbers: Partial<Record<Method, string>>;
}) {
  const methods = (Object.keys(numbers) as Method[]).filter((m) => numbers[m]);
  const [method, setMethod] = useState<Method>(methods[0]);
  const [sender, setSender] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const number = numbers[method] || "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the number is still on screen to copy by hand
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/billing/manual/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, method, senderNumber: sender, trxId }),
      });
      if (!res.ok) throw await requestErrorFrom(res);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your payment details. Try again.");
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div role="status" className="mt-8 space-y-2 rounded-2xl border border-moss-light/30 bg-moss-light/15 px-5 py-4 text-sm text-ink">
        <p className="font-semibold">Thanks! We&apos;ve got your payment details.</p>
        <p>We&apos;ll check them and add your sessions, usually within a few hours. You can see the status on My interviews.</p>
        <a href="/account" className="inline-block font-semibold text-moss underline underline-offset-2">Go to My interviews</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      {methods.length > 1 && (
        <div role="radiogroup" aria-label="Payment method" className="inline-flex rounded-full border border-line bg-white p-1">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${method === m ? "bg-ink text-cream" : "text-stone-muted hover:text-ink"}`}
            >
              {LABEL[m]}
            </button>
          ))}
        </div>
      )}

      <ol className="space-y-4 rounded-3xl border border-line bg-white p-5 text-sm text-ink">
        <li>
          <span className="font-semibold">1.</span> Open {LABEL[method]} and choose <strong>Send Money</strong> (not Cash Out or Payment).
        </li>
        <li className="flex flex-wrap items-center gap-2">
          <span><span className="font-semibold">2.</span> Send to</span>
          <span className="rounded-lg bg-cream px-2.5 py-1 font-mono text-base tracking-wide">{number}</span>
          <button type="button" onClick={copy} className="rounded-lg border border-line px-2.5 py-1 text-xs hover:bg-cream">
            {copied ? "Copied" : "Copy"}
          </button>
        </li>
        <li>
          <span className="font-semibold">3.</span> Send exactly <strong>Tk {amount}</strong>. A different amount slows down checking.
        </li>
        <li>
          <span className="font-semibold">4.</span> Copy the <strong>Transaction ID (TrxID)</strong> from the confirmation message, and fill in the form below.
        </li>
      </ol>

      <div className="space-y-4">
        <label className="block text-sm">
          <span className="font-medium text-ink">Transaction ID (TrxID)</span>
          <input
            required
            value={trxId}
            onChange={(e) => setTrxId(e.target.value.toUpperCase())}
            placeholder="e.g. 9AB1CD2EFG"
            autoComplete="off"
            className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 font-mono uppercase tracking-wide text-ink"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-ink">The {LABEL[method]} number you sent from</span>
          <input
            required
            inputMode="numeric"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            placeholder="01XXXXXXXXX (last 4 digits are enough)"
            autoComplete="off"
            className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-ink"
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-beak/30 bg-beak-soft px-3 py-2 text-sm text-ink">{error}</p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-xl bg-moss px-4 py-3 text-sm font-semibold text-cream disabled:opacity-60"
      >
        {sending ? "Sending…" : "I've paid, send my details"}
      </button>
      <p className="text-xs text-stone-muted">
        Your sessions are added once we&apos;ve matched the TrxID and amount in our {LABEL[method]} account, usually within a few hours.
      </p>
    </form>
  );
}
