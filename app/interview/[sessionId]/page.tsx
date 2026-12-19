/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any */
"use client";

import ParrotLogo from "@/components/ParrotLogo";
import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import AudioRecorder from "@/components/AudioRecorder";
import TypedAnswer from "@/components/TypedAnswer";
import FrameworkIntroScreen from "@/components/FrameworkIntroScreen";
import ExamStage from "@/components/ExamStage";
import IeltsIntroScreen from "@/components/IeltsIntroScreen";
import DebateIntroScreen from "@/components/DebateIntroScreen";
import NegotiationIntroScreen from "@/components/NegotiationIntroScreen";
import QuestionAudioControl from "@/components/QuestionAudioControl";
import CameraPreview from "@/components/CameraPreview";
import InterviewStage from "@/components/InterviewStage";
import ProctoringBar from "@/components/ProctoringBar";
import FullscreenWarning from "@/components/FullscreenWarning";
import SystemCheck from "@/components/SystemCheck";
import InterviewCountdown from "@/components/InterviewCountdown";
import { useProctorShield, type ProctorViolation } from "@/components/ProctorShield";
import { useQuestionSpeech } from "@/lib/speech/useQuestionSpeech";
import { friendlyError, requestErrorFrom, RequestError } from "@/lib/friendlyError";
import {
  CUE_CARD_PREP_SECONDS,
  CUE_CARD_START_LINE,
  cueCardLine,
  endLine,
  greetingFor,
  turnLimits,
} from "@/lib/ielts/examiner";
import { INTERVIEW_CLOSING } from "@/lib/conversation/metaRequests";
import type { BodyLanguageMetrics, BodyLanguageAnalyzer } from "@/lib/bodyLanguage/BodyLanguageAnalyzer";

interface FrameworkStepItem {
  letter: string;
  label: string;
  description: string;
}

interface QuestionDetail {
  framework?: string;
  bulletPoints?: string[];
  frameworkSteps?: FrameworkStepItem[];
  spokenPrefix?: string;
  followUpStyle?: string | null;
  part?: number;
  kind?: string;
  setting?: string;
  motion?: string;
  side?: string;
  yourGoal?: string;
  yourWalkAway?: string;
  counterpart?: string;
  [key: string]: unknown;
}

const TRACK_TITLES: Record<string, string> = {
  "mock-interview": "Mock interview",
  "ielts-speaking": "IELTS Speaking",
  "communication-builder": "Communication practice",
  "debate-practice": "Debate practice",
  "negotiation-practice": "Negotiation practice",
};

// Old IELTS sessions have no `kind`; their cue card was always the third question
function isCueCardTurn(detail: QuestionDetail | undefined, index: number): boolean {
  return detail?.kind ? detail.kind === "cue-card" : index === 2;
}

const FOLLOW_UP_LABELS: Record<string, string> = {
  "small-talk": "Tota replies",
  "method-probe": "Follow-up",
  "debate-rebuttal": "Tota's rebuttal",
  "debate-cross-exam": "Cross-examination",
  "negotiation-counterpart": "Counterpart responds",
  "negotiation-pressure": "Pressure tactic",
}

interface InterviewState {
  sessionId: string;
  questions: string[];
  questionDetails?: QuestionDetail[];
  track?: string;
  totalQuestions: number;
  currentQuestionIndex: number;
  currentQuestion: string;
  isFollowUp: boolean;
  lastTranscript: string | null;
  isComplete: boolean;
  isProcessing: boolean;
}

export default function InterviewPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const sessionId = params.sessionId as string;

  // Interview Mode: "practice" (easy, no fullscreen lock, camera toggle on/off, tap-to-record)
  // vs "serious" (real interview, fullscreen takeover, mandatory camera, automatic conversation recording)
  const initialModeParam = searchParams.get("mode") === "serious" ? "serious" : "practice";
  const [interviewMode, setInterviewMode] = useState<"practice" | "serious">(initialModeParam);
  // Real IELTS tests always run under test conditions, and numbered practice tests never do
  const [fixedMode, setFixedMode] = useState<"practice" | "serious" | undefined>();
  // Typed answers instead of recordings (practice mode, non-IELTS tracks)
  const [typedMode, setTypedMode] = useState(false);

  const [state, setState] = useState<InterviewState>({
    sessionId: "",
    questions: [],
    totalQuestions: 0,
    currentQuestionIndex: 0,
    currentQuestion: "",
    isFollowUp: false,
    lastTranscript: null,
    isComplete: false,
    isProcessing: false,
  });

  // Stages: "system-check" -> "countdown" -> "intro" (if first time comm/ielts) -> "practice" -> "report"
  const [sessionStage, setSessionStage] = useState<"system-check" | "countdown" | "intro" | "practice" | "report">("system-check");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generatingReport, setGeneratingReport] = useState(false);
  // Recoverable failures stay inline so the interview isn't lost
  const [answerError, setAnswerError] = useState("");
  const [reportError, setReportError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const pendingAnswerRef = useRef<Record<string, unknown> | null>(null);
  // The report request, started as soon as the last answer is in so it's ready sooner
  const reportRequestRef = useRef<Promise<Response> | null>(null);
  const requestReport = useCallback(() => {
    if (!reportRequestRef.current) {
      reportRequestRef.current = fetch("/api/interview/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    }
    // Each caller reads its own copy of the response
    return reportRequestRef.current.then((r) => r.clone());
  }, [sessionId]);

  // --- Camera / Body Language state ---
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isCurrentlyRecording, setIsCurrentlyRecording] = useState(false);
  const analyzerRef = useRef<BodyLanguageAnalyzer | null>(null);
  const latestMetricsRef = useRef<BodyLanguageMetrics | null>(null);

  // Auto-record trigger for serious mode
  const [autoRecordTrigger, setAutoRecordTrigger] = useState(false);
  // IELTS Part 2: one minute of preparation after the cue card is read
  const [prepSecondsLeft, setPrepSecondsLeft] = useState<number | null>(null);
  // IELTS: a line the examiner says between questions (start speaking, end of the test)
  const [examinerLine, setExaminerLine] = useState<string | null>(null);
  // IELTS: the last answer ran out of time, so the examiner steps in with "Thank you"
  const [cutOff, setCutOff] = useState(false);
  // IELTS Part 2 notes; they stay in the browser and are never sent
  const [cueNotes, setCueNotes] = useState("");
  const repeatCountRef = useRef(0);
  // Mock interview: Tota's short acknowledgement before the next question
  const [transitionLine, setTransitionLine] = useState("");
  // The candidate asked for a moment to think, so the mic waits longer before giving up
  const [thinkTime, setThinkTime] = useState(false);
  // Coming back to a session part-way: wait for a click, since browsers won't let Tota speak before one
  const [needsResume, setNeedsResume] = useState(false);
  const isSubmittingRef = useRef(false);

  // --- Anti-cheating Proctor Shield (Only active in serious mode during active practice stage) ---
  const [violationLog, setViolationLog] = useState<ProctorViolation[]>([]);
  const isProctorEnabled =
    sessionStage === "practice" && interviewMode === "serious" && !state.isComplete;

  const handleProctorViolation = useCallback((violation: ProctorViolation) => {
    setViolationLog((prev) => [...prev, violation]);
  }, []);

  const proctor = useProctorShield({
    enabled: isProctorEnabled,
    onViolation: handleProctorViolation,
  });

  // Automatically exit fullscreen mode when serious interview ends (enters report or completes)
  useEffect(() => {
    if (sessionStage === "report" || state.isComplete) {
      if (typeof document !== "undefined" && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, [sessionStage, state.isComplete]);

  // Audio speech synthesis hook for Parrot
  const {
    audioEnabled,
    setAudioEnabled,
    isSpeaking,
    spokenWordIndex,
    speak,
    stop,
    supported: speechSupported,
    speechFailed,
  } = useQuestionSpeech({ preferBritish: state.track === "ielts-speaking" });

  const lastSpokenKeyRef = useRef<string>("");

  const isCommBuilder = state.track === "communication-builder";
  const isIeltsSpeaking = state.track === "ielts-speaking";
  // Old IELTS sessions have no stored parts and always cover all three
  const storedParts = Array.from(
    new Set((state.questionDetails ?? []).map((d) => d.part).filter((p): p is number => typeof p === "number"))
  );
  const ieltsParts = storedParts.length > 0 ? storedParts : [1, 2, 3];
  const ieltsEndLine = endLine(ieltsParts);
  const isDebate = state.track === "debate-practice";
  const isNegotiation = state.track === "negotiation-practice";
  const isScriptedTrack = isCommBuilder || isIeltsSpeaking || isDebate || isNegotiation;
  const currentQuestionDetail = state.questionDetails?.[state.currentQuestionIndex];
  const isCueCard =
    isIeltsSpeaking && !state.isFollowUp && isCueCardTurn(currentQuestionDetail, state.currentQuestionIndex);

  // What Tota says before the question: a greeting, a transition, or "Thank you" after stopping a long answer
  const spokenLead = (() => {
    const prefix = state.isFollowUp
      ? ""
      : (currentQuestionDetail?.spokenPrefix ?? "").replace("{greeting}", greetingFor(new Date().getHours())) || transitionLine;
    if (!cutOff || state.isFollowUp || /^thank you/i.test(prefix)) return prefix;
    return `Thank you. ${prefix}`.trim();
  })();

  // Helper to formulate spoken text for Parrot: the scripted line (examiner transition,
  // scene, debate motion) followed by the question itself
  const getSpokenTextForCurrentQuestion = useCallback(() => {
    if (!state.currentQuestion) return "";
    // The examiner reads out the topic and hands over the card; the points are for the candidate to read
    const line = isCueCard ? cueCardLine(state.currentQuestion.split("\n")[0]) : state.currentQuestion;
    return spokenLead ? `${spokenLead} ${line}` : line;
  }, [state.currentQuestion, isCueCard, spokenLead]);

  // Runs once Tota finishes speaking: start the cue card prep timer, or auto-record in serious mode
  const handleSpeechFinished = useCallback(
    (cueCard: boolean) => {
      if (cueCard) {
        setPrepSecondsLeft(CUE_CARD_PREP_SECONDS);
        return;
      }
      if (interviewMode === "serious") {
        setTimeout(() => setAutoRecordTrigger(true), 150);
      }
    },
    [interviewMode]
  );

  // Count down the cue card prep minute, then the examiner asks the candidate to start;
  // in serious mode recording starts as soon as that's been said
  useEffect(() => {
    if (prepSecondsLeft === null) return;
    if (prepSecondsLeft <= 0) {
      setPrepSecondsLeft(null);
      setExaminerLine(CUE_CARD_START_LINE);
      speak(CUE_CARD_START_LINE, false, () => handleSpeechFinished(false));
      return;
    }
    const id = setTimeout(() => setPrepSecondsLeft((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(id);
  }, [prepSecondsLeft, speak, handleSpeechFinished]);

  // Asks the current question again, on its own, when the candidate didn't catch it
  const repeatQuestion = useCallback((force: boolean) => {
    setAutoRecordTrigger(false);
    setExaminerLine(state.currentQuestion);
    speak(state.currentQuestion, force, () => handleSpeechFinished(false));
  }, [speak, state.currentQuestion, handleSpeechFinished]);
  const repeatQuestionRef = useRef(repeatQuestion);
  repeatQuestionRef.current = repeatQuestion;

  // The examiner closes the test, and the interviewer the interview, out loud
  const closingLine = isIeltsSpeaking ? ieltsEndLine : state.track === "mock-interview" ? INTERVIEW_CLOSING : "";
  const closingSaidRef = useRef(false);
  const sayClosing = useCallback(() => {
    if (closingSaidRef.current || !closingLine) return;
    closingSaidRef.current = true;
    speak(closingLine, false);
  }, [speak, closingLine]);

  // Tota's reply to "could you repeat that?", "what do you mean?" or "can I have a moment?"
  const respondToRequest = useCallback(
    (say: string, request: string | undefined) => {
      setAutoRecordTrigger(false);
      setThinkTime(request === "think");
      // "Take your time" is just said; the question stays on screen
      if (request !== "think") setExaminerLine(say);
      speak(say, false, () => handleSpeechFinished(false));
    },
    [speak, handleSpeechFinished]
  );
  const respondToRequestRef = useRef(respondToRequest);
  respondToRequestRef.current = respondToRequest;
  const sayClosingRef = useRef(sayClosing);
  sayClosingRef.current = sayClosing;

  // Replay speech on demand
  const handleSpeakCurrent = useCallback(() => {
    const textToSpeak = getSpokenTextForCurrentQuestion();
    if (textToSpeak) {
      // In serious mode, replaying prompt should pause auto-record and re-trigger on finish
      setAutoRecordTrigger(false);
      setPrepSecondsLeft(null);
      setExaminerLine(null);
      speak(textToSpeak, true, () => handleSpeechFinished(isCueCard));
    }
  }, [getSpokenTextForCurrentQuestion, speak, handleSpeechFinished, isCueCard]);

  // Load session from server
  useEffect(() => {
    const loadSession = async () => {
      try {
        const res = await fetch(`/api/interview/${sessionId}`);
        if (!res.ok) throw await requestErrorFrom(res);
        const data = await res.json();

        if (data.session.status === "completed") {
          router.push(`/report/${sessionId}`);
          return;
        }

        const fixed = data.session.realTest ? "serious" : data.session.mockTest ? "practice" : undefined;
        if (fixed) {
          setFixedMode(fixed);
          setInterviewMode(fixed);
        }

        // If returning to a session already partially completed
        if (
          data.session.currentQuestionIndex > 0 ||
          (data.answers && data.answers.length > 0) ||
          data.session.awaitingFollowUp
        ) {
          setSessionStage("practice");
          setNeedsResume(data.session.currentQuestionIndex < data.session.questions.length);
        } else {
          setSessionStage("system-check");
        }

        setState({
          sessionId: data.session.sessionId,
          questions: data.session.questions,
          questionDetails: data.session.questionDetails,
          track: data.session.track,
          totalQuestions: data.session.questions.length,
          currentQuestionIndex: data.session.currentQuestionIndex,
          currentQuestion:
            data.session.questions[data.session.currentQuestionIndex],
          isFollowUp: data.session.awaitingFollowUp || false,
          lastTranscript: null,
          // Every question answered but the report not generated yet
          isComplete: data.session.currentQuestionIndex >= data.session.questions.length,
          isProcessing: false,
        });

        if (data.session.awaitingFollowUp && data.answers.length > 0) {
          const lastAnswer = data.answers[data.answers.length - 1];
          if (lastAnswer.followUpText) {
            setState((prev) => ({
              ...prev,
              currentQuestion: lastAnswer.followUpText,
              isFollowUp: true,
              lastTranscript: lastAnswer.answerTranscript,
            }));
          }
        }
      } catch (err) {
        setError(friendlyError("load-session", err));
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, [sessionId, router]);

  // Parrot speaks questions out loud & auto-records in Serious Mode
  useEffect(() => {
    if (
      sessionStage !== "practice" ||
      needsResume ||
      state.isProcessing ||
      state.isComplete ||
      !state.currentQuestion
    ) {
      return;
    }

    const currentKey = `${state.currentQuestionIndex}-${
      state.isFollowUp ? "followup" : "main"
    }-${state.currentQuestion}`;

    if (lastSpokenKeyRef.current !== currentKey) {
      lastSpokenKeyRef.current = currentKey;
      const textToSpeak = getSpokenTextForCurrentQuestion();
      if (textToSpeak) {
        setAutoRecordTrigger(false);
        setPrepSecondsLeft(null);
        setExaminerLine(null);
        setThinkTime(false);
        repeatCountRef.current = 0;
        if (isCueCard) setCueNotes("");
        speak(textToSpeak, false, () => handleSpeechFinished(isCueCard));
      }
    }
  }, [
    sessionStage,
    needsResume,
    state.currentQuestionIndex,
    state.isFollowUp,
    state.currentQuestion,
    state.isProcessing,
    state.isComplete,
    getSpokenTextForCurrentQuestion,
    speak,
    handleSpeechFinished,
    isCueCard,
  ]);

  // --- Camera toggle methods ---
  const handleRequestCamera = useCallback(async (): Promise<boolean> => {
    setCameraError("");
    let analyzer: BodyLanguageAnalyzer | null = null;
    try {
      const { BodyLanguageAnalyzer } = await import("@/lib/bodyLanguage/BodyLanguageAnalyzer");
      analyzer = new BodyLanguageAnalyzer();
      await analyzer.init();
      analyzerRef.current = analyzer;
      setCameraActive(true);
      return true;
    } catch (err) {
      // Release the camera if it opened but the models failed to load
      analyzer?.stop();
      const name = err instanceof Error ? err.name : "";
      const msg =
        name === "NotAllowedError" || name === "SecurityError"
          ? "Camera access was blocked. Allow camera access in your browser to get eye-contact and body-language feedback."
          : name === "NotFoundError"
          ? "No camera was found on this device."
          : name === "NotReadableError"
          ? "Your camera is being used by another app. Close it and try again."
          : err instanceof Error
          ? err.message
          : "Camera access denied.";
      setCameraError(msg);
      setCameraActive(false);
      return false;
    }
  }, []);

  const handleDisableCamera = useCallback(() => {
    if (analyzerRef.current) {
      analyzerRef.current.stop();
      analyzerRef.current = null;
    }
    setCameraActive(false);
    latestMetricsRef.current = null;
  }, []);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (analyzerRef.current) {
        analyzerRef.current.stop();
        analyzerRef.current = null;
      }
    };
  }, []);

  // Starting interview after system check & mode choice
  const handleProceedFromSystemCheck = useCallback(
    async (chosenMode: "practice" | "serious", typed: boolean = false) => {
      setInterviewMode(chosenMode);
      setTypedMode(typed && chosenMode === "practice");

      if (chosenMode === "serious") {
        // The exam is heard, so it needs the voice even if it was turned off in practice
        if (isIeltsSpeaking) setAudioEnabled(true);
        // Enforce true fullscreen takeover in serious mode
        await proctor.requestFullscreen();
        // 5-second countdown at the beginning of the serious interview
        setSessionStage("countdown");
      } else {
        if (
          isScriptedTrack &&
          state.currentQuestionIndex === 0 &&
          !state.isFollowUp
        ) {
          setSessionStage("intro");
        } else {
          setSessionStage("practice");
        }
      }
    },
    [proctor, isScriptedTrack, isIeltsSpeaking, setAudioEnabled, state.currentQuestionIndex, state.isFollowUp]
  );

  // Sends one answer. On failure the payload is kept so "Send again" can retry it
  // without re-recording, and the interview stays on screen.
  const sendAnswer = useCallback(
    async (payload: Record<string, unknown>) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      pendingAnswerRef.current = payload;
      setAnswerError("");
      setState((prev) => ({ ...prev, isProcessing: true }));

      try {
        const res = await fetch("/api/interview/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw await requestErrorFrom(res);
        const data = await res.json();
        pendingAnswerRef.current = null;

        if (data.repeat) {
          repeatCountRef.current += 1;
          setState((prev) => ({ ...prev, isProcessing: false }));
          const say = typeof data.say === "string" && data.say.trim() ? data.say : null;
          setTimeout(() => (say ? respondToRequestRef.current(say, data.request) : repeatQuestionRef.current(false)), 250);
        } else if (data.isComplete) {
          setState((prev) => ({
            ...prev,
            isComplete: true,
            lastTranscript: data.transcript,
            isProcessing: false,
          }));
          setSessionStage("report");
          if (payload.inputMode !== "typed") sayClosingRef.current();
          // Tota starts writing the report while the closing screen is up
          requestReport().catch(() => {});
        } else if (data.followUpQuestion) {
          setCutOff(false);
          setTransitionLine("");
          setState((prev) => ({
            ...prev,
            currentQuestion: data.followUpQuestion,
            isFollowUp: true,
            lastTranscript: data.transcript,
            isProcessing: false,
          }));
          setSessionStage("practice");
        } else if (data.nextQuestion) {
          setCutOff(payload.isIelts === true && payload.timedOut === true);
          setTransitionLine(typeof data.transition === "string" ? data.transition : "");
          setState((prev) => ({
            ...prev,
            currentQuestionIndex: data.questionIndex,
            totalQuestions: data.totalQuestions || prev.totalQuestions,
            currentQuestion: data.nextQuestion,
            isFollowUp: false,
            lastTranscript: data.transcript,
            isProcessing: false,
          }));
          setSessionStage("practice");
        }
      } catch (err) {
        // The server already moved past this question (e.g. an earlier send went through
        // but its reply was lost): reload to pick up where the session really is
        if (err instanceof RequestError && err.status === 409) {
          pendingAnswerRef.current = null;
          window.location.reload();
          return;
        }
        setAnswerError(friendlyError("answer", err));
        setState((prev) => ({ ...prev, isProcessing: false }));
      } finally {
        isSubmittingRef.current = false;
      }
    },
    [requestReport]
  );

  // Submitting recording answer
  const handleRecordingComplete = useCallback(
    async (audioBase64: string, duration: number, liveText?: string, timedOut?: boolean) => {
      // Prevent duplicate submissions or submitting during existing processing
      if (isSubmittingRef.current || state.isProcessing || state.isComplete) {
        console.warn("[Interview] Blocked duplicate or premature submission");
        return;
      }

      // Guard against empty audio chunks
      if (!audioBase64 || audioBase64.length < 50) {
        console.warn("[Interview] Blocked empty audio submission");
        return;
      }

      stop(); // Stop audio if Tota is speaking
      setAutoRecordTrigger(false);

      // Stop body language sampling and capture metrics
      let blMetrics: BodyLanguageMetrics | null = null;
      if (analyzerRef.current && cameraActive) {
        blMetrics = analyzerRef.current.stopSampling();
        latestMetricsRef.current = blMetrics;
      }

      await sendAnswer({
        sessionId,
        isIelts: isIeltsSpeaking,
        timedOut: timedOut === true,
        repeatCount: repeatCountRef.current,
        audioBase64,
        audioDuration: duration,
        questionIndex: state.currentQuestionIndex,
        isFollowUp: state.isFollowUp,
        liveText,
        eyeContactPercent: blMetrics?.eyeContactPercent ?? null,
        movementScore: blMetrics?.movementScore ?? null,
        bodyLanguage: blMetrics?.details ?? null,
      });
    },
    [sessionId, state.currentQuestionIndex, state.isFollowUp, state.isProcessing, state.isComplete, stop, cameraActive, sendAnswer, isIeltsSpeaking]
  );

  // Typed-answer mode: same flow as a recording, with the text in place of a transcript
  const handleTypedSubmit = useCallback(
    async (text: string) => {
      if (isSubmittingRef.current || state.isProcessing || state.isComplete) return;
      stop();
      await sendAnswer({
        sessionId,
        isIelts: false,
        inputMode: "typed",
        liveText: text,
        audioDuration: 0,
        questionIndex: state.currentQuestionIndex,
        isFollowUp: state.isFollowUp,
      });
    },
    [sessionId, state.currentQuestionIndex, state.isFollowUp, state.isProcessing, state.isComplete, stop, sendAnswer]
  );

  const retryAnswer = useCallback(() => {
    if (pendingAnswerRef.current) sendAnswer(pendingAnswerRef.current);
  }, [sendAnswer]);

  const discardFailedAnswer = useCallback(() => {
    pendingAnswerRef.current = null;
    setAnswerError("");
  }, []);

  const handleGenerateReport = async () => {
    stop();
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setGeneratingReport(true);
    setReportError("");
    try {
      const res = await requestReport();
      if (!res.ok) {
        reportRequestRef.current = null;
        throw await requestErrorFrom(res);
      }

      const history = JSON.parse(
        localStorage.getItem("sessionHistory") || "[]"
      );
      const idx = history.findIndex(
        (s: { sessionId: string }) => s.sessionId === sessionId
      );
      if (idx >= 0) {
        history[idx].status = "completed";
        localStorage.setItem("sessionHistory", JSON.stringify(history));
      }

      router.push(`/report/${sessionId}`);
    } catch (err) {
      setReportError(friendlyError("report", err));
      setGeneratingReport(false);
    }
  };

  // Where Leave goes: IELTS back to its picker, everything else home
  const leaveTo = isIeltsSpeaking ? "/ielts" : "/";
  useEffect(() => {
    router.prefetch(leaveTo);
    router.prefetch(`/report/${sessionId}`);
  }, [router, leaveTo, sessionId]);

  // Leaves straight away: voice, microphone and camera are stopped first
  const leaveNow = useCallback(() => {
    stop();
    analyzerRef.current?.stop();
    analyzerRef.current = null;
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    router.push(leaveTo);
  }, [stop, router, leaveTo]);

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="flex flex-col items-center gap-4 glass-card p-8 rounded-3xl border border-line shadow-2xl">
          <svg className="animate-spin h-10 w-10 text-moss" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <div className="text-center">
            <p className="text-ink text-base font-bold">Getting your interview ready…</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="max-w-lg mx-auto mt-16 px-4">
        <div className="glass-card border border-beak/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <p className="text-ink font-medium">{error}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-moss hover:bg-moss-deep text-cream text-sm font-semibold transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => router.push("/mock-interview")}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-cream border border-line text-ink text-sm font-semibold transition-colors"
            >
              Start a new one
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Stage 1: Setup & Mode Selection (Practice vs Serious)
  if (sessionStage === "system-check") {
    return (
      <SystemCheck
        onStartInterview={handleProceedFromSystemCheck}
        trackName={state.track}
        onRequestCamera={handleRequestCamera}
        cameraActive={cameraActive}
        cameraError={cameraError}
        initialMode={interviewMode}
        fixedMode={fixedMode}
        ieltsParts={ieltsParts}
      />
    );
  }

  // Stage 1.2: 5-Second Countdown at the beginning of serious interview
  if (sessionStage === "countdown") {
    return (
      <InterviewCountdown
        trackName={state.track}
        onComplete={() => {
          // The IELTS parts were already shown before the mic check
          if (
            isScriptedTrack &&
            !isIeltsSpeaking &&
            state.currentQuestionIndex === 0 &&
            !state.isFollowUp
          ) {
            setSessionStage("intro");
          } else {
            setSessionStage("practice");
          }
        }}
      />
    );
  }

  // Stage 1.5: Track Intro Screens (Framework or IELTS)
  if (sessionStage === "intro") {
    if (isCommBuilder) {
      return (
        <div className="max-w-4xl mx-auto py-8 px-4">
          <FrameworkIntroScreen
            questionDetails={(state.questionDetails as any) || []}
            onStartPractice={() => {
              setSessionStage("practice");
              setState((prev) => ({ ...prev, currentQuestionIndex: 0 }));
              if (interviewMode === "serious") {
                proctor.requestFullscreen();
              }
            }}
          />
        </div>
      );
    }
    if (isNegotiation) {
      return (
        <div className="max-w-4xl mx-auto py-8 px-4">
          <NegotiationIntroScreen
            detail={state.questionDetails?.[0]}
            onStartPractice={() => {
              setSessionStage("practice");
              setState((prev) => ({ ...prev, currentQuestionIndex: 0 }));
              if (interviewMode === "serious") {
                proctor.requestFullscreen();
              }
            }}
          />
        </div>
      );
    }
    if (isDebate) {
      return (
        <div className="max-w-4xl mx-auto py-8 px-4">
          <DebateIntroScreen
            detail={state.questionDetails?.[0]}
            onStartPractice={() => {
              setSessionStage("practice");
              setState((prev) => ({ ...prev, currentQuestionIndex: 0 }));
              if (interviewMode === "serious") {
                proctor.requestFullscreen();
              }
            }}
          />
        </div>
      );
    }
    if (isIeltsSpeaking) {
      return (
        <div className="max-w-4xl mx-auto py-8 px-4">
          <IeltsIntroScreen
            parts={ieltsParts}
            onStartPractice={() => {
              setSessionStage("practice");
              setState((prev) => ({ ...prev, currentQuestionIndex: 0 }));
              if (interviewMode === "serious") {
                proctor.requestFullscreen();
              }
            }}
          />
        </div>
      );
    }
  }

  // The end of an IELTS real test: just the way to the score
  if (isIeltsSpeaking && interviewMode === "serious" && (sessionStage === "report" || state.isComplete)) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center sm:py-28">
        <h1 className="font-serif text-5xl leading-tight text-ink">End of the test</h1>
        <button
          type="button"
          onClick={handleGenerateReport}
          disabled={generatingReport}
          className="mt-8 w-full rounded-2xl bg-moss px-6 py-4 text-base font-semibold text-cream transition-colors hover:bg-moss-deep disabled:opacity-60"
        >
          {generatingReport ? "Marking your test…" : reportError ? "Try again" : "See my band score"}
        </button>
        {reportError && (
          <p role="alert" className="mt-3 text-sm text-beak-deep">
            {reportError}
          </p>
        )}
      </div>
    );
  }

  // Stage 3: Interview Completed / Report Stage
  if (sessionStage === "report" || state.isComplete) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="glass-card rounded-3xl p-8 sm:p-12 text-center space-y-6 border border-line shadow-2xl">
          <div className="w-20 h-20 rounded-full bg-moss-light/20 border border-moss-light/40 flex items-center justify-center mx-auto shadow-lg shadow-moss-light/20">
            <svg className="w-10 h-10 text-moss" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-mono uppercase tracking-widest text-moss font-bold bg-moss-light/10 px-3 py-1 rounded-full border border-moss-light/20">
              {interviewMode === "serious" ? (isIeltsSpeaking ? "Real test complete" : "Real interview complete") : "Practice complete"}
            </span>
            <h2 className="font-serif font-normal text-4xl text-ink">
              {isIeltsSpeaking
                ? ieltsEndLine.replace(/^Thank you\. /, "")
                : isDebate
                ? "Debate complete!"
                : isNegotiation
                ? "Negotiation complete!"
                : "Nice work, that's the whole interview"}
            </h2>
            <p className="text-stone-muted text-sm max-w-md mx-auto">
              {isIeltsSpeaking
                ? `${ieltsParts.length === 1 ? `Part ${ieltsParts[0]} is` : "All three parts are"} recorded. Get your report to see your estimated band for each of the four criteria.`
                : isDebate
                ? "All three rounds are recorded. Get your report to see how persuasive you were, and whether you won."
                : isNegotiation
                ? "All four rounds are recorded. Get your report to see the deal you reached, the techniques you used, and anything you left on the table."
                : isCommBuilder
                ? "You've answered everything. Get your report for feedback on your small talk and each speaking method."
                : "You've answered every question. Get your report to see what worked, what to fix, and stronger ways to answer."}
            </p>
          </div>

          {/* Mode & Proctor Summary */}
          <div className="flex items-center justify-center gap-4 py-2 flex-wrap">
            <div className="px-4 py-2 rounded-2xl bg-cream/60 border border-line text-xs font-mono">
              <span className="text-stone-muted">Mode: </span>
              <span className={`font-bold ${interviewMode === "serious" ? "text-beak-deep" : "text-moss"}`}>
                {interviewMode === "serious" ? (isIeltsSpeaking ? "Real test" : "Real interview") : "Practice"}
              </span>
            </div>
            {interviewMode === "serious" && (
              <div className="px-4 py-2 rounded-2xl bg-cream/60 border border-line text-xs font-mono">
                <span className="text-stone-muted">Proctor Violations: </span>
                <span className={`font-bold ${proctor.totalViolations === 0 ? "text-moss" : "text-amber-800"}`}>
                  {proctor.totalViolations}
                </span>
              </div>
            )}
            <div className="px-4 py-2 rounded-2xl bg-cream/60 border border-line text-xs font-mono">
              <span className="text-stone-muted">{isIeltsSpeaking ? "Examiner: " : "Interviewer: "}</span>
              <span className="text-moss font-bold">Tota</span>
            </div>
          </div>

          {state.lastTranscript && (
            <div className="text-left bg-cream/60 border border-line rounded-2xl p-4 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-soft">
                Last Recorded Response
              </p>
              <p className="text-xs text-ink/80 leading-relaxed">&ldquo;{state.lastTranscript}&rdquo;</p>
            </div>
          )}

          <button
            id="generate-report-btn"
            onClick={handleGenerateReport}
            disabled={generatingReport}
            aria-describedby={reportError ? "report-error" : undefined}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-moss hover:bg-moss-deep disabled:from-cream disabled:to-cream text-white font-semibold text-sm tracking-wide transition-all shadow-xl shadow-moss-light/30 hover:scale-105"
          >
            {generatingReport ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-ink" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Tota is writing your report. This takes about 20 seconds.
              </span>
            ) : reportError ? (
              "Try again"
            ) : (
              isIeltsSpeaking ? "See my band score →" : "See my report →"
            )}
          </button>
          {reportError && (
            <p id="report-error" role="alert" className="text-sm text-beak-deep max-w-md mx-auto">
              {reportError}
            </p>
          )}
        </div>
      </div>
    );
  }

  const isSerious = interviewMode === "serious";

  // Format cue card bullets if in IELTS Part 2
  const isIeltsPart2 = isCueCard;
  const ieltsPart2Bullets = (() => {
    if (!isIeltsPart2) return [];
    const bulletPoints = currentQuestionDetail?.bulletPoints || [];
    const lines = state.currentQuestion.split("\n");
    return bulletPoints.length > 0
      ? bulletPoints
      : lines.filter((l: string) => l.startsWith("•")).map((l: string) => l.replace(/^•\s*/, ""));
  })();

  const turnLabel = (() => {
    if (isIeltsSpeaking && currentQuestionDetail?.part) return `IELTS Speaking • Part ${currentQuestionDetail.part}`;
    if (state.isFollowUp) {
      const style = currentQuestionDetail?.followUpStyle;
      return `⚡ ${(style && FOLLOW_UP_LABELS[style]) || "Follow-up question"}`;
    }
    if (isIeltsSpeaking) {
      const part =
        currentQuestionDetail?.part ??
        (state.currentQuestionIndex < 2 ? 1 : state.currentQuestionIndex === 2 ? 2 : 3);
      return `IELTS Speaking • Part ${part}`;
    }
    if (isDebate) return `Debate • ${currentQuestionDetail?.framework || "Round"}`;
    if (isNegotiation) return `Negotiation • ${currentQuestionDetail?.framework || "Round"}`;
    if (isCommBuilder && currentQuestionDetail?.framework === "ARE") return "Small talk";
    return `Question ${state.currentQuestionIndex + 1} of ${state.totalQuestions}`;
  })();

  const formatPrep = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  // Turn label and badges, shown above the question on the stage
  const QuestionLabel = (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            className={`text-[11px] font-semibold uppercase tracking-widest px-3 py-1 rounded-full border ${
              state.isFollowUp
                ? "bg-amber-500/15 text-amber-800 border-amber-500/30"
                : "bg-moss-light/15 text-moss border-moss-light/30"
            }`}
          >
            {turnLabel}
          </span>

          {isIeltsPart2 && (
            <span className="text-[11px] font-mono text-tealbird-deep bg-tealbird/10 px-2 py-0.5 rounded border border-tealbird/20">
              Talk for 1–2 minutes
            </span>
          )}

          {isIeltsPart2 && prepSecondsLeft !== null && (
            <span className="inline-flex items-center gap-2 text-[11px] font-mono text-amber-800 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              Prep time {formatPrep(prepSecondsLeft)}
              <button
                type="button"
                onClick={() => setPrepSecondsLeft(0)}
                className="font-sans font-semibold text-amber-900 underline underline-offset-2 hover:no-underline"
              >
                I&apos;m ready
              </button>
            </span>
          )}
        </div>
  );

  // Context above the stage (debate motion, negotiation brief, small talk scene)
  const hasStageBefore =
    (isDebate && !!currentQuestionDetail?.motion) ||
    (isNegotiation && !!currentQuestionDetail?.yourGoal) ||
    (isCommBuilder && !!currentQuestionDetail?.setting && !state.isFollowUp);
  const StageBefore = hasStageBefore ? (
    <div className="space-y-3">
      {/* Debate motion and assigned side */}
      {isDebate && currentQuestionDetail?.motion && (
        <div className="rounded-2xl border border-line bg-paper/70 p-3.5 flex flex-wrap items-center justify-center gap-2">
          <p className="font-serif text-lg text-ink leading-snug">{currentQuestionDetail.motion}</p>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
              currentQuestionDetail.side === "for"
                ? "bg-moss-light/15 text-moss border-moss-light/30"
                : "bg-beak/10 text-beak-deep border-beak/30"
            }`}
          >
            You argue {currentQuestionDetail.side}
          </span>
        </div>
      )}

      {/* Negotiation brief: who you're talking to, your goal and walk-away */}
      {isNegotiation && currentQuestionDetail?.yourGoal && (
        <div className="rounded-2xl border border-line bg-paper/70 p-3.5 space-y-2">
          <p className="text-xs text-stone-muted">
            <span aria-hidden="true">🤝 </span>
            Negotiating with <span className="text-ink font-medium">{currentQuestionDetail.counterpart}</span>
          </p>
          <div className="flex flex-wrap justify-center gap-2 text-[11px]">
            <span className="px-2.5 py-1 rounded-full bg-moss/5 border border-moss/15 text-ink">
              <span className="font-semibold text-moss">Goal:</span> {currentQuestionDetail.yourGoal}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-beak/5 border border-beak/20 text-ink">
              <span className="font-semibold text-beak-deep">Walk away:</span> {currentQuestionDetail.yourWalkAway}
            </span>
          </div>
        </div>
      )}

      {/* Small talk scene */}
      {isCommBuilder && currentQuestionDetail?.setting && !state.isFollowUp && (
        <p className="text-xs text-stone-muted flex items-center justify-center gap-1.5">
          <span aria-hidden="true">📍</span>
          {currentQuestionDetail.setting}
        </p>
      )}
    </div>
  ) : null;

  // What Tota says before the question (a greeting) is spoken too, so it streams into the bubble first
  const stageLead = examinerLine ? undefined : spokenLead || undefined;
  const stageQuestion =
    examinerLine ?? (isIeltsPart2 ? cueCardLine(state.currentQuestion.split("\n")[0]) : state.currentQuestion);

  // In a real test Parts 1 and 3 are heard, not read. Without the voice there'd be nothing to go on.
  const questionsByEar = isIeltsSpeaking && isSerious && audioEnabled && speechSupported && !speechFailed && !isIeltsPart2;
  const limits = isIeltsSpeaking ? turnLimits(isCueCard ? "cue-card" : currentQuestionDetail?.kind, state.isFollowUp) : null;
  const ieltsPart = currentQuestionDetail?.part;

  // Extras under the speech bubble (cue card bullets, framework hint)
  const hasStageExtras =
    (isIeltsPart2 && ieltsPart2Bullets.length > 0) ||
    ((isCommBuilder || isDebate || isNegotiation) && !!currentQuestionDetail?.frameworkSteps && !state.isFollowUp);
  const StageExtras = hasStageExtras ? (
    <div className="space-y-4">
      {/* IELTS Part 2: the task card, with room for notes beside it */}
      {isIeltsPart2 && (
        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 text-left md:grid-cols-[1.2fr_1fr]">
          <div className="rounded-xl border-2 border-ink/80 bg-white px-5 py-4 text-ink">
            <p className="text-base font-semibold leading-snug">{state.currentQuestion.split("\n")[0]}</p>
            <p className="mt-3 text-sm">You should say:</p>
            <ul className="mt-1.5 space-y-1 pl-6 text-[15px] leading-snug">
              {ieltsPart2Bullets.slice(0, -1).map((bp: string) => (
                <li key={bp} className="list-disc">{bp}</li>
              ))}
            </ul>
            <p className="mt-1.5 text-[15px] leading-snug">{ieltsPart2Bullets[ieltsPart2Bullets.length - 1]}.</p>
          </div>
          <div className="flex flex-col">
            <label htmlFor="cue-notes" className="text-sm font-medium text-ink">
              Your notes
            </label>
            <textarea
              id="cue-notes"
              value={cueNotes}
              onChange={(e) => setCueNotes(e.target.value)}
              spellCheck={false}
              placeholder="A few key words for each point"
              className="mt-1.5 min-h-[8rem] flex-1 select-text resize-none rounded-xl border border-line bg-[#FFFDF2] px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-stone-soft focus:border-tealbird focus:outline-none"
            />
            <p className="mt-1 text-xs text-stone-muted">Only you see these. They aren&apos;t saved or marked.</p>
          </div>
        </div>
      )}

      {/* Communication Framework Hint (STAR, CAR, SEE) */}
      {(isCommBuilder || isDebate || isNegotiation) && currentQuestionDetail?.frameworkSteps && !state.isFollowUp && (() => {
        const fw = currentQuestionDetail.framework;
        const colorMap: Record<string, { bg: string; text: string; border: string; stepBg: string }> = {
          STAR: { bg: "bg-moss-light/10", text: "text-moss-deep", border: "border-moss-light/30", stepBg: "bg-moss/30" },
          CAR: { bg: "bg-moss-light/10", text: "text-moss", border: "border-moss-light/30", stepBg: "bg-moss-light/30" },
          SEE: { bg: "bg-amber-500/10", text: "text-amber-800", border: "border-amber-500/30", stepBg: "bg-amber-600/30" },
          PAR: { bg: "bg-tealbird/10", text: "text-tealbird-deep", border: "border-tealbird/30", stepBg: "bg-tealbird/30" },
        };
        const c = (fw && colorMap[fw]) || colorMap.STAR;
        return (
          <div className={`mx-auto max-w-2xl rounded-2xl border ${c.border} ${c.bg} p-3.5 space-y-2`}>
            <div className="flex items-center justify-center gap-2">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${c.text}`}>
                💡 {isDebate ? `Structure your ${String(fw).toLowerCase()}` : isNegotiation ? fw : `Structure with ${fw}`}
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {currentQuestionDetail.frameworkSteps?.map((step: FrameworkStepItem) => (
                <div
                  key={step.letter}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-paper/70 border border-line"
                >
                  <span className={`w-4 h-4 rounded ${c.stepBg} ${c.text} text-[11px] font-bold flex items-center justify-center`}>
                    {step.letter}
                  </span>
                  <span className="text-[11px] text-ink/80 font-medium">
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  ) : null;

  const isExam = isIeltsSpeaking && isSerious;

  // Common Recorder Hub component (Preserves AudioRecorder mount to prevent unmount ghost audio)
  const RecorderHubContent = (
    <div className={isExam ? "" : "flex flex-col justify-center rounded-3xl border border-line bg-white p-4 sm:p-5 shadow-sm md:col-span-3"}>
      {state.isProcessing && !isExam && (
        <div className="flex flex-col items-center justify-center py-8 space-y-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-moss-light/20 border-t-moss-light animate-spin" />
            <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-moss">
              T
            </span>
          </div>
          <div className="text-center space-y-1">
            <h3 className="text-sm font-bold text-ink">
              Tota is thinking about your answer…
            </h3>
            <p className="text-xs text-stone-muted font-mono">
              This takes a few seconds
            </p>
          </div>
        </div>
      )}

      <div className={state.isProcessing ? "hidden" : "space-y-4"}>
        {!isExam && (
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-mono uppercase tracking-wider text-stone-muted font-bold">
            {isSerious ? "Tota records automatically" : "Your answer"}
          </span>
          {isSpeaking && (
            <span className="text-[11px] font-mono text-moss animate-pulse">
              Tota is speaking
            </span>
          )}
        </div>
        )}

        {answerError && (
          <div role="alert" className="rounded-2xl border border-beak/30 bg-beak-soft p-4 space-y-3">
            <p className="text-sm text-ink">{answerError}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={retryAnswer}
                className="px-4 py-2 rounded-xl bg-moss hover:bg-moss-deep text-cream text-sm font-semibold transition-colors"
              >
                Send again
              </button>
              <button
                type="button"
                onClick={discardFailedAnswer}
                className="px-4 py-2 rounded-xl bg-white hover:bg-cream border border-line text-ink text-sm font-semibold transition-colors"
              >
                {typedMode ? "Edit my answer" : "Record a new answer"}
              </button>
            </div>
          </div>
        )}

        {typedMode ? (
          <TypedAnswer
            key={`${state.currentQuestionIndex}-${state.isFollowUp ? "f" : "m"}`}
            onSubmit={handleTypedSubmit}
            disabled={state.isProcessing}
            isFollowUp={state.isFollowUp}
          />
        ) : (
        <AudioRecorder
          mode={interviewMode}
          autoStart={autoRecordTrigger}
          disabled={isSpeaking || state.isProcessing}
          partnerSpeaking={isSpeaking}
          // Practice goes at your own pace, except the long turn, which always stops at two minutes
          maxSeconds={limits && (isSerious || isCueCard) ? limits.maxSeconds : undefined}
          silenceMs={limits?.silenceMs}
          noSpeechSeconds={thinkTime ? 60 : limits?.noSpeechSeconds}
          exam={isExam}
          showLiveTranscript={!isExam}
          onRecordingComplete={handleRecordingComplete}
          onStartRecording={stop}
          onRecordingStateChange={(recording) => {
            setIsCurrentlyRecording(recording);
            if (recording) setPrepSecondsLeft(null);
            if (recording && analyzerRef.current && cameraActive) {
              analyzerRef.current.startSampling();
            }
          }}
        />
        )}
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────
  // MODE 1: CASUAL PRACTICE MODE (No screen takeover, camera toggle on/off, tap-to-record)
  // ─────────────────────────────────────────────────────────────
  const LeaveDialog = confirmLeave ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30" role="dialog" aria-modal="true" aria-labelledby="leave-title">
      <div className="max-w-sm w-full rounded-3xl bg-paper border border-line p-6 space-y-4 shadow-2xl">
        <h2 id="leave-title" className="font-serif text-3xl text-ink">Leave practice?</h2>
        <p className="text-sm text-stone-muted leading-relaxed">
          Your answers so far are saved, and you can still get a report for them.
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirmLeave(false);
              handleGenerateReport();
            }}
            className="w-full py-3 rounded-xl bg-moss hover:bg-moss-deep text-cream font-semibold transition-colors"
          >
            Get my report
          </button>
          <button
            type="button"
            onClick={leaveNow}
            className="w-full py-3 rounded-xl bg-white hover:bg-cream border border-line text-ink font-semibold transition-colors"
          >
            Leave
          </button>
          <button type="button" onClick={() => setConfirmLeave(false)} className="text-sm text-stone-muted hover:text-ink py-1">
            Keep practicing
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Your side of the call when the camera is off
  const SelfViewPlaceholder = (
    <div className="relative flex h-full min-h-[14rem] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-line bg-ink/85 p-6 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/10" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-cream/80" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9A2.25 2.25 0 0013.5 5.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
        </svg>
      </span>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-cream">Your camera is off</p>
        <p className="mx-auto max-w-xs text-xs leading-relaxed text-cream/70">
          Turn it on for eye-contact and body-language feedback. Your video never leaves your device.
        </p>
      </div>
      <button
        type="button"
        onClick={handleRequestCamera}
        className="rounded-xl bg-moss px-4 py-2 text-sm font-semibold text-cream transition-colors hover:bg-moss-light"
      >
        Turn on camera
      </button>
      {cameraError && (
        <p role="alert" className="max-w-xs text-xs leading-snug text-beak-soft">
          {cameraError}
        </p>
      )}
      <span className="absolute bottom-3 left-3 rounded-lg bg-ink/70 px-2.5 py-1 text-xs font-medium text-cream">You</span>
    </div>
  );

  const progressPercent = Math.round(((state.currentQuestionIndex + (state.isFollowUp ? 0.5 : 0)) / Math.max(1, state.totalQuestions)) * 100);

  // The shared body: Tota and the question on center stage, then the answer dock (60%) beside your camera (40%)
  const StudioBody = isExam ? (
    <ExamStage
      isSpeaking={isSpeaking}
      isListening={isCurrentlyRecording}
      isProcessing={state.isProcessing}
      // Without a voice there would be nothing to go on, so the question is written out
      questionText={questionsByEar || isIeltsPart2 ? undefined : stageQuestion}
      prep={isIeltsPart2 && prepSecondsLeft !== null ? { secondsLeft: prepSecondsLeft, onStart: () => setPrepSecondsLeft(0) } : null}
      card={isIeltsPart2 ? { prompt: state.currentQuestion.split("\n")[0], bullets: ieltsPart2Bullets } : null}
      notes={cueNotes}
      onNotesChange={setCueNotes}
      onRepeat={isIeltsPart2 ? undefined : () => repeatQuestion(true)}
    >
      {RecorderHubContent}
    </ExamStage>
  ) : (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5">
      <InterviewStage
        isSpeaking={isSpeaking}
        spokenWordIndex={spokenWordIndex}
        lead={stageLead}
        question={stageQuestion}
        before={StageBefore}
        isListening={isCurrentlyRecording}
        isProcessing={state.isProcessing}
        label={QuestionLabel}
        idleHint={prepSecondsLeft !== null ? "Use this minute to prepare." : undefined}
        controls={
          <>
              <QuestionAudioControl
                audioEnabled={audioEnabled}
                onToggleAudio={setAudioEnabled}
                isSpeaking={isSpeaking}
                onSpeak={isIeltsSpeaking && !isIeltsPart2 ? () => repeatQuestion(true) : handleSpeakCurrent}
                onStop={stop}
              />
          </>
        }
      >
        {StageExtras}
      </InterviewStage>

      {isIeltsSpeaking ? (
        <div className="mx-auto w-full max-w-2xl">{RecorderHubContent}</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
          {RecorderHubContent}
          <div className="md:col-span-2">
            {cameraActive ? <CameraPreview analyzerRef={analyzerRef} isRecording={isCurrentlyRecording} /> : SelfViewPlaceholder}
          </div>
        </div>
      )}

      {state.lastTranscript && !(isIeltsSpeaking && isSerious) && (
        <details className="group rounded-2xl border border-line bg-paper/70 px-4 py-3">
          <summary className="cursor-pointer list-none text-sm text-stone-muted hover:text-ink">
            <span className="group-open:hidden">Show your last answer</span>
            <span className="hidden group-open:inline">Hide your last answer</span>
          </summary>
          <p className="mt-2 text-sm italic leading-relaxed text-ink/80">&ldquo;{state.lastTranscript}&rdquo;</p>
        </details>
      )}
    </div>
  );

  // Back in a session part-way through: one click so Tota is allowed to speak again
  if (needsResume) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="space-y-4 rounded-3xl border border-line bg-white p-8 text-center shadow-sm">
          <h1 className="font-serif text-3xl text-ink">{isExam ? "Test paused" : "Welcome back"}</h1>
          {!isExam && (
            <p className="text-sm leading-relaxed text-stone-muted">
              Your answers so far are saved. {isIeltsSpeaking ? "The examiner" : "Tota"} will pick up with the next question.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setNeedsResume(false);
              if (isSerious) proctor.requestFullscreen();
            }}
            className="w-full rounded-2xl bg-moss px-6 py-3.5 text-base font-semibold text-cream transition-colors hover:bg-moss-deep"
          >
            Continue
          </button>
          <button type="button" onClick={leaveNow} className="text-sm text-stone-muted hover:text-ink">
            Leave
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // MODE 1: PRACTICE (your normal window, camera optional, tap to record)
  // ─────────────────────────────────────────────────────────────
  if (!isSerious) {
    return (
      <div className="min-h-screen text-ink">
        {LeaveDialog}
        <header className="sticky top-0 z-30 border-b border-line bg-cream/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <button
              onClick={() => {
                stop();
                // Once they've answered something, offer the report instead of losing it
                if (state.currentQuestionIndex > 0 || state.isFollowUp) setConfirmLeave(true);
                else leaveNow();
              }}
              className="shrink-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink transition-colors hover:bg-cream"
            >
              ← Leave
            </button>

            <div className="mx-auto w-full max-w-md space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-ink">
                  <ParrotLogo className="h-5 w-5" />
                  {TRACK_TITLES[state.track || ""] || "Mock interview"}
                  <span className="rounded-full border border-moss-light/30 bg-moss-light/15 px-2 py-0.5 text-[11px] font-medium text-moss">Practice</span>
                </span>
                <span className="text-stone-muted">
                  {isIeltsSpeaking && ieltsPart
                    ? `Part ${ieltsPart}`
                    : `Question ${Math.min(state.currentQuestionIndex + 1, state.totalQuestions)} of ${state.totalQuestions}`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-moss-light transition-all duration-500" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isIeltsSpeaking && (
              <button
                onClick={cameraActive ? handleDisableCamera : handleRequestCamera}
                className={`rounded-xl border px-3 py-2 text-sm transition-colors ${
                  cameraActive ? "border-moss-light/40 bg-moss-light/10 text-moss hover:bg-moss-light/20" : "border-line bg-white text-ink hover:bg-cream"
                }`}
                aria-pressed={cameraActive}
                title={cameraActive ? "Turn off camera" : "Turn on your camera for eye-contact and body-language feedback"}
              >
                {cameraActive ? "Camera on" : "Camera off"}
              </button>
              )}
              <button
                onClick={() => setAudioEnabled(!audioEnabled)}
                className={`rounded-xl border px-3 py-2 text-sm transition-colors ${
                  audioEnabled ? "border-moss-light/40 bg-moss-light/10 text-moss hover:bg-moss-light/20" : "border-line bg-white text-ink hover:bg-cream"
                }`}
                aria-pressed={audioEnabled}
                title={audioEnabled ? "Turn off Tota's voice" : "Turn on Tota's voice"}
              >
                {audioEnabled ? "Voice on" : "Voice off"}
              </button>
            </div>
          </div>
        </header>

        {StudioBody}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // MODE 2: REAL INTERVIEW (full screen, camera on, records automatically)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-cream text-ink select-none">
      <FullscreenWarning
        showWarning={proctor.showWarning}
        warningMessage={proctor.warningMessage}
        isFullscreen={proctor.isFullscreen}
        isFocused={proctor.isFocused}
        totalViolations={proctor.totalViolations}
        onRequestFullscreen={proctor.requestFullscreen}
        onDismiss={proctor.dismissWarning}
        exam={isExam}
      />

      <ProctoringBar
        currentQuestionIndex={state.currentQuestionIndex}
        totalQuestions={state.totalQuestions}
        isFollowUp={state.isFollowUp}
        totalViolations={proctor.totalViolations}
        isFullscreen={proctor.isFullscreen}
        onRequestFullscreen={proctor.requestFullscreen}
        audioEnabled={audioEnabled}
        onToggleAudio={setAudioEnabled}
        onExit={leaveNow}
        trackName={state.track}
        stepLabel={isIeltsSpeaking && ieltsPart ? `Part ${ieltsPart}${ieltsParts.length > 1 ? " of 3" : ""}` : undefined}
      />

      <main className="flex-1 overflow-y-auto">{StudioBody}</main>
    </div>
  );
}
