import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getPayment, submitManualPayment } from "@/lib/billing/credits";
import { cleanSender, cleanTrxId, manualNumbers, type ManualMethod } from "@/lib/billing/manual";

/** A buyer reports the bKash/Nagad payment they sent, for the owner to check and approve. */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const limited = await rateLimit(user.value, "payment");
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const method: ManualMethod | null = body.method === "bkash" || body.method === "nagad" ? body.method : null;
    const trxId = cleanTrxId(body.trxId);
    const senderNumber = cleanSender(body.senderNumber);

    if (!method || !manualNumbers()[method]) {
      return NextResponse.json({ error: "Choose bKash or Nagad." }, { status: 400 });
    }
    if (!trxId) {
      return NextResponse.json({ error: "Check the transaction ID: it's 8–12 letters and numbers, like 9AB1CD2EFG." }, { status: 400 });
    }
    if (!senderNumber) {
      return NextResponse.json({ error: "Enter the number you sent the money from." }, { status: 400 });
    }

    const payment = orderId ? await getPayment(orderId) : null;
    if (!payment || payment.userId !== user.value || payment.provider !== "manual") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const result = await submitManualPayment(orderId, { method, senderNumber, trxId });
    if (result === "duplicate") {
      return NextResponse.json({ error: "That transaction ID has already been used." }, { status: 409 });
    }
    if (result === "not_open") {
      return NextResponse.json({ error: "This order has already been submitted." }, { status: 409 });
    }
    return NextResponse.json({ status: "submitted" });
  } catch (error) {
    console.error("[/api/billing/manual/submit] Error:", error);
    return NextResponse.json({ error: "Couldn't send your payment details. Try again in a moment." }, { status: 500 });
  }
}
