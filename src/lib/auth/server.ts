import "server-only";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { loginCodes, rateLimits, sessions, users } from "@/db/schema";
import { SESSION_DAYS } from "./config";
import { hashToken, newToken } from "./crypto";

const DAY_MS = 24 * 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === "production";

/**
 * The one cookie this site sets, and only for people who sign in. "__Host-" makes
 * browsers refuse it unless it's secure and for this exact site. (Local development
 * runs without HTTPS, so it uses a plain name there.)
 */
const SESSION_COOKIE = isProduction ? "__Host-session" : "session";
const COOKIE_OPTIONS = {
  httpOnly: true, // page scripts can't read it
  secure: isProduction,
  sameSite: "lax",
  path: "/",
} as const;

/** Whether sign-in can run here, and if not, why not. */
export function signInAvailability(): { ok: true } | { ok: false; reason: "preview" | "not-configured" } {
  // Owner's decision: previews share the live database, so no sign-in there.
  if (process.env.VERCEL_ENV === "preview") return { ok: false, reason: "preview" };
  if (isProduction && (!process.env.AUTH_SECRET || !process.env.RESEND_API_KEY)) {
    return { ok: false, reason: "not-configured" };
  }
  return { ok: true };
}

/** The server secret that scrambles codes and network keys. Never sent anywhere. */
export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (!isProduction) return "local-development-only-secret-do-not-use-in-production";
  throw new Error("AUTH_SECRET must be set (at least 32 characters) to sign people in.");
}

export type CurrentUser = { id: number; email: string };

/**
 * Who is signed in on this request, or null. Every visit renews the 90 days
 * (at most once a day, to keep database writes rare).
 * Reads the cookie, so it must be called inside a <Suspense> boundary.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashToken(token);
  const [row] = await db
    .select({ id: users.id, email: users.email, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, sql`now()`)));
  if (!row) return null;

  const renewAfter = new Date(Date.now() + (SESSION_DAYS - 1) * DAY_MS);
  if (row.expiresAt < renewAfter) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_DAYS * DAY_MS) })
      .where(eq(sessions.tokenHash, tokenHash));
  }
  return { id: row.id, email: row.email };
}

/** Signs this browser in as `userId`. Server Actions only (it sets the cookie). */
export async function startSession(userId: number) {
  const token = newToken();
  await getDb()
    .insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * DAY_MS) });

  (await cookies()).set(SESSION_COOKIE, token, {
    ...COOKIE_OPTIONS,
    // The browser keeps it up to its maximum (400 days); the database decides when
    // it actually stops working (SESSION_DAYS after the last visit).
    maxAge: 400 * 24 * 60 * 60,
  });
}

/** Signs this browser out. Server Actions only. */
export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  // Expire it with the same settings it was set with: browsers ignore a removal of a
  // "__Host-" cookie unless it also says "secure".
  store.set(SESSION_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/**
 * Adds one to a counter and returns the new total. The counter disappears at
 * `expiresAt` (cleaned up by `deleteExpired`).
 */
export async function bumpCounter(key: string, expiresAt: Date): Promise<number> {
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, count: 1, expiresAt })
    .onConflictDoUpdate({ target: rateLimits.key, set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  return row.count;
}

/** A counter's current total, without adding to it. */
export async function readCounter(key: string): Promise<number> {
  const [row] = await getDb()
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(and(eq(rateLimits.key, key), gt(rateLimits.expiresAt, sql`now()`)));
  return row?.count ?? 0;
}

/** Deletes used-up codes, ended sessions and finished counters. Cheap; run on each sign-in request. */
export async function deleteExpired() {
  const db = getDb();
  await db.batch([
    db.delete(loginCodes).where(lt(loginCodes.expiresAt, sql`now()`)),
    db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`)),
    db.delete(rateLimits).where(lt(rateLimits.expiresAt, sql`now()`)),
  ]);
}

/** The start of the next hour / next UTC day: when an hourly / daily counter ends. */
export function endOfHour(now: Date): Date {
  return new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000 + 3_600_000);
}
export function endOfUtcDay(now: Date): Date {
  return new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS + DAY_MS);
}
