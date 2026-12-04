import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { getBalance } from "@/lib/billing/credits";
import { FREE_SESSIONS, isRegion, regionForCountry, type Region } from "@/lib/billing/plans";
import PricingPlans from "@/components/PricingPlans";

export const metadata: Metadata = {
  title: "Pricing",
  description: `Start with ${FREE_SESSIONS} free practice sessions, then buy session packs in taka or dollars. No subscription.`,
  alternates: { canonical: "/pricing" },
};

const FAQ = [
  {
    q: "What counts as a session?",
    a: "Starting one practice uses one session: a mock interview, a full IELTS Speaking test or one part of it, a debate, or any other track. The report at the end is included.",
  },
  {
    q: "Do sessions expire?",
    a: "No. Sessions you buy stay on your account until you use them. There is no subscription and nothing renews.",
  },
  {
    q: "How do I pay from Bangladesh?",
    a: "Prices in Bangladesh are in taka, paid with bKash, Nagad, Rocket or a local card. Everywhere else, prices are in US dollars by card.",
  },
  {
    q: "What if a session fails to start?",
    a: "If Tota can't set up your practice, the session is given back to you automatically.",
  },
];

export default async function PricingPage({ searchParams }: { searchParams: { region?: string; out?: string; failed?: string } }) {
  const country = headers().get("x-vercel-ip-country");
  const region: Region = isRegion(searchParams.region) ? searchParams.region : regionForCountry(country);
  const session = await auth();
  const userId = session?.user?.id;
  let credits: number | null = null;
  if (userId) {
    try {
      credits = await getBalance(userId);
    } catch {
      credits = null; // the page still works without the balance
    }
  }
  const outOfCredits = searchParams.out === "1";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-moss">Pricing</p>
        <h1 className="mt-3 font-serif text-5xl font-normal leading-tight text-ink sm:text-6xl">
          Pay for practice, <span className="italic">not a subscription.</span>
        </h1>
        <p className="mt-4 text-stone-muted">
          Every account starts with {FREE_SESSIONS} free sessions. After that, buy a pack when you need one.
          Sessions never expire.
        </p>
      </div>

      {searchParams.failed === "1" && (
        <p role="alert" className="mx-auto mt-8 max-w-xl rounded-2xl border border-beak/30 bg-beak-soft px-4 py-3 text-center text-sm text-ink">
          The payment didn&apos;t go through, and nothing was charged. You can try again.
        </p>
      )}

      {outOfCredits && (
        <p role="status" className="mx-auto mt-8 max-w-xl rounded-2xl border border-beak/30 bg-beak-soft px-4 py-3 text-center text-sm text-ink">
          You&apos;ve used all your sessions. Pick a pack to keep practising.
        </p>
      )}

      <PricingPlans initialRegion={region} signedIn={Boolean(userId)} credits={credits} />

      <section className="mx-auto mt-16 max-w-2xl">
        <h2 className="font-serif text-3xl text-ink">Questions</h2>
        <div className="mt-4 divide-y divide-line border-y border-line">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-ink">
                {q}
                <span className="text-stone-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="pb-5 text-sm leading-relaxed text-stone-muted">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-stone-muted">
          Not sure yet?{" "}
          <Link href="/try" className="text-moss underline underline-offset-2">
            Try one question free
          </Link>
          , no sign-in needed.
        </p>
      </section>
    </div>
  );
}
