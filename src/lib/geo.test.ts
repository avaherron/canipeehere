import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { byDistance, distanceMetres, formatMiles } from "./geo";

const fortSmith = { lng: -94.3985, lat: 35.3859 };
const rogers = { lng: -94.1185, lat: 36.3320 };

describe("distanceMetres", () => {
  test("is zero for the same point", () => {
    assert.equal(distanceMetres(fortSmith, fortSmith), 0);
  });

  test("matches known distances", () => {
    // One degree of latitude is about 111.2 km everywhere.
    assert.ok(Math.abs(distanceMetres({ lng: 0, lat: 0 }, { lng: 0, lat: 1 }) - 111_195) < 10);
    // Fort Smith to Rogers is about 108 km in a straight line.
    const metres = distanceMetres(fortSmith, rogers);
    assert.ok(metres > 105_000 && metres < 110_000, String(metres));
  });

  test("is the same both ways", () => {
    assert.equal(distanceMetres(fortSmith, rogers), distanceMetres(rogers, fortSmith));
  });
});

describe("formatMiles", () => {
  test("rounds to sensible steps", () => {
    assert.equal(formatMiles(50), "Under 0.1 mi");
    assert.equal(formatMiles(161), "0.1 mi");
    assert.equal(formatMiles(643.7), "0.4 mi");
    assert.equal(formatMiles(15_900), "9.9 mi");
    assert.equal(formatMiles(16_050), "10 mi");
    assert.equal(formatMiles(108_000), "67 mi");
    assert.equal(formatMiles(2_000_000), "1,243 mi");
  });
});

describe("byDistance", () => {
  test("sorts nearest first and keeps each distance", () => {
    const far = { id: "far", ...rogers };
    const near = { id: "near", lng: -94.39, lat: 35.39 };
    const sorted = byDistance([far, near], fortSmith);
    assert.deepEqual(
      sorted.map((s) => s.place.id),
      ["near", "far"],
    );
    assert.ok(sorted[0].metres < 1_000);
  });
});
