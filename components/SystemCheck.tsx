"use client";

import React, { useEffect, useRef, useState } from "react";

interface SystemCheckProps {
  /** `typed`: the user chose to type answers (practice mode, non-IELTS tracks only). */
  onStartInterview: (mode: "practice" | "serious", typed: boolean) => void;
  trackName?: string;
  onRequestCamera: () => Promise<boolean>;
  cameraActive: boolean;
  cameraError?: string;
  initialMode?: "practice" | "serious";
  /** Set when the session can only run one way, so there is nothing to choose. */
  fixedMode?: "practice" | "serious";
  /** The parts an IELTS session covers. */
  ieltsParts?: number[];
}

const MODES = {
  practice: {
    chips: ["Your own pace", "Camera optional", "Tap to record"],
    start: "Start practice",
    fine: "You can turn your camera on any time.",
  },
  serious: {
    chips: ["Full screen", "Camera on", "Records automatically"],
    start: "Start interview",
    fine: "Leaving full screen or switching tabs shows up in your report.",
  },
} as const;

const IELTS_PARTS = [
  { part: 1, title: "Introduction and interview", time: "4–5 min" },
  { part: 2, title: "Long turn", time: "3–4 min" },
  { part: 3, title: "Discussion", time: "4–5 min" },
];

/** One small card: pick a mode, (for a real interview) turn on camera and mic, start. */
export default function SystemCheck({
  onStartInterview,
  trackName,
  onRequestCamera,
  cameraActive,
  cameraError,
  initialMode = "practice",
  fixedMode,
  ieltsParts = [1, 2, 3],
}: SystemCheckProps) {
  const [chosenMode, setMode] = useState<"practice" | "serious">(initialMode);
  const mode = fixedMode ?? chosenMode;
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [requesting, setRequesting] = useState(false);
  const [micError, setMicError] = useState("");
  const [typed, setTyped] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);

  // Turn on camera and mic, and listen to the mic so the user can see it works
  const handleEnableMedia = async () => {
    setRequesting(true);
    try {
      // IELTS is marked on what you say, so it needs no camera
      if (!isIelts) {
        const ok = await onRequestCamera();
        if (!ok) return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      audioContextRef.current = audioCtx;
      setMicActive(true);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        setMicLevel(Math.min(1, sum / data.length / 70));
        frameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Permission problems surface through cameraError (and micError for IELTS)
      if (isIelts) setMicError("Microphone access was blocked. Allow it in your browser to take the test.");
    } finally {
      setRequesting(false);
    }
  };

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const serious = mode === "serious";
  const isIelts = trackName === "ielts-speaking";
  const devicesReady = (isIelts || cameraActive) && micActive;
  const canStart = !serious || devicesReady;
  const copy = MODES[mode];

  // An IELTS real test: what is coming, the mic, and start
  if (isIelts && fixedMode === "serious") {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
        <h1 className="font-serif text-5xl font-normal leading-tight text-ink">IELTS Speaking test</h1>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {IELTS_PARTS.filter((p) => ieltsParts.includes(p.part)).map((p) => (
            <div key={p.part} className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-ink">
                <span className="font-semibold">Part {p.part}</span>
                <span className="ml-3 text-stone-muted">{p.title}</span>
              </dt>
              <dd className="shrink-0 text-sm text-stone-muted">{p.time}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex min-h-[44px] items-center justify-between gap-3">
          <span className="font-semibold text-ink">Microphone</span>
          {micActive ? (
            <span className="flex items-center gap-3 text-moss">
              <span className="flex h-5 items-end gap-0.5" aria-hidden="true">
                {[0.5, 0.8, 1, 0.7].map((k, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-moss-light transition-[height] duration-75"
                    style={{ height: `${Math.max(4, Math.round(20 * Math.min(1, micLevel * k * 1.4)))}px` }}
                  />
                ))}
              </span>
              <span className="font-semibold">Ready</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleEnableMedia}
              disabled={requesting}
              className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-moss/50 disabled:opacity-60"
            >
              {requesting ? "Connecting…" : "Turn on"}
            </button>
          )}
        </div>
        {micError && (
          <p role="alert" className="mt-2 rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
            {micError}
          </p>
        )}
        <button
          type="button"
          onClick={() => onStartInterview("serious", false)}
          disabled={!micActive}
          className="mt-5 w-full rounded-2xl bg-moss py-4 text-base font-semibold text-cream transition-colors hover:bg-moss-deep disabled:cursor-not-allowed disabled:opacity-40"
        >
          Start test
        </button>
        <p className="mt-3 text-center text-sm text-stone-muted">The test runs in full screen.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <div className="rounded-[1.75rem] border border-line bg-white px-6 pb-6 pt-8 text-center shadow-[0_30px_60px_-30px_rgba(23,34,26,0.18)] sm:px-8">
        <h1 className="font-serif text-4xl font-normal leading-tight text-ink sm:text-[2.6rem]">Ready when you are</h1>
        <p className="mt-2 text-sm text-stone-muted">
          {fixedMode ? "Tota asks, and you answer at your own pace." : "Pick a mode and Tota will take it from there."}
        </p>

        {/* Mode switch */}
        {!fixedMode && (
        <div role="radiogroup" aria-label="Interview mode" className="relative mt-6 grid grid-cols-2 rounded-2xl border border-line bg-cream p-1">
          <span
            aria-hidden="true"
            className={`absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-[0_2px_8px_rgba(23,34,26,0.1)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              serious ? "translate-x-full" : ""
            }`}
          />
          {(["practice", "serious"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`relative z-10 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                mode === m ? "text-ink" : "text-stone-muted hover:text-ink"
              }`}
            >
              {m === "practice" ? "Practice" : isIelts ? "Real test" : "Real interview"}
            </button>
          ))}
        </div>
        )}

        {/* What this mode means */}
        <div key={mode} className="mt-4 flex min-h-[30px] flex-wrap justify-center gap-2">
          {(isIelts
            ? serious
              ? ["Full screen", "Questions by ear", "Records automatically"]
              : ["Your own pace", "Tap to record"]
            : !serious && typed
            ? ["Your own pace", "Type your answers"]
            : copy.chips
          ).map((chip, i) => (
            <span
              key={chip}
              className="animate-chip-in inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs text-ink"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${serious ? "bg-beak" : "bg-moss-light"}`} aria-hidden="true" />
              {chip}
            </span>
          ))}
        </div>

        {/* No mic, a noisy room or a slow connection: answer in writing instead (practice only) */}
        {!serious && !isIelts && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-left">
            <input
              type="checkbox"
              checked={typed}
              onChange={(e) => setTyped(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-moss"
            />
            <span>
              <span className="block text-sm font-medium text-ink">Type my answers instead</span>
              <span className="block text-xs text-stone-muted">
                For no mic, a noisy room or a slow connection. You get feedback on content and structure; pace and filler
                words aren&apos;t scored.
              </span>
            </span>
          </label>
        )}

        {/* Real interview needs camera and mic */}
        {serious && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-left">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  devicesReady ? "bg-moss-light shadow-[0_0_0_4px_rgba(78,154,62,0.18)]" : "bg-beak"
                }`}
              />
              <span className="text-sm font-medium text-ink">
                {isIelts ? (devicesReady ? "Mic ready" : "Mic needed") : devicesReady ? "Camera and mic ready" : "Camera and mic needed"}
              </span>
            </div>
            {devicesReady ? (
              <span className="flex h-4 items-end gap-0.5" aria-label="Microphone level">
                {[0.5, 0.8, 1, 0.7].map((k, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-moss-light transition-[height] duration-75"
                    style={{ height: `${Math.max(3, Math.round(16 * Math.min(1, micLevel * k * 1.4)))}px` }}
                  />
                ))}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleEnableMedia}
                disabled={requesting}
                className="whitespace-nowrap rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-60"
              >
                {requesting ? "Connecting…" : "Turn on"}
              </button>
            )}
          </div>
        )}

        {serious && isIelts && micError && (
          <p role="alert" className="mt-2 rounded-xl border border-beak/30 bg-beak-soft p-2.5 text-left text-xs text-beak-deep">
            {micError}
          </p>
        )}

        {serious && !isIelts && cameraError && (
          <p role="alert" className="mt-2 rounded-xl border border-beak/30 bg-beak-soft p-2.5 text-left text-xs text-beak-deep">
            {cameraError}
          </p>
        )}

        <button
          type="button"
          onClick={() => onStartInterview(mode, !serious && !isIelts && typed)}
          disabled={!canStart}
          className={`mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-semibold text-cream transition-all duration-200 hover:-translate-y-px disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-35 ${
            serious ? "bg-ink hover:bg-moss-deep" : "bg-moss hover:bg-moss-deep"
          }`}
        >
          {serious && isIelts ? "Start test" : copy.start} <span aria-hidden="true">→</span>
        </button>
        {!(isIelts && !serious) && <p className="mt-3 text-xs text-stone-soft">{copy.fine}</p>}
      </div>
    </div>
  );
}
