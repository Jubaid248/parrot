import { ImageResponse } from "next/og";
import { loadSharedScorecard, scoreText, SHARE_BANDS, SHARE_TRACK_TITLES } from "@/lib/shareCard";

// Reads MongoDB, so it runs on Node rather than the edge
export const runtime = "nodejs";
export const alt = "A Parrot practice scorecard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREAM = "#F5F1E8";
const PAPER = "#FBF9F4";
const INK = "#17221A";
const MOSS = "#2F5E25";
const MOSS_LIGHT = "#4E9A3E";
const LINE = "#E3DDCF";
const MUTED = "#5E6656";

export default async function ScorecardImage({ params }: { params: { shareId: string } }) {
  const card = await loadSharedScorecard(params.shareId);
  const isIelts = card?.track === "ielts-speaking";
  const bands = isIelts && card?.ieltsBands ? SHARE_BANDS.filter((b) => typeof card.ieltsBands?.[b.key] === "number") : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: CREAM,
          padding: 56,
          fontFamily: "Georgia, serif",
          color: INK,
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: PAPER,
            border: `2px solid ${LINE}`,
            borderRadius: 36,
            padding: "44px 56px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 34, height: 34, borderRadius: 17, background: MOSS, display: "flex" }} />
              <div style={{ fontSize: 30, fontWeight: 700, color: MOSS }}>Parrot</div>
            </div>
            <div style={{ fontSize: 24, color: MUTED, display: "flex" }}>Practice scorecard</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 56 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 34, color: MUTED, display: "flex" }}>
                {card ? SHARE_TRACK_TITLES[card.track] ?? "Practice" : "Practice"}
              </div>
              <div style={{ fontSize: 132, lineHeight: 1, color: MOSS, display: "flex" }}>
                {card ? scoreText(card.track, card.overall) : "Parrot"}
              </div>
            </div>
            {bands.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
                {bands.map(({ key, label }) => {
                  const v = card!.ieltsBands![key];
                  return (
                    <div key={key} style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 24 }}>
                      <div style={{ width: 250, color: MUTED, display: "flex" }}>{label}</div>
                      <div style={{ flex: 1, height: 14, borderRadius: 7, background: LINE, display: "flex" }}>
                        <div style={{ width: `${(v / 9) * 100}%`, height: 14, borderRadius: 7, background: MOSS_LIGHT, display: "flex" }} />
                      </div>
                      <div style={{ width: 50, textAlign: "right", display: "flex", justifyContent: "flex-end" }}>{String(v)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ fontSize: 26, color: MUTED, display: "flex" }}>
            {isIelts ? "Practice estimate, not an official IELTS result · " : ""}Practised out loud with Tota
          </div>
        </div>
      </div>
    ),
    size
  );
}
