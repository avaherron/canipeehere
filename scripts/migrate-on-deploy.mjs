// Runs before `next build`. On Vercel production deploys it brings the database
// schema up to date, so a new version of the site never goes live against an
// old schema. Everywhere else (your laptop, preview deploys) it does nothing.
//
// If a migration fails, the build fails and Vercel keeps the previous version live.
//
// This does the same job as `npm run db:migrate` (same folder, same bookkeeping
// table), but calls Drizzle directly so the database's error message shows up in
// Vercel's build log. The drizzle-kit command can fail without printing it.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

if (process.env.VERCEL_ENV !== "production") {
  console.log("[migrate] Not a Vercel production build; skipping database migrations.");
  process.exit(0);
}

// Migrations want a direct connection. The Vercel–Neon integration provides one as
// DATABASE_URL_UNPOOLED; DATABASE_URL (pooled) works as a fallback.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  // Nothing reads the database yet, so let the site deploy. Once pages need the
  // database, change this to fail the build instead.
  console.warn(
    "[migrate] WARNING: No database is connected to this Vercel project (DATABASE_URL_UNPOOLED and DATABASE_URL are both unset); skipped database migrations.",
  );
  process.exit(0);
}

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  console.log("[migrate] Applying database migrations…");
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  console.log("[migrate] Database is up to date.");
} catch (error) {
  console.error("[migrate] Migration failed. The build stopped; the live site is unchanged.");
  console.error("[migrate]", error?.cause?.message ?? error?.message ?? error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
