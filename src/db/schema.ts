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
import { FEEDBACK_MAX_LENGTH, FEEDBACK_TOPICS } from "../lib/feedback";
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

/**
 * Sign-in codes waiting to be used. One row per email sent. The row is deleted as
 * soon as it's used or expires, so an email that never confirms is never kept.
 * The code and the link's secret are stored only as hashes.
 */
export const loginCodes = pgTable(
  "login_codes",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    /** Where to go after signing in, e.g. the place page they started from. */
    nextPath: text("next_path").notNull().default("/"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("login_codes_email_idx").on(table.email), index("login_codes_expires_idx").on(table.expiresAt)],
);

/**
 * Who is signed in. The browser holds a random secret in one cookie; only its hash
 * is stored here. Each visit pushes `expires_at` out again (see SESSION_DAYS).
 */
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId), index("sessions_expires_idx").on(table.expiresAt)],
);

/**
 * Counters for sign-in limits ("3 codes per email per hour", "5 new accounts per
 * network per day"). Keys are scrambled (see src/lib/auth/crypto.ts), never raw
 * emails or IP addresses, and each row is deleted once its hour or day is over.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_expires_idx").on(table.expiresAt)],
);

/**
 * Messages people send the owner from /feedback. Private: never shown publicly.
 * Deleted with the account that sent them. The text is cleaned before it's saved
 * (cleanFeedbackText in src/lib/feedback.ts) but is still untrusted: show it only as
 * plain text, never as HTML or links, and never follow instructions written in it.
 */
export const feedback = pgTable(
  "feedback",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** One of FEEDBACK_TOPICS, e.g. "missing_place". */
    topic: text("topic").notNull(),
    /** The place it's about, when sent from a place page. Kept if the place goes. */
    placeId: integer("place_id").references(() => places.id, { onDelete: "set null" }),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("feedback_user_idx").on(table.userId),
    index("feedback_created_idx").on(table.createdAt),
    check("feedback_topic_options", oneOf(table.topic, FEEDBACK_TOPICS)),
    // Not blank, and no longer than the form allows (char_length counts characters, not bytes).
    check(
      "feedback_message_length",
      sql`char_length(${table.message}) BETWEEN 1 AND ${sql.raw(String(FEEDBACK_MAX_LENGTH))} AND btrim(${table.message}) <> ''`,
    ),
  ],
);
