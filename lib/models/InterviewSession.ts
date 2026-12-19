/* eslint-disable @typescript-eslint/no-explicit-any */
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IInterviewSession extends Document {
  sessionId: string;
  userId: string;
  jobDescription: string;
  resumeText: string;
  questions: string[];
  questionDetails?: any[];
  track: string;
  /** Which numbered IELTS practice test this is; empty for other tracks and older sessions. */
  mockTest?: number | null;
  /** A real IELTS test: random questions, always taken under test conditions. */
  realTest?: boolean;
  status: "in_progress" | "completed";
  currentQuestionIndex: number;
  awaitingFollowUp: boolean;
  /** Set while an answer for the current turn is being processed (see lockTurn in lib/store). */
  turnLockedAt?: Date | null;
  createdAt: Date;
}

const InterviewSessionSchema = new Schema<IInterviewSession>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    // Google account id of the owner (Auth.js token.sub), or "guest:<id>" before sign-in; only they can read the session and its report
    userId: { type: String, required: true, index: true },
    jobDescription: { type: String, required: true },
    resumeText: { type: String, required: true },
    questions: { type: [String], required: true },
    questionDetails: { type: Schema.Types.Mixed, default: [] },
    track: { type: String, default: "mock-interview" },
    mockTest: { type: Number, default: null },
    realTest: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
    },
    currentQuestionIndex: { type: Number, default: 0 },
    awaitingFollowUp: { type: Boolean, default: false },
    turnLockedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Practice data is deleted automatically after 90 days
InterviewSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const InterviewSession: Model<IInterviewSession> =
  mongoose.models.InterviewSession ||
  mongoose.model<IInterviewSession>("InterviewSession", InterviewSessionSchema);

export default InterviewSession;
