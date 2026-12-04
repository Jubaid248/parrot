"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Approve / Reject for one manual payment on the admin page. */
export default function AdminReviewButtons({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [error, setError] = useState("");

  const act = async (action: "approve" | "reject") => {
    setBusy(action);
    setError("");
    try {
      const res = await fetch(`/api/admin/payments/${encodeURIComponent(orderId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || "Failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => act("approve")}
        className="rounded-lg bg-moss px-3 py-1.5 text-xs font-semibold text-cream disabled:opacity-60"
      >
        {busy === "approve" ? "Approving…" : "Approve"}
      </button>
      {confirmReject ? (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => act("reject")}
          className="rounded-lg bg-beak px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy === "reject" ? "Rejecting…" : "Confirm reject"}
        </button>
      ) : (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => setConfirmReject(true)}
          className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-60"
        >
          Reject
        </button>
      )}
      {error && <span className="text-xs text-beak-deep">{error}</span>}
    </div>
  );
}
