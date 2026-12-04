import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { testModeEnabled } from "@/lib/billing/providers";
import { getPayment } from "@/lib/billing/credits";
import { formatPrice } from "@/lib/billing/plans";
import TestCheckoutButtons from "@/components/TestCheckoutButtons";

export const metadata = { title: "Test checkout", robots: { index: false } };

/** A fake payment page for trying the purchase flow before a real gateway is connected. */
export default async function TestCheckoutPage({ searchParams }: { searchParams: { order?: string } }) {
  if (!testModeEnabled()) notFound();
  const userId = (await auth())?.user?.id;
  const orderId = searchParams.order || "";
  if (!userId) redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/pricing/test-checkout?order=${orderId}`)}`);

  const payment = orderId ? await getPayment(orderId) : null;
  if (!payment || payment.userId !== userId || payment.provider !== "test") notFound();

  return (
    <div className="mx-auto mt-16 max-w-md px-4">
      <div className="space-y-5 rounded-3xl border-2 border-dashed border-beak/50 bg-white p-8">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-beak">Test mode · no real money</p>
        <div>
          <h1 className="font-serif text-3xl text-ink">{payment.credits} practice sessions</h1>
          <p className="mt-1 font-serif text-2xl text-stone-muted">
            {formatPrice(payment.amount, payment.region)} {payment.currency}
          </p>
        </div>
        <p className="text-sm text-stone-muted">
          This page stands in for the payment gateway. Choose what the gateway would report.
        </p>
        {payment.status === "pending" ? (
          <TestCheckoutButtons orderId={orderId} />
        ) : (
          <p className="rounded-xl bg-cream px-3 py-2 text-sm text-ink">This order is already {payment.status}.</p>
        )}
      </div>
    </div>
  );
}
