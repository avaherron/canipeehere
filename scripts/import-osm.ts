// Imports places from OpenStreetMap into the database.
//
// Run it from GitHub: Actions → "Import places from OpenStreetMap" → Run workflow.
// (Locally: `npm run db:import-osm`, with the database settings in .env.local.)
//
// What it does:
// 1. Asks OSM's Overpass service for every place in IMPORT_CATEGORIES inside
//    IMPORT_AREA (both in src/lib/osm.ts).
// 2. Adds new places, and updates the name, address and location of places it
//    has imported before (matched by osm_id). Running it twice is safe.
// 3. Never deletes. A place that vanished from OSM stays, because restroom
//    facts will be attached to places.
import { loadEnvConfig } from "@next/env";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { places } from "../src/db/schema";
import {
  buildOverpassQuery,
  IMPORT_AREA,
  IMPORT_CATEGORIES,
  OVERPASS_URL,
  toPlace,
  type OsmElement,
} from "../src/lib/osm";
import { scriptDatabaseUrl } from "./database-url.mjs";

loadEnvConfig(process.cwd());

// Overpass asks every app to identify itself.
const USER_AGENT = "canipeehere.com OSM import";
const ATTEMPTS = 3;

async function fetchFromOverpass(query: string): Promise<OsmElement[]> {
  const endpoint = process.env.OVERPASS_URL || OVERPASS_URL;

  for (let attempt = 1; ; attempt++) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "User-Agent": USER_AGENT },
      body: new URLSearchParams({ data: query }),
    });

    // 429 = too many requests, 504 = server busy: both are worth waiting out.
    const busy = response.status === 429 || response.status === 504;
    if (busy && attempt < ATTEMPTS) {
      const seconds = 30 * attempt;
      console.log(`Overpass is busy (HTTP ${response.status}); trying again in ${seconds} seconds…`);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      continue;
    }

    if (!response.ok) {
      const body = (await response.text()).slice(0, 500);
      throw new Error(`Overpass answered HTTP ${response.status}:\n${body}`);
    }

    const data = (await response.json()) as { elements?: OsmElement[]; remark?: string };
    // Overpass reports some failures (like running out of time) as a "remark" next to
    // partial results. Partial results would make it look as if places had closed.
    if (data.remark) throw new Error(`Overpass stopped early: ${data.remark}`);
    return data.elements ?? [];
  }
}

async function main() {
  const url = scriptDatabaseUrl();
  if (!url) {
    throw new Error(
      "No database settings found. On GitHub, add the DATABASE_URL_UNPOOLED secret; locally, put it in .env.local.",
    );
  }

  const categories = Object.keys(IMPORT_CATEGORIES).join(", ");
  console.log(`Asking OpenStreetMap for: ${categories} in ${IMPORT_AREA.city}, ${IMPORT_AREA.state}…`);
  const elements = await fetchFromOverpass(buildOverpassQuery());

  const byOsmId = new Map<string, NonNullable<ReturnType<typeof toPlace>>>();
  for (const element of elements) {
    const place = toPlace(element);
    if (place?.osmId) byOsmId.set(place.osmId, place);
  }
  const rows = [...byOsmId.values()];
  const skipped = elements.length - rows.length;

  console.log(
    `Found ${elements.length} in OpenStreetMap; ${rows.length} usable` +
      (skipped ? `, ${skipped} skipped (no name or no location).` : "."),
  );

  if (rows.length === 0) {
    // Almost always means the area name didn't match OSM. Stop before touching the database.
    throw new Error(
      `Found nothing to import. Check that "${IMPORT_AREA.city}, ${IMPORT_AREA.state}" matches the city's name in OpenStreetMap.`,
    );
  }

  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const db = drizzle(pool);
    let added = 0;
    let updated = 0;

    for (let i = 0; i < rows.length; i += 500) {
      const result = await db
        .insert(places)
        .values(rows.slice(i, i + 500))
        .onConflictDoUpdate({
          target: places.osmId,
          set: {
            name: sql`excluded.name`,
            category: sql`excluded.category`,
            address: sql`excluded.address`,
            location: sql`excluded.location`,
          },
        })
        // Postgres trick: xmax is 0 for a row this statement inserted.
        .returning({ inserted: sql<boolean>`(xmax = 0)` });

      for (const { inserted } of result) {
        if (inserted) added++;
        else updated++;
      }
    }

    console.log(`Done. Added ${added} new places and refreshed ${updated} existing ones.`);
    const examples = rows.slice(0, 5).map((row) => `  - ${row.name}${row.address ? ` (${row.address})` : ""}`);
    console.log(`For example:\n${examples.join("\n")}`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(`Import failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
