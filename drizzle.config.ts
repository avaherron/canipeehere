import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { scriptDatabaseUrl } from "./scripts/database-url.mjs";

// Read .env.local the same way Next.js does, so DATABASE_URL lives in one place.
loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Direct connection preferred; see scripts/database-url.mjs.
    url: scriptDatabaseUrl() ?? "",
  },
  // PostGIS adds its own tables (like spatial_ref_sys); tell Drizzle they aren't ours.
  extensionsFilters: ["postgis"],
  strict: true,
  verbose: true,
});
