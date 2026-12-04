/**
 * One place for Groq chat calls: timeouts, a single short wait on rate limits,
 * and a log line with token usage so the real cost of a session is visible.
 */

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

/** Longest Retry-After we are willing to wait in-request before trying the next model. */
const MAX_RETRY_WAIT_MS = 2000;

export type ChatMessage = { role: string; content: string };

export class GroqError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "GroqError";
    this.status = status;
  }
}

export interface GroqChatOptions {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  /** Short name of the task, for logs (e.g. "questions", "follow-up"). */
  label: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  /** Extra body fields, e.g. reasoning_effort. */
  extra?: Record<string, unknown>;
  /** Per-request timeout. */
  timeoutMs?: number;
  /** Absolute time (ms since epoch) the whole task must finish by; the timeout never runs past it. */
  deadline?: number;
}

/** How long a 429 asks us to wait, in ms, from Retry-After or Groq's "try again in Xs" text. */
function retryAfterMs(res: Response, body: string): number | null {
  const header = res.headers.get("retry-after");
  if (header && !Number.isNaN(Number(header))) return Number(header) * 1000;
  const match = /try again in ([\d.]+)(ms|s)/i.exec(body);
  if (match) return Number(match[1]) * (match[2].toLowerCase() === "ms" ? 1 : 1000);
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Time left before the deadline, or Infinity when there is none. */
export function timeLeft(deadline?: number): number {
  return deadline === undefined ? Infinity : deadline - Date.now();
}

/**
 * Sends one chat completion and returns the message content.
 * Throws GroqError (with the HTTP status, or 408 on timeout) so callers can move to the next model.
 */
export async function groqChat(opts: GroqChatOptions): Promise<string> {
  const { apiKey, model, messages, label, temperature, maxTokens, json, extra, timeoutMs = 20_000, deadline } = opts;
  const body = JSON.stringify({
    model,
    messages,
    ...(temperature !== undefined ? { temperature } : {}),
    ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
    ...(json ? { response_format: { type: "json_object" } } : {}),
    ...extra,
  });

  for (let attempt = 0; attempt < 2; attempt++) {
    const budget = Math.min(timeoutMs, timeLeft(deadline));
    if (budget < 1000) throw new GroqError(408, `Groq ${label} (${model}): out of time before sending`);

    const started = Date.now();
    let res: Response;
    try {
      res = await fetch(GROQ_CHAT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey.trim()}`, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(budget),
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      console.warn(`[groq] ${label} ${model} ${timedOut ? `timed out after ${budget}ms` : "network error"}`);
      throw new GroqError(timedOut ? 408 : 0, `Groq ${label} (${model}): ${timedOut ? "timed out" : String(err)}`);
    }

    if (res.ok) {
      const data = await res.json();
      const u = data.usage;
      console.info(
        `[groq] ${label} ${model} 200 ${Date.now() - started}ms` +
          (u ? ` in=${u.prompt_tokens} out=${u.completion_tokens} total=${u.total_tokens}` : "")
      );
      return data.choices?.[0]?.message?.content || "";
    }

    const errorText = await res.text().catch(() => "");
    console.warn(`[groq] ${label} ${model} ${res.status} ${Date.now() - started}ms`);

    // A short rate-limit wait is cheaper than falling back to a weaker model; a long one is not
    if (res.status === 429 && attempt === 0) {
      const wait = retryAfterMs(res, errorText);
      if (wait !== null && wait <= MAX_RETRY_WAIT_MS && wait + 1000 < timeLeft(deadline)) {
        await sleep(wait + 100);
        continue;
      }
    }
    throw new GroqError(res.status, `Groq ${label} (${model} status ${res.status}): ${errorText.slice(0, 500)}`);
  }
  throw new GroqError(429, `Groq ${label} (${model}): still rate limited after waiting`);
}
