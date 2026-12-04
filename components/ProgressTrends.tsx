"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RoughCanvas, MARKER } from "@/components/report/rough";
import type { RoughSVG } from "roughjs/bin/svg";
import type { TrendPoint } from "@/lib/reportScore";
import type { IIeltsBands } from "@/lib/models/FeedbackReport";

type View = "ielts" | "practice";

const IELTS_LINES: { key: keyof IIeltsBands | "overall"; label: string; color: string }[] = [
  { key: "overall", label: "Overall band", color: MARKER.ink },
  { key: "fluencyCoherence", label: "Fluency", color: MARKER.moss },
  { key: "lexicalResource", label: "Vocabulary", color: MARKER.teal },
  { key: "grammaticalRange", label: "Grammar", color: MARKER.amber },
  { key: "pronunciation", label: "Pronunciation", color: MARKER.beak },
];

const PRACTICE_LINES = [{ key: "overall" as const, label: "Score out of 10", color: MARKER.moss }];

const TRACK_SHORT: Record<string, string> = {
  "mock-interview": "Interview",
  "communication-builder": "Communication",
  "debate-practice": "Debate",
  "negotiation-practice": "Negotiation",
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function valueOf(p: TrendPoint, key: string): number | null {
  if (key === "overall") return p.overall;
  const v = p.ieltsBands?.[key as keyof IIeltsBands];
  return typeof v === "number" ? v : null;
}

export default function ProgressTrends() {
  const [points, setPoints] = useState<TrendPoint[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>("ielts");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/progress/trends", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        if (cancelled) return;
        const pts: TrendPoint[] = d.points ?? [];
        setPoints(pts);
        // Open on whichever kind of practice the user has done most recently
        const last = pts[pts.length - 1];
        if (last) setView(last.track === "ielts-speaking" ? "ielts" : "practice");
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const ielts = useMemo(() => (points ?? []).filter((p) => p.track === "ielts-speaking"), [points]);
  const practice = useMemo(() => (points ?? []).filter((p) => p.track !== "ielts-speaking"), [points]);

  if (failed) return null; // The history list below still works; the chart is a bonus
  if (points === null) {
    return <section className="h-64 animate-pulse rounded-3xl border border-line bg-paper" aria-label="Loading progress" />;
  }
  if (points.length === 0) return null;

  const shown = view === "ielts" ? ielts : practice;
  const lines = view === "ielts" ? IELTS_LINES.filter((l) => shown.some((p) => valueOf(p, l.key) !== null)) : PRACTICE_LINES;
  const max = view === "ielts" ? 9 : 10;
  const min = view === "ielts" ? 3 : 0;
  const views: [View, string, number][] = [
    ["ielts", "IELTS bands", ielts.length],
    ["practice", "Interview & speaking", practice.length],
  ];

  const first = shown[0];
  const last = shown[shown.length - 1];
  const change = first && last && shown.length > 1 ? Math.round((last.overall - first.overall) * 10) / 10 : null;

  return (
    <section className="space-y-4 rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-ink">Your progress</h2>
          <p className="text-sm text-stone-muted">
            {change === null
              ? "Finish another session to start a trend line."
              : change > 0
              ? `Up ${change} since your first ${view === "ielts" ? "IELTS test" : "session"} here.`
              : change < 0
              ? `Down ${Math.abs(change)} since your first ${view === "ielts" ? "IELTS test" : "session"}. One session is only one data point.`
              : "Holding steady since your first session."}
          </p>
        </div>
        <div role="tablist" aria-label="Progress view" className="flex rounded-full bg-cream p-1 text-xs font-medium">
          {views.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              disabled={count === 0}
              onClick={() => setView(key)}
              className={`rounded-full px-3 py-1 transition-all disabled:opacity-40 ${
                view === key ? "bg-white text-ink shadow-sm" : "text-stone-muted hover:text-ink"
              }`}
            >
              {label} ({count})
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-stone-muted">
          No {view === "ielts" ? "IELTS tests" : "scored sessions"} yet.{" "}
          <Link href={view === "ielts" ? "/ielts" : "/mock-interview"} className="font-semibold text-moss hover:text-moss-deep">
            Start one →
          </Link>
        </div>
      ) : (
        <>
          <div className="relative h-56 w-full" role="img" aria-label={summary(shown, lines, view)}>
            <RoughCanvas
              className="absolute inset-0"
              deps={[shown, view]}
              animateKey={view}
              draw={(rc, { w, h }, svg) => drawChart(rc, svg, w, h, shown, lines, min, max)}
            />
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-muted">
            {lines.map((l) => (
              <li key={l.key} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded" style={{ background: l.color }} aria-hidden="true" />
                {l.label}
              </li>
            ))}
            <li className="ml-auto">
              {view === "ielts" ? "Estimated bands, not official IELTS results" : shown.map((p) => TRACK_SHORT[p.track]).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}
            </li>
          </ul>
        </>
      )}
    </section>
  );
}

const PAD = { l: 34, r: 14, t: 14, b: 28 };

function drawChart(
  rc: RoughSVG,
  svg: SVGSVGElement,
  w: number,
  h: number,
  pts: TrendPoint[],
  lines: { key: string; color: string }[],
  min: number,
  max: number
) {
  const iw = w - PAD.l - PAD.r;
  const ih = h - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (pts.length === 1 ? iw / 2 : (i * iw) / (pts.length - 1));
  const y = (v: number) => PAD.t + ih - ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * ih;
  const faint = { stroke: MARKER.faint, roughness: 0.6, strokeWidth: 1, seed: 4 };

  // Grid lines and labels every whole step that keeps the chart readable
  const step = max - min > 6 ? 2 : 1;
  for (let v = min; v <= max; v += step) {
    svg.appendChild(rc.line(PAD.l, y(v), w - PAD.r, y(v), faint));
    addText(svg, String(v), PAD.l - 8, y(v) + 4, "end");
  }
  const labelEvery = Math.max(1, Math.ceil(pts.length / 6));
  pts.forEach((p, i) => {
    if (i % labelEvery === 0 || i === pts.length - 1) addText(svg, shortDate(p.createdAt), x(i), h - 8, "middle");
  });

  for (const line of lines) {
    const coords = pts
      .map((p, i) => [i, valueOf(p, line.key)] as const)
      .filter((c): c is readonly [number, number] => c[1] !== null)
      .map(([i, v]) => [x(i), y(v)] as [number, number]);
    if (coords.length > 1) {
      svg.appendChild(rc.linearPath(coords, { stroke: line.color, strokeWidth: line.key === "overall" ? 2.2 : 1.4, roughness: 0.8, seed: 7 }));
    }
    for (const [cx, cy] of coords) {
      svg.appendChild(rc.circle(cx, cy, line.key === "overall" ? 8 : 6, { stroke: line.color, fill: line.color, fillStyle: "solid", roughness: 0.5, seed: 9 }));
    }
  }
}

function addText(svg: SVGSVGElement, text: string, x: number, y: number, anchor: "start" | "middle" | "end") {
  const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  t.setAttribute("x", String(x));
  t.setAttribute("y", String(y));
  t.setAttribute("text-anchor", anchor);
  t.setAttribute("font-size", "11");
  t.setAttribute("fill", "#5E6656");
  t.textContent = text;
  svg.appendChild(t);
}

function summary(pts: TrendPoint[], lines: { key: string; label: string }[], view: View): string {
  const unit = view === "ielts" ? "band" : "score out of 10";
  const parts = pts.map((p) => {
    const vals = lines
      .map((l) => [l.label, valueOf(p, l.key)] as const)
      .filter(([, v]) => v !== null)
      .map(([label, v]) => `${label} ${v}`);
    return `${shortDate(p.createdAt)}: ${vals.join(", ")}`;
  });
  return `Chart of your ${unit} over ${pts.length} session${pts.length === 1 ? "" : "s"}. ${parts.join("; ")}.`;
}
