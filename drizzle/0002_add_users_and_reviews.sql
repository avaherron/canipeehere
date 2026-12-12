CREATE TABLE "reviews" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reviews_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"place_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"open_to_non_customers" boolean,
	"purchase_required" boolean,
	"key_required" boolean,
	"key_source" text,
	"has_single_user" boolean,
	"has_multi_stall" boolean,
	"has_all_gender" boolean,
	"max_stalls" integer,
	"max_sinks" integer,
	"lock_type" text,
	"floor_to_ceiling_doors" boolean,
	"accessible_stall" boolean,
	"grab_bars" boolean,
	"step_free_route" boolean,
	"changing_table" boolean,
	"changing_table_location" text,
	"hand_drying" text,
	"auto_flush" boolean,
	"free_period_products" boolean,
	CONSTRAINT "reviews_one_per_person_per_place" UNIQUE("user_id","place_id"),
	CONSTRAINT "reviews_key_source_options" CHECK ("reviews"."key_source" IN ('counter', 'server', 'receipt', 'sign')),
	CONSTRAINT "reviews_lock_type_options" CHECK ("reviews"."lock_type" IN ('slide_bolt', 'turn_lock', 'push_button', 'key', 'none')),
	CONSTRAINT "reviews_changing_table_location_options" CHECK ("reviews"."changing_table_location" IN ('womens', 'mens', 'all_gender', 'several')),
	CONSTRAINT "reviews_hand_drying_options" CHECK ("reviews"."hand_drying" IN ('paper_towels', 'air_dryer', 'both', 'neither')),
	CONSTRAINT "reviews_max_stalls_range" CHECK ("reviews"."max_stalls" BETWEEN 1 AND 50),
	CONSTRAINT "reviews_max_sinks_range" CHECK ("reviews"."max_sinks" BETWEEN 1 AND 50)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_lowercase" CHECK ("users"."email" = lower("users"."email"))
);
--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reviews_place_idx" ON "reviews" USING btree ("place_id");