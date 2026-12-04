import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * pending: checkout started, nothing paid yet.
 * submitted: manual bKash/Nagad payment the buyer says they sent; waiting for the owner to check.
 * paid / failed: final.
 */
export type PaymentStatus = "pending" | "submitted" | "paid" | "failed";

/** One checkout attempt. Kept for accounting; not removed by "Delete my data". */
export interface IPayment extends Document {
  orderId: string;
  userId: string;
  planId: string;
  region: "bd" | "intl";
  currency: "BDT" | "USD";
  amount: number;
  credits: number;
  provider: string;
  status: PaymentStatus;
  /** The gateway's own transaction id, once it reports one. */
  providerRef?: string;
  paidAt?: Date;
  /** Manual payments only: wallet used, the buyer's sending number and the bKash/Nagad TrxID. */
  method?: "bkash" | "nagad";
  senderNumber?: string;
  trxId?: string;
  reviewedAt?: Date;
  createdAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    planId: { type: String, required: true },
    region: { type: String, enum: ["bd", "intl"], required: true },
    currency: { type: String, enum: ["BDT", "USD"], required: true },
    amount: { type: Number, required: true },
    credits: { type: Number, required: true },
    provider: { type: String, required: true },
    status: { type: String, enum: ["pending", "submitted", "paid", "failed"], default: "pending", index: true },
    providerRef: { type: String },
    paidAt: { type: Date },
    method: { type: String, enum: ["bkash", "nagad"] },
    senderNumber: { type: String },
    // One TrxID can only ever be claimed once
    trxId: { type: String, unique: true, sparse: true },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

const Payment: Model<IPayment> = mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);

export default Payment;
