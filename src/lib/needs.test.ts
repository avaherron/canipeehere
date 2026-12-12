import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { combineReviews } from "./combine-facts";
import { ALL_FACTS } from "./facts";
import { compareMatches, encodeNeeds, matchNeeds, NEEDS, needsQuery, parseNeeds, unknownReason } from "./needs";

const needs = (...slugs: string[]) => parseNeeds(slugs);

describe("NEEDS", () => {
  test("every need points at a real question and a real answer", () => {
    for (const need of NEEDS) {
      const fact = ALL_FACTS.find((f) => f.key === need.fact);
      assert.ok(fact, need.slug);
      for (const answer of need.meets) {
        if (fact.kind === "yesNo") assert.equal(typeof answer, "boolean", need.slug);
        if (fact.kind === "pick") assert.ok(fact.options.some((o) => o.value === answer), need.slug);
      }
    }
    assert.equal(new Set(NEEDS.map((n) => n.slug)).size, NEEDS.length, "slugs are unique");
  });
});

describe("parseNeeds / needsQuery", () => {
  test("reads repeated or comma-separated needs, ignoring unknown ones, in a fixed order", () => {
    assert.deepEqual(parseNeeds(["changing-table", "all-gender,bogus"]).map((n) => n.slug), ["all-gender", "changing-table"]);
    assert.deepEqual(parseNeeds(undefined), []);
    assert.deepEqual(parseNeeds("grab-bars,grab-bars").map((n) => n.slug), ["grab-bars"]);
  });

  test("writes a bookmarkable query", () => {
    assert.equal(needsQuery(needs("all-gender", "changing-table")), "need=all-gender&need=changing-table");
    assert.equal(needsQuery([]), "");
  });
});

describe("encodeNeeds", () => {
  test("y / n / ? per need", () => {
    const facts = combineReviews([
      { hasAllGender: true, changingTable: false, handDrying: "both", autoFlush: true },
      { hasAllGender: true, grabBars: true },
      { grabBars: false },
    ]);
    const codes = encodeNeeds(facts);
    const at = (slug: string) => codes[NEEDS.findIndex((n) => n.slug === slug)];
    assert.equal(codes.length, NEEDS.length);
    assert.equal(at("all-gender"), "y");
    assert.equal(at("changing-table"), "n");
    assert.equal(at("paper-towels"), "y");
    assert.equal(at("no-auto-flush"), "n");
    assert.equal(at("grab-bars"), "?"); // reports differ
    assert.equal(at("step-free"), "?"); // not reported
    assert.equal(unknownReason(facts, NEEDS.find((n) => n.slug === "grab-bars")!), "split");
  });
});

describe("matchNeeds", () => {
  const codesFor = (map: Record<string, "y" | "n" | "?">) => NEEDS.map((n) => map[n.slug] ?? "?").join("");

  test("no needs chosen: no label", () => {
    assert.equal(matchNeeds(codesFor({}), []), null);
  });

  test("meets everything", () => {
    const match = matchNeeds(codesFor({ "all-gender": "y", "changing-table": "y" }), needs("all-gender", "changing-table"));
    assert.deepEqual(match, { met: 2, total: 2, unmet: 0, level: "all", text: "Meets all 2" });
  });

  test("a close match says what's missing, known misses before unknowns", () => {
    const match = matchNeeds(
      codesFor({ "all-gender": "y", "grab-bars": "y", "step-free": "y", "changing-table": "n" }),
      needs("all-gender", "grab-bars", "step-free", "changing-table"),
    );
    assert.equal(match?.text, "3 of 4: missing changing table");
    assert.equal(match?.level, "some");

    const mixed = matchNeeds(codesFor({ "all-gender": "y", "no-key": "n" }), needs("all-gender", "no-key", "grab-bars"), (n) =>
      n.slug === "grab-bars" ? "split" : "none",
    );
    assert.equal(mixed?.text, "1 of 3: key or code needed, reports differ on grab bars");
  });

  test("nothing met", () => {
    const match = matchNeeds(codesFor({}), needs("changing-table"));
    assert.equal(match?.level, "none");
    assert.equal(match?.text, "0 of 1: changing table not reported");
  });

  test("sorting: most met, then fewest known misses, then A to Z", () => {
    const chosen = needs("all-gender", "changing-table");
    const place = (name: string, map: Record<string, "y" | "n" | "?">) => ({ name, match: matchNeeds(codesFor(map), chosen) });
    const sorted = [
      place("Zed", { "all-gender": "y", "changing-table": "y" }),
      place("Bee", { "all-gender": "y", "changing-table": "n" }),
      place("Ace", { "all-gender": "y" }),
      place("Cat", {}),
      place("Abe", { "all-gender": "y", "changing-table": "y" }),
    ].sort(compareMatches);
    assert.deepEqual(sorted.map((p) => p.name), ["Abe", "Zed", "Ace", "Bee", "Cat"]);
  });
});
