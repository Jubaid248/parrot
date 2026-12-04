/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Provider } from "./providers";
import { completePayment, failPayment, getPayment } from "./credits";

/**
 * SSLCommerz: Bangladesh's card + mobile-wallet gateway (bKash, Nagad, Rocket, cards).
 * Needs a merchant account (trade license). Free sandbox keys: developer.sslcommerz.com.
 *
 * Flow: we create a session and send the buyer to SSLCommerz's page. Afterwards
 * SSLCommerz posts to our return URL (buyer's browser) and our IPN URL (server to
 * server). Neither post is trusted: both are checked with the validation API.
 */

const storeId = process.env.SSLCOMMERZ_STORE_ID;
const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
const BASE = process.env.SSLCOMMERZ_LIVE === "true" ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";

export function sslcommerzEnabled(): boolean {
  return Boolean(storeId && storePassword);
}

export const sslcommerz: Provider = {
  name: "sslcommerz",
  async startCheckout(order, origin, buyer) {
    const back = `${origin}/api/billing/sslcommerz/return`;
    const form = new URLSearchParams({
      store_id: storeId!,
      store_passwd: storePassword!,
      total_amount: order.amount.toFixed(2),
      currency: "BDT",
      tran_id: order.orderId,
      success_url: back,
      fail_url: back,
      cancel_url: back,
      ipn_url: `${origin}/api/billing/sslcommerz/ipn`,
      product_name: order.planName,
      product_category: "education",
      product_profile: "non-physical-goods",
      shipping_method: "NO",
      num_of_item: "1",
      cus_name: buyer.name || "Parrot user",
      cus_email: buyer.email || "customer@example.com",
      // Required by SSLCommerz; Parrot doesn't collect postal details for a digital product
      cus_add1: "Online",
      cus_city: "Dhaka",
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: "01700000000",
    });
    const res = await fetch(`${BASE}/gwprocess/v4/api.php`, { method: "POST", body: form });
    const data: any = await res.json().catch(() => null);
    if (data?.status !== "SUCCESS" || !data.GatewayPageURL) {
      throw new Error(`SSLCommerz session failed: ${data?.failedreason || res.status}`);
    }
    return data.GatewayPageURL as string;
  },
};

/**
 * Asks SSLCommerz whether a payment is real, and grants the credits if it is and it
 * matches the order exactly (same order, amount and currency).
 * Returns "paid", "failed" or "unknown" (couldn't confirm either way).
 */
export async function confirmSslcommerz(valId: string, tranId: string): Promise<"paid" | "failed" | "unknown"> {
  const payment = tranId ? await getPayment(tranId) : null;
  if (!payment || payment.provider !== "sslcommerz") return "unknown";
  if (payment.status === "paid") return "paid";
  if (!valId) return "unknown";

  const url = new URL(`${BASE}/validator/api/validationserverAPI.php`);
  url.search = new URLSearchParams({ val_id: valId, store_id: storeId!, store_passwd: storePassword!, format: "json" }).toString();
  const res = await fetch(url, { cache: "no-store" });
  const data: any = await res.json().catch(() => null);
  if (!data) return "unknown";

  const valid = data.status === "VALID" || data.status === "VALIDATED";
  const matches =
    data.tran_id === payment.orderId &&
    data.currency_type === "BDT" &&
    Math.abs(Number(data.currency_amount) - payment.amount) < 0.01;

  if (valid && matches) {
    await completePayment(payment.orderId, data.bank_tran_id || valId, { evenIfFailed: true });
    return "paid";
  }
  if (valid && !matches) {
    console.error("[sslcommerz] Validated payment doesn't match its order", { orderId: payment.orderId, tran_id: data.tran_id });
  }
  return "unknown";
}

export { failPayment };
