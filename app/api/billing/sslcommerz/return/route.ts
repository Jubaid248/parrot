import { NextRequest, NextResponse } from "next/server";
import { confirmSslcommerz, failPayment, sslcommerzEnabled } from "@/lib/billing/sslcommerz";

/**
 * Where SSLCommerz sends the buyer's browser after paying, failing or cancelling.
 * We validate here as well, so credits arrive even if the IPN is slow.
 */
export async function POST(req: NextRequest) {
  const origin = req.nextUrl.origin;
  if (!sslcommerzEnabled()) return NextResponse.redirect(`${origin}/pricing`, 303);
  try {
    const form = await req.formData();
    const status = String(form.get("status") || "");
    const valId = String(form.get("val_id") || "");
    const tranId = String(form.get("tran_id") || "");

    if (status === "VALID" || status === "VALIDATED") {
      const result = await confirmSslcommerz(valId, tranId);
      if (result === "paid") return NextResponse.redirect(`${origin}/account?paid=1`, 303);
      // Paid but not confirmed yet: the IPN may still confirm it, so don't fail the order
      return NextResponse.redirect(`${origin}/account?paid=checking`, 303);
    }

    if (tranId) await failPayment(tranId);
    return NextResponse.redirect(`${origin}/pricing?failed=1`, 303);
  } catch (error) {
    console.error("[/api/billing/sslcommerz/return] Error:", error);
    return NextResponse.redirect(`${origin}/account?paid=checking`, 303);
  }
}
