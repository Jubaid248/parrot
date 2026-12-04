/* eslint-disable @typescript-eslint/no-explicit-any */
import { notFound } from "next/navigation";
import { currentAdmin, getOwnerStats } from "@/lib/admin";
import { formatPrice, getPlan } from "@/lib/billing/plans";
import { METHOD_LABEL } from "@/lib/billing/manual";
import AdminReviewButtons from "@/components/AdminReviewButtons";

export const metadata = { title: "Owner dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

const TRACK: Record<string, string> = {
  "mock-interview": "Mock interview",
  "ielts-speaking": "IELTS Speaking",
  "communication-builder": "Communication",
  "debate-practice": "Debate",
  "negotiation-practice": "Negotiation",
};

function money(amount: number, currency: string) {
  return formatPrice(Math.round(amount * 100) / 100, currency === "BDT" ? "bd" : "intl");
}

function when(d: any) {
  return d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
}

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="font-mono text-[11px] uppercase tracking-wider text-stone-muted">{label}</p>
      <p className="mt-1 font-serif text-3xl text-ink">{value}</p>
      {note && <p className="mt-0.5 text-xs text-stone-muted">{note}</p>}
    </div>
  );
}

/** Private numbers for the site owner. Anyone not in ADMIN_EMAILS gets a 404. */
export default async function AdminPage() {
  if (!(await currentAdmin())) notFound();
  const s = await getOwnerStats();
  const conversion = s.users.total ? ((s.payingUsers / s.users.total) * 100).toFixed(1) : "0";

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl text-ink">Owner dashboard</h1>
          <p className="text-sm text-stone-muted">Only you can see this page.</p>
        </div>
        <a
          href="https://vercel.com/dashboard"
          target="_blank"
          rel="noreferrer"
          className="rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink hover:bg-cream"
        >
          Visitors → Vercel Analytics ↗
        </a>
      </div>

      {s.usingLocalMemory && (
        <p className="rounded-xl border border-line bg-paper px-4 py-3 text-sm text-stone-muted">
          MongoDB isn&apos;t connected, so these are this dev server&apos;s in-memory numbers only.
        </p>
      )}

      {/* Waiting for approval */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">
          bKash / Nagad payments to check{" "}
          <span className="rounded-full bg-beak-soft px-2 py-0.5 text-sm text-beak-deep">{s.awaiting.length}</span>
        </h2>
        {s.awaiting.length === 0 ? (
          <p className="text-sm text-stone-muted">Nothing waiting.</p>
        ) : (
          <>
            <p className="text-sm text-stone-muted">
              Open your bKash/Nagad app, find each TrxID, and check the amount matches before approving.
            </p>
            <div className="overflow-x-auto rounded-2xl border border-line bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-stone-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Sent</th>
                    <th className="px-4 py-2 font-medium">Amount</th>
                    <th className="px-4 py-2 font-medium">Via</th>
                    <th className="px-4 py-2 font-medium">From number</th>
                    <th className="px-4 py-2 font-medium">TrxID</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {s.awaiting.map((p: any) => (
                    <tr key={p.orderId}>
                      <td className="whitespace-nowrap px-4 py-3">{when(p.updatedAt || p.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">Tk {p.amount}</td>
                      <td className="px-4 py-3">{METHOD_LABEL[p.method as "bkash" | "nagad"] || "–"}</td>
                      <td className="px-4 py-3 font-mono">{p.senderNumber}</td>
                      <td className="px-4 py-3 font-mono">{p.trxId}</td>
                      <td className="px-4 py-3">
                        <AdminReviewButtons orderId={p.orderId} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Users and money */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Users" value={s.users.total} note={`+${s.users.new7} this week · +${s.users.new30} in 30 days`} />
        <Tile label="Paying users" value={s.payingUsers} note={`${conversion}% of users`} />
        {s.revenue.length === 0 ? (
          <Tile label="Revenue" value="0" note="No sales yet" />
        ) : (
          s.revenue.map((r) => (
            <Tile
              key={r.currency}
              label={`Revenue ${r.currency}`}
              value={money(r.allTime, r.currency)}
              note={`${money(r.last30, r.currency)} in 30 days · ${r.sales} sales`}
            />
          ))
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold text-ink">Sales by pack</h2>
          {s.salesByPlan.length === 0 ? (
            <p className="mt-2 text-sm text-stone-muted">No sales yet.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm">
              {s.salesByPlan.map((p) => (
                <li key={p.planId} className="flex justify-between">
                  <span>{getPlan(p.planId)?.name || p.planId}</span>
                  <span className="font-semibold">{p.sales}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold text-ink">
            Practice sessions <span className="text-sm font-normal text-stone-muted">({s.sessions.last7} this week, {s.sessions.last30} in 30 days)</span>
          </h2>
          {s.sessions.byTrack.length === 0 ? (
            <p className="mt-2 text-sm text-stone-muted">None in the last 30 days.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm">
              {s.sessions.byTrack.map((t) => (
                <li key={t.track} className="flex justify-between">
                  <span>{TRACK[t.track] || t.track}</span>
                  <span className="font-semibold">{t.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recent sales */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">Latest sales</h2>
        {s.recentPaid.length === 0 ? (
          <p className="text-sm text-stone-muted">No sales yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-stone-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Paid</th>
                  <th className="px-4 py-2 font-medium">Pack</th>
                  <th className="px-4 py-2 font-medium">Amount</th>
                  <th className="px-4 py-2 font-medium">Via</th>
                  <th className="px-4 py-2 font-medium">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {s.recentPaid.map((p: any) => (
                  <tr key={p.orderId}>
                    <td className="whitespace-nowrap px-4 py-3">{when(p.paidAt)}</td>
                    <td className="px-4 py-3">{getPlan(p.planId)?.name || p.planId}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">{money(p.amount, p.currency)}</td>
                    <td className="px-4 py-3">{p.provider === "manual" ? METHOD_LABEL[p.method as "bkash" | "nagad"] || "Manual" : p.provider}</td>
                    <td className="px-4 py-3 font-mono text-xs text-stone-muted">…{String(p.userId).slice(-6)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
