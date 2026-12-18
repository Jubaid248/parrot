/**
 * Visitors who haven't signed in can take one mock interview, and each part of one IELTS
 * practice test once.
 * Their sessions belong to a random id kept in a cookie, and move to their account when
 * they sign in (see lib/auth.ts). No server-only imports here: the middleware uses it too.
 */

export const GUEST_COOKIE = "parrot_guest";
export const GUEST_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

/** The session owner id for a guest cookie, or null if the cookie is missing or malformed. */
export function guestUserId(cookieValue: string | undefined): string | null {
  return cookieValue && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(cookieValue) ? `guest:${cookieValue}` : null;
}
