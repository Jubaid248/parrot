import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

// The Upstash integration on Vercel sets KV_REST_API_*; a manual setup uses UPSTASH_REDIS_REST_*
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// Without Redis there are no limits, so in production AI-backed requests are refused
// rather than letting one account spend without a cap. Local development stays open.
const failClosed = !redis && process.env.NODE_ENV === "production";

if (!redis) {
  if (failClosed) {
    console.error("❌ [RateLimit] Upstash Redis is not configured. Refusing rate-limited requests in production.");
  } else {
    console.warn("⚠️ [RateLimit] Upstash Redis is not configured. Requests are not rate limited.");
  }
}

function limiter(prefix: string, requests: number, window: `${number} ${"m" | "h" | "d"}`) {
  return redis
    ? new Ratelimit({ redis, prefix: `parrot:${prefix}`, limiter: Ratelimit.slidingWindow(requests, window) })
    : null;
}

// Per-user budgets. Each interview is ~8–15 answers, so these leave plenty of room
// for honest practice while capping what one account can spend on AI calls.
const limiters = {
  startHourly: limiter("start:h", 6, "1 h"),
  startDaily: limiter("start:d", 20, "1 d"),
  answer: limiter("answer", 120, "1 h"),
  end: limiter("end", 15, "1 h"),
  resume: limiter("resume", 20, "1 h"),
  // Checkouts and manual payment reports: stops TrxID guessing and order spam
  payment: limiter("payment", 10, "1 h"),
};

export type RateLimitKey = keyof typeof limiters;

// Signed-out trial: a few answers per IP per day. Shared networks (a campus, a café)
// share the budget, which is the trade-off for not asking for an account.
// Across all guests, so one viral post can't spend the whole Groq quota
const guestLimiters = {
  answer: { perIp: limiter("guest:d", 3, "1 d"), overall: limiter("guest:all", 300, "1 d") },
  // Whole sessions: room for a few people on one network, with a lower overall cap
  // because each one is many AI calls
  "ielts-part": { perIp: limiter("guest:part:d", 9, "1 d"), overall: limiter("guest:part:all", 150, "1 d") },
  interview: { perIp: limiter("guest:int:d", 5, "1 d"), overall: limiter("guest:int:all", 75, "1 d") },
  // Reading an uploaded resume uses no AI, only server time
  resume: { perIp: limiter("guest:cv:d", 15, "1 d"), overall: limiter("guest:cv:all", 500, "1 d") },
};

/** The visitor's IP as Vercel reports it (first x-forwarded-for entry). */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

/**
 * Budget check for guests: a trial answer, a resume upload, or the start of a free session.
 * Returns a response to send back, or null to go ahead.
 */
export async function guestRateLimit(ip: string, kind: keyof typeof guestLimiters = "answer"): Promise<NextResponse | null> {
  const { perIp, overall } = guestLimiters[kind];
  if (failClosed) {
    return NextResponse.json({ error: "The free trial is temporarily unavailable. Sign in to practice." }, { status: 503 });
  }
  if (overall && !(await overall.limit("all")).success) {
    return NextResponse.json(
      { error: "The free trial is busy today. Sign in with Google to keep practicing." },
      { status: 429 }
    );
  }
  if (perIp) {
    const { success, reset } = await perIp.limit(ip);
    if (!success) {
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      return NextResponse.json(
        { error: "You've used today's free tries. Sign in with Google to keep practicing, free." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
  }
  return null;
}

/**
 * Checks the given budgets for a user. Returns a 429 response to send back when
 * any of them is used up, or null when the request may go ahead.
 */
export async function rateLimit(userId: string, ...keys: RateLimitKey[]): Promise<NextResponse | null> {
  if (failClosed) {
    return NextResponse.json(
      { error: "Practice is temporarily unavailable. Please try again later." },
      { status: 503 }
    );
  }
  for (const key of keys) {
    const l = limiters[key];
    if (!l) continue;
    const { success, reset } = await l.limit(userId);
    if (!success) {
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      const minutes = Math.ceil(retryAfter / 60);
      return NextResponse.json(
        { error: `You've reached the practice limit for now. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
  }
  return null;
}
