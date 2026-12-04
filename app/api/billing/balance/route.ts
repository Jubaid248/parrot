import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getBalance, latestManualPayment } from "@/lib/billing/credits";

/** Sessions left, plus the latest manual bKash/Nagad payment that's waiting or was rejected. */
export async function GET() {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const [credits, manual] = await Promise.all([getBalance(user.value), latestManualPayment(user.value)]);
    return NextResponse.json({
      credits,
      manualPayment: manual
        ? { status: manual.status, amount: manual.amount, trxId: manual.trxId, createdAt: manual.createdAt }
        : null,
    });
  } catch (error) {
    console.error("[/api/billing/balance] Error:", error);
    return NextResponse.json({ error: "Couldn't load your balance." }, { status: 500 });
  }
}
