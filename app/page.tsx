"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import HeroParrot from "@/components/HeroParrot";
import { useLaunchTrack, type QuickTrack } from "@/lib/useLaunchTrack";

const QUICK_MODES: { track: QuickTrack; title: string; body: string; dot: string }[] = [
  {
    track: "communication-builder",
    title: "Communication Builder",
    body: "Small talk, explaining ideas simply, and speaking methods you can reuse anywhere.",
    dot: "bg-beak",
  },
  {
    track: "debate-practice",
    title: "Debate Practice",
    body: "Argue a motion while Tota pushes back on your weakest point.",
    dot: "bg-tealbird",
  },
  {
    track: "negotiation-practice",
    title: "Negotiation Practice",
    body: "Role-play a deal. Tota stays in character and remembers every offer.",
    dot: "bg-amber-500",
  },
];

// Answers are drawn from the Privacy Policy and Terms so the FAQ makes no new promises.
const FAQ = [
  {
    q: "Is my video uploaded?",
    a: "No. Eye contact and posture are read on your own device, and the video is never uploaded or stored. Only a summary, such as how often you looked at the camera, is saved with your report.",
  },
  {
    q: "Do you keep my voice recordings?",
    a: "No. A recording is sent to our server only to turn it into text, then discarded. We keep the transcript and your feedback report, and they are deleted automatically after 90 days.",
  },
  {
    q: "How accurate is the IELTS band?",
    a: "It is a practice estimate, not an official IELTS result. Tota scores the four public criteria from your transcript, and pronunciation is estimated from text, so treat it as a guide to what to work on.",
  },
  {
    q: "Do I need a webcam?",
    a: "No. IELTS Speaking needs only a microphone, and mock interviews have a practice mode with the camera off. Turn the camera on if you want presence feedback.",
  },
  {
    q: "Which browser should I use?",
    a: "A recent Chrome or Edge on a laptop gives the smoothest experience, with live captions while you speak. Other modern browsers work too; your answer is transcribed after you finish instead.",
  },
  {
    q: "Is it free?",
    a: "Parrot is free to try: take one full mock interview and each part of an IELTS Speaking test without signing in. Every new account gets 2 full practice sessions and 1 real IELTS Speaking test free. After that you can buy a pack of sessions in taka or dollars. There's no subscription, and sessions never expire.",
  },
  {
    q: "Can I delete my data?",
    a: "Yes. Go to My interviews and choose Delete my data at any time. You can also disconnect Parrot from your Google Account.",
  },
];

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

const PILLARS = [
  {
    title: "Your words",
    body: "Checks every answer against STAR so your stories land with a clear situation, action and result.",
    visual: (
      <div className="flex flex-wrap gap-1.5">
        {["Situation", "Task", "Action", "Result"].map((s, i) => (
          <span
            key={s}
            className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${
              i < 3 ? "bg-moss/5 border-moss/20 text-moss" : "bg-beak/5 border-beak/25 text-beak-deep"
            }`}
          >
            {i < 3 ? "✓ " : "+ "}
            {s}
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "Your voice",
    body: "Tracks speaking pace, filler words and long pauses, then shows you exactly where you rushed.",
    visual: (
      <div className="flex items-end gap-[3px] h-8">
        {[10, 18, 26, 14, 30, 22, 12, 28, 20, 16, 24, 10, 18, 26, 14].map((h, i) => (
          <span key={i} className="w-1.5 rounded-full bg-moss-light/70" style={{ height: h }} />
        ))}
      </div>
    ),
  },
  {
    title: "Your presence",
    body: "Reads eye contact and posture from your webcam. It runs on your device, so video never leaves it.",
    visual: (
      <div className="space-y-1.5" title="Sample figures">
        {[
          ["Eye contact", 92],
          ["Posture", 84],
        ].map(([label, v]) => (
          <div key={label} className="flex items-center gap-2 text-[11px] text-stone-muted">
            <span className="w-16">{label}</span>
            <span className="flex-1 h-1.5 rounded-full bg-line overflow-hidden">
              <span className="block h-full rounded-full bg-moss-light" style={{ width: `${v}%` }} />
            </span>
            <span className="w-7 text-right font-mono text-ink">{v}%</span>
          </div>
        ))}
      </div>
    ),
  },
];

const STEPS = [
  { n: "01", title: "Add your resume", body: "Upload a PDF and pick a role. Tota tailors questions to your experience." },
  { n: "02", title: "Talk it through", body: "Answer out loud, camera on, like the real thing. Tota listens and follows up." },
  { n: "03", title: "Get your report", body: "A scorecard with what worked, what to fix, and stronger model answers." },
];

const SAMPLE_TABS = [
  ["presence", "Presence"],
  ["voice", "Voice and STAR"],
] as const;

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"presence" | "voice">("presence");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { launchTrack, loadingTrack, launchError } = useLaunchTrack();

  // Arrow keys move between the sample-report tabs (WAI-ARIA tabs pattern)
  const onTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const last = SAMPLE_TABS.length - 1;
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowRight" ? (index === last ? 0 : index + 1) : index === 0 ? last : index - 1;
    setActiveTab(SAMPLE_TABS[next][0]);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="text-ink overflow-x-hidden">
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center">
        <div className="space-y-6 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-line bg-paper text-xs text-stone-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-moss-light" />
            Job interviews and IELTS Speaking · free to try
          </div>

          <h1 className="font-serif font-normal text-[3.25rem] sm:text-7xl leading-[0.98] tracking-tight">
            Practice out loud.
            <br />
            <span className="italic text-moss">Walk in ready.</span>
          </h1>

          <p className="text-base sm:text-lg text-stone-muted max-w-md leading-relaxed">
            Tota, your AI interviewer, asks real interview questions, listens to your answers, and coaches your words, voice and
            body language, so the real interview feels like a rerun. Preparing for IELTS? Tota runs the full Speaking test too.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/mock-interview"
              className="px-6 py-3 rounded-xl bg-moss text-cream text-sm sm:text-base font-semibold shadow-[0_3px_0_#1C3B16] hover:translate-y-[1px] hover:shadow-[0_2px_0_#1C3B16] active:translate-y-[3px] active:shadow-none transition-all"
            >
              Start interview
            </Link>
            <Link
              href="/ielts"
              className="px-6 py-3 rounded-xl border border-moss/30 bg-paper text-moss text-sm sm:text-base font-semibold hover:border-moss hover:text-moss-deep transition-colors"
            >
              IELTS Speaking test
            </Link>
            <a
              href="#how-it-works"
              className="px-2 py-3 text-sm sm:text-base font-medium text-moss hover:text-moss-deep transition-colors"
            >
              How it works →
            </a>
          </div>

          <Link href="/try" className="inline-block text-sm font-semibold text-moss underline decoration-moss/30 underline-offset-4 hover:decoration-moss">
            Or try one question now, no sign-in →
          </Link>

          <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-stone-muted">
            {["Runs in your browser", "Video stays on your device", "Instant scorecard"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-moss" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <HeroParrot />
      </section>

      {/* What Tota listens for */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss mb-3">What Tota listens for</p>
          <h2 className="font-serif font-normal text-4xl sm:text-5xl leading-tight">
            Feedback on everything an interviewer notices.
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PILLARS.map((p) => (
            <div
              key={p.title}
              className="group rounded-2xl bg-paper border border-line p-6 flex flex-col gap-5 hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgba(23,34,26,0.35)] transition-all duration-300"
            >
              <div className="h-12 flex items-center">{p.visual}</div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{p.title}</h3>
                <p className="text-sm text-stone-muted leading-relaxed">{p.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Practice modes */}
      <section id="modes" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 scroll-mt-28">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss mb-3">Ways to practice</p>
          <h2 className="font-serif font-normal text-4xl sm:text-5xl leading-tight">One coach, five kinds of speaking.</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Mock interview */}
          <Link
            href="/mock-interview"
            className="group rounded-2xl bg-paper border border-line p-6 sm:p-8 flex flex-col gap-4 hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgba(23,34,26,0.35)] transition-all duration-300"
          >
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-moss">Mock interview</span>
            <h3 className="font-serif text-3xl leading-tight">Questions built from your resume and the job.</h3>
            <p className="text-sm text-stone-muted leading-relaxed">
              Upload your resume and paste the job description. Tota asks about your real projects, follows up when an
              answer is thin, and scores every story against STAR.
            </p>
            <span className="mt-auto text-sm font-semibold text-moss group-hover:text-moss-deep">Start a mock interview →</span>
          </Link>

          {/* IELTS Speaking */}
          <Link
            href="/ielts"
            className="group rounded-2xl bg-paper border border-line p-6 sm:p-8 flex flex-col gap-4 hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgba(23,34,26,0.35)] transition-all duration-300"
          >
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-beak-deep">IELTS Speaking</span>
            <h3 className="font-serif text-3xl leading-tight">The full Speaking test, timed like the real one.</h3>
            <ul className="grid grid-cols-3 gap-2 text-xs">
              {[
                ["Part 1", "Interview", "4–5 min"],
                ["Part 2", "Cue card", "1 min prep, 2 min talk"],
                ["Part 3", "Discussion", "4–5 min"],
              ].map(([part, name, time]) => (
                <li key={part} className="rounded-xl bg-cream/60 border border-line p-3">
                  <div className="font-semibold text-ink">{part}</div>
                  <div className="text-stone-muted">{name}</div>
                  <div className="text-moss font-medium mt-1">{time}</div>
                </li>
              ))}
            </ul>
            <p className="text-sm text-stone-muted leading-relaxed">
              An estimated band for fluency and coherence, vocabulary, grammar and pronunciation, plus a band 8+
              version of your answers. Take the whole test or one part.
            </p>
            <span className="mt-auto text-sm font-semibold text-moss group-hover:text-moss-deep">Practice IELTS Speaking →</span>
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {QUICK_MODES.map((m) => (
            <button
              key={m.track}
              type="button"
              onClick={() => launchTrack(m.track)}
              disabled={loadingTrack !== null}
              className="group text-left rounded-2xl bg-paper border border-line p-6 flex flex-col gap-3 hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgba(23,34,26,0.35)] transition-all duration-300 disabled:opacity-70 disabled:hover:translate-y-0"
            >
              <span className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${m.dot}`} aria-hidden="true" />
                <span className="text-lg font-semibold">{m.title}</span>
              </span>
              <span className="text-sm text-stone-muted leading-relaxed">{m.body}</span>
              <span className="mt-auto text-sm font-semibold text-moss group-hover:text-moss-deep">
                {loadingTrack === m.track ? "Starting…" : "Start now →"}
              </span>
            </button>
          ))}
        </div>

        {launchError && (
          <p role="alert" className="mt-4 rounded-xl border border-beak/30 bg-beak-soft px-4 py-3 text-sm text-ink">
            {launchError}
          </p>
        )}
      </section>

      {/* Sample report */}
      <section id="sample-report" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20">
        <div className="rounded-3xl bg-paper border border-line p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
          <div className="lg:col-span-2 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss">Sample report</p>
            <h2 className="font-serif font-normal text-4xl leading-tight">See exactly what to fix before it counts.</h2>
            <p className="text-sm text-stone-muted leading-relaxed">
              Every answer gets scored on content, delivery and presence, with a short note on what to try next time.
            </p>
            <Link href="/mock-interview" className="inline-block text-sm font-semibold text-moss hover:text-moss-deep">
              Try it with your own resume →
            </Link>
          </div>

          <div className="lg:col-span-3 rounded-2xl bg-white border border-line p-4 sm:p-5 space-y-4 shadow-[0_24px_50px_-30px_rgba(23,34,26,0.4)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-mono text-stone-soft">
                <span className="mr-2 rounded-full bg-beak-soft px-2 py-0.5 text-beak-deep">Sample</span>
                Question 2 of 6 · Senior software engineer
              </span>
              <div role="tablist" aria-label="Sample report view" className="flex p-1 rounded-full bg-cream text-xs font-medium">
                {SAMPLE_TABS.map(([key, label], i) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    id={`sample-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    aria-controls="sample-tabpanel"
                    tabIndex={activeTab === key ? 0 : -1}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                    className={`px-3 py-1 rounded-full transition-all ${
                      activeTab === key ? "bg-white text-ink shadow-sm" : "text-stone-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <p className="font-serif text-xl sm:text-2xl leading-snug">
              &ldquo;Describe a major system migration you led under strict latency requirements.&rdquo;
            </p>

            <div id="sample-tabpanel" role="tabpanel" aria-labelledby={`sample-tab-${activeTab}`}>
            {activeTab === "presence" ? (
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["Eye contact", "92%", "Confident"],
                  ["Composure", "Steady", "Low fidgeting"],
                  ["Posture", "Upright", "Engaged"],
                ].map(([label, value, note]) => (
                  <div key={label} className="rounded-xl bg-cream/60 border border-line p-3">
                    <div className="text-[11px] text-stone-muted">{label}</div>
                    <div className="text-lg font-semibold">{value}</div>
                    <div className="text-[11px] text-moss font-medium">{note}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["Pace", "140 wpm", "Natural"],
                  ["Filler words", "2", "Barely noticeable"],
                  ["STAR", "3 of 4", "Add the result"],
                ].map(([label, value, note], i) => (
                  <div key={label} className="rounded-xl bg-cream/60 border border-line p-3">
                    <div className="text-[11px] text-stone-muted">{label}</div>
                    <div className="text-lg font-semibold">{value}</div>
                    <div className={`text-[11px] font-medium ${i === 2 ? "text-beak-deep" : "text-moss"}`}>{note}</div>
                  </div>
                ))}
              </div>
            )}
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-moss/5 border border-moss/15 p-3">
              <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-moss text-cream text-[11px] font-semibold flex items-center justify-center">
                T
              </span>
              <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
                Strong setup and clear trade-offs. Close with the outcome: how much did latency drop, and how did you
                measure it?
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-24 scroll-mt-28">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss mb-3">How it works</p>
          <h2 className="font-serif font-normal text-4xl sm:text-5xl leading-tight">Three steps to your first report.</h2>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-px rounded-2xl overflow-hidden border border-line bg-line">
          {STEPS.map((s) => (
            <li key={s.n} className="bg-paper p-6 sm:p-8 space-y-3">
              <span className="font-serif text-4xl text-moss">{s.n}</span>
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <p className="text-sm text-stone-muted leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-24 scroll-mt-28">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="max-w-sm">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss mb-3">Questions</p>
            <h2 className="font-serif font-normal text-4xl sm:text-5xl leading-tight">Before you start.</h2>
          </div>
          <div className="lg:col-span-2 divide-y divide-line rounded-2xl border border-line bg-paper">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-5 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="text-xl leading-none text-moss transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="pb-5 text-sm text-stone-muted leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-moss-deep text-cream px-6 sm:px-12 py-12 sm:py-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="absolute -right-20 -top-24 w-80 h-80 rounded-full bg-moss/60" aria-hidden="true" />
          <div className="absolute right-24 -bottom-28 w-64 h-64 rounded-full bg-moss/40" aria-hidden="true" />
          <div className="relative space-y-3 max-w-lg">
            <h2 className="font-serif font-normal text-4xl sm:text-5xl leading-tight">
              Your next interview, <span className="italic">rehearsed.</span>
            </h2>
            <p className="text-cream/70 text-sm sm:text-base">Free to start. Bring your resume and a quiet room.</p>
          </div>
          <div className="relative flex flex-wrap items-center gap-3 self-start md:self-auto">
            <Link
              href="/mock-interview"
              className="whitespace-nowrap px-7 py-3.5 rounded-xl bg-cream text-moss-deep font-semibold shadow-[0_3px_0_rgba(0,0,0,0.25)] hover:translate-y-[1px] active:translate-y-[3px] active:shadow-none transition-all"
            >
              Start interview
            </Link>
            <Link
              href="/try"
              className="whitespace-nowrap px-5 py-3.5 rounded-xl border border-cream/30 text-cream font-semibold hover:bg-cream/10 transition-colors"
            >
              Try one question
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-stone-muted">
        <div className="flex items-center gap-3">
          <div className="relative w-9 h-9 rounded-full overflow-hidden border border-line">
            <Image src="/creators/jubaid.jpg" alt="Md. Jubaid Hasan" fill className="object-cover" />
          </div>
          <Link href="/creators" className="text-ink font-medium hover:text-moss transition-colors">
            Built by Md. Jubaid Hasan &amp; team
          </Link>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/mock-interview" className="hover:text-ink transition-colors">
            Mock interview
          </Link>
          <Link href="/ielts" className="hover:text-ink transition-colors">
            IELTS Speaking
          </Link>
          <Link href="/pricing" className="hover:text-ink transition-colors">
            Pricing
          </Link>
          <Link href="/creators" className="hover:text-ink transition-colors">
            Creators
          </Link>
          <Link href="/privacy" className="hover:text-ink transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-ink transition-colors">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
