import { NextRequest, NextResponse } from "next/server";
import { confirmSslcommerz, sslcommerzEnabled } from "@/lib/billing/sslcommerz";

/** SSLCommerz's server-to-server payment notice. The body is only a hint; validation decides. */
export async function POST(req: NextRequest) {
  if (!sslcommerzEnabled()) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    const form = await req.formData();
    const valId = String(form.get("val_id") || "");
    const tranId = String(form.get("tran_id") || "");
    const result = await confirmSslcommerz(valId, tranId);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("[/api/billing/sslcommerz/ipn] Error:", error);
    // 200 anyway: a 5xx makes SSLCommerz retry, and the return page validates too
    return NextResponse.json({ ok: false });
  }
}
