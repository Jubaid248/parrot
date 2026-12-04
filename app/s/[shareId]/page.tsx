import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSharedScorecard, scoreText, SHARE_BANDS, SHARE_TRACK_TITLES } from "@/lib/shareCard";

export const dynamic = "force-dynamic";

type Props = { params: { shareId: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await loadSharedScorecard(params.shareId);
  if (!card) return { title: "Scorecard not found", robots: { index: false, follow: false } };
  const title = `${scoreText(card.track, card.overall)} · ${SHARE_TRACK_TITLES[card.track] ?? "Practice"}`;
  const description = "Practised out loud with Tota, Parrot's AI interviewer. Try a session free.";
  return {
    title,
    description,
    // Shared on purpose, but not something that should turn up in search results
    robots: { index: false, follow: false },
    alternates: { canonical: `/s/${params.shareId}` },
    openGraph: { title, description, url: `/s/${params.shareId}`, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharedScorecardPage({ params }: Props) {
  const card = await loadSharedScorecard(params.shareId);
  if (!card) notFound();

  const isIelts = card.track === "ielts-speaking";
  const max = isIelts ? 9 : 10;
  const date = new Date(card.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const scope = isIelts
    ? card.parts.length === 1
      ? `Part ${card.parts[0]}`
      : "Full Speaking test"
    : null;

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-10 sm:pt-14">
      <article className="space-y-6 rounded-3xl border border-line bg-paper p-6 shadow-[0_24px_50px_-30px_rgba(23,34,26,0.4)] sm:p-8">
        <header className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss">Practice scorecard</p>
          <h1 className="font-serif text-4xl leading-tight text-ink">{SHARE_TRACK_TITLES[card.track] ?? "Practice"}</h1>
          <p className="text-sm text-stone-muted">
            {scope ? `${scope} · ` : ""}
            {date}
          </p>
        </header>

        <div className="flex items-end gap-3">
          <span className="font-serif text-7xl leading-none text-moss">{card.overall ?? "–"}</span>
          <span className="pb-2 text-sm text-stone-muted">
            {isIelts ? "estimated band" : `out of ${max}`}
          </span>
        </div>

        {isIelts && card.ieltsBands && (
          <ul className="space-y-2.5">
            {SHARE_BANDS.map(({ key, label }) => {
              const v = card.ieltsBands?.[key];
              if (typeof v !== "number") return null;
              return (
                <li key={key} className="flex items-center gap-3 text-sm">
                  <span className="w-36 shrink-0 text-stone-muted">{label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-moss-light" style={{ width: `${(v / 9) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right font-mono text-ink">{v}</span>
                </li>
              );
            })}
          </ul>
        )}

        {(card.keepDoing || card.workOnNext) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {card.keepDoing && (
              <div className="rounded-2xl border border-moss/15 bg-moss/5 p-4">
                <p className="mb-1 text-xs font-semibold text-moss">Keep doing</p>
                <p className="text-sm leading-relaxed text-ink/85">{card.keepDoing}</p>
              </div>
            )}
            {card.workOnNext && (
              <div className="rounded-2xl border border-beak/20 bg-beak-soft/60 p-4">
                <p className="mb-1 text-xs font-semibold text-beak-deep">Working on next</p>
                <p className="text-sm leading-relaxed text-ink/85">{card.workOnNext}</p>
              </div>
            )}
          </div>
        )}

        {isIelts && (
          <p className="text-xs leading-relaxed text-stone-muted">
            A practice estimate from Parrot&apos;s AI examiner, not an official IELTS result.
          </p>
        )}
      </article>

      <div className="mt-8 space-y-3 text-center">
        <p className="text-sm text-stone-muted">Practised out loud with Tota, Parrot&apos;s AI interviewer.</p>
        <Link
          href={isIelts ? "/ielts" : "/"}
          className="inline-block rounded-xl bg-moss px-6 py-3 font-semibold text-cream shadow-[0_3px_0_#1C3B16] transition-all hover:translate-y-[1px] hover:shadow-[0_2px_0_#1C3B16]"
        >
          {isIelts ? "Try IELTS Speaking practice" : "Try a practice session"}
        </Link>
      </div>
    </div>
  );
}
