import PaddleCheckout from "@/components/PaddleCheckout";

export const metadata = { title: "Checkout", robots: { index: false } };

/**
 * Paddle's checkout opens on this page (set it as the "Default payment link" in the
 * Paddle dashboard: Checkout → Checkout settings). Paddle.js reads ?_ptxn= itself.
 */
export default function PayPage() {
  return (
    <PaddleCheckout
      token={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || ""}
      sandbox={process.env.NEXT_PUBLIC_PADDLE_ENV !== "production"}
    />
  );
}
