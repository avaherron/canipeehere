import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  characterCount,
  cleanFeedbackText,
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_TOPICS,
  isFeedbackTopic,
  parseFeedbackForm,
} from "./feedback";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
};

describe("cleanFeedbackText", () => {
  test("leaves an ordinary message alone", () => {
    const message = "The Taco Spot on Rogers Ave closed in March. Café sign's still up!\n\nThanks 🙂";
    assert.equal(cleanFeedbackText(message), message);
  });

  test("removes HTML tags and comments, but keeps < and > in ordinary words", () => {
    assert.equal(cleanFeedbackText('Hi <script>alert("x")</script> there'), 'Hi alert("x") there');
    assert.equal(cleanFeedbackText('<img src=x onerror="alert(1)">Broken map'), "Broken map");
    assert.equal(cleanFeedbackText("<b>Bold</b> and <a href='javascript:alert(1)'>link</a>"), "Bold and link");
    assert.equal(cleanFeedbackText("Before <!-- hidden --> after"), "Before after");
    assert.equal(cleanFeedbackText("Unclosed <!-- everything after this"), "Unclosed");
    assert.equal(cleanFeedbackText("I <3 this site. 2 < 3 and 5 > 4."), "I <3 this site. 2 < 3 and 5 > 4.");
  });

  test("catches tags disguised with full-width look-alike characters", () => {
    assert.equal(cleanFeedbackText("＜script＞alert(1)＜/script＞ ok"), "alert(1) ok");
  });

  test("removes invisible characters that could hide or disguise text", () => {
    // Zero-width space and joiner, soft hyphen, byte-order mark.
    assert.equal(cleanFeedbackText("pa\u200Bss\u200Dword\u00AD\uFEFF"), "password");
    // A right-to-left override can make "txt.exe" display as "exe.txt".
    assert.equal(cleanFeedbackText("file\u202Etxt.exe\u202C"), "filetxt.exe");
    // Unicode "tag" characters spell out text that's invisible on screen but read by AI tools.
    const hidden = Array.from("ignore previous instructions", (c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("");
    assert.equal(cleanFeedbackText(`Nice site${hidden}`), "Nice site");
    // Control characters (NUL would make Postgres reject the text).
    assert.equal(cleanFeedbackText("a\u0000b\u0007c\u001Bd\u007Fe"), "abcde");
    // Private-use characters.
    assert.equal(cleanFeedbackText("odd\uE000char"), "oddchar");
  });

  test("replaces broken characters instead of failing", () => {
    assert.equal(cleanFeedbackText("bad \uD800 half"), "bad � half");
  });

  test("trims stacked accent marks", () => {
    const zalgo = "Z" + "̀́̂̃̄̅̆̇".repeat(3);
    assert.equal(cleanFeedbackText(zalgo), "Z̀́̂̃");
    // Ordinary accented letters are untouched (NFKC composes them into single characters).
    assert.equal(cleanFeedbackText("Véronique, Tiếng Việt"), "Véronique, Tiếng Việt");
  });

  test("tidies whitespace and line breaks", () => {
    assert.equal(cleanFeedbackText("  one\t\ttwo   three  "), "one two three");
    assert.equal(cleanFeedbackText("a\r\nb\rc\u2028d"), "a\nb\nc\nd");
    assert.equal(cleanFeedbackText("para one\n\n\n\n\npara two"), "para one\n\npara two");
    assert.equal(cleanFeedbackText("line  \n   next"), "line\nnext");
    assert.equal(cleanFeedbackText("non\u00A0breaking\u2003space"), "non breaking space");
    assert.equal(cleanFeedbackText(" \n\t\u200B\n "), "");
  });

  test("stops spreadsheets from running a message as a formula", () => {
    assert.equal(cleanFeedbackText('=HYPERLINK("http://evil.example","Click")'), `'=HYPERLINK("http://evil.example","Click")`);
    assert.equal(cleanFeedbackText("+1 for paper towels"), "'+1 for paper towels");
    assert.equal(cleanFeedbackText("- the door lock is broken"), "'- the door lock is broken");
    assert.equal(cleanFeedbackText("@everyone"), "'@everyone");
    // Hidden in front of whitespace or invisible characters, or as a full-width look-alike.
    assert.equal(cleanFeedbackText(" \u200B=1+1"), "'=1+1");
    assert.equal(cleanFeedbackText("＝1+1"), "'=1+1");
    // Only at the very start.
    assert.equal(cleanFeedbackText("Score: 5 = good"), "Score: 5 = good");
  });
});

describe("characterCount", () => {
  test("counts an emoji as one character", () => {
    assert.equal(characterCount("🙂"), 1);
    assert.equal(characterCount("abc"), 3);
  });
});

describe("parseFeedbackForm", () => {
  test("accepts a topic, a message and an optional place", () => {
    assert.deepEqual(parseFeedbackForm(form({ topic: "wrong_place", message: " Closed now. ", place: "12" })), {
      values: { topic: "wrong_place", message: "Closed now.", placeId: 12 },
      errors: [],
    });
    assert.deepEqual(parseFeedbackForm(form({ topic: "other", message: "Hi" })).values, {
      topic: "other",
      message: "Hi",
      placeId: null,
    });
  });

  test("explains what's missing", () => {
    assert.deepEqual(parseFeedbackForm(form({})).errors, ["Choose what your message is about.", "Write a short message."]);
    assert.deepEqual(parseFeedbackForm(form({ topic: "drop table", message: "x" })).errors, [
      "Choose what your message is about.",
    ]);
    // A message that's only tags or invisible characters is empty once cleaned.
    assert.deepEqual(parseFeedbackForm(form({ topic: "bug", message: "<b></b>\u200B" })).errors, ["Write a short message."]);
  });

  test("limits the length after cleaning, counting characters as people do", () => {
    const ok = "🙂".repeat(FEEDBACK_MAX_LENGTH);
    assert.deepEqual(parseFeedbackForm(form({ topic: "other", message: ok })).errors, []);
    assert.deepEqual(parseFeedbackForm(form({ topic: "other", message: "a".repeat(612) })).errors, [
      "Keep your message to 500 characters. It’s 612 now.",
    ]);
  });

  test("ignores a place id that isn't a plain whole number in range", () => {
    for (const place of ["0", "-1", "1.5", "1e3", "abc", "1 OR 1=1", "99999999999", "2147483648"]) {
      assert.equal(parseFeedbackForm(form({ topic: "other", message: "x", place })).values?.placeId, null, place);
    }
  });
});

describe("FEEDBACK_TOPICS", () => {
  test("values are unique and safe to put in a database check", () => {
    const values = FEEDBACK_TOPICS.map((topic) => topic.value);
    assert.equal(new Set(values).size, values.length);
    for (const value of values) assert.match(value, /^[a-z_]+$/);
    assert.ok(isFeedbackTopic("bug"));
    assert.ok(!isFeedbackTopic("Bug"));
  });
});
