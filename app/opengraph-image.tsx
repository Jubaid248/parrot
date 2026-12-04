import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Parrot — practice job interviews and IELTS Speaking out loud";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Brand colours from tailwind.config.ts
const CREAM = "#F5F1E8";
const INK = "#17221A";
const MOSS = "#2F5E25";
const MOSS_DEEP = "#1C3B16";
const BEAK = "#E2432B";
const LINE = "#E3DDCF";
const MUTED = "#5E6656";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: CREAM,
          padding: "64px 72px",
          fontFamily: "Georgia, serif",
          color: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: 22, background: MOSS, display: "flex" }} />
          <div style={{ fontSize: 36, fontWeight: 700, color: MOSS_DEEP }}>Parrot</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, lineHeight: 1.05, display: "flex", flexDirection: "column" }}>
            <span>Practice out loud.</span>
            <span style={{ color: MOSS }}>Walk in ready.</span>
          </div>
          <div style={{ fontSize: 30, color: MUTED, display: "flex" }}>
            AI mock interviews and IELTS Speaking practice, with feedback in minutes.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {["Job interviews", "IELTS Speaking", "Debate", "Negotiation"].map((t, i) => (
            <div
              key={t}
              style={{
                display: "flex",
                fontSize: 24,
                padding: "10px 22px",
                borderRadius: 999,
                border: `2px solid ${i === 1 ? BEAK : LINE}`,
                color: i === 1 ? BEAK : INK,
                background: "#FBF9F4",
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
