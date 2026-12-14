import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatMapHash, parseMapHash } from "./map-hash";

const flat = { bearing: 0, pitch: 0 };

describe("parseMapHash", () => {
  test("reads links in MapLibre's format", () => {
    assert.deepEqual(parseMapHash("#12/35.38/-94.39"), { zoom: 12, lat: 35.38, lng: -94.39, ...flat });
    assert.deepEqual(parseMapHash("15.5/35.385/-94.398/20/30"), {
      zoom: 15.5,
      lat: 35.385,
      lng: -94.398,
      bearing: 20,
      pitch: 30,
    });
  });

  test("rejects anything malformed or out of range", () => {
    for (const hash of [
      "",
      "#",
      "#12/35.38",
      "#12/35.38/",
      "#12/abc/-94.39",
      "#12/95/-94.39",
      "#12/35/-200",
      "#30/35.38/-94.39",
      "#-1/35.38/-94.39",
      "#12/35.38/-94.39/0/0/9",
      "#Infinity/35.38/-94.39",
    ]) {
      assert.equal(parseMapHash(hash), null, hash);
    }
  });
});

describe("formatMapHash", () => {
  const view = { zoom: 16, lat: 35.385912345, lng: -94.398512345, ...flat };

  test("keeps enough decimals to restore the view at this zoom", () => {
    assert.equal(formatMapHash(view), "#16/35.385912/-94.398512");
    assert.equal(formatMapHash({ ...view, zoom: 12 }), "#12/35.38591/-94.39851");
  });

  test("rounds to about 1 km once Near me has been used", () => {
    assert.equal(formatMapHash(view, { coarse: true }), "#16/35.39/-94.4");
    // Zoomed far out, the normal precision is already coarser than that.
    assert.equal(formatMapHash({ ...view, zoom: 3 }, { coarse: true }), formatMapHash({ ...view, zoom: 3 }));
  });

  test("adds bearing and pitch only when the map is turned or tilted", () => {
    assert.equal(formatMapHash({ ...view, zoom: 12, bearing: 15.04 }), "#12/35.38591/-94.39851/15");
    assert.equal(formatMapHash({ ...view, zoom: 12, pitch: 40.4 }), "#12/35.38591/-94.39851/0/40");
  });

  test("round-trips through parseMapHash", () => {
    const hash = formatMapHash(view);
    assert.equal(formatMapHash(parseMapHash(hash)!), hash);
  });
});
