/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { PADDLE_PRICE, paddleEnabled, verifyPaddleSignature } from "@/lib/billing/paddle";
import { completePayment, getPayment } from "@/lib/billing/credits";

/** Paddle's payment notifications. Only a correctly signed "transaction.completed" grants credits. */
export async function POST(req: NextRequest) {
  if (!paddleEnabled()) return NextResponse.json({ ok: false }, { status: 404 });

  const raw = await req.text();
  if (!verifyPaddleSignature(raw, req.headers.get("paddle-signature"))) {
    return NextResponse.json({ error: "Bad signature." }, { status: 401 });
  }

  try {
    const event = JSON.parse(raw);
    if (event?.event_type !== "transaction.completed") return NextResponse.json({ ok: true, ignored: true });

    const txn = event.data || {};
    const orderId = txn.custom_data?.orderId;
    const payment = typeof orderId === "string" ? await getPayment(orderId) : null;
    if (!payment || payment.provider !== "paddle") {
      console.error("[paddle webhook] Completed transaction with no matching order", { txn: txn.id, orderId });
      return NextResponse.json({ ok: true, ignored: true });
    }

    const priceIds: string[] = (txn.items || []).map((i: any) => i?.price?.id || i?.price_id).filter(Boolean);
    const rightPrice = priceIds.includes(PADDLE_PRICE[payment.planId] || "");
    if (!rightPrice || txn.currency_code !== "USD") {
      console.error("[paddle webhook] Transaction doesn't match its order", { orderId, priceIds, currency: txn.currency_code });
      return NextResponse.json({ ok: true, ignored: true });
    }

    await completePayment(orderId, txn.id, { evenIfFailed: true });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[/api/billing/paddle/webhook] Error:", error);
    // 500 so Paddle retries later
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}
