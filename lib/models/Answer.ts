import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAnswer extends Document {
  sessionId: string;
  questionIndex: number;
  questionText: string;
  answerTranscript: string;
  audioDuration: number;
  followUpText: string | null;
  followUpTranscript: string | null;
  followUpAudioDuration: number | null;
  /** IELTS work/study opener: which set of questions the answer led to. */
  branch?: string | null;
  // Body language signals (optional — only set when camera was enabled)
  eyeContactPercent?: number | null;
  movementScore?: "low" | "moderate" | "high" | null;
  // Eye-movement and posture tallies (see lib/bodyLanguage/metrics.ts)
  bodyLanguage?: Record<string, unknown> | null;
  followUpBodyLanguage?: Record<string, unknown> | null;
  /** "typed" when the user typed instead of speaking: there is no pace or filler-word data. */
  inputMode?: "voice" | "typed";
  timestamp: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const AnswerSchema = new Schema<IAnswer>(
  {
    sessionId: { type: String, required: true, index: true },
    questionIndex: { type: Number, required: true },
    questionText: { type: String, required: true },
    answerTranscript: { type: String, required: true },
    audioDuration: { type: Number, required: true },
    followUpText: { type: String, default: null },
    followUpTranscript: { type: String, default: null },
    followUpAudioDuration: { type: Number, default: null },
    branch: { type: String, default: null },
    // Body language signals (optional)
    eyeContactPercent: { type: Number, default: null },
    movementScore: { type: String, enum: ["low", "moderate", "high", null], default: null },
    bodyLanguage: { type: Schema.Types.Mixed, default: null },
    followUpBodyLanguage: { type: Schema.Types.Mixed, default: null },
    inputMode: { type: String, enum: ["voice", "typed"], default: "voice" },
  },
  { timestamps: true }
);

AnswerSchema.index({ sessionId: 1, questionIndex: 1 });
// Recordings are never stored, only transcripts; those expire with the session after 90 days
AnswerSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const Answer: Model<IAnswer> =
  mongoose.models.Answer ||
  mongoose.model<IAnswer>("Answer", AnswerSchema);

export default Answer;
