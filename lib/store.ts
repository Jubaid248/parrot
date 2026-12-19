/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import dbConnect from "./db";
import InterviewSession, { IInterviewSession } from "./models/InterviewSession";
import Answer, { IAnswer } from "./models/Answer";
import FeedbackReport, { IFeedbackReport } from "./models/FeedbackReport";
import { overallScore, stickyNotes, type TrendPoint } from "./reportScore";

interface GlobalMemoryStore {
  sessions: Map<string, any>;
  answers: any[];
  reports: Map<string, any>;
}

declare global {
  // eslint-disable-next-line no-var
  var memoryStoreCache: GlobalMemoryStore | undefined;
  // When MongoDB last failed to connect in development (kept across hot reloads)
  // eslint-disable-next-line no-var
  var mongoDownSince: number | undefined;
}

// In development a missing database is retried at most this often. Each failed attempt
// can take half a minute, and every hot reload used to start a new one.
const MONGO_RETRY_MS = 10 * 60 * 1000;

const memoryStore: GlobalMemoryStore = global.memoryStoreCache ?? {
  sessions: new Map<string, any>(),
  answers: [],
  reports: new Map<string, any>(),
};

if (!global.memoryStoreCache) {
  global.memoryStoreCache = memoryStore;
}

const memorySessions = memoryStore.sessions;
const memoryAnswers = memoryStore.answers;
const memoryReports = memoryStore.reports;

let isMongoAvailable: boolean | null = null;

export async function checkMongoConnection(): Promise<boolean> {
  if (isMongoAvailable !== null) return isMongoAvailable;
  const downSince = global.mongoDownSince;
  if (process.env.NODE_ENV !== "production" && downSince && Date.now() - downSince < MONGO_RETRY_MS) {
    isMongoAvailable = false;
    return false;
  }
  try {
    await dbConnect();
    isMongoAvailable = true;
    console.log("✅ [DB] Connected to MongoDB database successfully.");
    return true;
  } catch (err) {
    // In production the in-memory store isn't shared between server instances, so
    // using it would lose data. Fail the request instead; Mongo is retried next time.
    if (process.env.NODE_ENV === "production") {
      console.error("❌ [DB] Could not connect to MongoDB. Check MONGODB_URI.", err);
      throw new Error("The database is unavailable right now. Please try again in a minute.");
    }
    isMongoAvailable = false;
    global.mongoDownSince = Date.now();
    console.warn(
      "⚠️ [DB] MongoDB not running locally. Using fast in-memory session store."
    );
    return false;
  }
}

export async function createInterviewSession(data: {
  sessionId: string;
  userId: string;
  jobDescription: string;
  resumeText: string;
  questions: string[];
  questionDetails?: any[];
  track?: string;
  mockTest?: number;
  realTest?: boolean;
}): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await InterviewSession.create({
      track: "mock-interview",
      ...data,
      status: "in_progress",
      currentQuestionIndex: 0,
      awaitingFollowUp: false,
    });
  } else {
    const session = {
      track: "mock-interview",
      ...data,
      status: "in_progress",
      currentQuestionIndex: 0,
      awaitingFollowUp: false,
      createdAt: new Date(),
    };
    memorySessions.set(data.sessionId, session);
    return session;
  }
}

export async function getInterviewSession(sessionId: string): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await InterviewSession.findOne({ sessionId });
  } else {
    return memorySessions.get(sessionId) || null;
  }
}

export async function updateInterviewSession(
  sessionId: string,
  updates: Partial<IInterviewSession>
): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await InterviewSession.findOneAndUpdate({ sessionId }, updates, {
      new: true,
    });
  } else {
    const session = memorySessions.get(sessionId);
    if (!session) return null;
    Object.assign(session, updates);
    memorySessions.set(sessionId, session);
    return session;
  }
}

/**
 * A lock older than this is treated as abandoned (the answer route's own limit is 60s),
 * so a crashed request can't block the session for good.
 */
const TURN_LOCK_STALE_MS = 90_000;

/**
 * Atomically claims the session's current turn for one answer request. Succeeds only
 * when the session is still on this question and follow-up state and no other request
 * holds the turn, so two overlapping sends can't both save an answer.
 */
export async function lockTurn(sessionId: string, questionIndex: number, awaitingFollowUp: boolean): Promise<boolean> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - TURN_LOCK_STALE_MS);
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    const locked = await InterviewSession.findOneAndUpdate(
      {
        sessionId,
        status: "in_progress",
        currentQuestionIndex: questionIndex,
        awaitingFollowUp,
        $or: [{ turnLockedAt: null }, { turnLockedAt: { $lt: staleBefore } }],
      },
      { $set: { turnLockedAt: now } },
      { new: true }
    );
    return Boolean(locked);
  }
  const session = memorySessions.get(sessionId);
  if (
    !session ||
    session.status !== "in_progress" ||
    session.currentQuestionIndex !== questionIndex ||
    Boolean(session.awaitingFollowUp) !== awaitingFollowUp ||
    (session.turnLockedAt && session.turnLockedAt >= staleBefore)
  ) {
    return false;
  }
  session.turnLockedAt = now;
  return true;
}

/** Releases the turn lock, whether or not the answer request succeeded. */
export async function releaseTurn(sessionId: string): Promise<void> {
  await updateInterviewSession(sessionId, { turnLockedAt: null });
}

export async function createAnswerRecord(data: {
  sessionId: string;
  questionIndex: number;
  questionText: string;
  answerTranscript: string;
  audioDuration: number;
  followUpText?: string | null;
  followUpTranscript?: string | null;
  followUpAudioDuration?: number | null;
  branch?: string | null;
  eyeContactPercent?: number | null;
  movementScore?: "low" | "moderate" | "high" | null;
  bodyLanguage?: Record<string, unknown> | null;
  inputMode?: "voice" | "typed";
}): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await Answer.create(data);
  } else {
    const answer = {
      ...data,
      followUpText: data.followUpText || null,
      followUpTranscript: data.followUpTranscript || null,
      followUpAudioDuration: data.followUpAudioDuration || null,
      eyeContactPercent: data.eyeContactPercent ?? null,
      movementScore: data.movementScore ?? null,
      bodyLanguage: data.bodyLanguage ?? null,
      followUpBodyLanguage: null,
      createdAt: new Date(),
    };
    memoryAnswers.push(answer);
    return answer;
  }
}

export async function findAnswerRecord(
  sessionId: string,
  questionIndex: number
): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await Answer.findOne({ sessionId, questionIndex });
  } else {
    return (
      memoryAnswers.find(
        (a) => a.sessionId === sessionId && a.questionIndex === questionIndex
      ) || null
    );
  }
}

export async function updateAnswerRecord(
  sessionId: string,
  questionIndex: number,
  updates: Partial<IAnswer>
): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    const answer = await Answer.findOne({ sessionId, questionIndex });
    if (answer) {
      Object.assign(answer, updates);
      await answer.save();
    }
    return answer;
  } else {
    const answer = memoryAnswers.find(
      (a) => a.sessionId === sessionId && a.questionIndex === questionIndex
    );
    if (answer) {
      Object.assign(answer, updates);
    }
    return answer;
  }
}

export async function getAnswersForSession(sessionId: string): Promise<any[]> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await Answer.find({ sessionId }).sort({ questionIndex: 1 });
  } else {
    return memoryAnswers
      .filter((a) => a.sessionId === sessionId)
      .sort((a, b) => a.questionIndex - b.questionIndex);
  }
}

export async function saveFeedbackReport(
  sessionId: string,
  reportData: any
): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await FeedbackReport.findOneAndUpdate({ sessionId }, reportData, {
      upsert: true,
      new: true,
    });
  } else {
    const report = {
      sessionId,
      ...reportData,
      createdAt: new Date(),
    };
    memoryReports.set(sessionId, report);
    return report;
  }
}

export async function getFeedbackReport(sessionId: string): Promise<any> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    return await FeedbackReport.findOne({ sessionId });
  } else {
    return memoryReports.get(sessionId) || null;
  }
}

/** Turns sharing on (with the given id) or off for a session's report. Returns false if there is no report. */
export async function setReportShareId(sessionId: string, shareId: string | null): Promise<boolean> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    const res = await FeedbackReport.updateOne(
      { sessionId },
      shareId ? { $set: { shareId } } : { $unset: { shareId: 1 } }
    );
    return res.matchedCount > 0;
  }
  const report = memoryReports.get(sessionId);
  if (!report) return false;
  if (shareId) report.shareId = shareId;
  else delete report.shareId;
  return true;
}

export type SharedScorecard = {
  track: string;
  createdAt: string;
  overall: number | null;
  ieltsBands: Record<string, number> | null;
  parts: number[];
  keepDoing: string | null;
  workOnNext: string | null;
};

/**
 * The public view of a shared report: scores and one line from each sticky note.
 * Transcripts, questions, resume and job description are never read here.
 */
export async function getSharedScorecard(shareId: string): Promise<SharedScorecard | null> {
  const useMongo = await checkMongoConnection();
  let report: any;
  let session: any;
  if (useMongo) {
    report = await FeedbackReport.findOne({ shareId })
      .select("sessionId overallBand ieltsBands perAnswerFeedback.overallBand perAnswerFeedback.relevanceScore perAnswerFeedback.whatWorked perAnswerFeedback.whatToImprove")
      .lean();
    if (report) session = await InterviewSession.findOne({ sessionId: report.sessionId }).select("track createdAt questionDetails.part").lean();
  } else {
    report = Array.from(memoryReports.values()).find((r) => r.shareId === shareId);
    if (report) session = memorySessions.get(report.sessionId);
  }
  if (!report || !session) return null;
  const isIelts = session.track === "ielts-speaking";
  const notes = stickyNotes(report, isIelts);
  return {
    track: session.track || "mock-interview",
    createdAt: new Date(session.createdAt).toISOString(),
    overall: overallScore(report, isIelts),
    ieltsBands: isIelts && report.ieltsBands ? report.ieltsBands : null,
    parts: isIelts ? partsOf(session.questionDetails) : [],
    keepDoing: notes.keepDoing[0] ?? null,
    workOnNext: notes.workOnNext[0] ?? null,
  };
}

/** Which IELTS parts a session covers; empty for other tracks and older sessions. */
function partsOf(details: any): number[] {
  if (!Array.isArray(details)) return [];
  return Array.from(new Set(details.map((d) => d?.part).filter((p): p is number => typeof p === "number")));
}

/** Topics and cards from the user's last few IELTS sessions, so a real test feels new. */
export async function recentIeltsTopicIds(userId: string): Promise<string[]> {
  const sessions: any[] = (await checkMongoConnection())
    ? await InterviewSession.find({ userId, track: "ielts-speaking" })
        .sort({ createdAt: -1 })
        .limit(10)
        .select("questionDetails.topicId")
        .lean()
    : Array.from(memorySessions.values())
        .filter((s) => s.userId === userId && s.track === "ielts-speaking")
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 10);
  const ids = sessions.flatMap((s) => (Array.isArray(s.questionDetails) ? s.questionDetails.map((d: any) => d?.topicId) : []));
  return Array.from(new Set(ids.filter((id): id is string => typeof id === "string")));
}

export interface IeltsAttempt {
  sessionId: string;
  /** Number of the practice test, or null for a real test. */
  test: number | null;
  /** The parts it covered: all three for a full test. */
  parts: number[];
  status: "in_progress" | "completed";
  /** Estimated band, once there is a report. */
  band: number | null;
  createdAt: string;
}

/** The user's real tests and their attempts at the numbered practice tests, newest first. */
export async function ieltsTestHistory(userId: string): Promise<IeltsAttempt[]> {
  const useMongo = await checkMongoConnection();
  let sessions: any[];
  let reports: any[];
  if (useMongo) {
    sessions = await InterviewSession.find({ userId, track: "ielts-speaking", $or: [{ mockTest: { $ne: null } }, { realTest: true }] })
      .sort({ createdAt: -1 })
      .limit(300)
      .select("sessionId mockTest status questionDetails.part createdAt")
      .lean();
    reports = await FeedbackReport.find({ sessionId: { $in: sessions.map((s) => s.sessionId) } })
      .select("sessionId overallBand perAnswerFeedback.overallBand")
      .lean();
  } else {
    sessions = Array.from(memorySessions.values())
      .filter((s) => s.userId === userId && s.track === "ielts-speaking" && (s.mockTest || s.realTest))
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    reports = sessions.map((s) => memoryReports.get(s.sessionId)).filter(Boolean);
  }
  const reportBySession = new Map(reports.map((r) => [r.sessionId, r]));
  return sessions.map((s) => {
    const report = reportBySession.get(s.sessionId);
    return {
      sessionId: s.sessionId,
      test: s.mockTest ?? null,
      parts: partsOf(s.questionDetails),
      status: s.status,
      band: report ? overallScore(report, true) : null,
      createdAt: new Date(s.createdAt).toISOString(),
    };
  });
}

/** A guest's free mock interview, if they've started one. */
export async function guestInterview(guestId: string): Promise<{ sessionId: string; status: "in_progress" | "completed" } | null> {
  const found = (await listSessionsForUser(guestId)).find((s) => s.track === "mock-interview");
  return found ? { sessionId: found.sessionId, status: found.status } : null;
}

/** Gives a guest's sessions to the account they signed in with. */
export async function claimGuestSessions(guestId: string, userId: string): Promise<void> {
  if (await checkMongoConnection()) {
    await InterviewSession.updateMany({ userId: guestId }, { $set: { userId } });
    return;
  }
  for (const session of Array.from(memorySessions.values())) {
    if (session.userId === guestId) session.userId = userId;
  }
}

export interface PracticeProgress {
  /** Minutes spoken today, rounded. */
  todayMinutes: number;
  /** Days in a row with some practice, ending today (or yesterday, if today hasn't started yet). */
  streak: number;
  /** Monday to Sunday of this week: whether each day had practice. */
  week: boolean[];
}

/**
 * Speaking time per day from the user's answers. `tzOffsetMinutes` is the browser's
 * getTimezoneOffset(), so days start at the user's own midnight.
 */
export async function practiceProgress(userId: string, tzOffsetMinutes: number): Promise<PracticeProgress> {
  const useMongo = await checkMongoConnection();
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  let sessionIds: string[];
  let answers: any[];
  if (useMongo) {
    sessionIds = (await InterviewSession.find({ userId, createdAt: { $gte: since } }).select("sessionId").lean()).map((s: any) => s.sessionId);
    answers = sessionIds.length
      ? await Answer.find({ sessionId: { $in: sessionIds } }).select("audioDuration followUpAudioDuration createdAt").lean()
      : [];
  } else {
    sessionIds = Array.from(memorySessions.values()).filter((s) => s.userId === userId).map((s) => s.sessionId);
    answers = memoryAnswers.filter((a) => sessionIds.includes(a.sessionId));
  }

  // Day number in the user's time zone
  const dayOf = (t: number) => Math.floor((t - tzOffsetMinutes * 60_000) / 86_400_000);
  const seconds = new Map<number, number>();
  for (const a of answers) {
    const day = dayOf(new Date(a.createdAt).getTime());
    seconds.set(day, (seconds.get(day) ?? 0) + (a.audioDuration || 0) + (a.followUpAudioDuration || 0));
  }

  const today = dayOf(Date.now());
  let streak = 0;
  for (let d = seconds.has(today) ? today : today - 1; seconds.has(d); d--) streak++;
  // Day 0 (1 Jan 1970) was a Thursday, so Monday is 3 days later in the cycle
  const monday = today - ((today + 3) % 7);
  return {
    todayMinutes: Math.round((seconds.get(today) ?? 0) / 60),
    streak,
    week: Array.from({ length: 7 }, (_, i) => seconds.has(monday + i)),
  };
}

/** The user's sessions, newest first, with just what a history list needs. */
export async function listSessionsForUser(userId: string): Promise<any[]> {
  const useMongo = await checkMongoConnection();
  const fields = (s: any) => ({
    sessionId: s.sessionId,
    track: s.track,
    status: s.status,
    questionCount: s.questions?.length ?? 0,
    parts: partsOf(s.questionDetails),
    mockTest: s.mockTest ?? null,
    realTest: Boolean(s.realTest),
    createdAt: s.createdAt,
  });
  if (useMongo) {
    const sessions = await InterviewSession.find({ userId })
      .sort({ createdAt: -1 })
      .limit(100)
      .select("sessionId track status questions questionDetails.part mockTest realTest createdAt")
      .lean();
    return sessions.map(fields);
  }
  return Array.from(memorySessions.values())
    .filter((s) => s.userId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .map(fields);
}

/**
 * Headline scores of the user's completed sessions, oldest first, for the progress chart.
 * Only scores and IELTS criterion bands are read, never transcripts.
 */
export async function scoreHistoryForUser(userId: string, limit = 60): Promise<TrendPoint[]> {
  const useMongo = await checkMongoConnection();
  let sessions: any[];
  let reports: any[];
  if (useMongo) {
    sessions = await InterviewSession.find({ userId, status: "completed" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("sessionId track createdAt")
      .lean();
    reports = await FeedbackReport.find({ sessionId: { $in: sessions.map((s) => s.sessionId) } })
      .select("sessionId overallBand ieltsBands perAnswerFeedback.overallBand perAnswerFeedback.relevanceScore")
      .lean();
  } else {
    sessions = Array.from(memorySessions.values())
      .filter((s) => s.userId === userId && s.status === "completed")
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .slice(0, limit);
    reports = sessions.map((s) => memoryReports.get(s.sessionId)).filter(Boolean);
  }

  const reportBySession = new Map(reports.map((r) => [r.sessionId, r]));
  const points: TrendPoint[] = [];
  for (const s of sessions) {
    const report = reportBySession.get(s.sessionId);
    if (!report) continue;
    const isIelts = s.track === "ielts-speaking";
    const overall = overallScore(report, isIelts);
    if (overall === null) continue;
    points.push({
      sessionId: s.sessionId,
      track: s.track || "mock-interview",
      createdAt: new Date(s.createdAt).toISOString(),
      overall,
      ...(isIelts && report.ieltsBands ? { ieltsBands: report.ieltsBands } : {}),
    });
  }
  return points.reverse();
}

/** Permanently removes every session, answer and report that belongs to the user. */
export async function deleteUserData(userId: string): Promise<number> {
  const useMongo = await checkMongoConnection();
  if (useMongo) {
    const ids = (await InterviewSession.find({ userId }).select("sessionId").lean()).map((s: any) => s.sessionId);
    await Promise.all([
      Answer.deleteMany({ sessionId: { $in: ids } }),
      FeedbackReport.deleteMany({ sessionId: { $in: ids } }),
      InterviewSession.deleteMany({ userId }),
    ]);
    return ids.length;
  }
  const ids = Array.from(memorySessions.values())
    .filter((s) => s.userId === userId)
    .map((s) => s.sessionId);
  for (const id of ids) {
    memorySessions.delete(id);
    memoryReports.delete(id);
  }
  for (let i = memoryAnswers.length - 1; i >= 0; i--) {
    if (ids.includes(memoryAnswers[i].sessionId)) memoryAnswers.splice(i, 1);
  }
  return ids.length;
}
