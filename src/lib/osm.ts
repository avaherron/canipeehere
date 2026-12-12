/**
 * OpenStreetMap import rules: what to fetch, and how to turn OSM data into
 * `places` rows. No network or database code here, so it's easy to test.
 * The script that runs the import is scripts/import-osm.ts.
 */
import type { NewPlace } from "../db/schema";

/** OSM's free query service. Set OVERPASS_URL to use a different server. */
export const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

/**
 * Where to import from: the city's official boundary as mapped in OSM, found by
 * name inside its state (there are other places called Fort Smith).
 */
export const IMPORT_AREA = { city: "Fort Smith", state: "Arkansas" };

/**
 * Which kinds of place to import. The key is our `places.category` value.
 * `unnamed` is the name to use when OSM has none; without it, unnamed places
 * are skipped. (When public restrooms are added, they get unnamed: "Public restroom".)
 */
export const IMPORT_CATEGORIES: Record<string, { key: string; value: string; unnamed?: string }> = {
  restaurant: { key: "amenity", value: "restaurant" },
};

/** One result from Overpass. Nodes have lat/lon; ways and relations have a center. */
export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** The Overpass query (in Overpass QL) for every category inside the import area. */
export function buildOverpassQuery(
  area = IMPORT_AREA,
  categories = IMPORT_CATEGORIES,
): string {
  const filters = Object.values(categories)
    .map(({ key, value }) => `  nwr["${key}"="${value}"](area.city);`)
    .join("\n");

  return [
    "[out:json][timeout:120];",
    `area["name"="${area.state}"]["admin_level"="4"]["boundary"="administrative"]->.state;`,
    `rel["name"="${area.city}"]["admin_level"="8"]["boundary"="administrative"](area.state);`,
    "map_to_area->.city;",
    "(",
    filters,
    ");",
    // `center` gives buildings and other areas a single point.
    "out center tags;",
  ].join("\n");
}

/** Which of our categories an OSM element belongs to, if any. */
export function categoryOf(
  tags: Record<string, string>,
  categories = IMPORT_CATEGORIES,
): string | undefined {
  return Object.keys(categories).find((category) => {
    const { key, value } = categories[category];
    return tags[key] === value;
  });
}

/**
 * A one-line street address like "1000 Garrison Ave, Fort Smith", or null when
 * OSM has no street. A house number without a street isn't useful on its own.
 */
export function formatAddress(tags: Record<string, string>): string | null {
  const full = tags["addr:full"]?.trim();
  if (full) return full;

  const street = tags["addr:street"]?.trim();
  if (!street) return null;

  const houseNumber = tags["addr:housenumber"]?.trim();
  const line = houseNumber ? `${houseNumber} ${street}` : street;
  const city = tags["addr:city"]?.trim();
  return city ? `${line}, ${city}` : line;
}

/** Turns one Overpass result into a `places` row, or null if it should be skipped. */
export function toPlace(element: OsmElement, categories = IMPORT_CATEGORIES): NewPlace | null {
  const tags = element.tags ?? {};
  const category = categoryOf(tags, categories);
  if (!category) return null;

  const name = tags.name?.trim() || categories[category].unnamed;
  if (!name) return null;

  const point =
    element.type === "node" ? { lat: element.lat, lon: element.lon } : element.center;
  if (point?.lat === undefined || point.lon === undefined) return null;

  return {
    osmId: `${element.type}/${element.id}`,
    name,
    category,
    address: formatAddress(tags),
    location: { lng: point.lon, lat: point.lat },
  };
}
