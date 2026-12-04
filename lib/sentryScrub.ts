import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * Keeps practice content out of Sentry. Errors are useful; what people said,
 * their resume and the job description are not, and the privacy policy
 * promises they stay with Parrot's listed processors.
 */

const SENSITIVE_KEY = /transcript|resume|jobdescription|livetext|audio|answer|cv|email|name|image/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? "[removed]" : scrub(v, depth + 1);
  }
  return out;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (event.request) {
    // Request bodies carry transcripts and resumes; cookies carry the session
    delete event.request.data;
    delete event.request.cookies;
    if (event.request.headers) {
      const ua = event.request.headers["user-agent"] ?? event.request.headers["User-Agent"];
      event.request.headers = ua ? { "user-agent": ua } : {};
    }
  }
  delete event.user;
  if (event.extra) event.extra = scrub(event.extra) as typeof event.extra;
  if (event.contexts) event.contexts = scrub(event.contexts) as typeof event.contexts;
  return event;
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  // Our server logs include resume and answer snippets for debugging, so console lines never leave
  if (crumb.category === "console") return null;
  if (crumb.data) crumb.data = scrub(crumb.data) as typeof crumb.data;
  return crumb;
}

export const SENTRY_BASE_OPTIONS = {
  sendDefaultPii: false,
  // Errors only: no performance tracing and no session replay
  tracesSampleRate: 0,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};
