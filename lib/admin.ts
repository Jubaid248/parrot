/* eslint-disable @typescript-eslint/no-explicit-any */
import { auth } from "@/auth";
import { checkMongoConnection } from "@/lib/store";
import Wallet from "@/lib/models/Wallet";
import Payment from "@/lib/models/Payment";
import InterviewSession from "@/lib/models/InterviewSession";
import { listPayments, memoryBilling } from "@/lib/billing/credits";

/** Owner accounts, from ADMIN_EMAILS (comma-separated). Empty means nobody is admin. */
export function isAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** The signed-in admin's email, or null (not signed in, or not an admin). */
export async function currentAdmin(): Promise<string | null> {
  const email = (await auth())?.user?.email;
  return isAdmin(email) ? (email as string) : null;
}

export interface OwnerStats {
  users: { total: number; new7: number; new30: number };
  payingUsers: number;
  revenue: { currency: string; allTime: number; last30: number; sales: number }[];
  salesByPlan: { planId: string; sales: number }[];
  sessions: { last7: number; last30: number; byTrack: { track: string; count: number }[] };
  awaiting: any[];
  recentPaid: any[];
  usingLocalMemory: boolean;
}

const DAY = 24 * 60 * 60 * 1000;

export async function getOwnerStats(): Promise<OwnerStats> {
  const now = Date.now();
  const d7 = new Date(now - 7 * DAY);
  const d30 = new Date(now - 30 * DAY);
  const [awaiting, recentPaid] = await Promise.all([
    listPayments({ status: "submitted" }, 100),
    listPayments({ status: "paid" }, 20),
  ]);

  if (!(await checkMongoConnection())) {
    // Local development without MongoDB: rough numbers from memory
    const { wallets, payments } = memoryBilling();
    const paid = payments.filter((p) => p.status === "paid");
    const byCurrency = new Map<string, { allTime: number; last30: number; sales: number }>();
    for (const p of paid) {
      const row = byCurrency.get(p.currency) ?? { allTime: 0, last30: 0, sales: 0 };
      row.allTime += p.amount;
      row.sales += 1;
      if (p.paidAt && p.paidAt >= d30) row.last30 += p.amount;
      byCurrency.set(p.currency, row);
    }
    const byPlan = new Map<string, number>();
    for (const p of paid) byPlan.set(p.planId, (byPlan.get(p.planId) ?? 0) + 1);
    return {
      users: { total: wallets.size, new7: wallets.size, new30: wallets.size },
      payingUsers: new Set(paid.map((p) => p.userId)).size,
      revenue: Array.from(byCurrency, ([currency, r]) => ({ currency, ...r })),
      salesByPlan: Array.from(byPlan, ([planId, sales]) => ({ planId, sales })),
      sessions: { last7: 0, last30: 0, byTrack: [] },
      awaiting,
      recentPaid,
      usingLocalMemory: true,
    };
  }

  const [total, new7, new30, payingIds, revenue, salesByPlan, last7, byTrack] = await Promise.all([
    Wallet.countDocuments(),
    Wallet.countDocuments({ createdAt: { $gte: d7 } }),
    Wallet.countDocuments({ createdAt: { $gte: d30 } }),
    Payment.distinct("userId", { status: "paid" }),
    Payment.aggregate([
      { $match: { status: "paid" } },
      {
        $group: {
          _id: "$currency",
          allTime: { $sum: "$amount" },
          last30: { $sum: { $cond: [{ $gte: ["$paidAt", d30] }, "$amount", 0] } },
          sales: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([{ $match: { status: "paid" } }, { $group: { _id: "$planId", sales: { $sum: 1 } } }]),
    InterviewSession.countDocuments({ createdAt: { $gte: d7 } }),
    InterviewSession.aggregate([
      { $match: { createdAt: { $gte: d30 } } },
      { $group: { _id: "$track", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    users: { total, new7, new30 },
    payingUsers: payingIds.length,
    revenue: revenue.map((r: any) => ({ currency: r._id, allTime: r.allTime, last30: r.last30, sales: r.sales })),
    salesByPlan: salesByPlan.map((r: any) => ({ planId: r._id, sales: r.sales })),
    sessions: {
      last7,
      last30: byTrack.reduce((n: number, r: any) => n + r.count, 0),
      byTrack: byTrack.map((r: any) => ({ track: r._id || "mock-interview", count: r.count })),
    },
    awaiting,
    recentPaid,
    usingLocalMemory: false,
  };
}
