import type { RealTestAccess } from "@/lib/billing/credits";
import type { IeltsAttempt } from "@/lib/store";

export type IeltsChoice = "full" | 1 | 2 | 3;

export const choiceOf = (a: IeltsAttempt): IeltsChoice => (a.parts.length === 1 ? (a.parts[0] as IeltsChoice) : "full");

export const choiceLabel = (choice: IeltsChoice) => (choice === "full" ? "All three parts" : `Part ${choice}`);

/** The newest attempt at this test and part, if any. `attempts` is newest first. */
export const latestAttempt = (attempts: IeltsAttempt[], test: number, choice: IeltsChoice) =>
  attempts.find((a) => a.test === test && choiceOf(a) === choice);

/** One short line for a test's card, or null when it hasn't been tried. */
export function testStatus(attempts: IeltsAttempt[], test: number): { text: string; done: boolean } | null {
  const mine = attempts.filter((a) => a.test === test);
  if (mine.length === 0) return null;
  const full = mine.find((a) => choiceOf(a) === "full" && a.status === "completed");
  if (full) return { text: full.band === null ? "Done" : `Band ${full.band}`, done: true };
  const parts = [1, 2, 3].filter((p) => mine.some((a) => choiceOf(a) === p && a.status === "completed"));
  if (parts.length === 3) return { text: "All parts done", done: true };
  if (parts.length > 1) return { text: `Parts ${parts.join(", ")} done`, done: false };
  if (parts.length === 1) {
    const band = mine.find((a) => choiceOf(a) === parts[0] && a.status === "completed")?.band;
    return { text: typeof band === "number" ? `Part ${parts[0]}: band ${band}` : `Part ${parts[0]} done`, done: false };
  }
  return { text: "Started", done: false };
}

/** Who is here and what they've taken. Throws when the request fails. */
export async function fetchIeltsHistory(): Promise<{
  signedIn: boolean;
  attempts: IeltsAttempt[];
  /** What a real test costs: the free one, a session, or a purchase. Null when signed out. */
  realTest: RealTestAccess | null;
}> {
  const res = await fetch("/api/ielts/tests", { cache: "no-store" });
  if (!res.ok) throw new Error(`Couldn't load IELTS history: HTTP ${res.status}`);
  return res.json();
}
