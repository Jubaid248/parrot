import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * A user's session balance. Kept apart from practice data: "Delete my data" removes
 * sessions and reports but not the balance, so paid credits aren't lost and the free
 * allowance can't be reset by it.
 */
export interface IWallet extends Document {
  userId: string;
  credits: number;
  /** Set once the account's free real IELTS test has been started. */
  freeRealTestUsed?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WalletSchema = new Schema<IWallet>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    credits: { type: Number, required: true, min: 0 },
    freeRealTestUsed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Wallet: Model<IWallet> = mongoose.models.Wallet || mongoose.model<IWallet>("Wallet", WalletSchema);

export default Wallet;
