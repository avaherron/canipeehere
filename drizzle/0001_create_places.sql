-- Hand-edited: drizzle-kit wraps geography(...) in quotes, which Postgres rejects.
-- The quotes were removed from the location column type below.
CREATE TABLE "places" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "places_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"osm_id" text,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"address" text,
	"location" geography(Point,4326) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_osm_id_unique" UNIQUE("osm_id"),
	CONSTRAINT "places_osm_id_format" CHECK ("places"."osm_id" ~ '^(node|way|relation)/[0-9]+$')
);
--> statement-breakpoint
CREATE INDEX "places_location_idx" ON "places" USING gist ("location");