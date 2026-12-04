import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { auth } from "@/auth";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { CURRENCY, getPlan, isRegion, type Region } from "@/lib/billing/plans";
import { providerFor } from "@/lib/billing/providers";
import { createPayment, failPayment } from "@/lib/billing/credits";

/** Starts a purchase: records a pending payment and returns the gateway's payment page. */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!user.ok) return user.response;
    const limited = await rateLimit(user.value, "payment");
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const plan = getPlan(body.planId);
    if (!plan || !isRegion(body.region)) {
      return NextResponse.json({ error: "Choose a plan to buy." }, { status: 400 });
    }
    const region: Region = body.region;

    const provider = providerFor(region);
    if (!provider) {
      return NextResponse.json(
        { error: "Payments aren't open yet. You'll be able to buy sessions here soon." },
        { status: 503 }
      );
    }

    // The price comes from the server's plan list, never from the request
    const order = {
      orderId: `prt_${uuidv4().replace(/-/g, "")}`,
      planId: plan.id,
      amount: plan.price[region],
      currency: CURRENCY[region],
      planName: `Parrot ${plan.name} (${plan.credits} sessions)`,
    };
    await createPayment({
      orderId: order.orderId,
      userId: user.value,
      planId: plan.id,
      region,
      currency: order.currency,
      amount: order.amount,
      credits: plan.credits,
      provider: provider.name,
    });

    try {
      const session = await auth();
      const buyer = { name: session?.user?.name, email: session?.user?.email };
      const url = await provider.startCheckout(order, req.nextUrl.origin, buyer);
      return NextResponse.json({ url });
    } catch (err) {
      await failPayment(order.orderId);
      throw err;
    }
  } catch (error) {
    console.error("[/api/billing/checkout] Error:", error);
    return NextResponse.json({ error: "Couldn't start the payment. Try again in a moment." }, { status: 500 });
  }
}
