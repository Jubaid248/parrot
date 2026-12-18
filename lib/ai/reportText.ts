/** The one change that would help most, shown at the top of a report. */
export interface TopFix {
  title: string;
  why: string;
  tip: string;
}

/** How every report is worded. Added to the end of each track's feedback request. */
export const REPORT_VOICE = `HOW TO WRITE THE FEEDBACK:
- Speak directly to the person as "you". Never write "the candidate", "the user" or "they".
- Use short, plain sentences that an English learner understands easily. Be kind and honest.
- "headline": your verdict in at most 10 words: what went well, then what to change. Example: "Good stories. Now add the results."
- "overallSummary": one or two short sentences, at most 35 words in total, that back up the headline.
- "topFix": the single change that would raise the score most across all the answers. "title" is a command of at most 8 words. "why" is one sentence that points to one of their own answers by what it was about. "tip" is one ready-to-use phrase or step for next time.
- "whatToImprove": one specific step for that answer, starting with a verb.`;

/** For tracks where the rewritten answer is about the person's real experience. */
export const NO_INVENTED_FACTS = `

RULE FOR "rewrittenExample", MORE IMPORTANT THAN MAKING IT IMPRESSIVE:
They will say this in a real interview, so every fact in it must be true. Keep their facts, and only improve the order, wording and grammar.
- Never add a feature, tool, method, result, reaction, reason or number that is not in their own answer, their follow-up answer or their resume.
- When a stronger answer needs something they didn't say, write a gap in square brackets that tells them what to add. Most rewrites need one or two gaps. If "whatToImprove" asks for a detail, that detail must be a gap.
Example answer: "I fixed the slow page and people liked it."
Wrong: "I cut the page's load time by adding caching, and my manager praised it." (caching and the manager are made up)
Right: "Our page was slow, so I fixed it by [what you changed]. As a result, [what got better], and people liked it."`;

/**
 * Second pass over the rewrites: takes out claims the person never made, and names the one
 * fact still missing. The two are separate fields so that filling a gap never adds a claim.
 */
export const FACT_CHECK_PROMPT = `You fact-check rewritten interview answers. The person will say them in a real interview, so nothing in them may be untrue.

For each item you get what the person SAID, a REWRITE, and the ADVICE they were given.

1. "rewrite": go through the REWRITE claim by claim: actions, features, tools, methods, reasons, results, feedback, people, job titles, "I led", "on time", numbers. A claim is supported only if SAID or the RESUME states it. Sounding likely is not enough, and the ADVICE is never evidence. Keep the supported claims and delete every other one. Also delete square brackets. Keep it natural, in the first person, in full sentences.
2. "missing": if the ADVICE asks for a fact the person hasn't given, name that fact in 2 to 6 words, speaking to them, like "what improved" or "how you tested it". Use "" when the advice is about wording, order or structure.

Example. SAID: "We had a week, so I did the table first." REWRITE: "With a week to go, I built the table first, shipped on time, and my manager was pleased." ADVICE: "Say what happened in the end."
Result: { "rewrite": "We had one week, so I built the table first.", "missing": "what happened in the end" }

Return ONLY JSON: { "items": [{ "rewrite": "...", "missing": "..." }] }, one per item, in order.`;

/** Puts the checked rewrite together with a blank for the missing fact. */
export function withGap(rewrite: string, missing: string): string {
  const label = missing.replace(/[[\].]/g, "").trim();
  // Longer labels are the advice repeated back rather than a missing fact
  if (!rewrite || !label || label.split(/\s+/).length > 6) return rewrite;
  return `${rewrite} [${label.charAt(0).toLowerCase()}${label.slice(1)}]`;
}

const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
const TENS: Record<string, number> = { thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };

/**
 * A safety net for the rule above: replaces any figure in a rewritten answer that the
 * person never gave. `source` is everything they said plus their resume and the question.
 */
export function maskInventedNumbers(text: string, source: string): string {
  const lower = source.toLowerCase();
  const known = new Set((lower.match(/\d+(,\d+)*(\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")));
  for (const word of lower.match(/[a-z]+/g) ?? []) {
    const n = NUMBER_WORDS.indexOf(word);
    if (n >= 0) known.add(String(n));
    if (word in TENS) known.add(String(TENS[word]));
  }
  // Digits inside a word, like "B2B" or "ES6", are names rather than figures
  return text.replace(/(?<![\w.])[$£€৳]?(\d+(?:,\d+)*(?:\.\d+)?)(\s?%|\+)?(?!\w)/g, (match, n: string) =>
    known.has(n.replace(/,/g, "")) ? match : "[your number]"
  );
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The AI's headline and top fix, or empty values when it left them out. */
export function readReportTop(parsed: { headline?: unknown; topFix?: unknown }): { headline: string; topFix: TopFix | null } {
  const fix = parsed.topFix && typeof parsed.topFix === "object" ? (parsed.topFix as Record<string, unknown>) : {};
  const title = clean(fix.title, 120);
  return {
    headline: clean(parsed.headline, 140),
    topFix: title ? { title, why: clean(fix.why, 400), tip: clean(fix.tip, 300) } : null,
  };
}
