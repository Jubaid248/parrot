"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FREE_SESSIONS, PLANS, formatPrice, type Plan, type Region } from "@/lib/billing/plans";
import { requestErrorFrom } from "@/lib/friendlyError";

const REGIONS: { id: Region; label: string }[] = [
  { id: "bd", label: "Bangladesh · BDT" },
  { id: "intl", label: "Worldwide · USD" },
];

// Small text uses "Tk": the sans-serif font has no ৳ glyph (the serif prices do)
function perSession(plan: Plan, region: Region): string {
  const each = plan.price[region] / plan.credits;
  return region === "bd" ? `Tk ${Math.round(each)}` : `$${each.toFixed(2)}`;
}

export default function PricingPlans({
  initialRegion,
  signedIn,
  credits,
}: {
  initialRegion: Region;
  signedIn: boolean;
  credits: number | null;
}) {
  const router = useRouter();
  const [region, setRegion] = useState<Region>(initialRegion);
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState("");

  const buy = async (plan: Plan) => {
    if (!signedIn) {
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/pricing?region=${region}`)}`);
      return;
    }
    setBuying(plan.id);
    setError("");
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id, region }),
      });
      if (!res.ok) throw await requestErrorFrom(res);
      const { url } = await res.json();
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the payment. Try again in a moment.");
      setBuying(null);
    }
  };

  return (
    <div className="mt-10">
      <div className="flex flex-col items-center gap-4">
        <div role="radiogroup" aria-label="Pricing region" className="inline-flex rounded-full border border-line bg-white p-1">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={region === r.id}
              onClick={() => setRegion(r.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                region === r.id ? "bg-ink text-cream" : "text-stone-muted hover:text-ink"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {credits !== null && (
          <p className="text-sm text-stone-muted">
            You have <span className="font-semibold text-ink">{credits}</span> {credits === 1 ? "session" : "sessions"} left.
          </p>
        )}
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {/* Free tier */}
        <div className="flex flex-col rounded-3xl border border-line bg-paper p-6">
          <h2 className="text-lg font-semibold text-ink">Free</h2>
          <p className="mt-1 text-sm text-stone-muted">To see how Tota works.</p>
          <p className="mt-6 font-serif text-5xl text-ink">{formatPrice(0, region)}</p>
          <p className="mt-1 text-xs text-stone-muted">with every new account</p>
          <ul className="mt-6 space-y-2 text-sm text-ink/90">
            <li>✓ {FREE_SESSIONS} practice sessions</li>
            <li>✓ 1 real IELTS Speaking test</li>
            <li>✓ Full feedback report</li>
            <li>✓ One interview and each IELTS part, without signing in</li>
          </ul>
          <div className="mt-auto pt-6">
            <a
              href={signedIn ? "/mock-interview" : "/sign-in?callbackUrl=/mock-interview"}
              className="block rounded-xl border border-line bg-white px-4 py-3 text-center text-sm font-semibold text-ink transition-colors hover:bg-cream"
            >
              {signedIn ? "Start practising" : "Sign in free"}
            </a>
          </div>
        </div>

        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`relative flex flex-col rounded-3xl border p-6 ${
              plan.highlight ? "border-moss bg-white shadow-[0_20px_40px_-24px_rgba(28,59,22,0.45)]" : "border-line bg-white"
            }`}
          >
            {plan.highlight && (
              <span className="absolute -top-3 left-6 rounded-full bg-moss px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-cream">
                Best value
              </span>
            )}
            <h2 className="text-lg font-semibold text-ink">{plan.name}</h2>
            <p className="mt-1 text-sm text-stone-muted">{plan.blurb}</p>
            <p className="mt-6 font-serif text-5xl text-ink">{formatPrice(plan.price[region], region)}</p>
            <p className="mt-1 text-xs text-stone-muted">
              one-time · {perSession(plan, region)} per session
            </p>
            <ul className="mt-6 space-y-2 text-sm text-ink/90">
              {plan.features.map((f) => (
                <li key={f}>✓ {f}</li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <button
                type="button"
                onClick={() => buy(plan)}
                disabled={buying !== null}
                className={`w-full rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:opacity-60 ${
                  plan.highlight
                    ? "bg-moss text-cream shadow-[0_3px_0_#1C3B16] hover:translate-y-[1px] active:translate-y-[3px] active:shadow-none"
                    : "border border-ink bg-ink text-cream hover:bg-moss-deep"
                }`}
              >
                {buying === plan.id ? "Opening checkout…" : `Buy ${plan.credits} sessions`}
              </button>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="mx-auto mt-6 max-w-xl rounded-2xl border border-beak/30 bg-beak-soft px-4 py-3 text-center text-sm text-ink">
          {error}
        </p>
      )}
      <p className="mt-6 text-center text-xs text-stone-muted">
        {region === "bd"
          ? "Pay with bKash, Nagad, Rocket or a Bangladeshi card."
          : "Pay by card in US dollars."}
      </p>
    </div>
  );
}
