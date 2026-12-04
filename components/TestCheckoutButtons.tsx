"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function TestCheckoutButtons({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const finish = async (outcome: "paid" | "failed") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/billing/test/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, outcome }),
      });
      if (!res.ok) throw new Error();
      router.push(outcome === "paid" ? "/account?paid=1" : "/pricing");
      router.refresh();
    } catch {
      setError("Couldn't finish the test payment. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => finish("paid")}
          className="flex-1 rounded-xl bg-moss px-4 py-3 text-sm font-semibold text-cream disabled:opacity-60"
        >
          Payment succeeds
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => finish("failed")}
          className="flex-1 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink disabled:opacity-60"
        >
          Payment fails
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-beak-deep">{error}</p>}
    </div>
  );
}
