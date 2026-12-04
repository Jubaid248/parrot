import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/lib/admin";
import { completePayment, failPayment, getPayment } from "@/lib/billing/credits";

/** The owner approves or rejects a manual bKash/Nagad payment after checking their app. */
export async function POST(req: NextRequest, { params }: { params: { orderId: string } }) {
  // Not an admin looks the same as a missing route
  if (!(await currentAdmin())) return NextResponse.json({ error: "Not found." }, { status: 404 });

  try {
    const body = await req.json().catch(() => ({}));
    const payment = await getPayment(params.orderId);
    if (!payment || payment.provider !== "manual" || payment.status !== "submitted") {
      return NextResponse.json({ error: "This payment isn't waiting for review." }, { status: 409 });
    }

    if (body.action === "approve") {
      const granted = await completePayment(params.orderId, payment.trxId);
      return NextResponse.json({ status: granted ? "paid" : "unchanged" });
    }
    if (body.action === "reject") {
      await failPayment(params.orderId);
      return NextResponse.json({ status: "failed" });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("[/api/admin/payments] Error:", error);
    return NextResponse.json({ error: "Couldn't update the payment." }, { status: 500 });
  }
}
