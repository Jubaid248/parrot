import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { testModeEnabled } from "@/lib/billing/providers";
import { completePayment, failPayment, getPayment } from "@/lib/billing/credits";

/**
 * Stands in for a gateway's payment callback while no real gateway is connected.
 * Only works in test mode, only on the caller's own test-gateway orders.
 */
export async function POST(req: NextRequest) {
  if (!testModeEnabled()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;

    const body = await req.json().catch(() => ({}));
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const payment = orderId ? await getPayment(orderId) : null;
    if (!payment || payment.userId !== user.value || payment.provider !== "test") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (body.outcome === "paid") {
      await completePayment(orderId, `test_${Date.now()}`);
    } else {
      await failPayment(orderId);
    }
    const updated = await getPayment(orderId);
    return NextResponse.json({ status: updated?.status });
  } catch (error) {
    console.error("[/api/billing/test/complete] Error:", error);
    return NextResponse.json({ error: "Couldn't finish the test payment." }, { status: 500 });
  }
}
