/**
 * Manual bKash / Nagad payments: the buyer sends money to the owner's number and
 * types in the transaction id (TrxID); the owner checks the app and approves it on
 * /admin. A stop-gap for Bangladesh until a licensed gateway (SSLCommerz) is set up.
 */

export type ManualMethod = "bkash" | "nagad";

export const METHOD_LABEL: Record<ManualMethod, string> = { bkash: "bKash", nagad: "Nagad" };

/** The receiving numbers that are set, e.g. { bkash: "01XXXXXXXXX" }. */
export function manualNumbers(): Partial<Record<ManualMethod, string>> {
  const out: Partial<Record<ManualMethod, string>> = {};
  const bkash = process.env.MANUAL_BKASH_NUMBER?.trim();
  const nagad = process.env.MANUAL_NAGAD_NUMBER?.trim();
  if (bkash) out.bkash = bkash;
  if (nagad) out.nagad = nagad;
  return out;
}

export function manualEnabled(): boolean {
  return Object.keys(manualNumbers()).length > 0;
}

/** bKash and Nagad TrxIDs are 8–12 letters and digits; store them uppercased. */
export function cleanTrxId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toUpperCase();
  return /^[A-Z0-9]{8,12}$/.test(id) ? id : null;
}

/** The buyer's sending number: digits only, 3 (last digits) to 11 (full number). */
export function cleanSender(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 3 && digits.length <= 13 ? digits : null;
}
