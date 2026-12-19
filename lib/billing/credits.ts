/* eslint-disable @typescript-eslint/no-explicit-any */
import { checkMongoConnection } from "@/lib/store";
import Wallet from "@/lib/models/Wallet";
import Payment, { type IPayment, type PaymentStatus } from "@/lib/models/Payment";
import { FREE_SESSIONS } from "./plans";

// Local-development fallback when MongoDB isn't running (production always uses Mongo)
declare global {
  // eslint-disable-next-line no-var
  var billingMemory: { wallets: Map<string, number>; payments: Map<string, any>; freeRealTests?: Set<string> } | undefined;
}
const memory: NonNullable<typeof global.billingMemory> = (global.billingMemory ??= { wallets: new Map(), payments: new Map() });

export function isDuplicateKey(err: unknown): boolean {
  return (err as { code?: number })?.code === 11000;
}

/** Creates the wallet with the free allowance the first time a user is seen. */
async function ensureWallet(userId: string): Promise<void> {
  try {
    await Wallet.updateOne({ userId }, { $setOnInsert: { credits: FREE_SESSIONS } }, { upsert: true });
  } catch (err) {
    // Two first requests at once: the other one created it
    if (!isDuplicateKey(err)) throw err;
  }
}

export async function getBalance(userId: string): Promise<number> {
  if (await checkMongoConnection()) {
    await ensureWallet(userId);
    const wallet = await Wallet.findOne({ userId }).lean();
    return wallet?.credits ?? 0;
  }
  if (!memory.wallets.has(userId)) memory.wallets.set(userId, FREE_SESSIONS);
  return memory.wallets.get(userId) as number;
}

/**
 * Takes one session from the balance. The check and the decrement are one database
 * step, so two sessions started at the same moment can't share the last credit.
 * Returns false when the balance is empty.
 */
export async function spendCredit(userId: string): Promise<boolean> {
  if (await checkMongoConnection()) {
    await ensureWallet(userId);
    const res = await Wallet.updateOne({ userId, credits: { $gt: 0 } }, { $inc: { credits: -1 } });
    return res.modifiedCount === 1;
  }
  const left = await getBalance(userId);
  if (left <= 0) return false;
  memory.wallets.set(userId, left - 1);
  return true;
}

/** Gives back a credit, e.g. when the session couldn't be created after all. */
export async function addCredits(userId: string, credits: number): Promise<void> {
  if (await checkMongoConnection()) {
    await ensureWallet(userId);
    await Wallet.updateOne({ userId }, { $inc: { credits } });
    return;
  }
  memory.wallets.set(userId, (await getBalance(userId)) + credits);
}

const memoryFreeRealTests = (memory.freeRealTests ??= new Set<string>());

/**
 * Claims the account's one free real IELTS test. The check and the claim are one database
 * step, so two starts at once can't both be free. Returns false when it was already used.
 */
export async function claimFreeRealTest(userId: string): Promise<boolean> {
  if (await checkMongoConnection()) {
    await ensureWallet(userId);
    const res = await Wallet.updateOne({ userId, freeRealTestUsed: { $ne: true } }, { $set: { freeRealTestUsed: true } });
    return res.modifiedCount === 1;
  }
  if (memoryFreeRealTests.has(userId)) return false;
  memoryFreeRealTests.add(userId);
  return true;
}

/** Gives the free real test back when it couldn't be started after all. */
export async function returnFreeRealTest(userId: string): Promise<void> {
  if (await checkMongoConnection()) {
    await Wallet.updateOne({ userId }, { $set: { freeRealTestUsed: false } });
    return;
  }
  memoryFreeRealTests.delete(userId);
}

async function hasPaid(userId: string): Promise<boolean> {
  if (await checkMongoConnection()) return Boolean(await Payment.exists({ userId, status: "paid" }));
  return Array.from(memory.payments.values()).some((p) => p.userId === userId && p.status === "paid");
}

/**
 * What a real IELTS test costs this account: the first is free, later ones use a session,
 * and they are only open to people who have bought sessions.
 */
export type RealTestAccess = "free" | "session" | "buy";

export async function realTestAccess(userId: string): Promise<RealTestAccess> {
  const used = (await checkMongoConnection())
    ? Boolean((await Wallet.findOne({ userId }).select("freeRealTestUsed").lean())?.freeRealTestUsed)
    : memoryFreeRealTests.has(userId);
  if (!used) return "free";
  return (await hasPaid(userId)) ? "session" : "buy";
}

export type NewPayment = Pick<IPayment, "orderId" | "userId" | "planId" | "region" | "currency" | "amount" | "credits" | "provider">;

export async function createPayment(data: NewPayment): Promise<void> {
  if (await checkMongoConnection()) {
    await Payment.create({ ...data, status: "pending" });
    return;
  }
  memory.payments.set(data.orderId, { ...data, status: "pending", createdAt: new Date() });
}

export async function getPayment(orderId: string): Promise<any | null> {
  if (await checkMongoConnection()) return Payment.findOne({ orderId }).lean();
  return memory.payments.get(orderId) ?? null;
}

const OPEN: PaymentStatus[] = ["pending", "submitted"];

/**
 * Marks an open payment paid and adds its credits. Gateways retry their callbacks,
 * so this only grants once: the open → paid switch is atomic and a second call
 * finds nothing open. Returns true when this call granted the credits.
 */
export async function completePayment(
  orderId: string,
  providerRef?: string,
  /** For gateway-verified money: a payment marked failed (e.g. a cancel post) still counts. */
  opts: { evenIfFailed?: boolean } = {}
): Promise<boolean> {
  const now = new Date();
  const from: PaymentStatus[] = opts.evenIfFailed ? [...OPEN, "failed"] : OPEN;
  if (await checkMongoConnection()) {
    const payment = await Payment.findOneAndUpdate(
      { orderId, status: { $in: from } },
      { $set: { status: "paid", paidAt: now, reviewedAt: now, ...(providerRef ? { providerRef } : {}) } },
      { new: true }
    ).lean();
    if (!payment) return false;
    await addCredits(payment.userId, payment.credits);
    return true;
  }
  const payment = memory.payments.get(orderId);
  if (!payment || !from.includes(payment.status)) return false;
  Object.assign(payment, { status: "paid", paidAt: now, reviewedAt: now, ...(providerRef ? { providerRef } : {}) });
  await addCredits(payment.userId, payment.credits);
  return true;
}

/** Marks an open payment failed (cancelled at the gateway, or rejected by the owner). */
export async function failPayment(orderId: string): Promise<void> {
  if (await checkMongoConnection()) {
    await Payment.updateOne({ orderId, status: { $in: OPEN } }, { $set: { status: "failed", reviewedAt: new Date() } });
    return;
  }
  const payment = memory.payments.get(orderId);
  if (payment && OPEN.includes(payment.status)) Object.assign(payment, { status: "failed", reviewedAt: new Date() });
}

export type ManualSubmitResult = "ok" | "duplicate" | "not_open";

/** Records the bKash/Nagad details a buyer says they paid with, for the owner to check. */
export async function submitManualPayment(
  orderId: string,
  details: { method: "bkash" | "nagad"; senderNumber: string; trxId: string }
): Promise<ManualSubmitResult> {
  if (await checkMongoConnection()) {
    try {
      const res = await Payment.updateOne(
        { orderId, status: "pending", provider: "manual" },
        { $set: { ...details, status: "submitted" } }
      );
      return res.modifiedCount === 1 ? "ok" : "not_open";
    } catch (err) {
      if (isDuplicateKey(err)) return "duplicate";
      throw err;
    }
  }
  const taken = Array.from(memory.payments.values()).some((p) => p.trxId === details.trxId);
  if (taken) return "duplicate";
  const payment = memory.payments.get(orderId);
  if (!payment || payment.status !== "pending" || payment.provider !== "manual") return "not_open";
  Object.assign(payment, details, { status: "submitted" });
  return "ok";
}

/** The user's most recent manual payment that is waiting or was just rejected, for the account page. */
export async function latestManualPayment(userId: string): Promise<any | null> {
  if (await checkMongoConnection()) {
    return Payment.findOne({ userId, provider: "manual", status: { $in: ["submitted", "failed"] } })
      .sort({ createdAt: -1 })
      .lean();
  }
  return (
    Array.from(memory.payments.values())
      .filter((p) => p.userId === userId && p.provider === "manual" && ["submitted", "failed"].includes(p.status))
      .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  );
}

/** All payments, newest first: used by the owner's admin page (and its local fallback). */
export async function listPayments(filter: { status?: PaymentStatus } = {}, limit = 50): Promise<any[]> {
  if (await checkMongoConnection()) {
    return Payment.find(filter.status ? { status: filter.status } : {}).sort({ createdAt: -1 }).limit(limit).lean();
  }
  return Array.from(memory.payments.values())
    .filter((p) => !filter.status || p.status === filter.status)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

/** Every wallet and payment in local memory, so the admin page has numbers without MongoDB. */
export function memoryBilling() {
  return { wallets: memory.wallets, payments: Array.from(memory.payments.values()) };
}
