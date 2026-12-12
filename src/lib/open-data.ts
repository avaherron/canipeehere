/**
 * The public data download (/data): every place with its combined restroom facts,
 * as CSV (spreadsheets) and GeoJSON (maps). Tested in open-data.test.ts.
 *
 * What's never in it: email addresses, accounts, or who answered what. Only the
 * combined answer for each question, as shown on place pages.
 *
 * Licence: the places come from OpenStreetMap (ODbL), so the combined database is
 * shared under the ODbL too, with OSM credited.
 */
import { getTableColumns } from "drizzle-orm";
import { reviews } from "../db/schema";
import type { Combined } from "./combine-facts";
import { ALL_FACTS, type FactKey } from "./facts";

export const LICENSE_NOTE =
  "Contains information from OpenStreetMap, © OpenStreetMap contributors, made available under the Open Database License (ODbL): https://opendatacommons.org/licenses/odbl/. The combined restroom facts are also made available under the ODbL.";

export type ExportPlace = {
  id: number;
  osmId: string | null;
  name: string;
  category: string;
  address: string | null;
  lng: number;
  lat: number;
  reportCount: number;
  facts: Record<FactKey, Combined>;
};

/** Database column names ("grab_bars"), which make good, stable column headings. */
const columnNames = getTableColumns(reviews);
const FACT_COLUMNS = ALL_FACTS.map((fact) => ({ key: fact.key, name: columnNames[fact.key].name }));

/** A combined answer as a cell: "yes", "no", an option value, a number, "reports differ", or empty. */
export function factCell(combined: Combined): string {
  switch (combined.status) {
    case "none":
      return "";
    case "split":
      return "reports differ";
    case "median":
      return String(combined.value);
    case "answer":
      return typeof combined.value === "boolean" ? (combined.value ? "yes" : "no") : String(combined.value);
  }
}

/**
 * One CSV cell. Quotes cells with commas, quotes or line breaks, and puts an
 * apostrophe before text a spreadsheet would run as a formula (a name starting
 * with "=", "+", "-" or "@"), since place names come from a public map. Numbers
 * (like a negative longitude) are left as numbers.
 */
export function csvCell(value: string | number | null): string {
  if (typeof value === "number") return String(value);
  let text = value ?? "";
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(places: readonly ExportPlace[]): string {
  const header = ["id", "osm_id", "name", "category", "address", "longitude", "latitude", "reports", ...FACT_COLUMNS.map((c) => c.name)];
  const rows = places.map((place) => [
    place.id,
    place.osmId,
    place.name,
    place.category,
    place.address,
    place.lng,
    place.lat,
    place.reportCount,
    ...FACT_COLUMNS.map((column) => factCell(place.facts[column.key])),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function toGeoJson(places: readonly ExportPlace[]) {
  return {
    type: "FeatureCollection",
    license: LICENSE_NOTE,
    features: places.map((place) => ({
      type: "Feature",
      id: place.id,
      geometry: { type: "Point", coordinates: [place.lng, place.lat] },
      properties: {
        id: place.id,
        osm_id: place.osmId,
        name: place.name,
        category: place.category,
        address: place.address,
        reports: place.reportCount,
        facts: Object.fromEntries(
          FACT_COLUMNS.map((column) => [column.name, factCell(place.facts[column.key]) || null]),
        ),
      },
    })),
  };
}
