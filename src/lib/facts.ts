/**
 * The restroom facts we track: every question, its kind of answer, and its options.
 * This is the single source of truth. The database columns (src/db/schema.ts), the
 * place page and the answer form all follow it. A test checks the schema matches.
 *
 * Rules (settled with the owner):
 * 1. Facts describe the place, not one room: "this place has a…".
 * 2. Every answer is yes/no, a number, or a pick from a list. No free text.
 * 3. A skipped question stays blank. Blank never counts as "no".
 */

/** Show this question only when another question's answer is `equals`. */
export type ShowIf = { fact: FactKey; equals: boolean | string };

type BaseFact = {
  key: FactKey;
  question: string;
  showIf?: ShowIf;
};

export type YesNoFact = BaseFact & { kind: "yesNo" };
export type CountFact = BaseFact & { kind: "count"; min: number; max: number };
export type PickFact = BaseFact & {
  kind: "pick";
  /** `value` is what's stored in the database; never change one once answers exist. */
  options: readonly { value: string; label: string }[];
};
export type Fact = YesNoFact | CountFact | PickFact;

export type FactSection = { title: string; facts: readonly Fact[] };

export type FactKey =
  | "openToNonCustomers"
  | "purchaseRequired"
  | "keyRequired"
  | "keySource"
  | "hasSingleUser"
  | "hasMultiStall"
  | "hasAllGender"
  | "maxStalls"
  | "maxSinks"
  | "lockType"
  | "floorToCeilingDoors"
  | "accessibleStall"
  | "grabBars"
  | "stepFreeRoute"
  | "changingTable"
  | "changingTableLocation"
  | "handDrying"
  | "autoFlush"
  | "freePeriodProducts";

export const KEY_SOURCES = [
  { value: "counter", label: "Ask at the counter" },
  { value: "server", label: "Ask your server" },
  { value: "receipt", label: "Printed on your receipt" },
  { value: "sign", label: "Posted on a sign" },
] as const;

export const LOCK_TYPES = [
  { value: "slide_bolt", label: "Slide bolt" },
  { value: "turn_lock", label: "Turn lock (deadbolt)" },
  { value: "push_button", label: "Push button" },
  { value: "key", label: "Key" },
  { value: "none", label: "No lock" },
] as const;

export const CHANGING_TABLE_LOCATIONS = [
  { value: "womens", label: "Women's room" },
  { value: "mens", label: "Men's room" },
  { value: "all_gender", label: "All-gender or family room" },
  { value: "several", label: "More than one room" },
] as const;

export const HAND_DRYING = [
  { value: "paper_towels", label: "Paper towels" },
  { value: "air_dryer", label: "Air dryer" },
  { value: "both", label: "Both" },
  { value: "neither", label: "Neither" },
] as const;

export const FACT_SECTIONS: readonly FactSection[] = [
  {
    title: "Access",
    facts: [
      { key: "openToNonCustomers", kind: "yesNo", question: "Open to people who aren't customers?" },
      { key: "purchaseRequired", kind: "yesNo", question: "Do you have to buy something?" },
      { key: "keyRequired", kind: "yesNo", question: "Need a key or code?" },
      {
        key: "keySource",
        kind: "pick",
        question: "Where do you get it?",
        options: KEY_SOURCES,
        showIf: { fact: "keyRequired", equals: true },
      },
    ],
  },
  {
    title: "Layout",
    facts: [
      { key: "hasSingleUser", kind: "yesNo", question: "Has a single-user restroom?" },
      { key: "hasMultiStall", kind: "yesNo", question: "Has a multi-stall restroom?" },
      { key: "hasAllGender", kind: "yesNo", question: "Has an all-gender restroom?" },
      {
        key: "maxStalls",
        kind: "count",
        question: "Most stalls in one room",
        min: 1,
        max: 50,
        showIf: { fact: "hasMultiStall", equals: true },
      },
      { key: "maxSinks", kind: "count", question: "Most sinks in one room", min: 1, max: 50 },
      { key: "lockType", kind: "pick", question: "Door lock", options: LOCK_TYPES },
      {
        key: "floorToCeilingDoors",
        kind: "yesNo",
        question: "Stall doors reach floor to ceiling?",
        showIf: { fact: "hasMultiStall", equals: true },
      },
    ],
  },
  {
    title: "Accessibility",
    facts: [
      { key: "accessibleStall", kind: "yesNo", question: "Accessible stall or room?" },
      { key: "grabBars", kind: "yesNo", question: "Grab bars?" },
      { key: "stepFreeRoute", kind: "yesNo", question: "Step-free route from the entrance?" },
    ],
  },
  {
    title: "Amenities",
    facts: [
      { key: "changingTable", kind: "yesNo", question: "Changing table?" },
      {
        key: "changingTableLocation",
        kind: "pick",
        question: "Where is the changing table?",
        options: CHANGING_TABLE_LOCATIONS,
        showIf: { fact: "changingTable", equals: true },
      },
      { key: "handDrying", kind: "pick", question: "Drying hands", options: HAND_DRYING },
      { key: "autoFlush", kind: "yesNo", question: "Auto-flush toilets?" },
      { key: "freePeriodProducts", kind: "yesNo", question: "Free period products?" },
    ],
  },
];

/** Every fact in display order. */
export const ALL_FACTS: readonly Fact[] = FACT_SECTIONS.flatMap((section) => section.facts);

/** The label for a pick-list value, e.g. "air_dryer" → "Air dryer". */
export function optionLabel(fact: PickFact, value: string): string {
  return fact.options.find((option) => option.value === value)?.label ?? value;
}
