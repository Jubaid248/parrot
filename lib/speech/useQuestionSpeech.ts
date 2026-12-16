"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const STORAGE_KEY = "parrot_voice_audio_enabled";
const LEGACY_STORAGE_KEY = "totapakhi_voice_audio_enabled";

/**
 * Cleans text of markdown syntax, bullet points, and formatting
 * so that it reads naturally when spoken out loud.
 */
export function formatTextForSpeech(rawText: string): string {
  if (!rawText) return "";

  let cleaned = rawText
    // Remove markdown links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove bold and italics
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    // Remove markdown headings
    .replace(/^#{1,6}\s+/gm, "")
    // Replace bullet points with a comma or pause
    .replace(/^[\s•*-]+\s*/gm, ". ")
    // Remove backticks
    .replace(/`([^`]+)`/g, "$1")
    .replace(/```[\s\S]*?```/g, "")
    // Remove blockquotes
    .replace(/^>\s+/gm, "")
    // Strip common emojis such as ⚡, 🎙️, etc.
    .replace(/[⚡🎙️💡]/g, "")
    // Strip any follow-up question labels or prefixes (e.g. "Follow-up Question:", "Follow-up:")
    .replace(/follow[\s-]?up\s*(question)?[:\s.-]*/gi, "")
    // Normalize punctuation and whitespace
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ")
    .replace(/\.{2,}/g, ".")
    .trim();

  // If text starts with period or punctuation, clean it
  cleaned = cleaned.replace(/^[\s.,:;!?]+/, "").trim();

  return cleaned;
}

/**
 * Splits a line into sentences of a comfortable length for speech synthesis. Long
 * sentences are split again at commas, so no piece runs much past 200 characters.
 */
export function splitForSpeech(text: string, max = 200): string[] {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g)?.map((t) => t.trim()).filter(Boolean) ?? [text];
  const chunks: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= max) {
      chunks.push(sentence);
      continue;
    }
    let current = "";
    for (const part of sentence.split(/(?<=[,;:])\s+/)) {
      if (current && (current + " " + part).length > max) {
        chunks.push(current);
        current = part;
      } else {
        current = current ? `${current} ${part}` : part;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

export function useQuestionSpeech({ preferBritish = false }: { preferBritish?: boolean } = {}) {
  const [audioEnabled, setAudioEnabledState] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [supported, setSupported] = useState<boolean>(false);
  // Index of the word being spoken right now, from the browser's word boundary events.
  // Stays -1 when the voice doesn't report boundaries, so the UI falls back to its own pacing.
  const [spokenWordIndex, setSpokenWordIndex] = useState<number>(-1);

  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  // A voice that runs on the device, used when an online voice fails or stalls
  const localVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const keepAliveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const fallbackTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load user preference from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const isSpeechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
      setSupported(isSpeechSupported);

      try {
        const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
        if (stored !== null) {
          setAudioEnabledState(stored === "true");
        }
      } catch (e) {
        console.warn("Could not read audio setting from localStorage", e);
      }
    }
  }, []);

  // Update localStorage when setting changes
  const setAudioEnabled = useCallback((enabled: boolean) => {
    setAudioEnabledState(enabled);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
      } catch (e) {
        console.warn("Could not write audio setting to localStorage", e);
      }

      // If user toggles audio OFF while speaking, stop speaking immediately
      if (!enabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
    }
  }, []);

  // Pick the best natural English voice
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const findVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      // Prioritize natural neural English voices (e.g. Google, Microsoft, Apple Natural)
      const englishVoices = voices.filter((v) => v.lang.startsWith("en"));

      const naturalVoice = englishVoices.find(
        (v) =>
          v.name.includes("Natural") ||
          v.name.includes("Online (Natural)") ||
          v.name.includes("Google US English") ||
          v.name.includes("Samantha") ||
          v.name.includes("Jenny") ||
          v.name.includes("Aria") ||
          v.name.includes("Guy")
      );

      // IELTS examiners are usually British: take the most natural en-GB voice there is
      const britishVoices = englishVoices.filter((v) => /^en[-_]GB/i.test(v.lang));
      const britishVoice =
        britishVoices.find((v) => /natural|online|google/i.test(v.name)) || britishVoices.find((v) => !/espeak/i.test(v.name));

      selectedVoiceRef.current =
        (preferBritish && britishVoice) || naturalVoice || englishVoices[0] || voices[0] || null;
      const localEnglish = englishVoices.filter((v) => v.localService);
      localVoiceRef.current =
        (preferBritish && localEnglish.find((v) => /^en[-_]GB/i.test(v.lang))) || localEnglish[0] || null;
    };

    findVoice();
    window.speechSynthesis.onvoiceschanged = findVoice;

    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [preferBritish]);

  const clearKeepAlive = () => {
    if (keepAliveTimerRef.current) {
      clearInterval(keepAliveTimerRef.current);
      keepAliveTimerRef.current = null;
    }
  };

  // Each speak() call gets a number; events from an older, cancelled sentence are ignored
  const speakSeqRef = useRef(0);
  const startTimerRef = useRef<NodeJS.Timeout | null>(null);
  // True when the browser didn't say the last line, so the page can show the words instead
  const [speechFailed, setSpeechFailed] = useState(false);

  // Uses only refs, so it never changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const clearTimers = useCallback(() => {
    clearKeepAlive();
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    speakSeqRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    clearTimers();
    setIsSpeaking(false);
  }, [clearTimers]);

  /**
   * Says a line out loud, one sentence at a time. Browser voices, Chrome's online ones above
   * all, can drop a sentence, stop halfway through a long one without saying so, or refuse
   * to start. Each sentence is watched: one that doesn't start is tried again (on a voice
   * that runs on the device if the online one failed), and one that stalls is skipped, so
   * Tota never sits silent. If nothing can be said, speechFailed tells the page to show the
   * words instead.
   */
  const speak = useCallback(
    (rawText: string, force: boolean = false, onEnd?: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onEnd?.();
        return;
      }
      if (!audioEnabled && !force) {
        onEnd?.();
        return;
      }

      const cleanText = formatTextForSpeech(rawText);
      if (!cleanText) {
        onEnd?.();
        return;
      }

      const seq = ++speakSeqRef.current;
      const isCurrent = () => seq === speakSeqRef.current;
      const synth = window.speechSynthesis;

      // Cancel any ongoing speech
      synth.cancel();
      clearTimers();

      // Mark as speaking synchronously to block mic before async browser TTS kicks off
      setIsSpeaking(true);
      setSpokenWordIndex(-1);
      setSpeechFailed(false);

      let hasFinished = false;
      let anySpoken = false;
      const finishSpeech = () => {
        if (hasFinished || !isCurrent()) return;
        hasFinished = true;
        clearTimers();
        setIsSpeaking(false);
        // Nothing at all came out: let the page show the words
        if (!anySpoken) setSpeechFailed(true);
        onEnd?.();
      };

      const chunks = splitForSpeech(cleanText);
      // Word offset of each sentence in the whole line, so the bubble follows the voice
      const offsets: number[] = [];
      chunks.reduce((n, c, i) => {
        offsets[i] = n;
        return n + c.split(/\s+/).filter(Boolean).length;
      }, 0);
      let voice = selectedVoiceRef.current;

      const speakChunk = (index: number, tryNumber: number) => {
        if (!isCurrent() || hasFinished) return;
        if (index >= chunks.length) {
          // Crisp 100ms acoustic clearance buffer after speech ends
          setTimeout(finishSpeech, 100);
          return;
        }
        const text = chunks[index];
        let started = false;
        let done = false;
        const utterance = new SpeechSynthesisUtterance(text);
        currentUtteranceRef.current = utterance;
        if (voice) utterance.voice = voice;
        utterance.rate = 0.98; // Natural, conversational speed
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        const next = () => {
          if (done) return;
          done = true;
          clearTimers();
          speakChunk(index + 1, 0);
        };
        const retry = (reason: string) => {
          if (done || !isCurrent() || hasFinished) return;
          done = true;
          clearTimers();
          synth.cancel();
          if (tryNumber === 0) {
            // An online voice that fails usually keeps failing: use the device's own voice
            if (voice && !voice.localService && localVoiceRef.current) voice = localVoiceRef.current;
            setTimeout(() => speakChunk(index, 1), 150);
            return;
          }
          console.warn(`[Speech] Skipped a sentence the browser wouldn't say (${reason})`);
          speakChunk(index + 1, 0);
        };

        utterance.onstart = () => {
          if (!isCurrent() || done) return;
          started = true;
          anySpoken = true;
          if (startTimerRef.current) clearTimeout(startTimerRef.current);
          setIsSpeaking(true);
          // Chrome's online Google voices stop after about 15 seconds unless nudged; other
          // voices can go silent when paused and resumed, so only those get the nudge
          if (voice && !voice.localService && /google/i.test(voice.name)) {
            clearKeepAlive();
            keepAliveTimerRef.current = setInterval(() => {
              if (synth.speaking) {
                synth.pause();
                synth.resume();
              } else {
                clearKeepAlive();
              }
            }, 8000);
          }
          // A sentence that runs far past its natural length has stalled: move on
          const words = text.split(/\s+/).length;
          if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = setTimeout(() => {
            if (!isCurrent() || done) return;
            console.warn("[Speech] A sentence stalled; moving on");
            synth.cancel();
            next();
          }, 3000 + words * 600);
        };

        utterance.onboundary = (e) => {
          if (!isCurrent() || done || (e.name && e.name !== "word")) return;
          const before = text.slice(0, e.charIndex).trim();
          setSpokenWordIndex(offsets[index] + (before ? before.split(/\s+/).length : 0));
        };

        utterance.onend = () => {
          if (!isCurrent() || done) return;
          // Ended without ever starting: the browser dropped it
          if (!started) return retry("dropped");
          next();
        };

        utterance.onerror = (e) => {
          if (!isCurrent() || done) return;
          if (e.error === "canceled" || e.error === "interrupted") return;
          console.warn("Speech synthesis notice:", e.error);
          // Speech that isn't allowed yet (no click on the page) won't work on a retry either
          if (e.error === "not-allowed") {
            done = true;
            clearTimers();
            finishSpeech();
            return;
          }
          if (!started) return retry(e.error);
          next();
        };

        if (synth.paused) synth.resume();
        try {
          synth.speak(utterance);
        } catch (err) {
          console.warn("Failed to speak text:", err);
          return retry("threw");
        }

        // Some browsers silently drop a sentence: if it hasn't started soon, try again
        startTimerRef.current = setTimeout(() => {
          if (isCurrent() && !started) retry("never started");
        }, 2500);
      };

      // Speaking straight after cancel() is where Chrome drops sentences, so give it a moment
      setTimeout(() => speakChunk(0, 0), 60);
    },
    [audioEnabled, clearTimers]
  );

  return {
    audioEnabled,
    setAudioEnabled,
    isSpeaking,
    spokenWordIndex,
    speak,
    stop,
    supported,
    speechFailed,
  };
}
