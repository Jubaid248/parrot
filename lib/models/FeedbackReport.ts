import mongoose, { Schema, Document, Model } from "mongoose";
import type { TopFix } from "@/lib/ai/reportText";

/** Band for each IELTS Speaking criterion, judged over the whole test. */
export interface IIeltsBands {
  fluencyCoherence: number;
  lexicalResource: number;
  grammaticalRange: number;
  pronunciation: number;
}

export interface IPerAnswerFeedback {
  /** Position in the session's question list; IELTS sessions skip some questions. */
  questionIndex?: number;
  questionText: string;
  answerTranscript: string;
  followUpText: string | null;
  followUpTranscript: string | null;
  starAnalysis?: {
    situation: string;
    task: string;
    action: string;
    result: string;
  };
  structureScore?: number;
  relevanceScore: number;
  relevanceNotes?: string;
  whatWorked?: string;
  whatToImprove?: string;
  rewrittenExample?: string;
  fillerWordCount: number;
  fillerWords?: { word: string; position: number }[];
  speakingPace: number;
  suggestions?: string[];
  // Body language signals (optional — only set when camera was enabled)
  eyeContactPercent?: number | null;
  movementScore?: "low" | "moderate" | "high" | null;
  bodyLanguage?: Record<string, unknown> | null;
  // IELTS Speaking criteria (1.0 - 9.0 band scale)
  fluencyCoherence?: number;
  lexicalResource?: number;
  grammaticalRange?: number;
  pronunciation?: number;
  overallBand?: number;
  /** "typed": pace and filler words weren't measured for this answer. */
  inputMode?: "voice" | "typed";
}

export interface IFeedbackReport extends Document {
  sessionId: string;
  perAnswerFeedback: IPerAnswerFeedback[];
  fillerWordCount: number;
  totalFillerWordCount: number;
  avgPace: number;
  overallSummary: string;
  /** One-line verdict and the most useful change; missing on older reports. */
  headline?: string;
  topFix?: TopFix | null;
  overallBand?: number;
  ieltsBands?: IIeltsBands | null;
  avgEyeContactPercent?: number | null;
  overallMovementScore?: "low" | "moderate" | "high" | null;
  bodyLanguageReport?: Record<string, unknown> | null;
  /** Set only while the owner shares a public scorecard; random and unguessable. */
  shareId?: string;
  createdAt: Date;
}

const PerAnswerFeedbackSchema = new Schema<IPerAnswerFeedback>(
  {
    questionIndex: { type: Number },
    questionText: { type: String, required: true },
    answerTranscript: { type: String, required: true },
    followUpText: { type: String, default: null },
    followUpTranscript: { type: String, default: null },
    starAnalysis: {
      situation: { type: String, default: "" },
      task: { type: String, default: "" },
      action: { type: String, default: "" },
      result: { type: String, default: "" },
    },
    structureScore: { type: Number, default: 0 },
    relevanceScore: { type: Number, default: 0 },
    relevanceNotes: { type: String, default: "" },
    whatWorked: { type: String, default: "" },
    whatToImprove: { type: String, default: "" },
    rewrittenExample: { type: String, default: "" },
    fillerWordCount: { type: Number, default: 0 },
    fillerWords: [
      {
        word: { type: String },
        position: { type: Number },
      },
    ],
    speakingPace: { type: Number, default: 0 },
    suggestions: { type: [String], default: [] },
    eyeContactPercent: { type: Number, default: null },
    movementScore: { type: String, enum: ["low", "moderate", "high", null], default: null },
    bodyLanguage: { type: Schema.Types.Mixed, default: null },
    fluencyCoherence: { type: Number },
    lexicalResource: { type: Number },
    grammaticalRange: { type: Number },
    pronunciation: { type: Number },
    overallBand: { type: Number },
    inputMode: { type: String, enum: ["voice", "typed"], default: "voice" },
  },
  { _id: false }
);

const FeedbackReportSchema = new Schema<IFeedbackReport>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    perAnswerFeedback: { type: [PerAnswerFeedbackSchema], default: [] },
    fillerWordCount: { type: Number, default: 0 },
    totalFillerWordCount: { type: Number, default: 0 },
    avgPace: { type: Number, default: 0 },
    overallSummary: { type: String, default: "" },
    headline: { type: String, default: "" },
    topFix: { type: Schema.Types.Mixed, default: null },
    overallBand: { type: Number },
    ieltsBands: { type: Schema.Types.Mixed, default: null },
    avgEyeContactPercent: { type: Number, default: null },
    overallMovementScore: { type: String, enum: ["low", "moderate", "high", null], default: null },
    bodyLanguageReport: { type: Schema.Types.Mixed, default: null },
    // No default: a sparse unique index skips reports that were never shared
    shareId: { type: String, index: { unique: true, sparse: true } },
  },
  { timestamps: true }
);

// Reports expire with their session after 90 days
FeedbackReportSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const FeedbackReport: Model<IFeedbackReport> =
  mongoose.models.FeedbackReport ||
  mongoose.model<IFeedbackReport>("FeedbackReport", FeedbackReportSchema);

export default FeedbackReport;
