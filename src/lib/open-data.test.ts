import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { combineReviews } from "./combine-facts";
import { csvCell, factCell, toCsv, toGeoJson, type ExportPlace } from "./open-data";

const place = (overrides: Partial<ExportPlace> = {}): ExportPlace => ({
  id: 1,
  osmId: "node/123",
  name: "Garrison Diner",
  category: "restaurant",
  address: "700 Garrison Avenue, Fort Smith",
  lng: -94.4231,
  lat: 35.3866,
  reportCount: 2,
  facts: combineReviews([
    { grabBars: true, maxSinks: 2, handDrying: "air_dryer", autoFlush: true },
    { grabBars: true, maxSinks: 3, handDrying: "air_dryer", autoFlush: false },
  ]),
  ...overrides,
});

describe("factCell", () => {
  test("each kind of combined answer", () => {
    const facts = place().facts;
    assert.equal(factCell(facts.grabBars), "yes");
    assert.equal(factCell(facts.maxSinks), "2");
    assert.equal(factCell(facts.handDrying), "air_dryer");
    assert.equal(factCell(facts.autoFlush), "reports differ");
    assert.equal(factCell(facts.changingTable), "");
  });
});

describe("csvCell", () => {
  test("quotes commas, quotes and line breaks", () => {
    assert.equal(csvCell("700 Garrison Avenue, Fort Smith"), '"700 Garrison Avenue, Fort Smith"');
    assert.equal(csvCell('Joe\'s "Best" Diner'), '"Joe\'s ""Best"" Diner"');
    assert.equal(csvCell(null), "");
    assert.equal(csvCell(3), "3");
  });

  test("defuses spreadsheet formulas in names from the public map", () => {
    assert.equal(csvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
    assert.equal(csvCell("+1 Cafe"), "'+1 Cafe");
    assert.equal(csvCell("@home"), "'@home");
    assert.equal(csvCell("-1 Street"), "'-1 Street");
    assert.equal(csvCell(-94.4231), "-94.4231", "numbers stay numbers");
  });
});

describe("toCsv", () => {
  test("a header row with stable column names, then one row per place", () => {
    const [header, row] = toCsv([place()]).trim().split("\r\n");
    assert.match(header, /^id,osm_id,name,category,address,longitude,latitude,reports,open_to_non_customers,/);
    assert.match(header, /,grab_bars,/);
    assert.match(row, /^1,node\/123,Garrison Diner,restaurant,"700 Garrison Avenue, Fort Smith",-94.4231,35.3866,2,/);
    assert.equal(header.split(",").length, 8 + 19);
  });

  test("never contains emails or reviewer details", () => {
    const csv = toCsv([place()]);
    assert.doesNotMatch(csv, /@|email|user_id|users/i);
  });
});

describe("toGeoJson", () => {
  test("carries the licence and combined facts", () => {
    const geojson = toGeoJson([place()]);
    assert.match(geojson.license, /Open Database License/);
    const props = geojson.features[0].properties;
    assert.equal(props.facts.grab_bars, "yes");
    assert.equal(props.facts.changing_table, null);
    assert.deepEqual(geojson.features[0].geometry.coordinates, [-94.4231, 35.3866]);
  });
});
