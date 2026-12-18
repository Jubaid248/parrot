"use client";

import React from "react";

interface IeltsIntroScreenProps {
  /** The parts this session covers. */
  parts: number[];
  onStartPractice: () => void;
}

const PARTS = [
  {
    part: 1,
    title: "Introduction and interview",
    time: "4–5 minutes",
    body: "Questions about you and three everyday topics. Two or three sentences is a full answer. Add a reason or an example without waiting to be asked.",
  },
  {
    part: 2,
    title: "Long turn",
    time: "3–4 minutes",
    body: "You get a topic card, one minute to prepare and space for notes. Then talk for one to two minutes. The examiner stops you at two minutes and asks a short question or two.",
  },
  {
    part: 3,
    title: "Discussion",
    time: "4–5 minutes",
    body: "Wider questions on the card's theme. Talk about people and society in general, give reasons, and expect a follow-up question if an answer is short.",
  },
];

export default function IeltsIntroScreen({ parts, onStartPractice }: IeltsIntroScreenProps) {
  const full = parts.length > 1;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="font-serif text-4xl font-normal leading-tight text-ink">
          {full ? "IELTS Speaking test" : `IELTS Speaking, Part ${parts[0]}`}
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-stone-muted">
          {full ? "11–14 minutes, all three parts in order." : "Just this part, run the way it is in the test."}
        </p>
      </div>

      <ol className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
        {PARTS.filter((p) => parts.includes(p.part)).map((p) => (
          <li key={p.part} className="px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="font-semibold text-ink">
                Part {p.part}: {p.title}
              </h2>
              <span className="text-sm text-moss">{p.time}</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-stone-muted">{p.body}</p>
          </li>
        ))}
      </ol>

      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone-muted">
        <li>Didn&apos;t catch a question? Say “Sorry, could you repeat that?” and Tota will ask it again.</li>
        <li>Tota won&apos;t comment on your answers, and moves on when time is up. That isn&apos;t a bad sign.</li>
        {full && <li>Tota asks your name first, but doesn&apos;t keep it. At a test centre your ID is checked too.</li>}
        <li>
          Your band is a practice estimate, not an official IELTS result. Parrot is not affiliated with or endorsed by
          the IELTS partners.
        </li>
      </ul>

      <button
        type="button"
        onClick={onStartPractice}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-moss px-6 py-4 text-base font-semibold text-cream transition-colors hover:bg-moss-deep"
      >
        {full ? "Begin the test" : `Begin Part ${parts[0]}`} <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
