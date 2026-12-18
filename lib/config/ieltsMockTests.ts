import {
  IELTS_CUE_CARDS,
  IELTS_FRAME_TOPICS,
  IELTS_PART1_TOPICS,
  IELTS_WORK_STUDY,
  type IeltsCueCard,
  type IeltsTopic,
} from "@/lib/config/ieltsQuestions";

/**
 * The numbered practice tests. Like a test in a practice book, each one is fixed: the same
 * opening topic, two everyday topics, task card and Part 3 discussion every time. No everyday
 * topic or card appears in two tests.
 *
 * To add a test, add its topics and card to ieltsQuestions.ts and a line at the end here.
 * Don't reorder or remove lines: users' history is stored by test number.
 */
const TESTS: [opening: string, topicA: string, topicB: string, card: string][] = [
  ["work-study", "weekends", "snacks", "useful-advice"],
  ["grew-up", "handwriting", "buses-trains", "place-to-relax"],
  ["home", "music", "clothes", "mistake"],
  ["area", "sleep", "sport", "old-object"],
  ["work-study", "plants", "photographs", "taught-someone"],
  ["grew-up", "breakfast", "internet", "building"],
  ["home", "colours", "weather", "group-work"],
  ["area", "reading", "tea-coffee", "long-journey"],
  ["work-study", "neighbours", "cooking", "helpful-app"],
  ["grew-up", "walking", "languages", "family-event"],
  ["home", "art", "housework", "decision"],
  ["area", "shoes", "keeping-in-touch", "wild-animal"],
  ["work-study", "money", "birthdays", "interesting-conversation"],
  ["grew-up", "museums", "your-phone", "waiting"],
  ["home", "news", "presents", "physical-activity"],
  ["area", "mornings", "finding-your-way", "film-or-series"],
  ["work-study", "names", "parks-trees", "disappointing-purchase"],
  ["grew-up", "noise", "shopping", "ambition"],
  ["home", "cycling", "science", "local-change"],
  ["area", "games", "being-on-time", "special-meal"],
];

export const IELTS_TEST_COUNT = TESTS.length;
/** The test visitors can try, one part at a time, without signing in. */
export const GUEST_TEST = 1;

export interface IeltsMockTest {
  /** "work-study" has its own branching questions; any other opening is a plain topic. */
  opening: typeof IELTS_WORK_STUDY | IeltsTopic;
  topics: [IeltsTopic, IeltsTopic];
  card: IeltsCueCard;
}

export function isTestNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= IELTS_TEST_COUNT;
}

function byId<T extends { id: string }>(items: readonly T[], id: string): T {
  const found = items.find((i) => i.id === id);
  if (!found) throw new Error(`IELTS practice tests refer to an unknown topic or card: ${id}`);
  return found;
}

export function getIeltsMockTest(number: number): IeltsMockTest {
  if (!isTestNumber(number)) throw new Error(`There is no IELTS practice test ${number}`);
  const [opening, topicA, topicB, card] = TESTS[number - 1];
  return {
    opening: opening === IELTS_WORK_STUDY.id ? IELTS_WORK_STUDY : byId(IELTS_FRAME_TOPICS, opening),
    topics: [byId(IELTS_PART1_TOPICS, topicA), byId(IELTS_PART1_TOPICS, topicB)],
    card: byId(IELTS_CUE_CARDS, card),
  };
}
