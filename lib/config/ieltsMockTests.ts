import {
  IELTS_CUE_CARDS,
  IELTS_PART1_TOPICS,
  IELTS_WORK_STUDY,
  type IeltsCueCard,
  type IeltsTopic,
} from "@/lib/config/ieltsQuestions";
import { TOPIC_TEST_CARDS, TOPIC_TEST_PART1 } from "@/lib/config/ieltsTopicTests";
import { IELTS_TEST_LIST } from "@/lib/config/ieltsTestList";

/** "work-study" has its own branching questions; every other Part 1 topic is a plain one. */
export type IeltsPart1Topic = typeof IELTS_WORK_STUDY | IeltsTopic;

export interface IeltsMockTest {
  topics: IeltsPart1Topic[];
  card: IeltsCueCard;
}

const TOPICS: IeltsPart1Topic[] = [IELTS_WORK_STUDY, ...TOPIC_TEST_PART1, ...IELTS_PART1_TOPICS];
const CARDS: IeltsCueCard[] = [...TOPIC_TEST_CARDS, ...IELTS_CUE_CARDS];

function byId<T extends { id: string }>(items: readonly T[], id: string): T {
  const found = items.find((i) => i.id === id);
  if (!found) throw new Error(`IELTS practice tests refer to an unknown topic or card: ${id}`);
  return found;
}

/** A numbered test from ieltsTestList.ts with its questions filled in. */
export function getIeltsMockTest(number: number): IeltsMockTest {
  const test = IELTS_TEST_LIST.find((t) => t.number === number);
  if (!test) throw new Error(`There is no IELTS practice test ${number}`);
  return { topics: test.topics.map((id) => byId(TOPICS, id)), card: byId(CARDS, test.card) };
}

/** The real test always opens on one of these, as examiners start with work, study or home. */
const REAL_TEST_OPENINGS = ["work-study", "hometown"];

/** Picks one item the user hasn't had lately, or any of them when they've had them all. */
function pickFresh<T extends { id: string }>(items: readonly T[], recent: ReadonlySet<string>): T {
  const fresh = items.filter((i) => !recent.has(i.id));
  const pool = fresh.length > 0 ? fresh : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Random questions from the whole bank, avoiding topics and cards the user had lately. */
export function getRandomIeltsTest(recentTopicIds: readonly string[]): IeltsMockTest {
  const recent = new Set(recentTopicIds);
  const isOpening = (t: IeltsPart1Topic) => REAL_TEST_OPENINGS.includes(t.id);
  return {
    topics: [
      pickFresh(TOPICS.filter(isOpening), recent),
      pickFresh(TOPICS.filter((t) => !isOpening(t)), recent),
    ],
    card: pickFresh(CARDS, recent),
  };
}
