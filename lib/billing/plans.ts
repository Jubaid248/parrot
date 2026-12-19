// Prices and packs, shared by the pricing page and the checkout API.
// The server always reads the price from here; a price sent by the browser is never trusted.

export type Region = "bd" | "intl";

/** Sessions every new account gets before paying. */
export const FREE_SESSIONS = 2;

export interface Plan {
  id: "starter" | "pro";
  name: string;
  credits: number;
  blurb: string;
  features: string[];
  highlight?: boolean;
  /** Taka for Bangladesh, US dollars for everyone else. */
  price: Record<Region, number>;
}

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    credits: 10,
    blurb: "A few rounds before one interview or test.",
    features: ["10 sessions, for practice or real tests", "Full feedback report every time", "Every track: interview, IELTS, debate and more"],
    price: { bd: 199, intl: 4.99 },
  },
  {
    id: "pro",
    name: "Pro",
    credits: 40,
    blurb: "Steady practice over a few weeks.",
    features: ["40 sessions, for practice or real tests", "Full feedback report every time", "Progress trends across sessions", "Lowest price per session"],
    highlight: true,
    price: { bd: 499, intl: 12 },
  },
];

export const CURRENCY: Record<Region, "BDT" | "USD"> = { bd: "BDT", intl: "USD" };

export function getPlan(id: unknown): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function isRegion(value: unknown): value is Region {
  return value === "bd" || value === "intl";
}

export function formatPrice(amount: number, region: Region): string {
  if (region === "bd") return `৳${amount.toLocaleString("en-US")}`;
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

/** The visitor's country (Vercel sets x-vercel-ip-country) as a price region. */
export function regionForCountry(country: string | null | undefined): Region {
  return country?.toUpperCase() === "BD" ? "bd" : "intl";
}
