"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { placeTag } from "@/app/places/[id]/place-data";
import { getDb } from "@/db";
import { loginCodes, reviews, users } from "@/db/schema";
import {
  CODE_ATTEMPTS,
  CODE_MINUTES,
  CODES_PER_EMAIL_PER_HOUR,
  CODES_PER_NETWORK_PER_HOUR,
  NEW_ACCOUNTS_PER_NETWORK_PER_DAY,
} from "@/lib/auth/config";
import {
  emailKey,
  hashCode,
  hashesMatch,
  hashToken,
  networkKey,
  newCode,
  newToken,
  normalizeEmail,
  safeNextPath,
} from "@/lib/auth/crypto";
import { sendSignInEmail } from "@/lib/auth/email";
import {
  authSecret,
  bumpCounter,
  deleteExpired,
  endOfHour,
  endOfUtcDay,
  endSession,
  getCurrentUser,
  readCounter,
  signInAvailability,
  startSession,
} from "@/lib/auth/server";

export type FormState = { error: string } | null;

const EXPIRED = "This code has expired or was already used. Request a new one.";
const TOO_MANY_ACCOUNTS = "This network has made as many new accounts as it can today. Try again tomorrow.";

/** The network a request came from. On Vercel, x-forwarded-for is set by Vercel itself. */
async function requestNetwork(secret: string, now: Date) {
  const requestHeaders = await headers();
  return networkKey(secret, requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip"), now);
}

/** Where links in emails should point: the live domain in production, this host otherwise. */
async function siteOrigin(): Promise<string> {
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

function unavailable(): FormState {
  const availability = signInAvailability();
  if (availability.ok) return null;
  return {
    error:
      availability.reason === "preview"
        ? "Sign-in works on the live site only, not on preview versions."
        : "Sign-in isn't set up yet. Please try again later.",
  };
}

/** Step 1: email a 6-digit code (and a link that fills it in). */
export async function requestCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const blocked = unavailable();
  if (blocked) return blocked;

  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Enter a valid email address." };
  const nextPath = safeNextPath(formData.get("next"));

  const secret = authSecret();
  const now = new Date();
  const network = await requestNetwork(secret, now);
  const hour = endOfHour(now);

  await deleteExpired();

  // Limits come first, so a flood of requests sends no email.
  const forEmail = await bumpCounter(`codes-email:${emailKey(secret, email)}:${hour.toISOString()}`, hour);
  if (forEmail > CODES_PER_EMAIL_PER_HOUR) {
    return {
      error: `That address has been sent ${CODES_PER_EMAIL_PER_HOUR} codes in the last hour. Check your inbox and spam folder, or try again later.`,
    };
  }
  const forNetwork = await bumpCounter(`codes-network:${network}:${hour.toISOString()}`, hour);
  if (forNetwork > CODES_PER_NETWORK_PER_HOUR) {
    return { error: "Too many sign-in requests from this network. Try again in an hour." };
  }

  const db = getDb();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!existing && (await readCounter(`accounts-network:${network}`)) >= NEW_ACCOUNTS_PER_NETWORK_PER_DAY) {
    return { error: TOO_MANY_ACCOUNTS };
  }

  const token = newToken();
  const code = newCode();
  await db.batch([
    // Only the newest code for an address works.
    db.delete(loginCodes).where(eq(loginCodes.email, email)),
    db.insert(loginCodes).values({
      tokenHash: hashToken(token),
      email,
      codeHash: hashCode(secret, token, code),
      nextPath,
      expiresAt: new Date(now.getTime() + CODE_MINUTES * 60_000),
    }),
  ]);

  try {
    await sendSignInEmail(email, code, `${await siteOrigin()}/sign-in/code?r=${token}&c=${code}`);
  } catch (error) {
    await db.delete(loginCodes).where(eq(loginCodes.tokenHash, hashToken(token)));
    console.error("[sign-in] Sending the email failed:", error instanceof Error ? error.message : error);
    return { error: "We couldn't send the email just now. Try again in a few minutes." };
  }

  redirect(`/sign-in/code?r=${token}`);
}

/** Step 2: check the code, make the account if it's new, and sign in. */
export async function verifyCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const blocked = unavailable();
  if (blocked) return blocked;

  const token = String(formData.get("r") ?? "");
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: "Enter the 6-digit code from the email." };

  const db = getDb();
  const secret = authSecret();
  const tokenHash = hashToken(token);
  const [pending] = await db
    .select({ codeHash: loginCodes.codeHash })
    .from(loginCodes)
    .where(and(eq(loginCodes.tokenHash, tokenHash), gt(loginCodes.expiresAt, sql`now()`)));
  if (!pending) return { error: EXPIRED };

  if (!hashesMatch(pending.codeHash, hashCode(secret, token, code))) {
    const [row] = await db
      .update(loginCodes)
      .set({ attempts: sql`${loginCodes.attempts} + 1` })
      .where(eq(loginCodes.tokenHash, tokenHash))
      .returning({ attempts: loginCodes.attempts });
    if (!row || row.attempts >= CODE_ATTEMPTS) {
      await db.delete(loginCodes).where(eq(loginCodes.tokenHash, tokenHash));
      return { error: "Too many wrong codes. Request a new one." };
    }
    const left = CODE_ATTEMPTS - row.attempts;
    return { error: `That code isn't right. ${left === 1 ? "1 try" : `${left} tries`} left.` };
  }

  // Use the code exactly once: only the request that deletes the row continues.
  const [used] = await db
    .delete(loginCodes)
    .where(eq(loginCodes.tokenHash, tokenHash))
    .returning({ email: loginCodes.email, nextPath: loginCodes.nextPath });
  if (!used) return { error: EXPIRED };

  let [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, used.email));
  if (!user) {
    // A new account: this is the only moment an email address is kept.
    const now = new Date();
    const network = await requestNetwork(secret, now);
    if ((await bumpCounter(`accounts-network:${network}`, endOfUtcDay(now))) > NEW_ACCOUNTS_PER_NETWORK_PER_DAY) {
      return { error: TOO_MANY_ACCOUNTS };
    }
    [user] = await db.insert(users).values({ email: used.email }).onConflictDoNothing().returning({ id: users.id });
    user ??= (await db.select({ id: users.id }).from(users).where(eq(users.email, used.email)))[0];
  }

  await startSession(user.id);
  redirect(used.nextPath);
}

export async function signOut() {
  await endSession();
  redirect("/");
}

/** Deletes the account, every answer it gave, and its sessions (owner's decision). */
export async function deleteAccount() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/account");

  const db = getDb();
  const reviewed = await db.select({ placeId: reviews.placeId }).from(reviews).where(eq(reviews.userId, user.id));
  // Reviews and sessions are removed with the account (ON DELETE CASCADE).
  await db.delete(users).where(eq(users.id, user.id));
  await endSession();
  // Refresh the pages of places whose combined facts just changed.
  for (const { placeId } of reviewed) updateTag(placeTag(placeId));

  redirect("/account/deleted");
}
