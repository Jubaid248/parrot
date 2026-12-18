/* eslint-disable @typescript-eslint/no-explicit-any */
import { auth } from "@/auth";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { GUEST_COOKIE, guestUserId } from "./config/guest";
import { claimGuestSessions, getInterviewSession } from "./store";

type Guard<T> = { ok: true; value: T } | { ok: false; response: NextResponse };

/**
 * Whoever is practising: the signed-in user, or a guest taking a free IELTS part.
 * The first call after a guest signs in moves their sessions to the account.
 * Only for API routes, since it may clear the guest cookie.
 */
export async function currentPractitioner(): Promise<{ userId: string; isGuest: boolean } | null> {
  const userId = (await auth())?.user?.id;
  const guestId = guestUserId(cookies().get(GUEST_COOKIE)?.value);
  if (!userId) return guestId ? { userId: guestId, isGuest: true } : null;
  if (guestId) {
    try {
      await claimGuestSessions(guestId, userId);
      cookies().delete(GUEST_COOKIE);
    } catch (err) {
      // The cookie stays, so the next request tries again
      console.error("[auth] Couldn't move guest sessions to the account:", err);
    }
  }
  return { userId, isGuest: false };
}

export function signInRequired(message = "Please sign in to continue."): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

/** The signed-in user's id, or a 401 response for API routes to return. */
export async function requireUser(): Promise<Guard<string>> {
  const who = await currentPractitioner();
  return who && !who.isGuest ? { ok: true, value: who.userId } : { ok: false, response: signInRequired() };
}

/** Like requireUser, but also lets guests through. They can only reach sessions they own. */
export async function requirePractitioner(): Promise<Guard<string>> {
  const who = await currentPractitioner();
  return who ? { ok: true, value: who.userId } : { ok: false, response: signInRequired() };
}

/**
 * Loads a session only if it belongs to this user. Someone else's session looks
 * exactly like a missing one, so session ids can't be probed.
 */
export async function requireOwnedSession(sessionId: string, userId: string): Promise<Guard<any>> {
  const session = sessionId ? await getInterviewSession(sessionId) : null;
  if (!session || session.userId !== userId) {
    return { ok: false, response: NextResponse.json({ error: "Session not found." }, { status: 404 }) };
  }
  return { ok: true, value: session };
}
