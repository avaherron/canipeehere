import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildOverpassQuery, formatAddress, toPlace, type OsmElement } from "./osm";

describe("toPlace", () => {
  test("turns a restaurant node into a place", () => {
    const element: OsmElement = {
      type: "node",
      id: 123,
      lat: 35.3859,
      lon: -94.4242,
      tags: {
        amenity: "restaurant",
        name: "Example Diner",
        "addr:housenumber": "1000",
        "addr:street": "Garrison Avenue",
        "addr:city": "Fort Smith",
      },
    };
    assert.deepEqual(toPlace(element), {
      osmId: "node/123",
      name: "Example Diner",
      category: "restaurant",
      address: "1000 Garrison Avenue, Fort Smith",
      location: { lng: -94.4242, lat: 35.3859 },
    });
  });

  test("uses the center point of a building (way)", () => {
    const place = toPlace({
      type: "way",
      id: 456,
      center: { lat: 35.35, lon: -94.36 },
      tags: { amenity: "restaurant", name: "Example Grill" },
    });
    assert.equal(place?.osmId, "way/456");
    assert.deepEqual(place?.location, { lng: -94.36, lat: 35.35 });
    assert.equal(place?.address, null);
  });

  test("skips restaurants with no name", () => {
    assert.equal(toPlace({ type: "node", id: 1, lat: 35, lon: -94, tags: { amenity: "restaurant" } }), null);
    assert.equal(
      toPlace({ type: "node", id: 1, lat: 35, lon: -94, tags: { amenity: "restaurant", name: "  " } }),
      null,
    );
  });

  test("uses the category's fallback name when one is set", () => {
    const categories = { toilets: { key: "amenity", value: "toilets", unnamed: "Public restroom" } };
    const place = toPlace({ type: "node", id: 7, lat: 35, lon: -94, tags: { amenity: "toilets" } }, categories);
    assert.equal(place?.name, "Public restroom");
  });

  test("skips things that aren't an imported category", () => {
    assert.equal(toPlace({ type: "node", id: 1, lat: 35, lon: -94, tags: { amenity: "bank", name: "Bank" } }), null);
  });

  test("skips results with no location", () => {
    assert.equal(toPlace({ type: "way", id: 1, tags: { amenity: "restaurant", name: "Somewhere" } }), null);
  });
});

describe("formatAddress", () => {
  test("prefers a full address when OSM has one", () => {
    assert.equal(formatAddress({ "addr:full": "1 Main St, Fort Smith, AR", "addr:street": "Main St" }), "1 Main St, Fort Smith, AR");
  });

  test("works without a house number or city", () => {
    assert.equal(formatAddress({ "addr:street": "Rogers Avenue" }), "Rogers Avenue");
    assert.equal(formatAddress({ "addr:street": "Rogers Avenue", "addr:city": "Fort Smith" }), "Rogers Avenue, Fort Smith");
  });

  test("returns null without a street", () => {
    assert.equal(formatAddress({ "addr:housenumber": "12", "addr:city": "Fort Smith" }), null);
    assert.equal(formatAddress({}), null);
  });
});

describe("buildOverpassQuery", () => {
  test("looks for each category inside the city, inside the state", () => {
    const query = buildOverpassQuery();
    assert.match(query, /area\["name"="Arkansas"\]\["admin_level"="4"\]/);
    assert.match(query, /rel\["name"="Fort Smith"\]\["admin_level"="8"\]/);
    assert.match(query, /nwr\["amenity"="restaurant"\]\(area\.city\);/);
    assert.match(query, /out center tags;$/);
  });
});
