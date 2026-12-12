import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ALL_FACTS, type Fact, type FactKey } from "./facts";
import { answeredCount, answerToField, parseReviewForm } from "./review-form";

const form = (fields: Record<string, string>) => new Map(Object.entries(fields));
const fact = (key: FactKey) => ALL_FACTS.find((f) => f.key === key) as Fact;

describe("parseReviewForm", () => {
  test("an empty form is all 'Not sure'", () => {
    const { values, errors } = parseReviewForm(form({}));
    assert.equal(answeredCount(values), 0);
    assert.deepEqual(errors, []);
    assert.equal(Object.keys(values).length, ALL_FACTS.length);
  });

  test("reads each kind of answer", () => {
    const { values, errors } = parseReviewForm(
      form({ grabBars: "yes", autoFlush: "no", handDrying: "air_dryer", maxSinks: " 3 ", lockType: "" }),
    );
    assert.deepEqual(errors, []);
    assert.equal(values.grabBars, true);
    assert.equal(values.autoFlush, false);
    assert.equal(values.handDrying, "air_dryer");
    assert.equal(values.maxSinks, 3);
    assert.equal(values.lockType, null);
    assert.equal(answeredCount(values), 4);
  });

  test("unknown values become 'Not sure' (the database would refuse them anyway)", () => {
    const { values } = parseReviewForm(form({ grabBars: "maybe", handDrying: "blow dryer", lockType: "laser" }));
    assert.equal(values.grabBars, null);
    assert.equal(values.handDrying, null);
    assert.equal(values.lockType, null);
  });

  test("a mistyped number is an error the person can fix", () => {
    for (const bad of ["0", "51", "2.5", "two", "-1"]) {
      const { values, errors } = parseReviewForm(form({ maxSinks: bad }));
      assert.equal(values.maxSinks, null, bad);
      assert.equal(errors.length, 1, bad);
      assert.match(errors[0], /Most sinks in one room/);
    }
  });

  test("follow-up answers need their lead answer", () => {
    const yes = parseReviewForm(form({ keyRequired: "yes", keySource: "counter" })).values;
    assert.equal(yes.keySource, "counter");

    const no = parseReviewForm(form({ keyRequired: "no", keySource: "counter" })).values;
    assert.equal(no.keySource, null);

    const unsure = parseReviewForm(form({ keySource: "counter" })).values;
    assert.equal(unsure.keySource, null);

    const stalls = parseReviewForm(form({ hasMultiStall: "no", maxStalls: "4", floorToCeilingDoors: "yes" })).values;
    assert.equal(stalls.maxStalls, null);
    assert.equal(stalls.floorToCeilingDoors, null);

    const table = parseReviewForm(form({ changingTable: "yes", changingTableLocation: "all_gender" })).values;
    assert.equal(table.changingTableLocation, "all_gender");
  });
});

describe("answerToField", () => {
  test("round-trips saved answers into the form", () => {
    assert.equal(answerToField(fact("grabBars"), true), "yes");
    assert.equal(answerToField(fact("grabBars"), false), "no");
    assert.equal(answerToField(fact("grabBars"), null), "");
    assert.equal(answerToField(fact("maxSinks"), 3), "3");
    assert.equal(answerToField(fact("handDrying"), "both"), "both");
  });
});
