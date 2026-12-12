/**
 * The connection string for scripts that change the database (migrations, imports).
 *
 * 1. Prefers DATABASE_URL_UNPOOLED, the direct connection the Vercel–Neon integration
 *    provides, which Neon recommends for migrations. Falls back to DATABASE_URL.
 * 2. Rewrites `sslmode=require` to `sslmode=verify-full`. The `pg` driver already
 *    treats them the same (a fully checked encrypted connection), but prints a
 *    "SECURITY WARNING" on every run unless the stricter name is used.
 */
export function scriptDatabaseUrl() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  return url?.replace(/([?&])sslmode=require(?=&|$)/, "$1sslmode=verify-full");
}
