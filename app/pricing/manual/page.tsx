import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getPayment } from "@/lib/billing/credits";
import { manualNumbers } from "@/lib/billing/manual";
import ManualPaymentForm from "@/components/ManualPaymentForm";

export const metadata = { title: "Pay with bKash or Nagad", robots: { index: false } };

export default async function ManualPaymentPage({ searchParams }: { searchParams: { order?: string } }) {
  const orderId = searchParams.order || "";
  const userId = (await auth())?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/pricing/manual?order=${orderId}`)}`);

  const payment = orderId ? await getPayment(orderId) : null;
  if (!payment || payment.userId !== userId || payment.provider !== "manual") notFound();

  return (
    <div className="mx-auto max-w-lg px-4 pb-16 pt-12">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-moss">Pay with bKash or Nagad</p>
      <h1 className="mt-2 font-serif text-4xl text-ink">{payment.credits} practice sessions</h1>
      <p className="mt-1 font-serif text-3xl text-stone-muted">৳{payment.amount}</p>

      {payment.status === "pending" ? (
        <ManualPaymentForm orderId={orderId} amount={payment.amount} numbers={manualNumbers()} />
      ) : (
        <p className="mt-8 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink">
          {payment.status === "submitted" && "We've got your payment details and are checking them. Your sessions will be added soon."}
          {payment.status === "paid" && "This payment is confirmed and your sessions are added."}
          {payment.status === "failed" && "We couldn't confirm this payment. If you sent money, contact us with your transaction ID."}
        </p>
      )}
    </div>
  );
}
