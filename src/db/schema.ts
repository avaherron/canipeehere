import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import {
  ALL_FACTS,
  CHANGING_TABLE_LOCATIONS,
  HAND_DRYING,
  KEY_SOURCES,
  LOCK_TYPES,
  type CountFact,
  type FactKey,
} from "../lib/facts";
import { geographyPoint } from "./geography";

/**
 * A restaurant, store or public place that may have a restroom.
 * Restroom facts people report are in `reviews`, linked by `place_id`.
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

/**
 * People who can add facts. Only the email is stored (to send sign-in links), and
 * it is never shown publicly or next to a review. Emails are stored lowercase so
 * "Ana@x.com" and "ana@x.com" are one account.
 */
export const users = pgTable(
  "users",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    email: text("email").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("users_email_lowercase", sql`${table.email} = lower(${table.email})`)],
);

/** "column IN ('a', 'b')" for a pick-list question, so only listed options can be saved. */
const oneOf = (column: AnyPgColumn, options: readonly { value: string }[]): SQL =>
  sql`${column} IN (${sql.raw(options.map(({ value }) => `'${value}'`).join(", "))})`;

/** "column BETWEEN min AND max" for a number question, using the limits in facts.ts. */
const inRange = (column: AnyPgColumn, key: FactKey): SQL => {
  const fact = ALL_FACTS.find((f) => f.key === key) as CountFact;
  return sql`${column} BETWEEN ${sql.raw(String(fact.min))} AND ${sql.raw(String(fact.max))}`;
};

/**
 * One person's answers about one place's restrooms. The questions are defined in
 * src/lib/facts.ts; each has a column here. Empty (null) means the person skipped it.
 *
 * One review per person per place: a new review replaces the old one, which is
 * deleted, along with any answers left blank in the new one.
 */
export const reviews = pgTable(
  "reviews",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    placeId: integer("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),

    // Access
    openToNonCustomers: boolean("open_to_non_customers"),
    purchaseRequired: boolean("purchase_required"),
    keyRequired: boolean("key_required"),
    keySource: text("key_source"),

    // Layout
    hasSingleUser: boolean("has_single_user"),
    hasMultiStall: boolean("has_multi_stall"),
    hasAllGender: boolean("has_all_gender"),
    maxStalls: integer("max_stalls"),
    maxSinks: integer("max_sinks"),
    lockType: text("lock_type"),
    floorToCeilingDoors: boolean("floor_to_ceiling_doors"),

    // Accessibility
    accessibleStall: boolean("accessible_stall"),
    grabBars: boolean("grab_bars"),
    stepFreeRoute: boolean("step_free_route"),

    // Amenities
    changingTable: boolean("changing_table"),
    changingTableLocation: text("changing_table_location"),
    handDrying: text("hand_drying"),
    autoFlush: boolean("auto_flush"),
    freePeriodProducts: boolean("free_period_products"),
  },
  (table) => [
    unique("reviews_one_per_person_per_place").on(table.userId, table.placeId),
    index("reviews_place_idx").on(table.placeId),
    check("reviews_key_source_options", oneOf(table.keySource, KEY_SOURCES)),
    check("reviews_lock_type_options", oneOf(table.lockType, LOCK_TYPES)),
    check("reviews_changing_table_location_options", oneOf(table.changingTableLocation, CHANGING_TABLE_LOCATIONS)),
    check("reviews_hand_drying_options", oneOf(table.handDrying, HAND_DRYING)),
    check("reviews_max_stalls_range", inRange(table.maxStalls, "maxStalls")),
    check("reviews_max_sinks_range", inRange(table.maxSinks, "maxSinks")),
  ],
);

export type Review = typeof reviews.$inferSelect;
