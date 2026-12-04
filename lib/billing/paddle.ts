/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHmac, timingSafeEqual } from "crypto";
import type { Provider } from "./providers";

/**
 * Paddle: worldwide card payments in USD. Paddle is the "merchant of record": it
 * charges the buyer, handles sales tax/VAT, and pays you out (bank wire or Payoneer).
 * Free sandbox: sandbox-vendors.paddle.com.
 *
 * Flow: we create a Paddle transaction for the plan's price and open Paddle's
 * checkout on /pricing/pay. Paddle then calls our webhook; only that grants credits.
 */

const apiKey = process.env.PADDLE_API_KEY;
const API = process.env.PADDLE_ENV === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";

/** Paddle price id for each plan, created in the Paddle dashboard (Catalog → Products). */
export const PADDLE_PRICE: Record<string, string | undefined> = {
  starter: process.env.PADDLE_PRICE_STARTER,
  pro: process.env.PADDLE_PRICE_PRO,
};

export function paddleEnabled(): boolean {
  return Boolean(
    apiKey &&
      process.env.PADDLE_WEBHOOK_SECRET &&
      process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN &&
      PADDLE_PRICE.starter &&
      PADDLE_PRICE.pro
  );
}

export const paddle: Provider = {
  name: "paddle",
  async startCheckout(order, origin, buyer) {
    const priceId = PADDLE_PRICE[order.planId];
    if (!priceId) throw new Error(`No Paddle price for plan ${order.planId}`);
    const res = await fetch(`${API}/transactions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: 1 }],
        custom_data: { orderId: order.orderId },
      }),
    });
    const data: any = await res.json().catch(() => null);
    const txnId = data?.data?.id;
    if (!res.ok || !txnId) {
      throw new Error(`Paddle transaction failed: ${data?.error?.detail || res.status}`);
    }
    void buyer; // Paddle's checkout asks the buyer for their email itself
    return `${origin}/pricing/pay?_ptxn=${encodeURIComponent(txnId)}`;
  },
};

/**
 * Checks a webhook's Paddle-Signature header ("ts=…;h1=…"): an HMAC-SHA256 of
 * "ts:rawBody" with the webhook secret. Rejects anything older than 5 minutes.
 */
export function verifyPaddleSignature(rawBody: string, header: string | null, now = Date.now()): boolean {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = Object.fromEntries(
    header.split(";").map((p) => {
      const [k, ...v] = p.split("=");
      return [k.trim(), v.join("=").trim()];
    })
  );
  const ts = Number(parts.ts);
  const h1 = parts.h1;
  if (!ts || !h1 || Math.abs(now / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${parts.ts}:${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(h1, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
