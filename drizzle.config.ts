import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// Read .env.local the same way Next.js does, so DATABASE_URL lives in one place.
loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Migrations want a direct connection. The Vercel–Neon integration provides one
    // as DATABASE_URL_UNPOOLED; DATABASE_URL (pooled) works as a fallback.
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
  // PostGIS adds its own tables (like spatial_ref_sys); tell Drizzle they aren't ours.
  extensionsFilters: ["postgis"],
  strict: true,
  verbose: true,
});
