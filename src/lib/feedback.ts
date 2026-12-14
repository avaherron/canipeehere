/**
 * Feedback: signed-in people can send the owner a short message. It's private:
 * stored with their account, never shown publicly, deleted with their account.
 *
 * The message is free text from the public, so it's treated as untrusted:
 * 1. It's saved as a query parameter (Drizzle), never pasted into SQL, so it can't
 *    change a database command (SQL injection).
 * 2. Anywhere it's shown, React prints it as plain text, so it can't run as code on
 *    a page (cross-site scripting). Never show it as HTML or as clickable links.
 * 3. cleanFeedbackText (below) also removes what could hide or disguise content, or
 *    misbehave when it's copied into a spreadsheet or shown to an AI tool.
 *
 * Shared by the form (browser) and the Server Action, so no server-only imports.
 */

/** Longest message, in characters. Also enforced by the database. */
export const FEEDBACK_MAX_LENGTH = 500;

/**
 * What a message is about. `value` is stored: never change one once feedback exists
 * (add new ones instead, with a migration for the database check).
 */
export const FEEDBACK_TOPICS = [
  { value: "missing_place", label: "A place is missing", hint: "Which place, and where is it?" },
  { value: "wrong_place", label: "A place is wrong or closed", hint: "What’s wrong with it?" },
  { value: "suggest_question", label: "Suggest a question", hint: "What would you like to know about restrooms?" },
  { value: "bug", label: "Something’s broken", hint: "What happened, and on which page?" },
  { value: "other", label: "Something else", hint: "What’s on your mind?" },
] as const;

export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number]["value"];

export function isFeedbackTopic(value: unknown): value is FeedbackTopic {
  return FEEDBACK_TOPICS.some((topic) => topic.value === value);
}

/** Most combining marks (accents) kept on one letter; more is "Zalgo" text that spills over other lines. */
const MAX_MARKS_PER_LETTER = 4;

/**
 * Cleans a message before it's saved. In order:
 * 1. Broken characters (lone UTF-16 surrogates) are replaced, since Postgres rejects them.
 * 2. Look-alike forms become plain ones (Unicode NFKC): full-width "＜" becomes "<",
 *    "ﬁ" becomes "fi". This runs first so the later steps catch disguised versions.
 * 3. Invisible characters are removed: control characters, zero-width characters,
 *    text-direction overrides (which can make text display differently from what
 *    it says), and Unicode "tag" characters (which can hide instructions for AI
 *    tools inside text that looks normal). Private-use characters go too.
 * 4. HTML tags and comments are removed. Plain "<" and ">" in words stay ("a <3").
 * 5. Stacked accent marks are trimmed to MAX_MARKS_PER_LETTER.
 * 6. Whitespace is tidied: tabs and runs of spaces become one space, lines are
 *    trimmed, and there's at most one blank line in a row.
 * 7. A message starting with = + - or @ gets an apostrophe in front, so a
 *    spreadsheet shows it as text instead of running it as a formula.
 */
export function cleanFeedbackText(raw: string): string {
  let text = raw.toWellFormed().normalize("NFKC");

  text = text
    // Line breaks, in all their forms, become \n.
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, "\n")
    .replace(/\t/g, " ")
    // Control characters (except \n), format characters (zero-width, direction
    // controls, tag characters, soft hyphens, BOM) and private-use characters.
    .replace(/[^\P{Cc}\n]|\p{Cf}|\p{Co}/gu, "")
    // HTML comments and tags: "<!-- … -->", "<script …>", "</b>", "<br/>", "<!doctype …>".
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<\/?[a-z!][^<>]*>/gi, "")
    .replace(new RegExp(`(\\p{M}{${MAX_MARKS_PER_LETTER}})\\p{M}+`, "gu"), "$1")
    // Unicode spaces (non-breaking, em space…) become plain spaces, then runs collapse.
    .replace(/[^\S\n]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return text;
}

/** Length in characters as people (and Postgres) count them: an emoji is one, not two. */
export function characterCount(text: string): number {
  return Array.from(text).length;
}

export type FeedbackValues = { topic: FeedbackTopic; message: string; placeId: number | null };

/**
 * Reads the feedback form. Returns the cleaned values, or what's wrong in plain words.
 * The place id is only checked for shape here; the Server Action checks it exists.
 */
export function parseFeedbackForm(formData: FormData): { values: FeedbackValues | null; errors: string[] } {
  const errors: string[] = [];

  const topic = formData.get("topic");
  if (!isFeedbackTopic(topic)) errors.push("Choose what your message is about.");

  const raw = formData.get("message");
  const message = typeof raw === "string" ? cleanFeedbackText(raw) : "";
  const length = characterCount(message);
  if (length === 0) errors.push("Write a short message.");
  if (length > FEEDBACK_MAX_LENGTH) {
    errors.push(`Keep your message to ${FEEDBACK_MAX_LENGTH} characters. It’s ${length.toLocaleString("en-US")} now.`);
  }

  const place = formData.get("place");
  const placeId = typeof place === "string" && /^[1-9][0-9]{0,9}$/.test(place) ? Number(place) : null;

  if (errors.length > 0 || !isFeedbackTopic(topic)) return { values: null, errors };
  return { values: { topic, message, placeId: placeId !== null && placeId <= 2_147_483_647 ? placeId : null }, errors };
}
