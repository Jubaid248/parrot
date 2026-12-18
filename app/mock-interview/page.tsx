"use client";

import { useCallback, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import FileUpload from "@/components/FileUpload";
import { friendlyError, requestErrorFrom, RequestError } from "@/lib/friendlyError";
import { OUT_OF_CREDITS_URL } from "@/lib/useLaunchTrack";

const DRAFT_JD = "parrot_draft_jd";
const DRAFT_RESUME = "parrot_draft_resume";

/** Removes job description and resume drafts that earlier versions kept in localStorage indefinitely. */
function clearLegacyDrafts() {
  for (const key of ["parrot_draft_jd", "parrot_draft_resume", "totapakhi_draft_jd", "totapakhi_draft_resume"]) {
    localStorage.removeItem(key);
  }
}

export default function MockInterviewSetupPage() {
  const router = useRouter();
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [mode, setMode] = useState<"practice" | "serious">("practice");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [missingFields, setMissingFields] = useState({ jd: false, resume: false });
  // Visitors who haven't signed in get one interview
  const [isGuest, setIsGuest] = useState(false);
  const [freeInterview, setFreeInterview] = useState<{ sessionId: string; status: string } | null>(null);

  const checkGuest = useCallback(async () => {
    try {
      const res = await fetch("/api/guest/interview", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setIsGuest(!data.signedIn);
      setFreeInterview(data.interview);
    } catch {
      // The form still works; the start request checks again
    }
  }, []);

  useEffect(() => {
    checkGuest();
  }, [checkGuest]);

  // The draft only survives a reload of this tab. A new visit starts blank, and
  // drafts older versions kept in localStorage are wiped.
  useEffect(() => {
    try {
      clearLegacyDrafts();
      const savedJd = sessionStorage.getItem(DRAFT_JD);
      const savedResume = sessionStorage.getItem(DRAFT_RESUME);
      if (savedJd) setJobDescription(savedJd);
      if (savedResume) {
        setResumeText(savedResume);
        setInputMode("paste");
      }
    } catch {
      // Storage can be blocked; the form still works without a draft
    }
  }, []);

  const handleJdChange = (val: string) => {
    setJobDescription(val);
    try {
      sessionStorage.setItem(DRAFT_JD, val);
    } catch {
      // Ignore
    }
  };

  const handleResumeChange = (val: string) => {
    setResumeText(val);
    try {
      sessionStorage.setItem(DRAFT_RESUME, val);
    } catch {
      // Ignore
    }
  };

  const handleFileTextExtracted = (text: string) => {
    handleResumeChange(text);
  };

  const handleStartSession = async () => {
    const missing = { jd: !jobDescription.trim(), resume: !resumeText.trim() };
    setMissingFields(missing);
    if (missing.jd || missing.resume) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "mock-interview",
          jobDescription: jobDescription.trim(),
          resumeText: resumeText.trim(),
        }),
      });

      if (res.status === 402) {
        router.push(OUT_OF_CREDITS_URL);
        return;
      }
      if (!res.ok) throw await requestErrorFrom(res);
      const data = await res.json();

      localStorage.setItem("currentSessionId", data.sessionId);
      try {
        sessionStorage.removeItem(DRAFT_JD);
        sessionStorage.removeItem(DRAFT_RESUME);
      } catch {
        // Ignore
      }

      const history = JSON.parse(localStorage.getItem("sessionHistory") || "[]");
      history.unshift({
        sessionId: data.sessionId,
        createdAt: new Date().toISOString(),
        status: "in_progress",
        track: "mock-interview",
      });
      localStorage.setItem("sessionHistory", JSON.stringify(history));

      router.push(`/interview/${data.sessionId}?mode=${mode}`);
    } catch (err) {
      // The free interview was already used, e.g. in another tab
      if (err instanceof RequestError && err.status === 403) {
        setError(err.message);
        checkGuest();
      } else {
        setError(friendlyError("start-questions", err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 px-4 sm:px-6 pt-10 sm:pt-14 pb-16">
      {/* Top Back Navigation */}
      <button
        onClick={() => router.push("/")}
        className="inline-flex items-center gap-1.5 text-sm text-stone-muted hover:text-ink transition-colors"
      >
        ← Back to home
      </button>

      {/* Title */}
      <div className="space-y-3 text-left">
        <p className="text-xs font-mono uppercase tracking-[0.14em] text-moss">Mock interview setup</p>
        <h1 className="font-serif font-normal text-5xl sm:text-6xl leading-[1.02] text-ink">
          Tell Tota about <span className="italic text-moss">the role.</span>
        </h1>
        <p className="text-base text-stone-muted max-w-2xl leading-relaxed">
          Paste the job description and add your resume. Tota writes behavioral and technical questions that match
          your experience to the job.
        </p>
        {isGuest && !freeInterview && (
          <p className="text-sm font-semibold text-moss">Your first interview is free, with no sign-in.</p>
        )}
      </div>

      {freeInterview ? (
        <div className="boon-card space-y-4 rounded-3xl p-5 sm:p-10">
          <h2 className="font-serif text-3xl text-ink">
            {freeInterview.status === "completed" ? "You've taken your free interview" : "You have an interview in progress"}
          </h2>
          <p className="text-sm text-stone-muted">
            {freeInterview.status === "completed"
              ? "Sign in to keep your report and take more interviews. New accounts get free sessions."
              : "Pick up where you left off. Your answers so far are saved."}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {freeInterview.status === "completed" ? (
              <>
                <button
                  type="button"
                  onClick={() => signIn("google", { callbackUrl: "/mock-interview" })}
                  className="rounded-xl bg-moss px-5 py-3 text-sm font-semibold text-cream hover:bg-moss-deep"
                >
                  Sign in with Google
                </button>
                <Link href={`/report/${freeInterview.sessionId}`} className="text-sm font-semibold text-moss underline underline-offset-4">
                  View your report
                </Link>
              </>
            ) : (
              <Link
                href={`/interview/${freeInterview.sessionId}`}
                className="rounded-xl bg-moss px-5 py-3 text-sm font-semibold text-cream hover:bg-moss-deep"
              >
                Continue interview
              </Link>
            )}
          </div>
        </div>
      ) : (
      /* Main Form Box */
      <div className="boon-card rounded-3xl p-5 sm:p-10 space-y-8">
        {/* Job Description */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="job-description"
              className="text-sm font-semibold text-ink flex items-center gap-2"
            >
              <span className="font-mono text-xs text-moss">01</span>
              Job description
            </label>
            <span className="text-stone-soft font-mono">{jobDescription.length} chars</span>
          </div>
          <textarea
            id="job-description"
            rows={7}
            value={jobDescription}
            onChange={(e) => {
              handleJdChange(e.target.value);
              if (missingFields.jd) setMissingFields((m) => ({ ...m, jd: false }));
            }}
            placeholder="Paste the target job description, role responsibilities, and required technical skills..."
            className="w-full rounded-2xl boon-input px-5 py-4 text-sm text-ink placeholder:text-stone-soft focus:outline-none resize-y leading-relaxed font-sans"
          />
          {missingFields.jd && (
            <p role="alert" className="text-sm text-beak-deep">Add the job description so Tota can tailor your questions.</p>
          )}
        </div>

        {/* Resume Input Mode */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-ink flex items-center gap-2">
              <span className="font-mono text-xs text-moss">02</span>
              Your resume
            </label>
            <div className="flex items-center bg-cream p-1 rounded-xl border border-line text-xs">
              <button
                type="button"
                onClick={() => setInputMode("upload")}
                className={`px-4 py-1.5 rounded-lg font-bold transition-all ${inputMode === "upload"
                    ? "bg-white text-ink shadow-sm"
                    : "text-stone-muted hover:text-ink"
                  }`}
              >
                Upload file
              </button>
              <button
                type="button"
                onClick={() => setInputMode("paste")}
                className={`px-4 py-1.5 rounded-lg font-bold transition-all ${inputMode === "paste"
                    ? "bg-white text-ink shadow-sm"
                    : "text-stone-muted hover:text-ink"
                  }`}
              >
                Paste text
              </button>
            </div>
          </div>

          {inputMode === "upload" ? (
            <div className="space-y-3">
              <FileUpload onTextExtracted={handleFileTextExtracted} />
              {resumeText && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-stone-muted px-1">
                    <span>Extracted Resume Content</span>
                    <span className="font-mono">{resumeText.length} characters</span>
                  </div>
                  <textarea
                    rows={4}
                    value={resumeText}
                    onChange={(e) => handleResumeChange(e.target.value)}
                    className="w-full rounded-2xl boon-input px-4 py-3 text-xs text-ink/80 focus:outline-none resize-y"
                  />
                </div>
              )}
            </div>
          ) : (
            <textarea
              id="resume-text"
              rows={7}
              value={resumeText}
              onChange={(e) => handleResumeChange(e.target.value)}
              placeholder="Paste your resume content, experience, accomplishments, and skills here..."
              className="w-full rounded-2xl boon-input px-5 py-4 text-sm text-ink placeholder:text-stone-soft focus:outline-none resize-y leading-relaxed font-sans"
            />
          )}
        </div>

        {missingFields.resume && !resumeText.trim() && (
          <p role="alert" className="-mt-5 text-sm text-beak-deep">Add your resume (upload or paste).</p>
        )}

        {/* Mode Selector */}
        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className="font-mono text-xs text-moss">03</span>
            Interview format
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              onClick={() => setMode("practice")}
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${mode === "practice"
                  ? "bg-moss/5 border-moss-light shadow-lg shadow-moss-light/10"
                  : "bg-cream/60 border-line hover:border-stone-soft/40"
                }`}
            >
              <div className="flex items-center justify-between pb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-moss-light" />
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-moss-light/20 text-moss font-bold">
                  Casual
                </span>
              </div>
              <h4 className="text-base font-semibold text-ink">Practice</h4>
              <p className="text-[11px] text-stone-muted mt-1">
                Tap-to-record, optional camera toggle, no screen lock.
              </p>
            </div>

            <div
              onClick={() => setMode("serious")}
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${mode === "serious"
                  ? "bg-beak-soft border-beak shadow-lg shadow-beak/10"
                  : "bg-cream/60 border-line hover:border-stone-soft/40"
                }`}
            >
              <div className="flex items-center justify-between pb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-beak" />
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-beak/20 text-beak-deep font-bold">
                  Proctored
                </span>
              </div>
              <h4 className="text-base font-semibold text-ink">Proctored interview</h4>
              <p className="text-[11px] text-stone-muted mt-1">
                Fullscreen takeover, mandatory video, hands-free auto recording.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-beak/10 border border-beak/30 rounded-2xl p-4 text-sm text-beak-deep font-medium">
            {error}
          </div>
        )}

        <button
          id="start-interview-btn"
          onClick={handleStartSession}
          disabled={loading}
          className="w-full py-4 px-8 rounded-2xl bg-moss hover:bg-moss-deep disabled:bg-line disabled:text-stone-soft disabled:shadow-none disabled:cursor-not-allowed text-cream font-semibold text-base transition-all shadow-[0_3px_0_#1C3B16] active:translate-y-[3px] active:shadow-none flex items-center justify-center gap-3"
        >
          {loading ? (
            <span className="flex items-center gap-3">
              <svg className="animate-spin h-5 w-5 text-cream" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Tota is reading your resume and writing your questions. About 10 seconds.
            </span>
          ) : (
            <>
              <span>Start mock interview</span>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </>
          )}
        </button>
      </div>
      )}
    </div>
  );
}
