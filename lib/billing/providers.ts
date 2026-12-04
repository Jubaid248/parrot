import type { Region } from "./plans";
import { sslcommerz, sslcommerzEnabled } from "./sslcommerz";
import { paddle, paddleEnabled } from "./paddle";
import { manualEnabled } from "./manual";

/**
 * Payment gateways, picked per region from whatever is configured:
 *
 *   Bangladesh (BDT): SSLCommerz if its keys are set (needs a trade license),
 *                     else manual bKash/Nagad if a receiving number is set.
 *   Worldwide (USD):  Paddle if its keys are set.
 *   Otherwise, in development or with BILLING_TEST_MODE=true, a fake test gateway.
 *
 * Credits are only granted from a verified source: the gateway's validation API or
 * signed webhook, or the owner approving a manual payment on /admin.
 */

export interface CheckoutOrder {
  orderId: string;
  planId: string;
  amount: number;
  currency: "BDT" | "USD";
  planName: string;
}

export interface Buyer {
  name?: string | null;
  email?: string | null;
}

export interface Provider {
  name: string;
  /** Returns the URL to send the buyer to. */
  startCheckout(order: CheckoutOrder, origin: string, buyer: Buyer): Promise<string>;
}

/**
 * The test gateway runs in local development, or anywhere BILLING_TEST_MODE=true.
 * Never set that flag on the live site: anyone could "pay" without paying.
 */
export function testModeEnabled(): boolean {
  return process.env.NODE_ENV === "development" || process.env.BILLING_TEST_MODE === "true";
}

const testProvider: Provider = {
  name: "test",
  async startCheckout(order, origin) {
    return `${origin}/pricing/test-checkout?order=${encodeURIComponent(order.orderId)}`;
  },
};

const manual: Provider = {
  name: "manual",
  async startCheckout(order, origin) {
    return `${origin}/pricing/manual?order=${encodeURIComponent(order.orderId)}`;
  },
};

/** The gateway for a region, or null when payments aren't open there yet. */
export function providerFor(region: Region): Provider | null {
  if (region === "bd") {
    if (sslcommerzEnabled()) return sslcommerz;
    if (manualEnabled()) return manual;
  } else if (paddleEnabled()) {
    return paddle;
  }
  return testModeEnabled() ? testProvider : null;
}
