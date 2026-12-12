/**
 * Turning the "Add what you know" form into a review, and back. Pure functions,
 * tested in review-form.test.ts.
 *
 * Form fields are named after the questions in facts.ts:
 * 1. Yes/no: "yes", "no", or "" (Not sure).
 * 2. Pick from a list: an option's value, or "" (Not sure).
 * 3. Numbers: digits, or empty (Not sure).
 */
import { ALL_FACTS, type Fact, type FactKey } from "./facts";

export type ReviewValues = Record<FactKey, boolean | number | string | null>;

/** The form field value for a saved answer (used to fill the form in). */
export function answerToField(fact: Fact, value: boolean | number | string | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (fact.kind === "yesNo") return value ? "yes" : "no";
  return String(value);
}

type FormLike = { get(name: string): unknown };

/**
 * Reads the submitted form. Anything that isn't an allowed answer becomes "Not
 * sure", except a mistyped number, which comes back as an error so the person
 * can fix it. A follow-up answer is kept only when its lead question was answered
 * in a way that calls for it (a "Where do you get the key?" answer needs "Need a
 * key or code? Yes").
 */
export function parseReviewForm(form: FormLike): { values: ReviewValues; errors: string[] } {
  const values = {} as ReviewValues;
  const errors: string[] = [];

  for (const fact of ALL_FACTS) {
    const raw = form.get(fact.key);
    const field = typeof raw === "string" ? raw.trim() : "";

    if (fact.kind === "yesNo") {
      values[fact.key] = field === "yes" ? true : field === "no" ? false : null;
    } else if (fact.kind === "pick") {
      values[fact.key] = fact.options.some((option) => option.value === field) ? field : null;
    } else if (field === "") {
      values[fact.key] = null;
    } else {
      const number = /^\d+$/.test(field) ? Number(field) : NaN;
      if (Number.isInteger(number) && number >= fact.min && number <= fact.max) {
        values[fact.key] = number;
      } else {
        values[fact.key] = null;
        errors.push(`“${fact.question}”: enter a whole number from ${fact.min} to ${fact.max}, or leave it blank.`);
      }
    }
  }

  for (const fact of ALL_FACTS) {
    if (fact.showIf && values[fact.showIf.fact] !== fact.showIf.equals) values[fact.key] = null;
  }

  return { values, errors };
}

/** How many questions were answered (not "Not sure"). */
export function answeredCount(values: ReviewValues): number {
  return Object.values(values).filter((value) => value !== null).length;
}
