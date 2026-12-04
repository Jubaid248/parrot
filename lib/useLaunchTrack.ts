"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { friendlyError, requestErrorFrom } from "@/lib/friendlyError";

/** Where a start that ran out of credits goes. */
export const OUT_OF_CREDITS_URL = "/pricing?out=1";

export type QuickTrack = "communication-builder" | "debate-practice" | "negotiation-practice";

/**
 * Starts a practice that needs no setup (communication, debate, negotiation) and
 * opens the interview studio. Signed-out visitors are sent to Google sign-in first.
 */
export function useLaunchTrack(onLeave?: () => void) {
  const router = useRouter();
  const { status } = useSession();
  const [loadingTrack, setLoadingTrack] = useState<QuickTrack | null>(null);
  const [launchError, setLaunchError] = useState("");

  const launchTrack = async (track: QuickTrack) => {
    // Every practice belongs to an account, so ask to sign in first
    if (status !== "authenticated") {
      onLeave?.();
      signIn("google");
      return;
    }
    setLoadingTrack(track);
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track }),
      });

      if (res.status === 402) {
        onLeave?.();
        router.push(OUT_OF_CREDITS_URL);
        return;
      }
      if (!res.ok) throw await requestErrorFrom(res);

      const data = await res.json();
      localStorage.setItem("currentSessionId", data.sessionId);

      const history = JSON.parse(localStorage.getItem("sessionHistory") || "[]");
      history.unshift({
        sessionId: data.sessionId,
        createdAt: new Date().toISOString(),
        status: "in_progress",
        track,
      });
      localStorage.setItem("sessionHistory", JSON.stringify(history));

      onLeave?.();
      router.push(`/interview/${data.sessionId}`);
    } catch (err) {
      setLaunchError(friendlyError("start-track", err));
      setTimeout(() => setLaunchError(""), 6000);
    } finally {
      setLoadingTrack(null);
    }
  };

  return { launchTrack, loadingTrack, launchError };
}
