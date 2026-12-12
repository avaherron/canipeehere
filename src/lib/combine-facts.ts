/**
 * How many people's answers become the one answer a place page shows.
 *
 * 1. Yes/no and pick-from-list: the most common answer.
 * 2. Numbers: the median (the middle answer). With an even number of answers it
 *    takes the lower of the two middle ones, so the result is always a number
 *    someone actually reported.
 * 3. A tie for most common shows "Reports differ" with the counts; no winner is
 *    picked (decided with the owner).
 * 4. Skipped questions are ignored: blank never counts as "no".
 */
import { ALL_FACTS, optionLabel, type Fact, type FactKey } from "./facts";

export type Answer = boolean | number | string;

export type Combined =
  | { status: "none" }
  | { status: "answer"; value: Answer; count: number; reports: number }
  | { status: "median"; value: number; reports: number }
  | { status: "split"; counts: { value: Answer; count: number }[]; reports: number };

/** One person's answers for a place. Missing or null means they skipped it. */
export type ReviewAnswers = Partial<Record<FactKey, Answer | null>>;

/** Combines everyone's answers to one question. */
export function combineAnswers(fact: Fact, answers: readonly (Answer | null | undefined)[]): Combined {
  const given = answers.filter((answer): answer is Answer => answer !== null && answer !== undefined);
  if (given.length === 0) return { status: "none" };

  if (fact.kind === "count") {
    const sorted = (given as number[]).toSorted((a, b) => a - b);
    return { status: "median", value: sorted[Math.floor((sorted.length - 1) / 2)], reports: sorted.length };
  }

  // Count each answer, listed in the question's own order (Yes before No, options as listed).
  const order: Answer[] = fact.kind === "yesNo" ? [true, false] : fact.options.map((option) => option.value);
  const counts = order
    .map((value) => ({ value, count: given.filter((answer) => answer === value).length }))
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => b.count - a.count);

  const [top, runnerUp] = counts;
  if (runnerUp && runnerUp.count === top.count) {
    return { status: "split", counts, reports: given.length };
  }
  return { status: "answer", value: top.value, count: top.count, reports: given.length };
}

/** Combines every question for a place. */
export function combineReviews(reviews: readonly ReviewAnswers[]): Record<FactKey, Combined> {
  return Object.fromEntries(
    ALL_FACTS.map((fact) => [fact.key, combineAnswers(fact, reviews.map((review) => review[fact.key]))]),
  ) as Record<FactKey, Combined>;
}

/**
 * Whether a question belongs on the page. A follow-up question ("Where do you get
 * it?") shows when its lead question's answer calls for it, and always shows when
 * someone has answered it, so reported facts are never hidden.
 */
export function isShown(fact: Fact, combined: Record<FactKey, Combined>): boolean {
  if (!fact.showIf || combined[fact.key].status !== "none") return true;
  const lead = combined[fact.showIf.fact];
  return lead.status === "answer" && lead.value === fact.showIf.equals;
}

/** The words for one answer: "Yes", "No", "4", "Air dryer". */
export function answerLabel(fact: Fact, value: Answer): string {
  if (fact.kind === "yesNo") return value ? "Yes" : "No";
  if (fact.kind === "pick") return optionLabel(fact, String(value));
  return String(value);
}

const reportsText = (n: number) => (n === 1 ? "1 report" : `${n} reports`);

/** What the place page shows for a combined answer: the answer, and how sure we are. */
export function describeCombined(fact: Fact, combined: Combined): { text: string; detail?: string } {
  switch (combined.status) {
    case "none":
      return { text: "Not reported yet" };
    case "answer":
      return {
        text: answerLabel(fact, combined.value),
        detail:
          combined.count === combined.reports
            ? reportsText(combined.reports)
            : `${combined.count} of ${combined.reports} reports`,
      };
    case "median":
      return {
        text: answerLabel(fact, combined.value),
        detail: combined.reports === 1 ? "1 report" : `Middle answer of ${combined.reports} reports`,
      };
    case "split":
      return {
        text: "Reports differ",
        detail: combined.counts.map(({ value, count }) => `${count} ${answerLabel(fact, value)}`).join(", "),
      };
  }
}
