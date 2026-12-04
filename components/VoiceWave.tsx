"use client";

import { useEffect, useRef } from "react";

interface VoiceWaveProps {
  /** Who is talking: Tota's voice, your microphone, or nobody. */
  source: "tota" | "you" | "idle";
  /** Your microphone level from 0 to 1, read every frame while you're talking. */
  getLevel?: () => number;
  className?: string;
}

const BARS = 28;

/**
 * One waveform for both sides of the conversation. It scrolls like a recording: while Tota
 * talks it follows a speech-like rhythm (browser voices don't expose their audio), and while
 * you talk it follows your real microphone level. When nobody is talking it lies flat.
 */
export default function VoiceWave({ source, getLevel, className = "" }: VoiceWaveProps) {
  const barsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const levels = useRef<number[]>(Array(BARS).fill(0));
  const getLevelRef = useRef(getLevel);
  getLevelRef.current = getLevel;

  useEffect(() => {
    let frame = 0;
    let last = 0;
    let syllable = 0;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      // About 16 samples a second reads as speech without looking jittery
      if (t - last < 60) return;
      last = t;

      let next = 0;
      if (source === "you") {
        next = Math.min(1, getLevelRef.current?.() ?? 0);
      } else if (source === "tota") {
        syllable += 1;
        // Short gaps between syllables, longer ones between phrases
        const gap = syllable % (4 + Math.floor(Math.random() * 3)) === 0 || Math.random() < 0.06;
        next = gap ? 0.05 : 0.3 + Math.random() * 0.7;
      }
      levels.current = [...levels.current.slice(1), next];
      levels.current.forEach((v, i) => {
        const bar = barsRef.current[i];
        if (bar) bar.style.transform = `scaleY(${reduceMotion ? (source === "idle" ? 0.08 : 0.5) : Math.max(0.08, v)})`;
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [source]);

  const color = source === "you" ? "bg-beak" : "bg-tealbird";
  return (
    <div className={`flex h-10 items-center justify-center gap-[3px] ${className}`} aria-hidden="true">
      {Array.from({ length: BARS }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            barsRef.current[i] = el;
          }}
          className={`h-full w-1.5 origin-center rounded-full transition-[transform,background-color] duration-100 ${
            source === "idle" ? "bg-line" : color
          }`}
          style={{ transform: "scaleY(0.08)" }}
        />
      ))}
    </div>
  );
}
