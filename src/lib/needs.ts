/**
 * Filters: the things a visitor can say they need ("All-gender restroom",
 * "Changing table"…). Each need is one answer to one question in facts.ts.
 *
 * Owner's rules (product decisions 2 and 3):
 * 1. Chosen needs live in the address (?need=all-gender&need=changing-table), so a
 *    filtered view can be bookmarked and shared. Nothing is stored.
 * 2. Places are sorted by how many needs they meet; close matches still show,
 *    labelled with what's missing: "3 of 4: missing changing table" (amber).
 *
 * This file is used by both the server (list page, /api/places) and the browser
 * (map), so it has no server-only imports.
 */
import type { Combined } from "./combine-facts";
import type { FactKey } from "./facts";

export type Need = {
  /** In the address: ?need=<slug>. Never change one once it's live (bookmarks use it). */
  slug: string;
  /** On the filter checkbox. */
  label: string;
  fact: FactKey;
  /** Answers that meet the need. */
  meets: readonly (boolean | string)[];
  /** When the answer is known and doesn't meet the need: "missing changing table". */
  unmet: string;
  /** What to call it when nobody has reported it: "changing table not reported". */
  noun: string;
};

export const NEEDS: readonly Need[] = [
  { slug: "open-to-all", label: "Open to non-customers", fact: "openToNonCustomers", meets: [true], unmet: "customers only", noun: "access for non-customers" },
  { slug: "no-purchase", label: "No purchase needed", fact: "purchaseRequired", meets: [false], unmet: "purchase needed", noun: "purchase rule" },
  { slug: "no-key", label: "No key or code", fact: "keyRequired", meets: [false], unmet: "key or code needed", noun: "key or code" },
  { slug: "single-user", label: "Single-user restroom", fact: "hasSingleUser", meets: [true], unmet: "missing single-user restroom", noun: "single-user restroom" },
  { slug: "all-gender", label: "All-gender restroom", fact: "hasAllGender", meets: [true], unmet: "missing all-gender restroom", noun: "all-gender restroom" },
  { slug: "full-doors", label: "Floor-to-ceiling stall doors", fact: "floorToCeilingDoors", meets: [true], unmet: "stall doors have gaps", noun: "stall doors" },
  { slug: "accessible", label: "Accessible stall or room", fact: "accessibleStall", meets: [true], unmet: "missing accessible stall", noun: "accessible stall" },
  { slug: "grab-bars", label: "Grab bars", fact: "grabBars", meets: [true], unmet: "missing grab bars", noun: "grab bars" },
  { slug: "step-free", label: "Step-free route", fact: "stepFreeRoute", meets: [true], unmet: "has steps", noun: "step-free route" },
  { slug: "changing-table", label: "Changing table", fact: "changingTable", meets: [true], unmet: "missing changing table", noun: "changing table" },
  { slug: "paper-towels", label: "Paper towels", fact: "handDrying", meets: ["paper_towels", "both"], unmet: "missing paper towels", noun: "hand drying" },
  { slug: "no-auto-flush", label: "No auto-flush", fact: "autoFlush", meets: [false], unmet: "has auto-flush", noun: "auto-flush" },
  { slug: "period-products", label: "Free period products", fact: "freePeriodProducts", meets: [true], unmet: "missing free period products", noun: "period products" },
];

/** Reads ?need=… (repeated, or comma-separated). Unknown slugs are ignored; order follows NEEDS. */
export function parseNeeds(value: string | string[] | null | undefined): Need[] {
  const slugs = new Set((Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(",")).map((v) => v.trim()));
  return NEEDS.filter((need) => slugs.has(need.slug));
}

/** The query string for a set of needs: "need=a&need=b", or "" for none. */
export function needsQuery(needs: readonly Need[]): string {
  return needs.map((need) => `need=${encodeURIComponent(need.slug)}`).join("&");
}

/** One letter per need, in NEEDS order: y = met, n = not met, ? = unknown or reports differ. */
export type NeedCode = "y" | "n" | "?";

/** A place's status for every need, compact enough to send for every dot on the map. */
export function encodeNeeds(facts: Record<FactKey, Combined>): string {
  return NEEDS.map((need) => {
    const combined = facts[need.fact];
    if (combined.status !== "answer") return "?";
    return need.meets.includes(combined.value as boolean | string) ? "y" : "n";
  }).join("");
}

/** Why a need is unknown, for the words: nobody reported it, or reports differ. */
export function unknownReason(facts: Record<FactKey, Combined>, need: Need): "none" | "split" {
  return facts[need.fact].status === "split" ? "split" : "none";
}

export type Match = {
  met: number;
  total: number;
  /** Known not to meet. Places with fewer of these sort first among equals. */
  unmet: number;
  level: "all" | "some" | "none";
  /** "Meets all 3", or "2 of 3: missing changing table, grab bars not reported". */
  text: string;
};

/**
 * How well a place matches the chosen needs. `codes` is from encodeNeeds; `reasons`
 * (optional) says which unknowns are "reports differ" rather than "not reported".
 */
export function matchNeeds(
  codes: string,
  chosen: readonly Need[],
  reasons?: (need: Need) => "none" | "split",
): Match | null {
  if (chosen.length === 0) return null;

  const statuses = chosen.map((need) => ({ need, code: (codes[NEEDS.indexOf(need)] ?? "?") as NeedCode }));
  const met = statuses.filter((s) => s.code === "y").length;
  const unmet = statuses.filter((s) => s.code === "n");
  const unknown = statuses.filter((s) => s.code === "?");
  const total = chosen.length;

  if (met === total) return { met, total, unmet: 0, level: "all", text: total === 1 ? "Meets it" : `Meets all ${total}` };

  const problems = [
    ...unmet.map((s) => s.need.unmet),
    ...unknown.map((s) =>
      reasons?.(s.need) === "split" ? `reports differ on ${s.need.noun}` : `${s.need.noun} not reported`,
    ),
  ];
  return {
    met,
    total,
    unmet: unmet.length,
    level: met > 0 ? "some" : "none",
    text: `${met} of ${total}: ${problems.join(", ")}`,
  };
}

/** Most needs met first; then fewest known misses; then A to Z. */
export function compareMatches(a: { match: Match | null; name: string }, b: { match: Match | null; name: string }) {
  return compareMatchStrength(a.match, b.match) || a.name.localeCompare(b.name, "en", { sensitivity: "base" });
}

/** Most needs met first; then fewest known misses. 0 for a tie, or with no filters chosen. */
export function compareMatchStrength(a: Match | null, b: Match | null): number {
  if (!a || !b) return 0;
  return b.met - a.met || a.unmet - b.unmet;
}
