import type { ScriptedTurn } from "@/lib/config/sessionScript";
import { IELTS_WORK_STUDY, type IeltsCueCard, type IeltsTopic } from "@/lib/config/ieltsQuestions";
import { getIeltsMockTest, type IeltsMockTest } from "@/lib/config/ieltsMockTests";
import { IELTS_BRANCHES, type IeltsBranch } from "@/lib/ielts/examiner";

/**
 * Builds the examiner's script for an IELTS Speaking session (11–14 minutes in full):
 *  - Part 1 (4–5 min): the examiner asks your name, then eight questions on three topics.
 *    The first is always work/study or where you live.
 *  - Part 2 (3–4 min): a task card, one minute to prepare, up to two minutes to speak,
 *    then one or two short questions.
 *  - Part 3 (4–5 min): a discussion of two wider topics linked to the card, with six to
 *    eight questions counting follow-ups.
 *
 * As in the real test, more questions are prepared than there is time for, and the
 * examiner moves on when a topic's time is used up (see lib/ielts/examiner.ts).
 */

export type IeltsPart = 1 | 2 | 3;
export type IeltsTurnKind = "identity" | "part1" | "cue-card" | "rounding-off" | "part3";

export interface IeltsQuestionDetail extends ScriptedTurn {
  part: IeltsPart;
  kind: IeltsTurnKind;
  topic: string;
  /** Id of the topic or card in the bank. */
  topicId: string;
  question: string;
  bulletPoints?: string[];
  /** Questions asked as one set; the examiner moves on once the set's time is used up. */
  group?: string;
  groupBudgetSec?: number;
  /** Work/study opener: later turns with a `branch` are only asked if the answer matches. */
  branchOpener?: boolean;
  branch?: IeltsBranch;
  /** Second rounding-off question: only asked when the long turn was short. */
  onlyAfterShortTurn?: boolean;
}

// The page swaps {greeting} for "Good morning", "Good afternoon" or "Good evening"
const IDENTITY_LEAD = "{greeting}. My name is Tota, and I'm your examiner today.";
const IDENTITY_QUESTION = "Could you tell me your full name, please?";
const PART1_FRAME = "Now, in this first part, I'd like to ask you some questions about yourself.";
const PART2_FRAME =
  "Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish. Here's some paper for making notes, and here's your topic.";

// Three Part 1 topics of about 85 seconds and two Part 3 discussions of about 135 seconds
// keep each part inside its 4–5 minutes
const PART1_BUDGET_SEC = 85;
const PART3_BUDGET_SEC = 135;

export function formatCueCard(card: Pick<IeltsCueCard, "mainPrompt" | "bulletPoints">): string {
  return `${card.mainPrompt}\n\nYou should say:\n${card.bulletPoints.map((bp) => `• ${bp}`).join("\n")}`;
}

type TopicBase = Pick<IeltsQuestionDetail, "topic" | "topicId" | "group">;

function part1Turn(base: TopicBase, question: string, extra: Partial<IeltsQuestionDetail> = {}): IeltsQuestionDetail {
  return {
    part: 1,
    kind: "part1",
    ...base,
    question,
    groupBudgetSec: PART1_BUDGET_SEC,
    followUpStyle: null,
    ...extra,
  };
}

/** `picks` are the positions of the topic's questions to ask. */
function topicTurns(topic: IeltsTopic, group: string, lead: string, picks: number[]): IeltsQuestionDetail[] {
  const base = { topic: topic.topic, topicId: topic.id, group };
  return picks.map((p) => topic.questions[p]).map((question, i) => part1Turn(base, question, i === 0 ? { spokenPrefix: lead } : {}));
}

function workStudyTurns(group: string, lead: string): IeltsQuestionDetail[] {
  const { id, topic, opener, ...branches } = IELTS_WORK_STUDY;
  const base = { topic, topicId: id, group };
  return [
    part1Turn(base, opener, { spokenPrefix: lead, branchOpener: true }),
    ...IELTS_BRANCHES.flatMap((branch) =>
      branches[branch].slice(0, 1).map((question) => part1Turn(base, question, { branch }))
    ),
  ];
}

/** Eight questions: two on the opening topic, then three on each everyday topic. */
function buildPart1({ opening, topics: [topicA, topicB] }: IeltsMockTest, full: boolean): IeltsQuestionDetail[] {
  const lead = `${full ? "Thank you." : "{greeting}."} ${PART1_FRAME} Let's talk about ${opening.topic}.`;

  const identity: IeltsQuestionDetail = {
    part: 1,
    kind: "identity",
    topic: "introduction",
    topicId: "identity",
    question: IDENTITY_QUESTION,
    spokenPrefix: IDENTITY_LEAD,
    followUpStyle: null,
  };

  return [
    ...(full ? [identity] : []),
    ...("opener" in opening ? workStudyTurns("p1-a", lead) : topicTurns(opening, "p1-a", lead, [0, 1])),
    ...topicTurns(topicA, "p1-b", `Let's move on to talk about ${topicA.topic}.`, [0, 1, 2]),
    ...topicTurns(topicB, "p1-c", `Now, let's talk about ${topicB.topic}.`, [0, 1, 3]),
  ];
}

function buildPart2(card: IeltsCueCard, full: boolean): IeltsQuestionDetail[] {
  const base = { part: 2 as const, topic: card.topic, topicId: card.id, followUpStyle: null };
  return [
    {
      ...base,
      kind: "cue-card",
      question: card.mainPrompt,
      bulletPoints: card.bulletPoints,
      spokenPrefix: `${full ? "Thank you." : "{greeting}."} ${PART2_FRAME}`,
    },
    { ...base, kind: "rounding-off", question: card.roundingOff[0], spokenPrefix: "Thank you." },
    { ...base, kind: "rounding-off", question: card.roundingOff[1], onlyAfterShortTurn: true },
  ];
}

function buildPart3(card: IeltsCueCard, full: boolean): IeltsQuestionDetail[] {
  return card.part3Themes.flatMap((theme, themeIdx) => {
    const lead =
      themeIdx > 0
        ? `Let's move on to discuss ${theme.theme}.`
        : full
        ? `Thank you. We've been talking about ${card.discussionLead}, and I'd like to discuss with you one or two more general questions related to this. Let's consider first of all ${theme.theme}.`
        : `{greeting}. In this part of the test, I'd like to discuss with you some more general questions. Let's consider first of all ${theme.theme}.`;
    return theme.questions.map(
      (question, i): IeltsQuestionDetail => ({
        part: 3,
        kind: "part3",
        topic: theme.theme,
        topicId: card.id,
        question,
        group: `p3-${themeIdx}`,
        groupBudgetSec: PART3_BUDGET_SEC,
        ...(i === 0 ? { spokenPrefix: lead } : {}),
        // A short answer to the first two gets one follow-up; a developed one moves straight on
        followUpStyle: i < 2 ? "ielts-part3-probe" : null,
      })
    );
  });
}

/** Builds an IELTS Speaking session from a numbered practice test: the full test, or a single part. */
export function getIeltsSpeakingSessionQuestions(
  testNumber: number,
  part?: IeltsPart
): { questions: string[]; details: IeltsQuestionDetail[] } {
  const test = getIeltsMockTest(testNumber);
  const full = part === undefined;

  const details: IeltsQuestionDetail[] = [
    ...(full || part === 1 ? buildPart1(test, full) : []),
    ...(full || part === 2 ? buildPart2(test.card, full) : []),
    ...(full || part === 3 ? buildPart3(test.card, full) : []),
  ];

  const questions = details.map((d) => (d.kind === "cue-card" ? formatCueCard(test.card) : d.question));
  return { questions, details };
}
