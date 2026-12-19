/**
 * The numbered practice tests. Each one is fixed: the same two Part 1 topics, task card and
 * Part 3 discussion every time, and no topic or card appears in two tests.
 *
 * Only names and ids live here, so pages can list the tests without loading every question.
 * To add a test, add its topics and card to the question files and a line at the end here.
 * Don't reorder or remove lines: users' history is stored by test number.
 */
const TESTS: { name: string; topics: [string, string]; card: string }[] = [
  { name: "Daily routine", topics: ["daily-routine", "dreams"], card: "part-of-day" },
  { name: "Hometown", topics: ["hometown", "seasons"], card: "show-visitor" },
  { name: "Favourite place", topics: ["favourite-place", "the-sea"], card: "natural-place" },
  { name: "Childhood memories", topics: ["childhood", "bags"], card: "important-person-childhood" },
  { name: "Education", topics: ["school-days", "libraries"], card: "difficult-subject" },
  { name: "Work or studies", topics: ["work-study", "taking-breaks"], card: "interesting-job" },
  { name: "Hobbies", topics: ["hobbies", "collecting"], card: "new-hobby" },
  { name: "Food", topics: ["food", "restaurants"], card: "place-to-eat" },
  { name: "Technology", topics: ["computers", "television"], card: "hard-to-use" },
  { name: "Friends and family", topics: ["friends-family", "laughing"], card: "positive-friend" },
  { name: "Weekends", topics: ["weekends", "snacks"], card: "useful-advice" },
  { name: "Writing by hand", topics: ["handwriting", "buses-trains"], card: "place-to-relax" },
  { name: "Music", topics: ["music", "clothes"], card: "mistake" },
  { name: "Sleep", topics: ["sleep", "sport"], card: "old-object" },
  { name: "Plants and flowers", topics: ["plants", "photographs"], card: "taught-someone" },
  { name: "Breakfast", topics: ["breakfast", "internet"], card: "building" },
  { name: "Colours", topics: ["colours", "weather"], card: "group-work" },
  { name: "Reading", topics: ["reading", "tea-coffee"], card: "long-journey" },
  { name: "Neighbours", topics: ["neighbours", "cooking"], card: "helpful-app" },
  { name: "Walking", topics: ["walking", "languages"], card: "family-event" },
  { name: "Art", topics: ["art", "housework"], card: "decision" },
  { name: "Shoes", topics: ["shoes", "keeping-in-touch"], card: "wild-animal" },
  { name: "Money", topics: ["money", "birthdays"], card: "interesting-conversation" },
  { name: "Museums", topics: ["museums", "your-phone"], card: "waiting" },
  { name: "The news", topics: ["news", "presents"], card: "physical-activity" },
  { name: "Mornings", topics: ["mornings", "finding-your-way"], card: "film-or-series" },
  { name: "Names", topics: ["names", "parks-trees"], card: "disappointing-purchase" },
  { name: "Noise", topics: ["noise", "shopping"], card: "ambition" },
  { name: "Cycling", topics: ["cycling", "science"], card: "local-change" },
  { name: "Games", topics: ["games", "being-on-time"], card: "special-meal" },
];

export const IELTS_TEST_LIST = TESTS.map((t, i) => ({ number: i + 1, ...t }));
/** How many tests the IELTS page shows before "View all tests". */
export const FEATURED_TESTS = 10;
/** The test visitors can try, one part at a time, without signing in. */
export const GUEST_TEST = 1;

export function isTestNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TESTS.length;
}

/** "Test 01", as shown on the cards. */
export const testTitle = (number: number) => `Test ${String(number).padStart(2, "0")}`;
