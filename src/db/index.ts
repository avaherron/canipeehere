import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * The database connection for server code (pages, server actions, route handlers).
 * `server-only` makes the build fail if this is ever imported into browser code,
 * so the connection string can't leak to visitors.
 *
 * Neon's HTTP driver sends each query as one HTTPS request: no connection to keep
 * open, which suits Vercel's short-lived functions.
 */
function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Locally, put it in .env.local; on Vercel, add it under Settings → Environment Variables.",
    );
  }
  return drizzle({ client: neon(url), schema });
}

let instance: ReturnType<typeof connect> | undefined;

/** Connects on first use, so pages that don't touch the database don't need it configured. */
export function getDb() {
  instance ??= connect();
  return instance;
}
