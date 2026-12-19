import type { ScriptedTurn } from "@/lib/config/sessionScript";
import { IELTS_WORK_STUDY, type IeltsCueCard, type IeltsTopic } from "@/lib/config/ieltsQuestions";
import type { IeltsMockTest } from "@/lib/config/ieltsMockTests";
import { IELTS_BRANCHES, type IeltsBranch } from "@/lib/ielts/examiner";

/**
 * Builds the examiner's script for an IELTS Speaking session (11–14 minutes in full):
 *  - Part 1 (4–5 min): the examiner asks your name, then six questions on two topics.
 *  - Part 2 (3–4 min): a task card, one minute to prepare, up to two minutes to speak,
 *    then one or two short questions.
 *  - Part 3 (4–5 min): a discussion of two wider topics linked to the card, with seven
 *    questions.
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
  /** Questions asked as one set, on one topic. */
  group?: string;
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
    followUpStyle: null,
    ...extra,
  };
}

/** Three questions on one topic; `picks` are their positions, as some topics have a spare. */
function topicTurns(topic: IeltsTopic, group: string, lead: string, picks: number[]): IeltsQuestionDetail[] {
  const base = { topic: topic.topic, topicId: topic.id, group };
  return picks
    .map((p) => topic.questions[p])
    .map((question, i) => part1Turn(base, question, i === 0 ? { spokenPrefix: lead } : {}));
}

/** "Do you work, or are you a student?", then two questions that fit the answer. */
function workStudyTurns(group: string, lead: string): IeltsQuestionDetail[] {
  const { id, topic, opener, ...branches } = IELTS_WORK_STUDY;
  const base = { topic, topicId: id, group };
  return [
    part1Turn(base, opener, { spokenPrefix: lead, branchOpener: true }),
    ...IELTS_BRANCHES.flatMap((branch) =>
      branches[branch].slice(0, 2).map((question) => part1Turn(base, question, { branch }))
    ),
  ];
}

/** Six questions: three on each of two topics. */
function buildPart1({ topics }: IeltsMockTest, full: boolean): IeltsQuestionDetail[] {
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
    ...topics.flatMap((topic, i) => {
      const group = `p1-${i}`;
      const lead =
        i === 0
          ? `${full ? "Thank you." : "{greeting}."} ${PART1_FRAME} Let's talk about ${topic.topic}.`
          : `Now, let's talk about ${topic.topic}.`;
      // The second topic ends on its last question, which is often about an imagined situation
      return "opener" in topic ? workStudyTurns(group, lead) : topicTurns(topic, group, lead, i === 0 ? [0, 1, 2] : [0, 1, topic.questions.length - 1]);
    }),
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
        ...(i === 0 ? { spokenPrefix: lead } : {}),
        followUpStyle: null,
      })
    );
  });
}

/** Builds the examiner's script for a test: all three parts, or a single one. */
export function getIeltsSpeakingSessionQuestions(
  test: IeltsMockTest,
  part?: IeltsPart
): { questions: string[]; details: IeltsQuestionDetail[] } {
  const full = part === undefined;

  const details: IeltsQuestionDetail[] = [
    ...(full || part === 1 ? buildPart1(test, full) : []),
    ...(full || part === 2 ? buildPart2(test.card, full) : []),
    ...(full || part === 3 ? buildPart3(test.card, full) : []),
  ];

  const questions = details.map((d) => (d.kind === "cue-card" ? formatCueCard(test.card) : d.question));
  return { questions, details };
}
