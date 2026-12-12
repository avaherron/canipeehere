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
import { scriptDatabaseUrl } from "./database-url.mjs";

if (process.env.VERCEL_ENV !== "production") {
  console.log("[migrate] Not a Vercel production build; skipping database migrations.");
  process.exit(0);
}

// Direct connection preferred; see database-url.mjs.
const url = scriptDatabaseUrl();
if (!url) {
  // The map's places come from the database, so production can't run without one.
  console.error(
    "[migrate] No database is connected to this Vercel project (DATABASE_URL_UNPOOLED and DATABASE_URL are both unset).\n" +
      "[migrate] Connect one under Storage, then redeploy. The live site is unchanged.",
  );
  process.exit(1);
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
