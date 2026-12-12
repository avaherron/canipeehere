import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { combineAnswers, combineReviews, describeCombined, isShown } from "./combine-facts";
import { ALL_FACTS, type Fact, type FactKey } from "./facts";

const fact = (key: FactKey) => ALL_FACTS.find((f) => f.key === key) as Fact;
const grabBars = fact("grabBars");
const handDrying = fact("handDrying");
const maxSinks = fact("maxSinks");

describe("combineAnswers: yes/no", () => {
  test("nobody answered", () => {
    assert.deepEqual(combineAnswers(grabBars, []), { status: "none" });
    assert.deepEqual(combineAnswers(grabBars, [null, undefined]), { status: "none" });
  });

  test("most common answer wins", () => {
    assert.deepEqual(combineAnswers(grabBars, [true, true, false]), {
      status: "answer",
      value: true,
      count: 2,
      reports: 3,
    });
  });

  test("a skipped question never counts as no", () => {
    assert.deepEqual(combineAnswers(grabBars, [true, null, null, undefined]), {
      status: "answer",
      value: true,
      count: 1,
      reports: 1,
    });
  });

  test("an even split shows both sides, Yes first", () => {
    assert.deepEqual(combineAnswers(grabBars, [false, true, false, true]), {
      status: "split",
      counts: [
        { value: true, count: 2 },
        { value: false, count: 2 },
      ],
      reports: 4,
    });
  });
});

describe("combineAnswers: pick from a list", () => {
  test("most common option wins", () => {
    const combined = combineAnswers(handDrying, ["air_dryer", "paper_towels", "air_dryer"]);
    assert.deepEqual(combined, { status: "answer", value: "air_dryer", count: 2, reports: 3 });
  });

  test("a tie between the top two is a split, even if a third option trails", () => {
    const combined = combineAnswers(handDrying, ["both", "air_dryer", "paper_towels", "air_dryer", "paper_towels"]);
    assert.equal(combined.status, "split");
    assert.deepEqual(describeCombined(handDrying, combined), {
      text: "Reports differ",
      detail: "2 Paper towels, 2 Air dryer, 1 Both",
    });
  });
});

describe("combineAnswers: numbers", () => {
  test("the middle answer", () => {
    assert.deepEqual(combineAnswers(maxSinks, [4, 1, 2]), { status: "median", value: 2, reports: 3 });
  });

  test("with an even count, the lower middle answer (always a real report)", () => {
    assert.deepEqual(combineAnswers(maxSinks, [3, 2, 6, 1]), { status: "median", value: 2, reports: 4 });
  });
});

describe("describeCombined", () => {
  test("words for each case", () => {
    assert.deepEqual(describeCombined(grabBars, { status: "none" }), { text: "Not reported yet" });
    assert.deepEqual(describeCombined(grabBars, combineAnswers(grabBars, [true])), { text: "Yes", detail: "1 report" });
    assert.deepEqual(describeCombined(grabBars, combineAnswers(grabBars, [false, false])), { text: "No", detail: "2 reports" });
    assert.deepEqual(describeCombined(grabBars, combineAnswers(grabBars, [false, false, true])), {
      text: "No",
      detail: "2 of 3 reports",
    });
    assert.deepEqual(describeCombined(maxSinks, combineAnswers(maxSinks, [2, 3, 3])), {
      text: "3",
      detail: "Middle answer of 3 reports",
    });
    assert.deepEqual(describeCombined(handDrying, combineAnswers(handDrying, ["neither"])), {
      text: "Neither",
      detail: "1 report",
    });
  });
});

describe("isShown: follow-up questions", () => {
  const keySource = fact("keySource");

  test("hidden until the lead question says yes", () => {
    assert.equal(isShown(keySource, combineReviews([])), false);
    assert.equal(isShown(keySource, combineReviews([{ keyRequired: false }])), false);
    assert.equal(isShown(keySource, combineReviews([{ keyRequired: true }])), true);
  });

  test("hidden when the lead question is split", () => {
    assert.equal(isShown(keySource, combineReviews([{ keyRequired: true }, { keyRequired: false }])), false);
  });

  test("always shown once someone has answered it", () => {
    assert.equal(isShown(keySource, combineReviews([{ keyRequired: false, keySource: "counter" }])), true);
  });

  test("questions without a lead are always shown", () => {
    assert.equal(isShown(grabBars, combineReviews([])), true);
  });
});
