import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { geographyPoint } from "./geography";

/**
 * A restaurant, store or public place that may have a restroom.
 * Facts about the restroom will live in their own tables, linked by `id`.
 */
export const places = pgTable(
  "places",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),

    /**
     * Where this place came from in OpenStreetMap, written "node/123", "way/456" or
     * "relation/789". OSM numbers nodes, ways and relations separately, so the number
     * alone isn't unique. Empty for places that didn't come from OSM.
     */
    osmId: text("osm_id").unique(),

    name: text("name").notNull(),

    /** What kind of place, e.g. "restaurant", "cafe", "supermarket", "library". */
    category: text("category").notNull(),

    /** One-line street address, if known. Many OSM places don't have one. */
    address: text("address"),

    location: geographyPoint("location").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A spatial index: makes "places near this point" fast once there are thousands.
    index("places_location_idx").using("gist", table.location),
    check("places_osm_id_format", sql`${table.osmId} ~ '^(node|way|relation)/[0-9]+$'`),
  ],
);

export type Place = typeof places.$inferSelect;
export type NewPlace = typeof places.$inferInsert;
